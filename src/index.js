import Resolver from '@forge/resolver';
import { kvs, WhereConditions } from '@forge/kvs';
import {
  ECO_STATUSES,
  SAMPLE_BOM_BASELINE,
  SAMPLE_BOM_PROPOSED,
  computeBomDiff,
  computeCanonicalLockHash,
  createInitialEcoRecord,
  generateBomCsv,
  generateEcnAuditMarkdown,
  nextRevisionLabel,
  parseBomCsv,
  sanitizeBomItem,
  validateEcoForLock,
} from './core/bomEngine.js';

const resolver = new Resolver();

function ecoKey(projectKey, issueKey) {
  return `eco:${projectKey}:${issueKey}`;
}

function enrichRecord(eco) {
  const diff = computeBomDiff(eco.baselineBom, eco.proposedBom);
  const lockCheck = validateEcoForLock(eco);
  return {
    ...eco,
    diff,
    lockCheck,
    exports: {
      bomCsv: generateBomCsv(eco.proposedBom),
      ecnMarkdown: generateEcnAuditMarkdown(eco),
    },
  };
}

async function loadOrCreate(projectKey, issueKey) {
  const key = ecoKey(projectKey, issueKey);
  const existing = await kvs.get(key);
  if (existing) return existing;
  return createInitialEcoRecord({ issueKey, projectKey });
}

resolver.define('getEcoRecord', async ({ payload }) => {
  const { projectKey, issueKey } = payload;
  if (!projectKey || !issueKey) {
    throw new Error('Missing projectKey or issueKey.');
  }
  const eco = await loadOrCreate(projectKey, issueKey);
  return enrichRecord(eco);
});

resolver.define('saveEcoDraft', async ({ payload }) => {
  const { projectKey, issueKey, patch } = payload;
  const eco = await loadOrCreate(projectKey, issueKey);

  if (eco.status === ECO_STATUSES.APPROVED_LOCKED) {
    throw new Error('This ECN revision is locked. Create a new revision to make further edits.');
  }

  const updated = {
    ...eco,
    ecoNumber: patch?.ecoNumber !== undefined ? String(patch.ecoNumber).trim() || eco.ecoNumber : eco.ecoNumber,
    assemblySku: patch?.assemblySku !== undefined ? String(patch.assemblySku).trim() : eco.assemblySku,
    revision: patch?.revision !== undefined ? String(patch.revision).trim() || eco.revision : eco.revision,
    baselineRevision:
      patch?.baselineRevision !== undefined
        ? String(patch.baselineRevision).trim() || eco.baselineRevision
        : eco.baselineRevision,
    changeClass: patch?.changeClass ?? eco.changeClass,
    disposition: patch?.disposition ?? eco.disposition,
    reasonForChange:
      patch?.reasonForChange !== undefined ? String(patch.reasonForChange) : eco.reasonForChange,
    baselineBom: Array.isArray(patch?.baselineBom)
      ? patch.baselineBom.map(sanitizeBomItem).filter((i) => i.mpn)
      : eco.baselineBom,
    proposedBom: Array.isArray(patch?.proposedBom)
      ? patch.proposedBom.map(sanitizeBomItem).filter((i) => i.mpn)
      : eco.proposedBom,
    signOffs: Array.isArray(patch?.signOffs) ? patch.signOffs : eco.signOffs,
    updatedAt: new Date().toISOString(),
  };

  await kvs.set(ecoKey(projectKey, issueKey), updated);
  return enrichRecord(updated);
});

resolver.define('importBomCsv', async ({ payload }) => {
  const { projectKey, issueKey, csvText, target = 'proposed' } = payload;
  const eco = await loadOrCreate(projectKey, issueKey);

  if (eco.status === ECO_STATUSES.APPROVED_LOCKED) {
    throw new Error('Cannot import BOM into a locked ECN.');
  }

  const parsed = parseBomCsv(csvText);
  if (parsed.items.length === 0) {
    return {
      record: enrichRecord(eco),
      importedCount: 0,
      errors: parsed.errors,
    };
  }

  const updated = {
    ...eco,
    baselineBom: target === 'baseline' ? parsed.items : eco.baselineBom,
    proposedBom: target === 'proposed' ? parsed.items : eco.proposedBom,
    updatedAt: new Date().toISOString(),
  };

  await kvs.set(ecoKey(projectKey, issueKey), updated);
  return {
    record: enrichRecord(updated),
    importedCount: parsed.items.length,
    errors: parsed.errors,
  };
});

