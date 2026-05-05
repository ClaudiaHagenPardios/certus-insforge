import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  DataTable,
  Table,
  TableHead,
  TableRow,
  TableHeader,
  TableBody,
  TableCell,
  TableContainer,
  Button,
  Tag,
  Modal,
  TextArea,
  InlineLoading,
  Tile,
  Grid,
  Column,
  ToastNotification,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Renew,
  CheckmarkFilled,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { observabilitySDK } from '../lib/sdk';
import type {
  DetailedHealth,
  DetailedCheck,
  DashboardStats,
  ErrorEntry,
  ErrorListResponse,
} from '../sdk/index';

// ---------------------------------------------------------------------------
// Status helpers
// ---------------------------------------------------------------------------

const STATUS_CONFIG: Record<string, { color: string; tagType: 'green' | 'red' | 'warm-gray' | 'magenta' | 'gray'; label: string }> = {
  healthy: { color: '#24a148', tagType: 'green', label: 'Healthy' },
  degraded: { color: '#f1c21b', tagType: 'warm-gray', label: 'Degraded' },
  unhealthy: { color: '#da1e28', tagType: 'red', label: 'Unhealthy' },
  timeout: { color: '#a56eff', tagType: 'magenta', label: 'Timeout' },
  error: { color: '#da1e28', tagType: 'red', label: 'Error' },
  unknown: { color: '#8d8d8d', tagType: 'gray', label: 'Unknown' },
};

const DEFAULT_STATUS = { color: '#8d8d8d', tagType: 'gray' as const, label: 'Unknown' };

