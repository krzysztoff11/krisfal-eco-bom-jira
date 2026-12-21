import { createHash } from 'node:crypto';

export const ECO_STATUSES = {
  DRAFT: 'DRAFT',
  IN_REVIEW: 'IN_REVIEW',
  APPROVED_LOCKED: 'APPROVED_LOCKED',
  SUPERSEDED: 'SUPERSEDED',
};

export const CHANGE_CLASSES = [
  { label: 'Class I — Major (Form / Fit / Function)', value: 'CLASS_I' },
  { label: 'Class II — Minor (Doc / Packaging / Non-FFF)', value: 'CLASS_II' },
];

export const DISPOSITIONS = [
  { label: 'Cut-in Next Production Lot', value: 'CUT_IN_NEXT_LOT' },
  { label: 'Use As Is (Existing Stock)', value: 'USE_AS_IS' },
  { label: 'Rework Existing Stock', value: 'REWORK' },
  { label: 'Scrap / Quarantine Old Rev', value: 'SCRAP' },
];

export const LIFECYCLE_STATES = ['Active', 'NRND', 'Obsolete', 'Prototype'];

export const DEFAULT_DISCIPLINES = [
  { code: 'EE', name: 'Electrical Engineering', required: true },
  { code: 'ME', name: 'Mechanical Engineering', required: true },
  { code: 'FW', name: 'Firmware / Embedded', required: false },
  { code: 'QA', name: 'Quality & Compliance', required: true },
  { code: 'MFG', name: 'Manufacturing / Ops', required: true },
  { code: 'SCM', name: 'Supply Chain / Procurement', required: false },
];

export const SAMPLE_BOM_BASELINE = [
  {
    mpn: 'STM32F405RGT6',
    description: 'ARM Cortex-M4 MCU 168MHz 1MB Flash LQFP-64',
    manufacturer: 'STMicroelectronics',
    qty: 1,
    unit: 'pcs',
    refDes: 'U1',
    unitCost: 6.45,
    lifecycle: 'Active',
  },
  {
    mpn: 'TPS62130RGTR',
    description: '3V-17V 3A Step-Down Buck Converter QFN-16',
    manufacturer: 'Texas Instruments',
    qty: 2,
    unit: 'pcs',
    refDes: 'U2, U3',
    unitCost: 2.15,
    lifecycle: 'NRND',
  },
  {
    mpn: 'RC0603FR-0710KL',
    description: 'Resistor 10k Ohm 1% 0.1W 0603',
    manufacturer: 'YAGEO',
    qty: 12,
    unit: 'pcs',
    refDes: 'R1-R12',
    unitCost: 0.015,
    lifecycle: 'Active',
  },
  {
    mpn: 'CL10B104KB8NNNC',
    description: 'MLCC Capacitor 100nF 50V X7R 0603',
    manufacturer: 'Samsung Electro-Mechanics',
    qty: 18,
    unit: 'pcs',
    refDes: 'C1-C18',
    unitCost: 0.02,
    lifecycle: 'Active',
  },
  {
    mpn: 'ENC-ALU-120X80-A',
    description: 'CNC Anodized Aluminum Enclosure Rev A',
    manufacturer: 'Apex Metalworks',
    qty: 1,
    unit: 'pcs',
    refDes: 'MECH-1',
    unitCost: 14.8,
    lifecycle: 'Active',
  },
];