resolver.define('loadSampleEco', async ({ payload }) => {
  const { projectKey, issueKey } = payload;
  const eco = await loadOrCreate(projectKey, issueKey);

  if (eco.status === ECO_STATUSES.APPROVED_LOCKED) {
    throw new Error('Cannot overwrite a locked ECN with sample data.');
  }

  const updated = {
    ...eco,
    assemblySku: 'CTRL-IOT-MAIN-V2',
    baselineRevision: 'Rev A',
    revision: 'Rev B',
    changeClass: 'CLASS_I',
    disposition: 'CUT_IN_NEXT_LOT',
    reasonForChange:
      'Replace NRND TPS62130 buck converter with TPS62825, add SMBJ5.0CA ESD protection diodes, and upgrade aluminum enclosure to Rev B IP67 gasket groove.',
    status: ECO_STATUSES.IN_REVIEW,
    baselineBom: SAMPLE_BOM_BASELINE,
    proposedBom: SAMPLE_BOM_PROPOSED,
    updatedAt: new Date().toISOString(),
  };

  await kvs.set(ecoKey(projectKey, issueKey), updated);
  return enrichRecord(updated);
});

resolver.define('submitForReview', async ({ payload }) => {
  const { projectKey, issueKey } = payload;
  const eco = await loadOrCreate(projectKey, issueKey);

  if (eco.status === ECO_STATUSES.APPROVED_LOCKED) {
    throw new Error('This ECN is already locked.');
  }

  const updated = {
    ...eco,
    status: ECO_STATUSES.IN_REVIEW,
    updatedAt: new Date().toISOString(),
  };

  await kvs.set(ecoKey(projectKey, issueKey), updated);
  return enrichRecord(updated);
});

resolver.define('recordDisciplineSignOff', async ({ payload, context }) => {
  const { projectKey, issueKey, disciplineCode, decision, note = '' } = payload;
  const eco = await loadOrCreate(projectKey, issueKey);

  if (eco.status === ECO_STATUSES.APPROVED_LOCKED) {
    throw new Error('Cannot modify sign-offs on a locked ECN.');
  }

  const accountId = context?.accountId ?? 'unknown-user';
  const now = new Date().toISOString();

  const signOffs = eco.signOffs.map((s) => {
    if (s.code !== disciplineCode) return s;
    return {
      ...s,
      decision,
      accountId: decision === 'PENDING' ? null : accountId,
      decidedAt: decision === 'PENDING' ? null : now,
      note: String(note ?? '').trim(),
    };
  });

  const updated = {
    ...eco,
    status: eco.status === ECO_STATUSES.DRAFT ? ECO_STATUSES.IN_REVIEW : eco.status,
    signOffs,
    updatedAt: now,
  };

  await kvs.set(ecoKey(projectKey, issueKey), updated);
  return enrichRecord(updated);
});

resolver.define('toggleDisciplineRequired', async ({ payload }) => {
  const { projectKey, issueKey, disciplineCode } = payload;
  const eco = await loadOrCreate(projectKey, issueKey);

  if (eco.status === ECO_STATUSES.APPROVED_LOCKED) {
    throw new Error('Cannot change required disciplines on a locked ECN.');
  }

  const signOffs = eco.signOffs.map((s) =>
    s.code === disciplineCode ? { ...s, required: !s.required } : s
  );

  const updated = {
    ...eco,
    signOffs,
    updatedAt: new Date().toISOString(),
  };

  await kvs.set(ecoKey(projectKey, issueKey), updated);
  return enrichRecord(updated);
});

resolver.define('lockEcn', async ({ payload, context }) => {
  const { projectKey, issueKey } = payload;
  const eco = await loadOrCreate(projectKey, issueKey);
  const check = validateEcoForLock(eco);

  if (!check.valid) {
    throw new Error(`Cannot lock ECN: ${check.blockers.join(' ')}`);
  }

  const lockedAt = new Date().toISOString();
  const lockedByAccountId = context?.accountId ?? 'unknown-user';
  const sha256 = computeCanonicalLockHash(eco, lockedAt, lockedByAccountId);

  const updated = {
    ...eco,
    status: ECO_STATUSES.APPROVED_LOCKED,
    lockRecord: {
      lockedAt,
      lockedByAccountId,
      sha256,
    },
    updatedAt: lockedAt,
  };

  await kvs.set(ecoKey(projectKey, issueKey), updated);
  return enrichRecord(updated);
});