function StatusDot({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? DEFAULT_STATUS;
  return (
    <span
      style={{
        display: 'inline-block',
        width: 10,
        height: 10,
        borderRadius: '50%',
        backgroundColor: cfg.color,
        marginRight: '0.5rem',
      }}
    />
  );
}

function StatusTag({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] ?? DEFAULT_STATUS;
  return <Tag type={cfg.tagType} size="sm">{cfg.label}</Tag>;
}

function SeverityTag({ severity }: { severity: string }) {
  const map: Record<string, 'warm-gray' | 'red' | 'magenta' | 'high-contrast'> = {
    warning: 'warm-gray',
    error: 'red',
    critical: 'magenta',
    fatal: 'high-contrast',
  };
  return <Tag type={map[severity] || 'gray'} size="sm">{severity}</Tag>;
}

// Mini sparkline from history
function Sparkline({ history }: { history: Array<{ status: string; response_time_ms: number }> }) {
  if (!history || history.length === 0) return null;
  const max = Math.max(...history.map((h) => h.response_time_ms || 1), 1);
  const width = 80;
  const height = 20;
  const barWidth = Math.max(2, (width / history.length) - 1);

  return (
    <svg width={width} height={height} style={{ display: 'block', marginTop: '0.25rem' }}>
      {[...history].reverse().map((h, i) => {
        const barHeight = Math.max(2, (h.response_time_ms / max) * height);
        const cfg = STATUS_CONFIG[h.status] ?? DEFAULT_STATUS;
        return (
          <rect
            key={i}
            x={i * (barWidth + 1)}
            y={height - barHeight}
            width={barWidth}
            height={barHeight}
            fill={cfg.color}
            rx={1}
          />
        );
      })}
    </svg>
  );
}

function formatTime(iso: string | null): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  if (diffMs < 60000) return `${Math.floor(diffMs / 1000)}s ago`;
  if (diffMs < 3600000) return `${Math.floor(diffMs / 60000)}m ago`;
  if (diffMs < 86400000) return `${Math.floor(diffMs / 3600000)}h ago`;
  return d.toLocaleDateString();
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function SystemHealthPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [detailedHealth, setDetailedHealth] = useState<DetailedHealth | null>(null);
  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(null);
  const [recentErrors, setRecentErrors] = useState<ErrorListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string; subtitle: string } | null>(null);

  // Resolve modal
  const [resolveModal, setResolveModal] = useState<{ errorId: string; message: string } | null>(null);
  const [resolveNotes, setResolveNotes] = useState('');
  const [resolving, setResolving] = useState(false);

  const loadData = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const [health, stats, errors] = await Promise.all([
        observabilitySDK.getHealthDetailed().catch(() => null),
        observabilitySDK.getDashboardStats().catch(() => null),
        observabilitySDK.listErrors({ resolved: false, limit: 20 }).catch(() => null),
      ]);

      setDetailedHealth(health);
      setDashboardStats(stats);
      setRecentErrors(errors);
    } catch {
      // Graceful degradation
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleResolve = async () => {
    if (!resolveModal || !resolveNotes.trim()) return;
    setResolving(true);
    try {
      await observabilitySDK.resolveError(resolveModal.errorId, resolveNotes.trim());
      setToast({ kind: 'success', title: 'Error Resolved', subtitle: 'Error has been marked as resolved.' });
      setResolveModal(null);
      setResolveNotes('');
      loadData(true);
    } catch {
      setToast({ kind: 'error', title: 'Failed', subtitle: 'Could not resolve error.' });
    } finally {
      setResolving(false);
    }
  };

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const overallStatus = dashboardStats?.overallStatus || detailedHealth?.status || 'unknown';
  const overallCfg = STATUS_CONFIG[overallStatus] ?? DEFAULT_STATUS;

  // Group checks by category
  const categorizedChecks: Record<string, DetailedCheck[]> = {};
  if (detailedHealth?.checks) {
    for (const check of detailedHealth.checks) {
      const cat = check.category;
      if (!categorizedChecks[cat]) categorizedChecks[cat] = [];
      categorizedChecks[cat]!.push(check);
    }
  }

  const categoryOrder = ['infrastructure', 'database', 'storage', 'functions', 'cron', 'security', 'performance', 'custom'];
  const sortedCategories = Object.keys(categorizedChecks).sort(
    (a, b) => (categoryOrder.indexOf(a) === -1 ? 99 : categoryOrder.indexOf(a)) - (categoryOrder.indexOf(b) === -1 ? 99 : categoryOrder.indexOf(b)),
  );

  // Error table headers
  const errorHeaders = [
    { key: 'occurred_at', header: 'Time' },
    { key: 'severity', header: 'Severity' },
    { key: 'source', header: 'Source' },
    { key: 'error_message', header: 'Message' },
    { key: 'actions', header: '' },
  ];

  const errorRows = (recentErrors?.errors || []).map((e: ErrorEntry) => ({
    id: e.id,
    occurred_at: formatTime(e.occurred_at),
    severity: e.severity,
    source: e.source,
    error_message: e.error_message.length > 120 ? e.error_message.substring(0, 120) + '...' : e.error_message,
    _raw: e,
  }));

  return (
    <Theme theme="g100">
      <Header aria-label="Certus Terminal">
        <HeaderName href="/dashboard" prefix="Certus">
          Terminal
        </HeaderName>
        <HeaderGlobalBar>
          <span style={{ color: '#c6c6c6', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginRight: '1rem' }}>
            <Tag size="sm" type="gray">{user.role}</Tag>
            {user.email}
          </span>
          <HeaderGlobalAction aria-label="Sign Out" onClick={handleSignOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem 2rem', minHeight: '100vh', backgroundColor: '#161616' }}>
        {toast && (
          <ToastNotification
            kind={toast.kind}
            title={toast.title}
            subtitle={toast.subtitle}
            lowContrast
            onCloseButtonClick={() => setToast(null)}
            style={{ position: 'fixed', top: '1rem', right: '1rem', zIndex: 9999 }}
          />
        )}

        {/* Top bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <Button
              kind="ghost"
              size="sm"
              renderIcon={ArrowLeft}
              onClick={() => navigate('/dashboard')}
            >
              Dashboard
            </Button>
            <h2 style={{ color: '#f4f4f4', margin: 0, fontSize: '1.25rem' }}>System Health</h2>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.25rem 0.75rem',
                borderRadius: '1rem',
                backgroundColor: overallCfg.color + '22',
                border: `1px solid ${overallCfg.color}`,
                color: overallCfg.color,
                fontWeight: 600,
                fontSize: '0.875rem',
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: overallCfg.color }} />
              {overallCfg.label}
            </span>
          </div>
          <Button
            kind="ghost"
            size="sm"
            renderIcon={Renew}
            onClick={() => loadData(true)}
            disabled={refreshing}
          >
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </Button>
        </div>

        {loading ? (
          <InlineLoading description="Loading system health..." />
        ) : (
          <>
            {/* Quick Stats Row */}
            {dashboardStats && (
              <Grid narrow style={{ marginBottom: '1.5rem' }}>
                {[
                  { label: 'DB Tables', value: dashboardStats.database.tableCount },
                  { label: 'Active Sessions', value: dashboardStats.database.activeSessions },
                  { label: 'Cron Jobs', value: `${dashboardStats.cron.healthy} / ${dashboardStats.cron.total}`, warn: dashboardStats.cron.critical > 0 },
                  { label: 'Feature Flags', value: dashboardStats.featureFlags.active, warn: dashboardStats.featureFlags.killed > 0, extra: dashboardStats.featureFlags.killed > 0 ? `${dashboardStats.featureFlags.killed} killed` : undefined },
                  { label: 'Unresolved Errors', value: dashboardStats.errors.totalUnresolved, warn: dashboardStats.errors.totalUnresolved > 0 },
                  { label: 'Pending Approvals', value: dashboardStats.approvals.pending },
                  { label: 'Events (24h)', value: dashboardStats.events.last24h },
                  { label: 'Health Checks', value: dashboardStats.healthChecks.total },
                ].map((stat) => (
                  <Column key={stat.label} sm={4} md={2} lg={2}>
                    <Tile style={{ backgroundColor: '#262626', textAlign: 'center', padding: '0.75rem' }}>
                      <div style={{ color: stat.warn ? '#da1e28' : '#f4f4f4', fontSize: '1.5rem', fontWeight: 600 }}>
                        {stat.value}
                      </div>
                      <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>{stat.label}</div>
                      {stat.extra && <div style={{ color: '#da1e28', fontSize: '0.6875rem' }}>{stat.extra}</div>}
                    </Tile>
                  </Column>
                ))}
              </Grid>
            )}

            {/* Health Checks Grid by Category */}
            {sortedCategories.map((category) => (
              <div key={category} style={{ marginBottom: '1.5rem' }}>
                <h4 style={{ color: '#c6c6c6', fontSize: '0.875rem', fontWeight: 600, textTransform: 'capitalize', marginBottom: '0.5rem' }}>
                  {category}
                </h4>
                <Grid narrow>
                  {(categorizedChecks[category] ?? []).map((check) => (
                    <Column key={check.check_key} sm={4} md={4} lg={4}>
                      <Tile style={{ backgroundColor: '#262626', padding: '1rem', minHeight: '120px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center' }}>
                            <StatusDot status={check.current_status} />
                            <span style={{ color: '#f4f4f4', fontWeight: 600, fontSize: '0.875rem' }}>{check.name}</span>
                          </div>
                          <StatusTag status={check.current_status} />
                        </div>
                        {check.description && (
                          <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginBottom: '0.5rem' }}>
                            {check.description}
                          </div>
                        )}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div style={{ color: '#c6c6c6', fontSize: '0.8125rem' }}>
                            {check.current_value !== null && check.current_value !== undefined
                              ? String(check.current_value)
                              : '--'}
                            {check.response_time_ms !== null && (
                              <span style={{ color: '#6f6f6f', marginLeft: '0.5rem', fontSize: '0.75rem' }}>
                                {check.response_time_ms}ms
                              </span>
                            )}
                          </div>
                          <div style={{ color: '#6f6f6f', fontSize: '0.6875rem' }}>
                            {formatTime(check.last_checked)}
                          </div>
                        </div>
                        <Sparkline history={check.history} />
                        {check.trend !== 'unknown' && (
                          <div style={{ color: check.trend === 'degrading' ? '#da1e28' : check.trend === 'improving' ? '#24a148' : '#8d8d8d', fontSize: '0.6875rem', marginTop: '0.25rem' }}>
                            Trend: {check.trend}
                          </div>
                        )}
                        {check.error_message && (
                          <div style={{ color: '#fa4d56', fontSize: '0.6875rem', marginTop: '0.25rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {check.error_message}
                          </div>
                        )}
                      </Tile>
                    </Column>
                  ))}
                </Grid>
              </div>
            ))}

            {/* Recent Errors Section */}
            <div style={{ marginTop: '2rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
                <h3 style={{ color: '#f4f4f4', fontSize: '1rem', fontWeight: 600, margin: 0 }}>
                  Recent Unresolved Errors
                  {recentErrors && recentErrors.summary.unresolved > 0 && (
                    <Tag type="red" size="sm" style={{ marginLeft: '0.5rem' }}>
                      {recentErrors.summary.unresolved}
                    </Tag>
                  )}
                </h3>
                <Button
                  kind="ghost"
                  size="sm"
                  onClick={() => navigate('/admin/errors')}
                >
                  View All Errors
                </Button>
              </div>

              {errorRows.length === 0 ? (
                <Tile style={{ backgroundColor: '#262626', textAlign: 'center', padding: '2rem' }}>
                  <CheckmarkFilled size={32} style={{ color: '#24a148' }} />
                  <p style={{ color: '#c6c6c6', marginTop: '0.5rem' }}>No unresolved errors</p>
                </Tile>
              ) : (
                <DataTable rows={errorRows} headers={errorHeaders} isSortable>
                  {({ rows, headers, getTableProps, getHeaderProps, getRowProps }: any) => (
                    <TableContainer>
                      <Table {...getTableProps()} size="sm">
                        <TableHead>
                          <TableRow>
                            {headers.map((header: any) => (
                              <TableHeader key={header.key} {...getHeaderProps({ header })}>
                                {header.header}
                              </TableHeader>
                            ))}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {rows.map((row: any) => {
                            const rawError = errorRows.find((e) => e.id === row.id)?._raw;
                            return (
                              <TableRow key={row.id} {...getRowProps({ row })}>
                                {row.cells.map((cell: any) => {
                                  if (cell.info.header === 'severity') {
                                    return (
                                      <TableCell key={cell.id}>
                                        <SeverityTag severity={cell.value} />
                                      </TableCell>
                                    );
                                  }
                                  if (cell.info.header === 'actions') {
                                    return (
                                      <TableCell key={cell.id}>
                                        <Button
                                          kind="ghost"
                                          size="sm"
                                          onClick={() => setResolveModal({ errorId: row.id, message: rawError?.error_message || '' })}
                                        >
                                          Resolve
                                        </Button>
                                      </TableCell>
                                    );
                                  }
                                  return <TableCell key={cell.id}>{cell.value}</TableCell>;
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
            </div>
          </>
        )}

        {/* Resolve Modal */}
        <Modal
          open={!!resolveModal}
          onRequestClose={() => { setResolveModal(null); setResolveNotes(''); }}
          onRequestSubmit={handleResolve}
          modalHeading="Resolve Error"
          primaryButtonText={resolving ? 'Resolving...' : 'Resolve'}
          primaryButtonDisabled={!resolveNotes.trim() || resolving}
          secondaryButtonText="Cancel"
        >
          <p style={{ color: '#c6c6c6', fontSize: '0.875rem', marginBottom: '1rem' }}>
            {resolveModal?.message}
          </p>
          <TextArea
            id="resolve-notes"
            labelText="Resolution Notes"
            placeholder="Describe the resolution..."
            value={resolveNotes}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setResolveNotes(e.target.value)}
            rows={3}
          />
        </Modal>
      </div>
    </Theme>
  );
}