export const SAMPLE_BOM_PROPOSED = [
  {
    mpn: 'STM32F405RGT6',
    description: 'ARM Cortex-M4 MCU 168MHz 1MB Flash LQFP-64',
    manufacturer: 'STMicroelectronics',
    qty: 1,
    unit: 'pcs',
    refDes: 'U1',
    unitCost: 6.45,
    lifecycle: 'Active',
  },
  {
    mpn: 'TPS62825DMQR',
    description: '2.4V-5.5V 2A High-Efficiency Buck Converter (Drop-in Replacement)',
    manufacturer: 'Texas Instruments',
    qty: 2,
    unit: 'pcs',
    refDes: 'U2, U3',
    unitCost: 1.62,
    lifecycle: 'Active',
  },
  {
    mpn: 'RC0603FR-0710KL',
    description: 'Resistor 10k Ohm 1% 0.1W 0603',
    manufacturer: 'YAGEO',
    qty: 14,
    unit: 'pcs',
    refDes: 'R1-R14',
    unitCost: 0.015,
    lifecycle: 'Active',
  },
  {
    mpn: 'CL10B104KB8NNNC',
    description: 'MLCC Capacitor 100nF 50V X7R 0603',
    manufacturer: 'Samsung Electro-Mechanics',
    qty: 18,
    unit: 'pcs',
    refDes: 'C1-C18',
    unitCost: 0.02,
    lifecycle: 'Active',
  },
  {
    mpn: 'ENC-ALU-120X80-B',
    description: 'CNC Anodized Aluminum Enclosure Rev B (IP67 Gasket Groove)',
    manufacturer: 'Apex Metalworks',
    qty: 1,
    unit: 'pcs',
    refDes: 'MECH-1',
    unitCost: 15.9,
    lifecycle: 'Active',
  },
  {
    mpn: 'TVS-SMBJ5.0CA',
    description: 'Bidirectional ESD/TVS Protection Diode 5V SMB',
    manufacturer: 'Littelfuse',
    qty: 2,
    unit: 'pcs',
    refDes: 'D1, D2',
    unitCost: 0.28,
    lifecycle: 'Active',
  },
];

export function normalizePartNumber(mpn) {
  return String(mpn ?? '').trim().toUpperCase();
}

export function sanitizeBomItem(raw) {
  const qtyNum = Number(raw?.qty);
  const costNum = Number(raw?.unitCost);
  const lifecycleRaw = String(raw?.lifecycle ?? 'Active').trim();
  const lifecycle = LIFECYCLE_STATES.includes(lifecycleRaw) ? lifecycleRaw : 'Active';

  return {
    mpn: normalizePartNumber(raw?.mpn),
    description: String(raw?.description ?? '').trim(),
    manufacturer: String(raw?.manufacturer ?? '').trim(),
    qty: Number.isFinite(qtyNum) && qtyNum > 0 ? Math.round(qtyNum * 1000) / 1000 : 1,
    unit: String(raw?.unit ?? 'pcs').trim() || 'pcs',
    refDes: String(raw?.refDes ?? '').trim(),
    unitCost: Number.isFinite(costNum) && costNum >= 0 ? Math.round(costNum * 10000) / 10000 : 0,
    lifecycle,
  };
}

function splitCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseBomCsv(csvText) {
  const lines = String(csvText ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { items: [], errors: ['CSV input is empty.'] };
  }

  const firstCells = splitCsvLine(lines[0]).map((c) => c.toLowerCase());
  const hasHeader = firstCells.some(
    (h) =>
      h.includes('mpn') ||
      h.includes('part') ||
      h.includes('sku') ||
      h.includes('qty') ||
      h.includes('quantity') ||
      h.includes('description')
  );

  let colMap = {
    mpn: 0,
    description: 1,
    manufacturer: 2,
    qty: 3,
    unit: 4,
    refDes: 5,
    unitCost: 6,
    lifecycle: 7,
  };

  let startIdx = 0;
  if (hasHeader) {
    startIdx = 1;
    const findCol = (patterns) =>
      firstCells.findIndex((h) => patterns.some((p) => h === p || h.includes(p)));

    const mapped = {
      mpn: findCol(['mpn', 'part number', 'part_number', 'partno', 'part', 'sku']),
      description: findCol(['description', 'desc', 'name', 'title']),
      manufacturer: findCol(['manufacturer', 'mfr', 'mfg', 'vendor', 'brand']),
      qty: findCol(['qty', 'quantity', 'count']),
      unit: findCol(['unit', 'uom']),
      refDes: findCol(['refdes', 'ref des', 'designator', 'reference']),
      unitCost: findCol(['unit cost', 'unit_cost', 'unitcost', 'cost', 'price']),
      lifecycle: findCol(['lifecycle', 'status', 'state']),
    };

    if (mapped.mpn !== -1) {
      colMap = mapped;
    }
  }

  const items = [];
  const errors = [];
  const seen = new Set();

  for (let i = startIdx; i < lines.length; i += 1) {
    const cells = splitCsvLine(lines[i]);
    const getCell = (idx) => (idx >= 0 && idx < cells.length ? cells[idx] : '');

    const rawMpn = getCell(colMap.mpn);
    const mpn = normalizePartNumber(rawMpn);
    if (!mpn) {
      errors.push(`Row ${i + 1}: missing Part Number (MPN).`);
      continue;
    }
    if (seen.has(mpn)) {
      errors.push(`Row ${i + 1}: duplicate Part Number "${mpn}" skipped.`);
      continue;
    }
    seen.add(mpn);

    const rawCost = getCell(colMap.unitCost).replace(/[$,£€\s]/g, '');
    const rawQty = getCell(colMap.qty);

    items.push(
      sanitizeBomItem({
        mpn,
        description: getCell(colMap.description),
        manufacturer: getCell(colMap.manufacturer),
        qty: rawQty === '' ? 1 : Number(rawQty),
        unit: getCell(colMap.unit) || 'pcs',
        refDes: getCell(colMap.refDes),
        unitCost: rawCost === '' ? 0 : Number(rawCost),
        lifecycle: getCell(colMap.lifecycle) || 'Active',
      })
    );
  }

  return { items, errors };
}

