import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Breadcrumb,
  BreadcrumbItem,
  DataTable,
  Table,
  TableHead,
  TableRow,
  TableHeader,
  TableBody,
  TableCell,
  TableToolbar,
  TableToolbarContent,
  TableToolbarSearch,
  TableContainer,
  Button,
  Tag,
  Tile,
  Grid,
  Column,
  InlineLoading,
  InlineNotification,
  Dropdown,
  Modal,
  TextArea,
  CodeSnippet,
} from '@carbon/react';
import {
  Logout,
  Renew,
  Play,
  CheckmarkFilled,
  CloseFilled,
  WarningAlt,
  TrashCan,
  View,
  SkipForwardFilled,
  Settings,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { dlqSDK } from '../lib/sdk';
import type { DLQItem, DLQItemDetail, DLQStats } from '../sdk/index';

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const STATUS_TAG: Record<string, 'green' | 'red' | 'blue' | 'cyan' | 'gray' | 'magenta' | 'warm-gray' | 'purple' | 'high-contrast'> = {
  pending: 'gray',
  retrying: 'blue',
  succeeded: 'green',
  failed_permanent: 'red',
  poison_pill: 'high-contrast',
  manually_resolved: 'cyan',
  purged: 'warm-gray',
};

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  retrying: 'Retrying',
  succeeded: 'Succeeded',
  failed_permanent: 'Failed (Permanent)',
  poison_pill: 'Poison Pill',
  manually_resolved: 'Resolved',
  purged: 'Purged',
};

const TYPE_TAG: Record<string, 'blue' | 'cyan' | 'green' | 'magenta' | 'purple' | 'red' | 'teal' | 'warm-gray' | 'gray'> = {
  email_send: 'blue',
  ai_analysis: 'purple',
  document_generation: 'cyan',
  sync_import: 'teal',
  webhook_delivery: 'magenta',
  cron_job: 'gray',
  notification: 'green',
  signing: 'red',
  anomaly_detection: 'warm-gray',
  custom: 'gray',
};

const TABLE_HEADERS = [
  { key: 'created_at', header: 'Time' },
  { key: 'operation_type', header: 'Type' },
  { key: 'function_name', header: 'Function' },
  { key: 'error_message', header: 'Error' },
  { key: 'retry_count', header: 'Retries' },
  { key: 'next_retry_at', header: 'Next Retry' },
  { key: 'status', header: 'Status' },
  { key: 'actions', header: '' },
];

function formatTime(iso: string | null): string {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  } catch { return iso; }
}

