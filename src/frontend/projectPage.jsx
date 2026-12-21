import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Badge,
  Box,
  Button,
  DynamicTable,
  Heading,
  Inline,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Strong,
  Text,
  Textfield,
  useProductContext,
} from '@forge/react';
import { invoke } from '@forge/bridge';

function statusAppearance(status) {
  if (status === 'APPROVED_LOCKED') return 'success';
  if (status === 'IN_REVIEW') return 'inprogress';
  return 'default';
}

const ProjectPageApp = () => {
  const context = useProductContext();
  const projectKey = context?.extension?.project?.key;

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [partSearch, setPartSearch] = useState('');

  const loadRegister = () => {
    if (!projectKey) return;
    setLoading(true);
    setError(null);
    invoke('getProjectRegister', { projectKey })
      .then((res) => {
        setData(res);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadRegister();
  }, [projectKey]);

  if (loading) {
    return (
      <Box padding="space.300">
        <Inline space="space.100" alignBlock="center">
          <Spinner size="medium" />
          <Text>Loading ECO &amp; BOM Project Register...</Text>
        </Inline>
      </Box>
    );
  }

  if (error) {
    return (
      <Box padding="space.300">
        <SectionMessage appearance="error" title="Could not load ECO Register">
          <Text>{error}</Text>
        </SectionMessage>
      </Box>
    );
  }

  const items = data?.items || [];
  const summary = data?.summary || {
    totalEcos: 0,
    openEcos: 0,
    lockedEcns: 0,
    totalCostDelta: 0,
    highRiskParts: 0,
  };

  const query = partSearch.trim().toUpperCase();
  const whereUsedMatches = query
    ? items.flatMap((eco) =>
        (eco.mpns || [])
          .filter((p) => p.mpn.includes(query) || (p.description || '').toUpperCase().includes(query))
          .map((p) => ({
            key: `${eco.issueKey}-${p.mpn}`,
            issueKey: eco.issueKey,
            ecoNumber: eco.ecoNumber,
            assemblySku: eco.assemblySku,
            revision: eco.revision,
            status: eco.status,
            mpn: p.mpn,
            qty: p.qty,
            lifecycle: p.lifecycle,
          }))
      )
    : [];

  const registerHead = {
    cells: [
      { key: 'eco', content: 'ECO / Issue' },
      { key: 'sku', content: 'Assembly / SKU' },
      { key: 'rev', content: 'Revision' },
      { key: 'status', content: 'Status' },
      { key: 'parts', content: 'Parts' },
      { key: 'delta', content: 'BOM Cost Delta' },
      { key: 'sign', content: 'Sign-Offs' },
      { key: 'hash', content: 'SHA-256 Lock' },
    ],
  };

  const registerRows = items.map((item) => ({
    key: item.issueKey,
    cells: [
      { key: 'eco', content: <Strong>{item.ecoNumber} ({item.issueKey})</Strong> },
      { key: 'sku', content: item.assemblySku },
      { key: 'rev', content: `${item.baselineRevision} -> ${item.revision}` },
      { key: 'status', content: <Lozenge appearance={statusAppearance(item.status)}>{item.status.replace('_', ' ')}</Lozenge> },
      { key: 'parts', content: String(item.partCount) },
      { key: 'delta', content: `${item.costDelta >= 0 ? '+' : ''}$${Number(item.costDelta).toFixed(2)}` },
      { key: 'sign', content: item.signOffProgress },
      { key: 'hash', content: item.sha256Short ? `${item.sha256Short}...` : 'Unlocked' },
    ],
  }));

  const whereUsedHead = {
    cells: [
      { key: 'mpn', content: 'MPN' },
      { key: 'eco', content: 'ECO / Issue' },
      { key: 'sku', content: 'Assembly / SKU' },
      { key: 'rev', content: 'Rev' },
      { key: 'qty', content: 'Qty' },
      { key: 'life', content: 'Lifecycle' },
    ],
  };

  const whereUsedRows = whereUsedMatches.map((m) => ({
    key: m.key,
    cells: [
      { key: 'mpn', content: <Strong>{m.mpn}</Strong> },
      { key: 'eco', content: `${m.ecoNumber} (${m.issueKey})` },
      { key: 'sku', content: m.assemblySku },
      { key: 'rev', content: m.revision },
      { key: 'qty', content: String(m.qty) },
      { key: 'life', content: <Lozenge appearance={m.lifecycle === 'Obsolete' ? 'removed' : m.lifecycle === 'NRND' ? 'moved' : 'success'}>{m.lifecycle}</Lozenge> },
    ],
  }));

  return (
    <Box padding="space.300">
      <Stack space="space.300">
        <Inline spread="space-between" alignBlock="center">
          <Heading as="h2">ECO &amp; BOM Register — Project {projectKey}</Heading>
          <Button appearance="subtle" onClick={loadRegister}>
            Refresh
          </Button>
        </Inline>

        <Inline space="space.200">
          <Badge appearance="primary">Total ECOs: {summary.totalEcos}</Badge>
          <Badge appearance="default">Open ECR/ECO: {summary.openEcos}</Badge>
          <Badge appearance="added">Locked ECNs: {summary.lockedEcns}</Badge>
          <Badge appearance={summary.highRiskParts > 0 ? 'removed' : 'default'}>
            Obsolescence Flags: {summary.highRiskParts}
          </Badge>
        </Inline>

        <DynamicTable
          head={registerHead}
          rows={registerRows}
          emptyView={
            <Text>
              No ECOs recorded in project {projectKey} yet. Open any Jira issue and click "ECO &amp; BOM Revision Control" to start.
            </Text>
          }
        />

        <Stack space="space.150">
          <Heading as="h3">Part Where-Used Lookup (Impact Analysis)</Heading>
          <Textfield
            value={partSearch}
            placeholder="Search by MPN or description (e.g. STM32F405 or Buck Converter)..."
            onChange={(e) => setPartSearch(e.target.value)}
          />
          {query && (
            <DynamicTable
              head={whereUsedHead}
              rows={whereUsedRows}
              emptyView={<Text>No assemblies in project {projectKey} reference "{partSearch}".</Text>}
            />
          )}
        </Stack>
      </Stack>
    </Box>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <ProjectPageApp />
  </React.StrictMode>
);