export function computeBomTotalCost(items) {
  const total = (items ?? []).reduce((sum, item) => {
    const q = Number(item.qty) || 0;
    const c = Number(item.unitCost) || 0;
    return sum + q * c;
  }, 0);
  return Math.round(total * 100) / 100;
}

export function computeBomDiff(baselineItems = [], proposedItems = []) {
  const baseMap = new Map();
  const propMap = new Map();

  for (const item of baselineItems) {
    const clean = sanitizeBomItem(item);
    if (clean.mpn) baseMap.set(clean.mpn, clean);
  }
  for (const item of proposedItems) {
    const clean = sanitizeBomItem(item);
    if (clean.mpn) propMap.set(clean.mpn, clean);
  }

  const added = [];
  const removed = [];
  const modified = [];
  let unchangedCount = 0;

  for (const [mpn, prop] of propMap.entries()) {
    if (!baseMap.has(mpn)) {
      added.push(prop);
    } else {
      const base = baseMap.get(mpn);
      const changes = [];
      if (base.qty !== prop.qty) {
        changes.push({ field: 'qty', before: base.qty, after: prop.qty });
      }
      if (base.unitCost !== prop.unitCost) {
        changes.push({ field: 'unitCost', before: base.unitCost, after: prop.unitCost });
      }
      if (base.manufacturer !== prop.manufacturer) {
        changes.push({ field: 'manufacturer', before: base.manufacturer, after: prop.manufacturer });
      }
      if (base.refDes !== prop.refDes) {
        changes.push({ field: 'refDes', before: base.refDes, after: prop.refDes });
      }
      if (base.description !== prop.description) {
        changes.push({ field: 'description', before: base.description, after: prop.description });
      }
      if (base.lifecycle !== prop.lifecycle) {
        changes.push({ field: 'lifecycle', before: base.lifecycle, after: prop.lifecycle });
      }

      if (changes.length > 0) {
        modified.push({
          mpn,
          before: base,
          after: prop,
          changes,
          lineCostDelta: Math.round((prop.qty * prop.unitCost - base.qty * base.unitCost) * 100) / 100,
        });
      } else {
        unchangedCount += 1;
      }
    }
  }

  for (const [mpn, base] of baseMap.entries()) {
    if (!propMap.has(mpn)) {
      removed.push(base);
    }
  }

  const baselineTotalCost = computeBomTotalCost([...baseMap.values()]);
  const proposedTotalCost = computeBomTotalCost([...propMap.values()]);
  const costDelta = Math.round((proposedTotalCost - baselineTotalCost) * 100) / 100;
  const costDeltaPct =
    baselineTotalCost > 0 ? Math.round((costDelta / baselineTotalCost) * 10000) / 100 : 0;

  const riskFlags = [];
  for (const item of propMap.values()) {
    if (item.lifecycle === 'Obsolete') {
      riskFlags.push({
        severity: 'HIGH',
        mpn: item.mpn,
        message: `Part ${item.mpn} is marked Obsolete in proposed BOM.`,
      });
    } else if (item.lifecycle === 'NRND') {
      riskFlags.push({
        severity: 'MEDIUM',
        mpn: item.mpn,
        message: `Part ${item.mpn} is NRND (Not Recommended for New Designs).`,
      });
    }
  }

  return {
    added,
    removed,
    modified,
    unchangedCount,
    baselineCount: baseMap.size,
    proposedCount: propMap.size,
    baselineTotalCost,
    proposedTotalCost,
    costDelta,
    costDeltaPct,
    riskFlags,
  };
}

