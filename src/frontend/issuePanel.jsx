import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Badge,
  Box,
  Button,
  ButtonGroup,
  CodeBlock,
  DynamicTable,
  Heading,
  Inline,
  Label,
  Lozenge,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Strong,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Text,
  TextArea,
  Textfield,
  useProductContext,
} from '@forge/react';
import { invoke } from '@forge/bridge';

const CHANGE_CLASS_OPTIONS = [
  { label: 'Class I — Major (Form / Fit / Function)', value: 'CLASS_I' },
  { label: 'Class II — Minor (Doc / Non-FFF)', value: 'CLASS_II' },
];

const DISPOSITION_OPTIONS = [
  { label: 'Cut-in Next Production Lot', value: 'CUT_IN_NEXT_LOT' },
  { label: 'Use As Is (Existing Stock)', value: 'USE_AS_IS' },
  { label: 'Rework Existing Stock', value: 'REWORK' },
  { label: 'Scrap / Quarantine Old Rev', value: 'SCRAP' },
];

const LIFECYCLE_OPTIONS = [
  { label: 'Active', value: 'Active' },
  { label: 'NRND', value: 'NRND' },
  { label: 'Obsolete', value: 'Obsolete' },
  { label: 'Prototype', value: 'Prototype' },
];

function statusAppearance(status) {
  if (status === 'APPROVED_LOCKED') return 'success';
  if (status === 'IN_REVIEW') return 'inprogress';
  return 'default';
}

function decisionAppearance(decision) {
  if (decision === 'APPROVED') return 'success';
  if (decision === 'REJECTED') return 'removed';
  return 'default';
}

function lifecycleAppearance(state) {
  if (state === 'Obsolete') return 'removed';
  if (state === 'NRND') return 'moved';
  if (state === 'Active') return 'success';
  return 'default';
}

function formatMoney(n) {
  const num = Number(n) || 0;
  return `$${num.toFixed(2)}`;
}