function truncate(str: string, max = 60): string {
  if (!str) return '-';
  return str.length > max ? str.slice(0, max) + '...' : str;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function DLQDashboardPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [items, setItems] = useState<DLQItem[]>([]);
  const [stats, setStats] = useState<DLQStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');

  // Detail modal
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<DLQItemDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Replay modal
  const [replayOpen, setReplayOpen] = useState(false);
  const [replayId, setReplayId] = useState('');
  const [replayBody, setReplayBody] = useState('');
  const [replayLoading, setReplayLoading] = useState(false);
  const [replayResult, setReplayResult] = useState<{ success: boolean; error?: string } | null>(null);

  // Resolve modal
  const [resolveOpen, setResolveOpen] = useState(false);
  const [resolveId, setResolveId] = useState('');
  const [resolveType, setResolveType] = useState('manual_skip');
  const [resolveNotes, setResolveNotes] = useState('');
  const [resolveLoading, setResolveLoading] = useState(false);

  // Purge modal
  const [purgeOpen, setPurgeOpen] = useState(false);
  const [purgeDays, setPurgeDays] = useState(30);
  const [purgeLoading, setPurgeLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const filters: Record<string, unknown> = { limit: 200 };
      if (statusFilter) filters.status = statusFilter;
      if (typeFilter) filters.operationType = typeFilter;

      const [listRes, statsRes] = await Promise.all([
        dlqSDK.list(filters as Parameters<typeof dlqSDK.list>[0]),
        dlqSDK.getStats(),
      ]);
      setItems(listRes.items);
      setStats(statsRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load DLQ data');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter]);

  useEffect(() => { load(); }, [load]);

  if (!user) return null;

  const handleSignOut = async () => { await signOut(); navigate('/'); };

  const openDetail = async (dlqId: string) => {
    setDetailLoading(true);
    setDetailOpen(true);
    try {
      const detail = await dlqSDK.get(dlqId);
      setDetailItem(detail);
    } catch { setDetailItem(null); }
    finally { setDetailLoading(false); }
  };

  const openReplay = (item: DLQItem) => {
    setReplayId(item.id);
    setReplayBody(JSON.stringify(item.request_body, null, 2));
    setReplayResult(null);
    setReplayOpen(true);
  };

  const doReplay = async () => {
    setReplayLoading(true);
    try {
      let modifiedBody: Record<string, unknown> | undefined;
      try { modifiedBody = JSON.parse(replayBody); } catch { /* use original */ }
      const res = await dlqSDK.replay(replayId, modifiedBody);
      setReplayResult(res);
      if (res.success) { setReplayOpen(false); load(); }
    } catch (err) {
      setReplayResult({ success: false, error: err instanceof Error ? err.message : 'Replay failed' });
    } finally { setReplayLoading(false); }
  };

  const openResolve = (dlqId: string) => {
    setResolveId(dlqId);
    setResolveNotes('');
    setResolveType('manual_skip');
    setResolveOpen(true);
  };

  const doResolve = async () => {
    setResolveLoading(true);
    try {
      await dlqSDK.resolve(resolveId, resolveType, resolveNotes);
      setResolveOpen(false);
      load();
    } catch { /* silent */ }
    finally { setResolveLoading(false); }
  };

  const doPurge = async () => {
    setPurgeLoading(true);
    try {
      await dlqSDK.purge(purgeDays);
      setPurgeOpen(false);
      load();
    } catch { /* silent */ }
    finally { setPurgeLoading(false); }
  };

  // Filter items by search
  const filtered = items.filter((item) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      item.function_name.toLowerCase().includes(term) ||
      item.error_message.toLowerCase().includes(term) ||
      item.operation_type.toLowerCase().includes(term) ||
      item.id.toLowerCase().includes(term)
    );
  });

  const rows = filtered.map((item) => ({
    id: item.id,
    created_at: formatTime(item.created_at),
    operation_type: item.operation_type,
    function_name: item.function_name,
    error_message: truncate(item.error_message),
    retry_count: `${item.retry_count}/${item.max_retries}`,
    next_retry_at: formatTime(item.next_retry_at),
    status: item.status,
    actions: item,
  }));

  const statusOptions = [
    { id: '', text: 'All Statuses' },
    { id: 'pending', text: 'Pending' },
    { id: 'retrying', text: 'Retrying' },
    { id: 'succeeded', text: 'Succeeded' },
    { id: 'failed_permanent', text: 'Failed Permanent' },
    { id: 'poison_pill', text: 'Poison Pill' },
    { id: 'manually_resolved', text: 'Resolved' },
  ];

  const typeOptions = [
    { id: '', text: 'All Types' },
    { id: 'email_send', text: 'Email Send' },
    { id: 'ai_analysis', text: 'AI Analysis' },
    { id: 'document_generation', text: 'Document Generation' },
    { id: 'sync_import', text: 'Sync Import' },
    { id: 'webhook_delivery', text: 'Webhook Delivery' },
    { id: 'cron_job', text: 'Cron Job' },
    { id: 'notification', text: 'Notification' },
    { id: 'signing', text: 'Signing' },
    { id: 'anomaly_detection', text: 'Anomaly Detection' },
    { id: 'custom', text: 'Custom' },
  ];

  return (
    <Theme theme="white">
      <Header aria-label="Certus Terminal">
        <HeaderName href="/dashboard" prefix="Certus">Terminal</HeaderName>
        <HeaderGlobalBar>
          <span className="shell-header-user">
            <Tag size="sm" type="gray">{user.role}</Tag>
            {user.email}
          </span>
          <HeaderGlobalAction aria-label="Sign Out" onClick={handleSignOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div className="shell-content" style={{ paddingTop: '4rem' }}>
        <Breadcrumb noTrailingSlash style={{ marginBottom: '1rem' }}>
          <BreadcrumbItem><Link to="/dashboard">Dashboard</Link></BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Dead Letter Queue</BreadcrumbItem>
        </Breadcrumb>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 600 }}>Dead Letter Queue</h2>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button kind="ghost" size="sm" renderIcon={Settings} onClick={() => navigate('/admin/dlq/config')}>Config</Button>
            <Button kind="danger--ghost" size="sm" renderIcon={TrashCan} onClick={() => setPurgeOpen(true)}>Purge</Button>
            <Button kind="ghost" size="sm" renderIcon={Renew} onClick={load}>Refresh</Button>
          </div>
        </div>

        {error && (
          <InlineNotification kind="error" title="Error" subtitle={error} lowContrast style={{ marginBottom: '1rem' }} />
        )}

        {/* Stats Row */}
        {stats && (
          <Grid narrow style={{ marginBottom: '1.5rem' }}>
            <Column sm={4} md={2} lg={3}>
              <Tile style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', fontWeight: 700, color: '#f1c21b' }}>{stats.pending}</div>
                <div style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>Pending</div>
              </Tile>
            </Column>
            <Column sm={4} md={2} lg={3}>
              <Tile style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', fontWeight: 700, color: '#0f62fe' }}>{stats.retrying}</div>
                <div style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>Retrying</div>
              </Tile>
            </Column>
            <Column sm={4} md={2} lg={3}>
              <Tile style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', fontWeight: 700, color: '#198038' }}>{stats.succeeded24h}</div>
                <div style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>Succeeded (24h)</div>
              </Tile>
            </Column>
            <Column sm={4} md={2} lg={3}>
              <Tile style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', fontWeight: 700, color: '#da1e28' }}>{stats.failedPermanent}</div>
                <div style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>Failed Permanent</div>
              </Tile>
            </Column>
            <Column sm={4} md={2} lg={2}>
              <Tile style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', fontWeight: 700, color: '#6929c4' }}>{stats.poisonPills}</div>
                <div style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>Poison Pills</div>
              </Tile>
            </Column>
            <Column sm={4} md={2} lg={2}>
              <Tile style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '1rem', fontWeight: 600, color: '#6f6f6f', marginTop: '0.5rem' }}>
                  Avg retries: {stats.avgRetryCount}
                </div>
                <div style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>
                  {stats.oldestPending ? `Oldest: ${formatTime(stats.oldestPending)}` : 'Queue clear'}
                </div>
              </Tile>
            </Column>
          </Grid>
        )}

        {/* Filters */}
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
          <Dropdown
            id="status-filter"
            titleText=""
            label="Status"
            items={statusOptions}
            selectedItem={statusOptions.find(o => o.id === statusFilter) || statusOptions[0]}
            onChange={({ selectedItem }: { selectedItem: { id: string } }) => setStatusFilter(selectedItem?.id || '')}
            size="sm"
            style={{ minWidth: '180px' }}
          />
          <Dropdown
            id="type-filter"
            titleText=""
            label="Type"
            items={typeOptions}
            selectedItem={typeOptions.find(o => o.id === typeFilter) || typeOptions[0]}
            onChange={({ selectedItem }: { selectedItem: { id: string } }) => setTypeFilter(selectedItem?.id || '')}
            size="sm"
            style={{ minWidth: '180px' }}
          />
        </div>

        {loading ? (
          <InlineLoading description="Loading DLQ..." />
        ) : (
          <DataTable rows={rows} headers={TABLE_HEADERS} isSortable>
            {({
              rows: tableRows,
              headers,
              getHeaderProps,
              getRowProps,
              getTableProps,
              getTableContainerProps,
              onInputChange,
            }: {
              rows: Array<{ id: string; cells: Array<{ id: string; value: unknown; info: { header: string } }> }>;
              headers: Array<{ key: string; header: string }>;
              getHeaderProps: (opts: { header: { key: string; header: string } }) => Record<string, unknown>;
              getRowProps: (opts: { row: { id: string } }) => Record<string, unknown>;
              getTableProps: () => Record<string, unknown>;
              getTableContainerProps: () => Record<string, unknown>;
              onInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
            }) => (
              <TableContainer {...getTableContainerProps()}>
                <TableToolbar>
                  <TableToolbarContent>
                    <TableToolbarSearch
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => { onInputChange(e); setSearchTerm(e.target.value); }}
                      placeholder="Search by function, error, type..."
                    />
                  </TableToolbarContent>
                </TableToolbar>
                <Table {...getTableProps()} size="lg">
                  <TableHead>
                    <TableRow>
                      {headers.map((header) => (
                        <TableHeader key={header.key} {...getHeaderProps({ header })}>
                          {header.header}
                        </TableHeader>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {tableRows.map((row) => {
                      const rawItem = filtered.find(i => i.id === row.id);
                      return (
                        <TableRow key={row.id} {...getRowProps({ row })}>
                          {row.cells.map((cell) => {
                            if (cell.info.header === 'status') {
                              const st = cell.value as string;
                              return (
                                <TableCell key={cell.id}>
                                  <Tag type={STATUS_TAG[st] || 'gray'} size="sm">
                                    {STATUS_LABEL[st] || st}
                                  </Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'operation_type') {
                              const ot = cell.value as string;
                              return (
                                <TableCell key={cell.id}>
                                  <Tag type={TYPE_TAG[ot] || 'gray'} size="sm">
                                    {ot.replace(/_/g, ' ')}
                                  </Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'actions' && rawItem) {
                              const canAct = !['succeeded', 'manually_resolved', 'purged'].includes(rawItem.status);
                              return (
                                <TableCell key={cell.id}>
                                  <div style={{ display: 'flex', gap: '0.25rem' }}>
                                    <Button kind="ghost" size="sm" hasIconOnly renderIcon={View} iconDescription="View" onClick={() => openDetail(rawItem.id)} />
                                    {canAct && (
                                      <>
                                        <Button kind="ghost" size="sm" hasIconOnly renderIcon={Play} iconDescription="Replay" onClick={() => openReplay(rawItem)} />
                                        <Button kind="ghost" size="sm" hasIconOnly renderIcon={SkipForwardFilled} iconDescription="Resolve" onClick={() => openResolve(rawItem.id)} />
                                      </>
                                    )}
                                  </div>
                                </TableCell>
                              );
                            }
                            return <TableCell key={cell.id}>{cell.value as string}</TableCell>;
                          })}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </DataTable>
        )}

        {/* Detail Modal */}
        <Modal
          open={detailOpen}
          onRequestClose={() => setDetailOpen(false)}
          modalHeading="DLQ Item Detail"
          passiveModal
          size="lg"
        >
          {detailLoading ? (
            <InlineLoading description="Loading..." />
          ) : detailItem ? (
            <div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                <div><strong>ID:</strong> {detailItem.item.id}</div>
                <div><strong>Status:</strong> <Tag type={STATUS_TAG[detailItem.item.status] || 'gray'} size="sm">{STATUS_LABEL[detailItem.item.status] || detailItem.item.status}</Tag></div>
                <div><strong>Type:</strong> {detailItem.item.operation_type.replace(/_/g, ' ')}</div>
                <div><strong>Function:</strong> {detailItem.item.function_name}</div>
                <div><strong>Retries:</strong> {detailItem.item.retry_count}/{detailItem.item.max_retries}</div>
                <div><strong>HTTP Status:</strong> {detailItem.item.http_status || '-'}</div>
                <div><strong>First Failed:</strong> {formatTime(detailItem.item.first_failed_at)}</div>
                <div><strong>Last Failed:</strong> {formatTime(detailItem.item.last_failed_at)}</div>
                <div><strong>Next Retry:</strong> {formatTime(detailItem.item.next_retry_at)}</div>
                <div><strong>Created:</strong> {formatTime(detailItem.item.created_at)}</div>
                {detailItem.item.company_id && <div><strong>Company:</strong> {detailItem.item.company_id}</div>}
                {detailItem.item.case_id && <div><strong>Case:</strong> {detailItem.item.case_id}</div>}
                {detailItem.item.is_poison_pill && <div style={{ gridColumn: '1/3' }}><Tag type="high-contrast" size="sm">POISON PILL</Tag> {detailItem.item.poison_pill_reason}</div>}
                {detailItem.item.resolved_at && (
                  <>
                    <div><strong>Resolved:</strong> {formatTime(detailItem.item.resolved_at)}</div>
                    <div><strong>Resolution:</strong> {detailItem.item.resolution_type}</div>
                    {detailItem.item.resolution_notes && <div style={{ gridColumn: '1/3' }}><strong>Notes:</strong> {detailItem.item.resolution_notes}</div>}
                  </>
                )}
              </div>

              <h4 style={{ marginBottom: '0.5rem', marginTop: '1rem' }}>Error Message</h4>
              <CodeSnippet type="multi" feedback="Copied">
                {detailItem.item.error_message}
              </CodeSnippet>

              {detailItem.item.error_stack && (
                <>
                  <h4 style={{ marginBottom: '0.5rem', marginTop: '1rem' }}>Stack Trace</h4>
                  <CodeSnippet type="multi" feedback="Copied">
                    {detailItem.item.error_stack}
                  </CodeSnippet>
                </>
              )}

              <h4 style={{ marginBottom: '0.5rem', marginTop: '1rem' }}>Request Body</h4>
              <CodeSnippet type="multi" feedback="Copied">
                {JSON.stringify(detailItem.item.request_body, null, 2)}
              </CodeSnippet>

              {detailItem.config && (
                <>
                  <h4 style={{ marginBottom: '0.5rem', marginTop: '1rem' }}>Config</h4>
                  <div style={{ fontSize: '0.875rem', color: '#525252' }}>
                    Max Retries: {detailItem.config.max_retries} | Backoff: {detailItem.config.initial_backoff_seconds}s x{detailItem.config.backoff_multiplier} (max {detailItem.config.max_backoff_seconds}s) | Poison threshold: {detailItem.config.poison_pill_threshold}
                  </div>
                </>
              )}

              {!['succeeded', 'manually_resolved', 'purged'].includes(detailItem.item.status) && (
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.5rem' }}>
                  <Button kind="primary" size="sm" renderIcon={Play} onClick={() => { setDetailOpen(false); openReplay(detailItem.item); }}>Replay</Button>
                  <Button kind="secondary" size="sm" renderIcon={SkipForwardFilled} onClick={() => { setDetailOpen(false); openResolve(detailItem.item.id); }}>Resolve</Button>
                </div>
              )}
            </div>
          ) : (
            <p>Item not found</p>
          )}
        </Modal>

        {/* Replay Modal */}
        <Modal
          open={replayOpen}
          onRequestClose={() => setReplayOpen(false)}
          modalHeading="Replay DLQ Item"
          primaryButtonText={replayLoading ? 'Replaying...' : 'Replay'}
          secondaryButtonText="Cancel"
          onRequestSubmit={doReplay}
          primaryButtonDisabled={replayLoading}
          size="lg"
        >
          <p style={{ marginBottom: '1rem' }}>
            Replay this failed operation. You may edit the request body below before replaying.
          </p>
          <TextArea
            id="replay-body"
            labelText="Request Body (JSON)"
            value={replayBody}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setReplayBody(e.target.value)}
            rows={12}
            style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: '0.8125rem' }}
          />
          {replayResult && !replayResult.success && (
            <InlineNotification kind="error" title="Replay Failed" subtitle={replayResult.error || 'Unknown error'} lowContrast style={{ marginTop: '1rem' }} />
          )}
        </Modal>

        {/* Resolve Modal */}
        <Modal
          open={resolveOpen}
          onRequestClose={() => setResolveOpen(false)}
          modalHeading="Resolve DLQ Item"
          primaryButtonText={resolveLoading ? 'Resolving...' : 'Resolve'}
          secondaryButtonText="Cancel"
          onRequestSubmit={doResolve}
          primaryButtonDisabled={resolveLoading || !resolveNotes.trim()}
        >
          <Dropdown
            id="resolve-type"
            titleText="Resolution Type"
            items={[
              { id: 'manual_skip', text: 'Skip (ignore this failure)' },
              { id: 'manual_fix', text: 'Fixed (issue resolved externally)' },
            ]}
            selectedItem={{ id: resolveType, text: resolveType === 'manual_skip' ? 'Skip (ignore this failure)' : 'Fixed (issue resolved externally)' }}
            onChange={({ selectedItem }: { selectedItem: { id: string } }) => setResolveType(selectedItem?.id || 'manual_skip')}
          />
          <TextArea
            id="resolve-notes"
            labelText="Resolution Notes (required)"
            value={resolveNotes}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setResolveNotes(e.target.value)}
            rows={4}
            placeholder="Explain why this item is being resolved without replay..."
            style={{ marginTop: '1rem' }}
          />
        </Modal>

        {/* Purge Modal */}
        <Modal
          open={purgeOpen}
          onRequestClose={() => setPurgeOpen(false)}
          modalHeading="Purge Resolved DLQ Items"
          primaryButtonText={purgeLoading ? 'Purging...' : 'Purge'}
          secondaryButtonText="Cancel"
          onRequestSubmit={doPurge}
          primaryButtonDisabled={purgeLoading}
          danger
        >
          <p style={{ marginBottom: '1rem' }}>
            This will mark all resolved, succeeded, and permanently failed items older than {purgeDays} days as purged.
          </p>
          <Dropdown
            id="purge-days"
            titleText="Older than"
            items={[
              { id: 7, text: '7 days' },
              { id: 14, text: '14 days' },
              { id: 30, text: '30 days' },
              { id: 60, text: '60 days' },
              { id: 90, text: '90 days' },
            ]}
            selectedItem={{ id: purgeDays, text: `${purgeDays} days` }}
            onChange={({ selectedItem }: { selectedItem: { id: number } }) => setPurgeDays(selectedItem?.id || 30)}
          />
        </Modal>
      </div>
    </Theme>
  );
}
