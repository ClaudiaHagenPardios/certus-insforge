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
  ProgressBar,
  InlineLoading,
  InlineNotification,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  Dropdown,
} from '@carbon/react';
import {
  Logout,
  Add,
  Renew,
  CheckmarkFilled,
  ErrorFilled,
  WarningAlt,
  InProgress,
  DataBase,
  View,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { syncSDK } from '../lib/sdk';
import type { SyncJob, SyncConnection, SyncConnector } from '../sdk/index';

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const STATUS_TAG: Record<string, 'green' | 'red' | 'blue' | 'cyan' | 'gray' | 'magenta' | 'warm-gray' | 'purple'> = {
  pending: 'gray',
  validating: 'cyan',
  importing: 'blue',
  completing: 'blue',
  completed: 'green',
  failed: 'red',
  cancelled: 'warm-gray',
  rolled_back: 'magenta',
};

const JOB_HEADERS = [
  { key: 'id', header: 'Job ID' },
  { key: 'target', header: 'Target' },
  { key: 'type', header: 'Type' },
  { key: 'status', header: 'Status' },
  { key: 'progress', header: 'Progress' },
  { key: 'rows', header: 'Rows' },
  { key: 'errors', header: 'Errors' },
  { key: 'duration', header: 'Duration' },
  { key: 'created', header: 'Created' },
  { key: 'actions', header: '' },
];

function formatDuration(ms: number | null): string {
  if (!ms) return '-';
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`;
}

function formatDate(iso: string | null): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function SyncDashboardPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [jobs, setJobs] = useState<SyncJob[]>([]);
  const [connectors, setConnectors] = useState<SyncConnector[]>([]);
  const [totalJobs, setTotalJobs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const [jobsRes, connRes] = await Promise.all([
        syncSDK.listJobs(undefined, { status: statusFilter || undefined, limit: 50 }),
        syncSDK.listConnectors(),
      ]);
      setJobs(jobsRes.jobs || []);
      setTotalJobs(jobsRes.total || 0);
      setConnectors(connRes.connectors || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sync data');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    if (user) loadData();
  }, [user, loadData]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const activeJobs = jobs.filter((j) => ['pending', 'validating', 'importing'].includes(j.status));
  const recentJobs = jobs.filter((j) => !['pending', 'validating', 'importing'].includes(j.status));

  const filteredJobs = search
    ? jobs.filter((j) =>
        j.id.toLowerCase().includes(search.toLowerCase()) ||
        j.targetEntity.toLowerCase().includes(search.toLowerCase()) ||
        j.jobType.toLowerCase().includes(search.toLowerCase()),
      )
    : jobs;

  const STATUS_FILTER_OPTIONS = [
    { id: '', label: 'All Statuses' },
    { id: 'pending', label: 'Pending' },
    { id: 'importing', label: 'Importing' },
    { id: 'completed', label: 'Completed' },
    { id: 'failed', label: 'Failed' },
    { id: 'rolled_back', label: 'Rolled Back' },
  ];

  const tableRows = filteredJobs.map((j) => ({
    id: j.id,
    target: j.targetEntity,
    type: j.jobType.replace('_', ' '),
    status: j.status,
    progress: j.progressPct,
    rows: `${j.successRows}/${j.totalRows}`,
    errors: j.errorRows,
    duration: formatDuration(j.durationMs),
    created: formatDate(j.createdAt),
  }));

  return (
    <Theme theme="g100">
      <Header aria-label="Terminal">
        <HeaderName prefix="Certus">Terminal</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Logout" onClick={handleSignOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ paddingTop: '3rem' }}>
        <div style={{ padding: '1rem 2rem' }}>
          <Breadcrumb>
            <BreadcrumbItem>
              <Link to="/dashboard" style={{ color: '#78a9ff' }}>Dashboard</Link>
            </BreadcrumbItem>
            <BreadcrumbItem isCurrentPage>Data Sync</BreadcrumbItem>
          </Breadcrumb>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '1rem 0' }}>
            <h2 style={{ margin: 0 }}>K-SYNC Data Synchronization</h2>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Button kind="ghost" size="sm" renderIcon={Renew} onClick={loadData}>
                Refresh
              </Button>
              <Button kind="primary" size="sm" renderIcon={Add} onClick={() => navigate('/admin/data-import')}>
                New Import
              </Button>
            </div>
          </div>

          {error && (
            <InlineNotification kind="error" title="Error" subtitle={error} onClose={() => setError('')} style={{ marginBottom: '1rem' }} />
          )}

          {/* Summary Tiles */}
          <Grid style={{ marginBottom: '1.5rem' }}>
            <Column lg={3} md={2} sm={2}>
              <Tile>
                <p style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>Total Jobs</p>
                <p style={{ fontSize: '2rem', fontWeight: 600 }}>{totalJobs}</p>
              </Tile>
            </Column>
            <Column lg={3} md={2} sm={2}>
              <Tile>
                <p style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>Active</p>
                <p style={{ fontSize: '2rem', fontWeight: 600, color: '#0f62fe' }}>{activeJobs.length}</p>
              </Tile>
            </Column>
            <Column lg={3} md={2} sm={2}>
              <Tile>
                <p style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>Completed</p>
                <p style={{ fontSize: '2rem', fontWeight: 600, color: '#42be65' }}>{jobs.filter((j) => j.status === 'completed').length}</p>
              </Tile>
            </Column>
            <Column lg={3} md={2} sm={2}>
              <Tile>
                <p style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>Failed</p>
                <p style={{ fontSize: '2rem', fontWeight: 600, color: '#da1e28' }}>{jobs.filter((j) => j.status === 'failed').length}</p>
              </Tile>
            </Column>
            <Column lg={4} md={4} sm={4}>
              <Tile>
                <p style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>Connectors Available</p>
                <p style={{ fontSize: '2rem', fontWeight: 600 }}>{connectors.length}</p>
              </Tile>
            </Column>
          </Grid>

          {/* Active Jobs */}
          {activeJobs.length > 0 && (
            <Tile style={{ marginBottom: '1.5rem' }}>
              <h4 style={{ marginBottom: '0.75rem' }}>Active Imports</h4>
              {activeJobs.map((j) => (
                <div key={j.id} style={{ padding: '0.5rem 0', borderBottom: '1px solid #393939' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <InlineLoading />
                      <span style={{ fontWeight: 600 }}>{j.targetEntity}</span>
                      <Tag type={STATUS_TAG[j.status] || 'gray'} size="sm">{j.status}</Tag>
                    </div>
                    <span style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>{j.id}</span>
                  </div>
                  <ProgressBar
                    label={`${j.progressPct}% (${j.successRows} of ${j.totalRows} rows)`}
                    value={j.progressPct}
                    size="small"
                  />
                </div>
              ))}
            </Tile>
          )}

          {/* All Jobs Table */}
          <Tile>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
              <h4 style={{ margin: 0 }}>All Jobs</h4>
              <Dropdown
                id="status-filter"
                titleText=""
                label="Filter"
                size="sm"
                items={STATUS_FILTER_OPTIONS}
                itemToString={(item: { label: string } | null) => item?.label || ''}
                onChange={({ selectedItem }: { selectedItem: { id: string } | null }) => {
                  setStatusFilter(selectedItem?.id || '');
                }}
                selectedItem={STATUS_FILTER_OPTIONS.find((s) => s.id === statusFilter)}
                style={{ width: '200px' }}
              />
            </div>

            {loading ? (
              <InlineLoading description="Loading jobs..." />
            ) : (
              <DataTable rows={tableRows} headers={JOB_HEADERS} isSortable>
                {({ rows, headers, getHeaderProps, getRowProps, getTableProps, onInputChange }: {
                  rows: Array<{ id: string; cells: Array<{ id: string; value: unknown; info: { header: string } }> }>;
                  headers: Array<{ key: string; header: string }>;
                  getHeaderProps: (opts: { header: { key: string; header: string } }) => Record<string, unknown>;
                  getRowProps: (opts: { row: { id: string } }) => Record<string, unknown>;
                  getTableProps: () => Record<string, unknown>;
                  onInputChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
                }) => (
                  <TableContainer>
                    <TableToolbar>
                      <TableToolbarContent>
                        <TableToolbarSearch onChange={onInputChange} persistent placeholder="Search jobs..." />
                      </TableToolbarContent>
                    </TableToolbar>
                    <Table {...getTableProps()} size="sm">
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
                        {rows.map((row) => {
                          const job = filteredJobs.find((j) => j.id === row.id);
                          return (
                            <TableRow key={row.id} {...getRowProps({ row })}>
                              {row.cells.map((cell) => (
                                <TableCell key={cell.id}>
                                  {cell.info.header === 'status' ? (
                                    <Tag type={STATUS_TAG[cell.value as string] || 'gray'} size="sm">
                                      {cell.value as string}
                                    </Tag>
                                  ) : cell.info.header === 'progress' ? (
                                    <ProgressBar
                                      value={cell.value as number}
                                      size="small"
                                      hideLabel
                                      status={job?.status === 'failed' ? 'error' : job?.status === 'completed' ? 'finished' : 'active'}
                                    />
                                  ) : cell.info.header === 'errors' ? (
                                    <span style={{ color: (cell.value as number) > 0 ? '#da1e28' : '#a8a8a8' }}>
                                      {cell.value as number}
                                    </span>
                                  ) : cell.info.header === 'actions' ? (
                                    <Button
                                      kind="ghost"
                                      size="sm"
                                      renderIcon={View}
                                      hasIconOnly
                                      iconDescription="View details"
                                      onClick={() => {
                                        // Could navigate to a detail page
                                      }}
                                    />
                                  ) : cell.info.header === 'id' ? (
                                    <span style={{ fontSize: '0.75rem', fontFamily: 'monospace' }}>
                                      {(cell.value as string).slice(0, 15)}...
                                    </span>
                                  ) : (
                                    cell.value as string
                                  )}
                                </TableCell>
                              ))}
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </DataTable>
            )}

            {!loading && filteredJobs.length === 0 && (
              <div style={{ textAlign: 'center', padding: '2rem', color: '#a8a8a8' }}>
                <DataBase size={48} style={{ marginBottom: '0.5rem', opacity: 0.5 }} />
                <p>No sync jobs found</p>
                <Button kind="primary" size="sm" onClick={() => navigate('/admin/data-import')} style={{ marginTop: '0.5rem' }}>
                  Start First Import
                </Button>
              </div>
            )}
          </Tile>
        </div>
      </div>
    </Theme>
  );
}