resolver.define('createNextRevision', async ({ payload }) => {
  const { projectKey, issueKey } = payload;
  const eco = await loadOrCreate(projectKey, issueKey);

  if (eco.status !== ECO_STATUSES.APPROVED_LOCKED) {
    throw new Error('Only a locked ECN can spawn the next revision.');
  }

  const snapshot = {
    revision: eco.revision,
    baselineRevision: eco.baselineRevision,
    changeClass: eco.changeClass,
    disposition: eco.disposition,
    reasonForChange: eco.reasonForChange,
    proposedCount: eco.proposedBom.length,
    lockRecord: eco.lockRecord,
    supersededAt: new Date().toISOString(),
  };

  const nextRev = nextRevisionLabel(eco.revision);
  const updated = {
    ...eco,
    baselineRevision: eco.revision,
    revision: nextRev,
    status: ECO_STATUSES.DRAFT,
    baselineBom: eco.proposedBom,
    proposedBom: eco.proposedBom,
    signOffs: eco.signOffs.map((s) => ({
      ...s,
      decision: 'PENDING',
      accountId: null,
      decidedAt: null,
      note: '',
    })),
    lockRecord: null,
    history: [snapshot, ...(eco.history ?? [])],
    updatedAt: new Date().toISOString(),
  };

  await kvs.set(ecoKey(projectKey, issueKey), updated);
  return enrichRecord(updated);
});

resolver.define('getProjectRegister', async ({ payload }) => {
  const { projectKey } = payload;
  if (!projectKey) {
    throw new Error('Missing projectKey.');
  }

  const prefix = `eco:${projectKey}:`;
  const records = [];
  let cursor;

  for (let page = 0; page < 10; page += 1) {
    let query = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(50);
    if (cursor) {
      query = query.cursor(cursor);
    }
    const res = await query.getMany();
    for (const entry of res.results ?? []) {
      if (entry?.value) {
        records.push(entry.value);
      }
    }
    if (!res.nextCursor) break;
    cursor = res.nextCursor;
  }

  const items = records
    .map((eco) => {
      const diff = computeBomDiff(eco.baselineBom, eco.proposedBom);
      const reqSignOffs = (eco.signOffs ?? []).filter((s) => s.required);
      const approvedCount = reqSignOffs.filter((s) => s.decision === 'APPROVED').length;
      return {
        issueKey: eco.issueKey,
        ecoNumber: eco.ecoNumber,
        assemblySku: eco.assemblySku || '—',
        baselineRevision: eco.baselineRevision,
        revision: eco.revision,
        changeClass: eco.changeClass,
        status: eco.status,
        partCount: diff.proposedCount,
        proposedTotalCost: diff.proposedTotalCost,
        costDelta: diff.costDelta,
        riskCount: diff.riskFlags.length,
        signOffProgress: `${approvedCount}/${reqSignOffs.length}`,
        sha256Short: eco.lockRecord?.sha256 ? eco.lockRecord.sha256.slice(0, 12) : null,
        updatedAt: eco.updatedAt,
        mpns: (eco.proposedBom ?? []).map((p) => ({
          mpn: p.mpn,
          description: p.description,
          qty: p.qty,
          lifecycle: p.lifecycle,
        })),
      };
    })
    .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));

  const summary = {
    totalEcos: items.length,
    openEcos: items.filter((i) => i.status !== ECO_STATUSES.APPROVED_LOCKED).length,
    lockedEcns: items.filter((i) => i.status === ECO_STATUSES.APPROVED_LOCKED).length,
    totalCostDelta:
      Math.round(items.reduce((sum, i) => sum + (Number(i.costDelta) || 0), 0) * 100) / 100,
    highRiskParts: items.reduce((sum, i) => sum + i.riskCount, 0),
  };

  return { summary, items };
});

export const handler = resolver.getDefinitions();
