import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SAMPLE_BOM_BASELINE,
  SAMPLE_BOM_PROPOSED,
  computeBomDiff,
  computeCanonicalLockHash,
  createInitialEcoRecord,
  generateBomCsv,
  generateEcnAuditMarkdown,
  nextRevisionLabel,
  parseBomCsv,
  validateEcoForLock,
} from '../src/core/bomEngine.js';

test('parseBomCsv parses KiCad/Altium style CSV with quoted commas and currency symbols', () => {
  const csv = [
    'Part Number,Description,Manufacturer,Qty,Unit,Designator,Unit Cost,Lifecycle',
    'stm32f405rgt6,"MCU, ARM Cortex-M4",STMicroelectronics,1,pcs,U1,$6.45,Active',
    'TPS62130RGTR,Buck Converter,TI,2,pcs,"U2, U3",$2.15,NRND',
    'STM32F405RGT6,Duplicate row,ST,1,pcs,U9,$6.45,Active',
  ].join('\n');

  const res = parseBomCsv(csv);
  assert.equal(res.items.length, 2);
  assert.equal(res.items[0].mpn, 'STM32F405RGT6');
  assert.equal(res.items[0].description, 'MCU, ARM Cortex-M4');
  assert.equal(res.items[1].refDes, 'U2, U3');
  assert.equal(res.items[1].lifecycle, 'NRND');
  assert.equal(res.errors.length, 1);
});

test('computeBomDiff accurately detects added, removed, modified parts and cost delta', () => {
  const diff = computeBomDiff(SAMPLE_BOM_BASELINE, SAMPLE_BOM_PROPOSED);
  assert.equal(diff.added.length, 3); // TPS62825DMQR, ENC-ALU-120X80-B, TVS-SMBJ5.0CA
  assert.equal(diff.removed.length, 2); // TPS62130RGTR, ENC-ALU-120X80-A
  assert.equal(diff.modified.length, 1); // RC0603FR-0710KL qty 12 -> 14
  assert.equal(diff.unchangedCount, 2); // STM32F405RGT6, CL10B104KB8NNNC
  assert.equal(diff.riskFlags.length, 0);
  assert.equal(diff.baselineTotalCost, 26.09);
  assert.equal(diff.proposedTotalCost, 26.72);
  assert.equal(diff.costDelta, 0.63);
});

test('computeBomDiff flags Obsolete and NRND lifecycle risks', () => {
  const diff = computeBomDiff([], SAMPLE_BOM_BASELINE);
  assert.equal(diff.riskFlags.length, 1);
  assert.equal(diff.riskFlags[0].severity, 'MEDIUM');
  assert.equal(diff.riskFlags[0].mpn, 'TPS62130RGTR');
});

test('nextRevisionLabel increments A -> B -> Z -> AA', () => {
  assert.equal(nextRevisionLabel('Rev A'), 'Rev B');
  assert.equal(nextRevisionLabel('Rev Z'), 'Rev AA');
  assert.equal(nextRevisionLabel('Rev AZ'), 'Rev BA');
});

test('validateEcoForLock enforces SKU, BOM, and required discipline sign-offs', () => {
  const eco = createInitialEcoRecord({ issueKey: 'HW-12', projectKey: 'HW' });
  const initialCheck = validateEcoForLock(eco);
  assert.equal(initialCheck.valid, false);
  assert.ok(initialCheck.blockers.length >= 4);

  eco.assemblySku = 'CTRL-IOT-V2';
  eco.proposedBom = SAMPLE_BOM_PROPOSED;
  eco.signOffs = eco.signOffs.map((s) =>
    s.required ? { ...s, decision: 'APPROVED', accountId: 'acc-1', decidedAt: '2026-12-21T12:00:00Z' } : s
  );

  const readyCheck = validateEcoForLock(eco);
  assert.equal(readyCheck.valid, true);
  assert.equal(readyCheck.blockers.length, 0);
});

test('computeCanonicalLockHash is deterministic and tamper-evident', () => {
  const eco = createInitialEcoRecord({ issueKey: 'HW-12', projectKey: 'HW' });
  eco.assemblySku = 'CTRL-IOT-V2';
  eco.proposedBom = SAMPLE_BOM_PROPOSED;

  const h1 = computeCanonicalLockHash(eco, '2026-12-21T12:00:00Z', 'acc-1');
  const h2 = computeCanonicalLockHash(eco, '2026-12-21T12:00:00Z', 'acc-1');
  assert.equal(h1, h2);
  assert.equal(h1.length, 64);

  eco.proposedBom = [...SAMPLE_BOM_PROPOSED.slice(0, 5)];
  const h3 = computeCanonicalLockHash(eco, '2026-12-21T12:00:00Z', 'acc-1');
  assert.notEqual(h1, h3);
});

test('generateBomCsv and generateEcnAuditMarkdown produce valid export artifacts', () => {
  const eco = createInitialEcoRecord({ issueKey: 'HW-12', projectKey: 'HW' });
  eco.assemblySku = 'CTRL-IOT-V2';
  eco.baselineBom = SAMPLE_BOM_BASELINE;
  eco.proposedBom = SAMPLE_BOM_PROPOSED;

  const csv = generateBomCsv(eco.proposedBom);
  assert.ok(csv.startsWith('MPN,Description,Manufacturer,Qty,Unit,RefDes,UnitCostUSD,LineTotalUSD,Lifecycle'));
  assert.ok(csv.includes('STM32F405RGT6'));

  const md = generateEcnAuditMarkdown(eco);
  assert.ok(md.includes('# Engineering Change Notice (ECN) — ECO-HW-12'));
  assert.ok(md.includes('CTRL-IOT-V2'));
});