export function nextRevisionLabel(currentRev = 'Rev A') {
  const match = String(currentRev).trim().match(/^(Rev\s*)?([A-Z]+)$/i);
  if (!match) return 'Rev B';
  const letters = match[2].toUpperCase();
  const chars = letters.split('');
  let carry = true;
  for (let i = chars.length - 1; i >= 0 && carry; i -= 1) {
    if (chars[i] === 'Z') {
      chars[i] = 'A';
    } else {
      chars[i] = String.fromCharCode(chars[i].charCodeAt(0) + 1);
      carry = false;
    }
  }
  if (carry) chars.unshift('A');
  return `Rev ${chars.join('')}`;
}

export function createInitialEcoRecord({ issueKey, projectKey }) {
  return {
    schemaVersion: 1,
    issueKey,
    projectKey,
    ecoNumber: `ECO-${issueKey}`,
    assemblySku: '',
    revision: 'Rev A',
    baselineRevision: 'Rev 0',
    changeClass: 'CLASS_I',
    disposition: 'CUT_IN_NEXT_LOT',
    reasonForChange: '',
    status: ECO_STATUSES.DRAFT,
    baselineBom: [],
    proposedBom: [],
    signOffs: DEFAULT_DISCIPLINES.map((d) => ({
      code: d.code,
      name: d.name,
      required: d.required,
      decision: 'PENDING',
      accountId: null,
      decidedAt: null,
      note: '',
    })),
    lockRecord: null,
    history: [],
    updatedAt: new Date().toISOString(),
  };
}

export function validateEcoForLock(eco) {
  const blockers = [];

  if (!eco) {
    return { valid: false, blockers: ['ECO record not found.'] };
  }
  if (eco.status === ECO_STATUSES.APPROVED_LOCKED) {
    blockers.push('This ECO revision is already approved and locked.');
  }
  if (!String(eco.assemblySku ?? '').trim()) {
    blockers.push('Affected Assembly / SKU must be specified before locking.');
  }
  if (!Array.isArray(eco.proposedBom) || eco.proposedBom.length === 0) {
    blockers.push('Proposed BOM must contain at least 1 valid part.');
  }

  const seenMpns = new Set();
  for (const item of eco.proposedBom ?? []) {
    const mpn = normalizePartNumber(item.mpn);
    if (!mpn) {
      blockers.push('Every BOM line item must have a non-empty Part Number (MPN).');
      break;
    }
    if (seenMpns.has(mpn)) {
      blockers.push(`Duplicate Part Number "${mpn}" detected in Proposed BOM.`);
    }
    seenMpns.add(mpn);
  }

  const requiredSignOffs = (eco.signOffs ?? []).filter((s) => s.required);
  if (requiredSignOffs.length === 0) {
    blockers.push('At least one required engineering discipline sign-off must be enabled.');
  }
  for (const s of requiredSignOffs) {
    if (s.decision !== 'APPROVED') {
      blockers.push(`Missing required sign-off: ${s.code} (${s.name}) is ${s.decision}.`);
    }
  }

  return { valid: blockers.length === 0, blockers };
}