const IssuePanelApp = () => {
  const context = useProductContext();
  const issueKey = context?.extension?.issue?.key;
  const projectKey = context?.extension?.project?.key;

  const [eco, setEco] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState(null);

  // Metadata form state
  const [assemblySku, setAssemblySku] = useState('');
  const [baselineRev, setBaselineRev] = useState('Rev 0');
  const [revision, setRevision] = useState('Rev A');
  const [changeClass, setChangeClass] = useState('CLASS_I');
  const [disposition, setDisposition] = useState('CUT_IN_NEXT_LOT');
  const [reason, setReason] = useState('');

  // New part form state
  const [newMpn, setNewMpn] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newMfr, setNewMfr] = useState('');
  const [newQty, setNewQty] = useState('1');
  const [newRefDes, setNewRefDes] = useState('');
  const [newCost, setNewCost] = useState('0.00');
  const [newLifecycle, setNewLifecycle] = useState('Active');

  // CSV bulk import state
  const [csvText, setCsvText] = useState('');
  const [csvTarget, setCsvTarget] = useState('proposed');

  // Sign-off note state
  const [signNote, setSignNote] = useState('');

  const syncForm = (data) => {
    setEco(data);
    setAssemblySku(data.assemblySku || '');
    setBaselineRev(data.baselineRevision || 'Rev 0');
    setRevision(data.revision || 'Rev A');
    setChangeClass(data.changeClass || 'CLASS_I');
    setDisposition(data.disposition || 'CUT_IN_NEXT_LOT');
    setReason(data.reasonForChange || '');
  };

  useEffect(() => {
    if (!issueKey || !projectKey) return;
    setLoading(true);
    invoke('getEcoRecord', { issueKey, projectKey })
      .then((data) => {
        syncForm(data);
        setLoading(false);
      })
      .catch((err) => {
        setBanner({ appearance: 'error', title: 'Failed to load ECO', text: err.message });
        setLoading(false);
      });
  }, [issueKey, projectKey]);

  const runAction = async (fnName, extraPayload = {}, successMsg = null) => {
    setBusy(true);
    setBanner(null);
    try {
      const res = await invoke(fnName, { issueKey, projectKey, ...extraPayload });
      const data = res?.record ? res.record : res;
      syncForm(data);
      if (successMsg) {
        setBanner({ appearance: 'success', title: successMsg, text: '' });
      }
      return res;
    } catch (err) {
      setBanner({ appearance: 'error', title: 'Action failed', text: err.message });
      return null;
    } finally {
      setBusy(false);
    }
  };

  if (loading || !eco) {
    return (
      <Box padding="space.200">
        <Inline space="space.100" alignBlock="center">
          <Spinner size="medium" />
          <Text>Loading ECO & BOM Control...</Text>
        </Inline>
      </Box>
    );
  }

  const isLocked = eco.status === 'APPROVED_LOCKED';
  const diff = eco.diff;

  const handleSaveMeta = () =>
    runAction(
      'saveEcoDraft',
      {
        patch: {
          assemblySku,
          baselineRevision: baselineRev,
          revision,
          changeClass,
          disposition,
          reasonForChange: reason,
        },
      },
      'ECO metadata saved.'
    );

  const handleAddPart = () => {
    if (!newMpn.trim()) {
      setBanner({ appearance: 'warning', title: 'Part Number required', text: 'Enter an MPN / SKU first.' });
      return;
    }
    const nextBom = [
      ...(eco.proposedBom || []),
      {
        mpn: newMpn.trim(),
        description: newDesc.trim(),
        manufacturer: newMfr.trim(),
        qty: Number(newQty) || 1,
        unit: 'pcs',
        refDes: newRefDes.trim(),
        unitCost: Number(newCost) || 0,
        lifecycle: newLifecycle,
      },
    ];
    runAction('saveEcoDraft', { patch: { proposedBom: nextBom } }, `Added ${newMpn.trim().toUpperCase()} to Proposed BOM.`).then(() => {
      setNewMpn('');
      setNewDesc('');
      setNewMfr('');
      setNewQty('1');
      setNewRefDes('');
      setNewCost('0.00');
    });
  };

  const handleRemovePart = (mpnToRemove) => {
    const nextBom = (eco.proposedBom || []).filter((p) => p.mpn !== mpnToRemove);
    runAction('saveEcoDraft', { patch: { proposedBom: nextBom } }, `Removed ${mpnToRemove}.`);
  };

  const handleImportCsv = async () => {
    if (!csvText.trim()) return;
    const res = await runAction('importBomCsv', { csvText, target: csvTarget });
    if (res) {
      const warn = res.errors?.length ? ` Warnings: ${res.errors.join(' | ')}` : '';
      setBanner({
        appearance: res.importedCount > 0 ? 'success' : 'warning',
        title: `Imported ${res.importedCount} parts into ${csvTarget} BOM`,
        text: warn,
      });
      setCsvText('');
    }
  };

  // BOM Table
  const bomHead = {
    cells: [
      { key: 'mpn', content: 'MPN / Part #' },
      { key: 'desc', content: 'Description' },
      { key: 'mfr', content: 'Manufacturer' },
      { key: 'qty', content: 'Qty' },
      { key: 'ref', content: 'RefDes' },
      { key: 'cost', content: 'Unit $' },
      { key: 'life', content: 'Lifecycle' },
      { key: 'act', content: '' },
    ],
  };

  const bomRows = (eco.proposedBom || []).map((item) => ({
    key: item.mpn,
    cells: [
      { key: 'mpn', content: <Strong>{item.mpn}</Strong> },
      { key: 'desc', content: item.description || '—' },
      { key: 'mfr', content: item.manufacturer || '—' },
      { key: 'qty', content: `${item.qty} ${item.unit}` },
      { key: 'ref', content: item.refDes || '—' },
      { key: 'cost', content: `$${Number(item.unitCost).toFixed(3)}` },
      {
        key: 'life',
        content: <Lozenge appearance={lifecycleAppearance(item.lifecycle)}>{item.lifecycle}</Lozenge>,
      },
      {
        key: 'act',
        content: !isLocked ? (
          <Button appearance="subtle" onClick={() => handleRemovePart(item.mpn)} isDisabled={busy}>
            Remove
          </Button>
        ) : (
          ''
        ),
      },
    ],
  }));

  // Diff Table
  const diffHead = {
    cells: [
      { key: 'type', content: 'Change' },
      { key: 'mpn', content: 'MPN / Part #' },
      { key: 'details', content: 'Delta Details' },
      { key: 'cost', content: 'Cost Impact' },
    ],
  };

  const diffRows = [
    ...(diff.added || []).map((p) => ({
      key: `add-${p.mpn}`,
      cells: [
        { key: 'type', content: <Lozenge appearance="success">ADDED</Lozenge> },
        { key: 'mpn', content: <Strong>{p.mpn}</Strong> },
        { key: 'details', content: `${p.qty} ${p.unit} — ${p.description || p.manufacturer}` },
        { key: 'cost', content: `+${formatMoney(p.qty * p.unitCost)}` },
      ],
    })),
    ...(diff.removed || []).map((p) => ({
      key: `rem-${p.mpn}`,
      cells: [
        { key: 'type', content: <Lozenge appearance="removed">REMOVED</Lozenge> },
        { key: 'mpn', content: <Strong>{p.mpn}</Strong> },
        { key: 'details', content: `Was ${p.qty} ${p.unit} (${p.description || p.manufacturer})` },
        { key: 'cost', content: `-${formatMoney(p.qty * p.unitCost)}` },
      ],
    })),
    ...(diff.modified || []).map((m) => ({
      key: `mod-${m.mpn}`,
      cells: [
        { key: 'type', content: <Lozenge appearance="moved">MODIFIED</Lozenge> },
        { key: 'mpn', content: <Strong>{m.mpn}</Strong> },
        {
          key: 'details',
          content: m.changes.map((c) => `${c.field}: ${c.before} -> ${c.after}`).join('; '),
        },
        {
          key: 'cost',
          content: `${m.lineCostDelta >= 0 ? '+' : ''}${formatMoney(m.lineCostDelta)}`,
        },
      ],
    })),
  ];

  // Sign-off Table
  const signHead = {
    cells: [
      { key: 'code', content: 'Discipline' },
      { key: 'req', content: 'Gate' },
      { key: 'dec', content: 'Decision' },
      { key: 'note', content: 'Note / Timestamp' },
      { key: 'act', content: 'Action' },
    ],
  };

  const signRows = (eco.signOffs || []).map((s) => ({
    key: s.code,
    cells: [
      { key: 'code', content: <Strong>{s.code} — {s.name}</Strong> },
      {
        key: 'req',
        content: (
          <Button
            appearance="subtle"
            isDisabled={isLocked || busy}
            onClick={() => runAction('toggleDisciplineRequired', { disciplineCode: s.code })}
          >
            {s.required ? 'Required' : 'Optional'}
          </Button>
        ),
      },
      {
        key: 'dec',
        content: <Lozenge appearance={decisionAppearance(s.decision)}>{s.decision}</Lozenge>,
      },
      {
        key: 'note',
        content: s.decidedAt ? `${s.decidedAt.slice(0, 16).replace('T', ' ')} UTC${s.note ? ` — ${s.note}` : ''}` : '—',
      },
      {
        key: 'act',
        content: !isLocked ? (
          <ButtonGroup>
            <Button
              appearance="primary"
              isDisabled={busy}
              onClick={() =>
                runAction('recordDisciplineSignOff', {
                  disciplineCode: s.code,
                  decision: 'APPROVED',
                  note: signNote,
                })
              }
            >
              Approve
            </Button>
            <Button
              appearance="danger"
              isDisabled={busy}
              onClick={() =>
                runAction('recordDisciplineSignOff', {
                  disciplineCode: s.code,
                  decision: 'REJECTED',
                  note: signNote,
                })
              }
            >
              Reject
            </Button>
          </ButtonGroup>
        ) : (
          <Text>Locked</Text>
        ),
      },
    ],
  }));

  return (
    <Box padding="space.150">
      <Stack space="space.200">
        {/* Header Bar */}
        <Inline spread="space-between" alignBlock="center">
          <Inline space="space.100" alignBlock="center">
            <Heading as="h3">{eco.ecoNumber}</Heading>
            <Lozenge appearance={statusAppearance(eco.status)}>{eco.status.replace('_', ' ')}</Lozenge>
            <Lozenge appearance="inprogress">{eco.baselineRevision} -&gt; {eco.revision}</Lozenge>
            <Badge appearance="primary">{diff.proposedCount} parts</Badge>
          </Inline>
          <ButtonGroup>
            {!isLocked && (
              <Button
                appearance="subtle"
                isDisabled={busy}
                onClick={() => runAction('loadSampleEco', {}, 'Loaded sample IoT PCB Rev A -> Rev B ECO.')}
              >
                Load Sample PCB ECO
              </Button>
            )}
            {isLocked && (
              <Button
                appearance="primary"
                isDisabled={busy}
                onClick={() => runAction('createNextRevision', {}, 'Created next draft revision.')}
              >
                Create Next Revision
              </Button>
            )}
          </ButtonGroup>
        </Inline>

        {banner && (
          <SectionMessage appearance={banner.appearance} title={banner.title}>
            {banner.text ? <Text>{banner.text}</Text> : null}
          </SectionMessage>
        )}

        {isLocked && eco.lockRecord && (
          <SectionMessage appearance="success" title="ECN Approved & Cryptographically Locked (Read-Only)">
            <Text>
              Locked at <Strong>{eco.lockRecord.lockedAt}</Strong> | SHA-256 Digest:{' '}
              <Strong>{eco.lockRecord.sha256}</Strong>
            </Text>
          </SectionMessage>
        )}

        <Tabs id="eco-bom-tabs">
          <TabList>
            <Tab>1. Overview &amp; ECO</Tab>
            <Tab>2. BOM Editor ({diff.proposedCount})</Tab>
            <Tab>3. Rev Diff &amp; Risk ({diff.added.length + diff.removed.length + diff.modified.length})</Tab>
            <Tab>4. Sign-Offs &amp; Audit Pack</Tab>
          </TabList>

          {/* TAB 1: Overview */}
          <TabPanel>
            <Box paddingBlockStart="space.200">
              <Stack space="space.150">
                <Inline space="space.200">
                  <Box>
                    <Label labelFor="sku-input">Affected Assembly / SKU</Label>
                    <Textfield
                      id="sku-input"
                      value={assemblySku}
                      isDisabled={isLocked}
                      placeholder="e.g. CTRL-IOT-MAIN-V2"
                      onChange={(e) => setAssemblySku(e.target.value)}
                    />
                  </Box>
                  <Box>
                    <Label labelFor="base-rev">Baseline Rev</Label>
                    <Textfield
                      id="base-rev"
                      value={baselineRev}
                      isDisabled={isLocked}
                      onChange={(e) => setBaselineRev(e.target.value)}
                    />
                  </Box>
                  <Box>
                    <Label labelFor="prop-rev">Target Rev</Label>
                    <Textfield
                      id="prop-rev"
                      value={revision}
                      isDisabled={isLocked}
                      onChange={(e) => setRevision(e.target.value)}
                    />
                  </Box>
                </Inline>

                <Inline space="space.200">
                  <Box>
                    <Label labelFor="class-select">Change Class</Label>
                    <Select
                      inputId="class-select"
                      isDisabled={isLocked}
                      options={CHANGE_CLASS_OPTIONS}
                      value={CHANGE_CLASS_OPTIONS.find((o) => o.value === changeClass)}
                      onChange={(opt) => setChangeClass(opt.value)}
                    />
                  </Box>
                  <Box>
                    <Label labelFor="disp-select">Stock Disposition</Label>
                    <Select
                      inputId="disp-select"
                      isDisabled={isLocked}
                      options={DISPOSITION_OPTIONS}
                      value={DISPOSITION_OPTIONS.find((o) => o.value === disposition)}
                      onChange={(opt) => setDisposition(opt.value)}
                    />
                  </Box>
                </Inline>

                <Box>
                  <Label labelFor="reason-area">Engineering Justification / Reason for Change</Label>
                  <TextArea
                    id="reason-area"
                    value={reason}
                    isDisabled={isLocked}
                    placeholder="Describe root cause, affected sub-assemblies, and verification test plan..."
                    onChange={(e) => setReason(e.target.value)}
                  />
                </Box>

                {!isLocked && (
                  <ButtonGroup>
                    <Button appearance="primary" isDisabled={busy} onClick={handleSaveMeta}>
                      Save ECO Metadata
                    </Button>
                    {eco.status === 'DRAFT' && (
                      <Button
                        appearance="default"
                        isDisabled={busy}
                        onClick={() => runAction('submitForReview', {}, 'Submitted ECO for review.')}
                      >
                        Submit for Review
                      </Button>
                    )}
                  </ButtonGroup>
                )}

                <SectionMessage appearance="information" title="BOM Cost Summary">
                  <Text>
                    Baseline: <Strong>{formatMoney(diff.baselineTotalCost)}</Strong> ({diff.baselineCount} parts) |
                    Proposed: <Strong>{formatMoney(diff.proposedTotalCost)}</Strong> ({diff.proposedCount} parts) |
                    Delta:{' '}
                    <Strong>
                      {diff.costDelta >= 0 ? '+' : ''}
                      {formatMoney(diff.costDelta)} ({diff.costDeltaPct >= 0 ? '+' : ''}
                      {diff.costDeltaPct}%)
                    </Strong>
                  </Text>
                </SectionMessage>
              </Stack>
            </Box>
          </TabPanel>

          {/* TAB 2: BOM Editor */}
          <TabPanel>
            <Box paddingBlockStart="space.200">
              <Stack space="space.200">
                <DynamicTable
                  head={bomHead}
                  rows={bomRows}
                  emptyView={<Text>No parts in Proposed BOM yet. Add a part below, import CSV, or click "Load Sample PCB ECO".</Text>}
                />

                {!isLocked && (
                  <Stack space="space.150">
                    <Heading as="h4">Add Part to Proposed BOM</Heading>
                    <Inline space="space.100">
                      <Textfield placeholder="MPN / SKU *" value={newMpn} onChange={(e) => setNewMpn(e.target.value)} />
                      <Textfield placeholder="Description" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
                      <Textfield placeholder="Manufacturer" value={newMfr} onChange={(e) => setNewMfr(e.target.value)} />
                    </Inline>
                    <Inline space="space.100">
                      <Textfield placeholder="Qty" value={newQty} onChange={(e) => setNewQty(e.target.value)} />
                      <Textfield placeholder="RefDes (e.g. U1, R4)" value={newRefDes} onChange={(e) => setNewRefDes(e.target.value)} />
                      <Textfield placeholder="Unit Cost ($)" value={newCost} onChange={(e) => setNewCost(e.target.value)} />
                      <Select
                        options={LIFECYCLE_OPTIONS}
                        value={LIFECYCLE_OPTIONS.find((o) => o.value === newLifecycle)}
                        onChange={(opt) => setNewLifecycle(opt.value)}
                      />
                      <Button appearance="primary" isDisabled={busy} onClick={handleAddPart}>
                        Add Part
                      </Button>
                    </Inline>

                    <Heading as="h4">Bulk CSV Import (KiCad / Altium / SolidWorks / Excel)</Heading>
                    <TextArea
                      value={csvText}
                      placeholder="MPN,Description,Manufacturer,Qty,Unit,RefDes,UnitCost,Lifecycle&#10;STM32F405RGT6,MCU,ST,1,pcs,U1,6.45,Active"
                      onChange={(e) => setCsvText(e.target.value)}
                    />
                    <Inline space="space.100" alignBlock="center">
                      <Select
                        options={[
                          { label: 'Import into Proposed BOM', value: 'proposed' },
                          { label: 'Import into Baseline BOM (for Diff)', value: 'baseline' },
                        ]}
                        value={
                          csvTarget === 'proposed'
                            ? { label: 'Import into Proposed BOM', value: 'proposed' }
                            : { label: 'Import into Baseline BOM (for Diff)', value: 'baseline' }
                        }
                        onChange={(opt) => setCsvTarget(opt.value)}
                      />
                      <Button appearance="default" isDisabled={busy || !csvText.trim()} onClick={handleImportCsv}>
                        Parse &amp; Import CSV
                      </Button>
                    </Inline>
                  </Stack>
                )}
              </Stack>
            </Box>
          </TabPanel>

          {/* TAB 3: Diff & Risk */}
          <TabPanel>
            <Box paddingBlockStart="space.200">
              <Stack space="space.200">
                {diff.riskFlags?.length > 0 && (
                  <SectionMessage appearance="warning" title={`Lifecycle Risk Flags (${diff.riskFlags.length})`}>
                    {diff.riskFlags.map((flag) => (
                      <Text key={flag.mpn}>
                        [{flag.severity}] {flag.message}
                      </Text>
                    ))}
                  </SectionMessage>
                )}

                <DynamicTable
                  head={diffHead}
                  rows={diffRows}
                  emptyView={<Text>No differences detected between Baseline ({eco.baselineRevision}) and Proposed ({eco.revision}) BOM.</Text>}
                />
              </Stack>
            </Box>
          </TabPanel>

          {/* TAB 4: Sign-Offs & Audit Pack */}
          <TabPanel>
            <Box paddingBlockStart="space.200">
              <Stack space="space.200">
                {!isLocked && (
                  <Box>
                    <Label labelFor="sign-note">Sign-off Comment (applied to your next Approve/Reject click)</Label>
                    <Textfield
                      id="sign-note"
                      value={signNote}
                      placeholder="e.g. Verified thermal margin & EMC bench test pass"
                      onChange={(e) => setSignNote(e.target.value)}
                    />
                  </Box>
                )}

                <DynamicTable head={signHead} rows={signRows} />

                {!isLocked && !eco.lockCheck?.valid && (
                  <SectionMessage appearance="warning" title="ECN Lock Gate — Blockers Remaining">
                    {(eco.lockCheck?.blockers || []).map((b, idx) => (
                      <Text key={idx}>- {b}</Text>
                    ))}
                  </SectionMessage>
                )}

                {!isLocked && (
                  <Button
                    appearance="primary"
                    isDisabled={busy || !eco.lockCheck?.valid}
                    onClick={() => runAction('lockEcn', {}, 'ECN approved and cryptographically locked (SHA-256).')}
                  >
                    Approve &amp; Lock ECN (SHA-256 Immutable)
                  </Button>
                )}

                <Heading as="h4">Audit Pack — ECN Release Summary (Markdown)</Heading>
                <CodeBlock text={eco.exports?.ecnMarkdown || ''} language="markdown" />

                <Heading as="h4">Proposed BOM Export (CSV)</Heading>
                <CodeBlock text={eco.exports?.bomCsv || ''} language="text" />
              </Stack>
            </Box>
          </TabPanel>
        </Tabs>
      </Stack>
    </Box>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <IssuePanelApp />
  </React.StrictMode>
);