export function computeCanonicalLockHash(eco, lockedAtIso, lockedByAccountId) {
  const diff = computeBomDiff(eco.baselineBom, eco.proposedBom);
  const canonicalPayload = {
    schemaVersion: eco.schemaVersion ?? 1,
    issueKey: eco.issueKey,
    projectKey: eco.projectKey,
    ecoNumber: eco.ecoNumber,
    assemblySku: eco.assemblySku,
    baselineRevision: eco.baselineRevision,
    revision: eco.revision,
    changeClass: eco.changeClass,
    disposition: eco.disposition,
    reasonForChange: eco.reasonForChange,
    proposedBom: [...(eco.proposedBom ?? [])]
      .map(sanitizeBomItem)
      .sort((a, b) => a.mpn.localeCompare(b.mpn)),
    diffSummary: {
      added: diff.added.map((x) => x.mpn).sort(),
      removed: diff.removed.map((x) => x.mpn).sort(),
      modified: diff.modified.map((x) => ({ mpn: x.mpn, changes: x.changes })),
      costDelta: diff.costDelta,
    },
    signOffs: (eco.signOffs ?? [])
      .filter((s) => s.required || s.decision !== 'PENDING')
      .map((s) => ({
        code: s.code,
        required: s.required,
        decision: s.decision,
        accountId: s.accountId,
        decidedAt: s.decidedAt,
        note: s.note,
      })),
    lockedAt: lockedAtIso,
    lockedByAccountId,
  };

  const json = JSON.stringify(canonicalPayload);
  return createHash('sha256').update(json, 'utf8').digest('hex');
}

function escapeCsvCell(val) {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function generateBomCsv(items = []) {
  const header = 'MPN,Description,Manufacturer,Qty,Unit,RefDes,UnitCostUSD,LineTotalUSD,Lifecycle';
  const rows = items.map((raw) => {
    const item = sanitizeBomItem(raw);
    const lineTotal = (item.qty * item.unitCost).toFixed(2);
    return [
      item.mpn,
      item.description,
      item.manufacturer,
      item.qty,
      item.unit,
      item.refDes,
      item.unitCost.toFixed(4),
      lineTotal,
      item.lifecycle,
    ]
      .map(escapeCsvCell)
      .join(',');
  });
  return [header, ...rows].join('\n');
}

export function generateEcnAuditMarkdown(eco) {
  const diff = computeBomDiff(eco.baselineBom, eco.proposedBom);
  const lines = [
    `# Engineering Change Notice (ECN) — ${eco.ecoNumber}`,
    '',
    `- **Jira Issue:** ${eco.issueKey}`,
    `- **Assembly / SKU:** ${eco.assemblySku || 'N/A'}`,
    `- **Revision:** ${eco.baselineRevision} -> ${eco.revision}`,
    `- **Change Class:** ${eco.changeClass}`,
    `- **Stock Disposition:** ${eco.disposition}`,
    `- **Status:** ${eco.status}`,
    `- **Reason for Change:** ${eco.reasonForChange || 'N/A'}`,
    '',
    '## BOM Cost & Delta Summary',
    `- Baseline BOM: ${diff.baselineCount} parts | $${diff.baselineTotalCost.toFixed(2)}`,
    `- Proposed BOM: ${diff.proposedCount} parts | $${diff.proposedTotalCost.toFixed(2)}`,
    `- Cost Delta: ${diff.costDelta >= 0 ? '+' : ''}$${diff.costDelta.toFixed(2)} (${diff.costDeltaPct >= 0 ? '+' : ''}${diff.costDeltaPct}%)`,
    `- Changes: +${diff.added.length} added, -${diff.removed.length} removed, ~${diff.modified.length} modified, ${diff.unchangedCount} unchanged`,
    '',
    '## Multi-Discipline Sign-Offs',
  ];

  for (const s of eco.signOffs ?? []) {
    if (s.required || s.decision !== 'PENDING') {
      lines.push(
        `- **${s.code} (${s.name})** [${s.required ? 'Required' : 'Optional'}]: ${s.decision}${
          s.decidedAt ? ` @ ${s.decidedAt}` : ''
        }${s.note ? ` — "${s.note}"` : ''}`
      );
    }
  }

  if (eco.lockRecord) {
    lines.push(
      '',
      '## Tamper-Evident ECN Lock',
      `- **Locked At:** ${eco.lockRecord.lockedAt}`,
      `- **Locked By (Atlassian Account ID):** ${eco.lockRecord.lockedByAccountId}`,
      `- **SHA-256 Digest:** \`${eco.lockRecord.sha256}\``
    );
  }

  return lines.join('\n');
}
