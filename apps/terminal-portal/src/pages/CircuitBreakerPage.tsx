import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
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
  Modal,
  TextInput,
  NumberInput,
  TextArea,
  Dropdown,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  Toggle,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Renew,
  CheckmarkFilled,
  CloseFilled,
  WarningAlt,
  Power,
  Reset,
  Settings,
  Activity,
  EventSchedule,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { circuitBreakerSDK } from '../lib/sdk';
import type {
  CircuitBreakerDashboard,
  CircuitBreakerServiceStatus,
  CircuitBreakerEvent,
  CircuitBreakerConfigItem,
  CircuitBreakerConfigInput,
} from '../sdk/index';

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const STATE_TAG_TYPE: Record<string, 'green' | 'red' | 'warm-gray' | 'cyan'> = {
  closed: 'green',
  open: 'red',
  half_open: 'cyan',
};

const STATE_LABEL: Record<string, string> = {
  closed: 'CLOSED (Healthy)',
  open: 'OPEN (Service Down)',
  half_open: 'HALF_OPEN (Testing)',
};

const EVENT_TAG_TYPE: Record<string, 'green' | 'red' | 'blue' | 'cyan' | 'magenta' | 'purple' | 'gray' | 'warm-gray'> = {
  call_success: 'green',
  call_failure: 'red',
  state_opened: 'red',
  state_half_opened: 'cyan',
  state_closed: 'green',
  fallback_used: 'magenta',
  manual_reset: 'blue',
  manual_open: 'purple',
};

const EVENT_LABEL: Record<string, string> = {
  call_success: 'Success',
  call_failure: 'Failure',
  state_opened: 'Circuit Opened',
  state_half_opened: 'Half-Open',
  state_closed: 'Circuit Closed',
  fallback_used: 'Fallback Used',
  manual_reset: 'Manual Reset',
  manual_open: 'Manual Open',
};

const FALLBACK_TYPES = [
  { id: 'error', text: 'Error (Block)' },
  { id: 'cached', text: 'Cached (Old Data)' },
  { id: 'default_value', text: 'Default Value (Static)' },
  { id: 'skip', text: 'Skip (Proceed Without)' },
  { id: 'degrade', text: 'Degrade (Partial)' },
];

function formatTimestamp(ts: string | number | null): string {
  if (!ts) return '-';
  const d = typeof ts === 'number' ? new Date(ts) : new Date(ts);
  return d.toLocaleString();
}

function timeSince(ts: string | number | null): string {
  if (!ts) return '-';
  const d = typeof ts === 'number' ? ts : new Date(ts).getTime();
  const seconds = Math.floor((Date.now() - d) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function CircuitBreakerPage() {
  const navigate = useNavigate();
  const { logout, user } = useAuth();

  // Dashboard state
  const [loading, setLoading] = useState(true);
  const [dashboard, setDashboard] = useState<CircuitBreakerDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Events state
  const [events, setEvents] = useState<CircuitBreakerEvent[]>([]);
  const [eventsTotal, setEventsTotal] = useState(0);
  const [eventsFilter, setEventsFilter] = useState<string>('');
  const [eventsLoading, setEventsLoading] = useState(false);

  // Config state
  const [configs, setConfigs] = useState<CircuitBreakerConfigItem[]>([]);
  const [configsLoading, setConfigsLoading] = useState(false);

  // Reset modal
  const [resetModal, setResetModal] = useState(false);
  const [resetService, setResetService] = useState<CircuitBreakerServiceStatus | null>(null);
  const [resetReason, setResetReason] = useState('');

  // Force open modal
  const [forceOpenModal, setForceOpenModal] = useState(false);
  const [forceOpenService, setForceOpenService] = useState<CircuitBreakerServiceStatus | null>(null);
  const [forceOpenReason, setForceOpenReason] = useState('');

  // Config edit modal
  const [configEditModal, setConfigEditModal] = useState(false);
  const [editConfig, setEditConfig] = useState<CircuitBreakerConfigInput>({
    serviceKey: '',
    name: '',
  });

  /* ---------------------------------------------------------------- */
  /*  Data Loading                                                     */
  /* ---------------------------------------------------------------- */

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await circuitBreakerSDK.getDashboard();
      setDashboard(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadEvents = useCallback(async (serviceKey?: string) => {
    try {
      setEventsLoading(true);
      const data = await circuitBreakerSDK.getEvents(serviceKey || undefined, 100);
      setEvents(data.events);
      setEventsTotal(data.total);
    } catch {
      /* best-effort */
    } finally {
      setEventsLoading(false);
    }
  }, []);

  const loadConfigs = useCallback(async () => {
    try {
      setConfigsLoading(true);
      const data = await circuitBreakerSDK.listConfig();
      setConfigs(data.configs);
    } catch {
      /* best-effort */
    } finally {
      setConfigsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    loadEvents();
    loadConfigs();
  }, [loadDashboard, loadEvents, loadConfigs]);

  /* ---------------------------------------------------------------- */
  /*  Actions                                                          */
  /* ---------------------------------------------------------------- */

  const handleReset = async () => {
    if (!resetService || !resetReason.trim()) return;
    try {
      setActionLoading(resetService.serviceKey);
      await circuitBreakerSDK.resetCircuit(resetService.serviceKey, resetReason);
      setSuccess(`Circuit for ${resetService.name} has been reset to CLOSED.`);
      setResetModal(false);
      setResetReason('');
      setResetService(null);
      await loadDashboard();
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset circuit');
    } finally {
      setActionLoading(null);
    }
  };

  const handleForceOpen = async () => {
    if (!forceOpenService || !forceOpenReason.trim()) return;
    try {
      setActionLoading(forceOpenService.serviceKey);
      await circuitBreakerSDK.forceOpen(forceOpenService.serviceKey, forceOpenReason);
      setSuccess(`Circuit for ${forceOpenService.name} has been force-opened.`);
      setForceOpenModal(false);
      setForceOpenReason('');
      setForceOpenService(null);
      await loadDashboard();
      await loadEvents();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to force open circuit');
    } finally {
      setActionLoading(null);
    }
  };

  const handleSaveConfig = async () => {
    try {
      setActionLoading('config');
      await circuitBreakerSDK.saveConfig(editConfig);
      setSuccess(`Config for ${editConfig.name} saved.`);
      setConfigEditModal(false);
      await loadConfigs();
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save config');
    } finally {
      setActionLoading(null);
    }
  };

  const handleToggleConfig = async (id: string, isActive: boolean) => {
    try {
      setActionLoading(id);
      await circuitBreakerSDK.toggleConfig(id, isActive);
      await loadConfigs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle config');
    } finally {
      setActionLoading(null);
    }
  };

  /* ---------------------------------------------------------------- */
  /*  Render                                                           */
  /* ---------------------------------------------------------------- */

  const services = dashboard?.services || [];
  const summary = dashboard?.summary || { total: 0, closed: 0, open: 0, halfOpen: 0, hasIssues: false };

  const configHeaders = [
    { key: 'name', header: 'Service' },
    { key: 'failureThreshold', header: 'Failure Threshold' },
    { key: 'failureWindowSeconds', header: 'Window (s)' },
    { key: 'cooldownSeconds', header: 'Cooldown (s)' },
    { key: 'callTimeoutMs', header: 'Timeout (ms)' },
    { key: 'fallbackType', header: 'Fallback' },
    { key: 'isActive', header: 'Active' },
    { key: 'actions', header: '' },
  ];

  const configRows = configs.map(c => ({
    id: c.id,
    name: c.name,
    failureThreshold: String(c.failureThreshold),
    failureWindowSeconds: String(c.failureWindowSeconds),
    cooldownSeconds: String(c.cooldownSeconds),
    callTimeoutMs: String(c.callTimeoutMs),
    fallbackType: c.fallbackType,
    isActive: c.isActive ? 'Yes' : 'No',
    actions: '',
    _raw: c,
  }));

  const eventHeaders = [
    { key: 'createdAt', header: 'Time' },
    { key: 'serviceKey', header: 'Service' },
    { key: 'eventType', header: 'Event' },
    { key: 'fromTo', header: 'State Transition' },
    { key: 'failureCount', header: 'Failures' },
    { key: 'errorMessage', header: 'Error' },
  ];

  const filteredEvents = eventsFilter
    ? events.filter(e => e.serviceKey === eventsFilter)
    : events;

  const eventRows = filteredEvents.map(e => ({
    id: e.id,
    createdAt: formatTimestamp(e.createdAt),
    serviceKey: e.serviceKey,
    eventType: e.eventType,
    fromTo: e.fromState && e.toState ? `${e.fromState} -> ${e.toState}` : '-',
    failureCount: e.failureCount !== null ? String(e.failureCount) : '-',
    errorMessage: e.errorMessage || '-',
    _raw: e,
  }));

  return (
    <Theme theme="g100">
      <Header aria-label="Circuit Breakers">
        <HeaderName prefix="LAO">Circuit Breakers</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Refresh" onClick={() => { loadDashboard(); loadEvents(); loadConfigs(); }}>
            <Renew size={20} />
          </HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem' }}>
        <Breadcrumb>
          <BreadcrumbItem href="/dashboard">Dashboard</BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Circuit Breakers</BreadcrumbItem>
        </Breadcrumb>

        <div style={{ marginTop: '1rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <Button kind="ghost" size="sm" renderIcon={ArrowLeft} onClick={() => navigate('/dashboard')}>
            Back
          </Button>
          <h2 style={{ margin: 0 }}>Circuit Breaker Dashboard</h2>
        </div>

        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            onCloseButtonClick={() => setError(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}
        {success && (
          <InlineNotification
            kind="success"
            title="Success"
            subtitle={success}
            onCloseButtonClick={() => setSuccess(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {loading ? (
          <InlineLoading description="Loading circuit breakers..." />
        ) : (
          <Tabs>
            <TabList aria-label="Circuit Breaker Tabs">
              <Tab>
                Services
                {summary.open > 0 && (
                  <Tag type="red" size="sm" style={{ marginLeft: '0.5rem' }}>{summary.open} open</Tag>
                )}
              </Tab>
              <Tab>Config</Tab>
              <Tab>Event Log</Tab>
            </TabList>
            <TabPanels>
              {/* ============ TAB 1: Services ============ */}
              <TabPanel>
                {/* Summary tiles */}
                <Grid style={{ marginTop: '1rem', marginBottom: '1.5rem' }}>
                  <Column lg={4} md={4} sm={4}>
                    <Tile style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '2rem', fontWeight: 600, color: '#42be65' }}>{summary.closed}</div>
                      <div style={{ fontSize: '0.875rem', color: '#c6c6c6' }}>Closed (Healthy)</div>
                    </Tile>
                  </Column>
                  <Column lg={4} md={4} sm={4}>
                    <Tile style={{ textAlign: 'center', border: summary.open > 0 ? '2px solid #da1e28' : undefined }}>
                      <div style={{ fontSize: '2rem', fontWeight: 600, color: summary.open > 0 ? '#da1e28' : '#c6c6c6' }}>{summary.open}</div>
                      <div style={{ fontSize: '0.875rem', color: '#c6c6c6' }}>Open (Down)</div>
                    </Tile>
                  </Column>
                  <Column lg={4} md={4} sm={4}>
                    <Tile style={{ textAlign: 'center', border: summary.halfOpen > 0 ? '2px solid #f1c21b' : undefined }}>
                      <div style={{ fontSize: '2rem', fontWeight: 600, color: summary.halfOpen > 0 ? '#f1c21b' : '#c6c6c6' }}>{summary.halfOpen}</div>
                      <div style={{ fontSize: '0.875rem', color: '#c6c6c6' }}>Half-Open (Testing)</div>
                    </Tile>
                  </Column>
                  <Column lg={4} md={4} sm={4}>
                    <Tile style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: '2rem', fontWeight: 600, color: '#0f62fe' }}>{summary.total}</div>
                      <div style={{ fontSize: '0.875rem', color: '#c6c6c6' }}>Total Services</div>
                    </Tile>
                  </Column>
                </Grid>

                {/* Service cards */}
                <Grid>
                  {services.map(svc => (
                    <Column key={svc.serviceKey} lg={8} md={8} sm={4} style={{ marginBottom: '1rem' }}>
                      <Tile style={{
                        border: svc.state === 'open' ? '2px solid #da1e28' : svc.state === 'half_open' ? '2px solid #f1c21b' : '1px solid #525252',
                        position: 'relative',
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                          <div>
                            <h4 style={{ margin: 0 }}>{svc.name}</h4>
                            <span style={{ fontSize: '0.75rem', color: '#8d8d8d' }}>{svc.serviceKey}</span>
                          </div>
                          <Tag type={STATE_TAG_TYPE[svc.state] || 'gray'} size="sm">
                            {STATE_LABEL[svc.state] || svc.state}
                          </Tag>
                        </div>

                        {svc.description && (
                          <p style={{ fontSize: '0.8125rem', color: '#a8a8a8', margin: '0 0 0.75rem' }}>{svc.description}</p>
                        )}

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.8125rem', marginBottom: '0.75rem' }}>
                          <div>
                            <span style={{ color: '#8d8d8d' }}>Failures: </span>
                            <span style={{ color: svc.failureCount > 0 ? '#da1e28' : '#c6c6c6' }}>{svc.failureCount} / {svc.config.failureThreshold}</span>
                          </div>
                          <div>
                            <span style={{ color: '#8d8d8d' }}>Last failure: </span>
                            <span>{timeSince(svc.lastFailureAt)}</span>
                          </div>
                          <div>
                            <span style={{ color: '#8d8d8d' }}>Total calls: </span>
                            <span>{svc.stats.totalCalls}</span>
                          </div>
                          <div>
                            <span style={{ color: '#8d8d8d' }}>Total failures: </span>
                            <span>{svc.stats.totalFailures}</span>
                          </div>
                          <div>
                            <span style={{ color: '#8d8d8d' }}>Fallback: </span>
                            <span>{svc.config.fallbackType}</span>
                          </div>
                          <div>
                            <span style={{ color: '#8d8d8d' }}>Cooldown: </span>
                            <span>{svc.config.cooldownSeconds}s</span>
                          </div>
                        </div>

                        {svc.lastFailureError && svc.state !== 'closed' && (
                          <div style={{ fontSize: '0.75rem', color: '#da1e28', marginBottom: '0.75rem', wordBreak: 'break-all' }}>
                            Last error: {svc.lastFailureError}
                          </div>
                        )}

                        {svc.state === 'open' && svc.openedAt && (
                          <div style={{ fontSize: '0.75rem', color: '#f1c21b', marginBottom: '0.75rem' }}>
                            Opened {timeSince(svc.openedAt)} — Cooldown: {svc.config.cooldownSeconds}s
                          </div>
                        )}

                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          {svc.state !== 'closed' && (
                            <Button
                              kind="primary"
                              size="sm"
                              renderIcon={Reset}
                              disabled={actionLoading === svc.serviceKey}
                              onClick={() => { setResetService(svc); setResetReason(''); setResetModal(true); }}
                            >
                              Reset
                            </Button>
                          )}
                          {svc.state !== 'open' && (
                            <Button
                              kind="danger"
                              size="sm"
                              renderIcon={Power}
                              disabled={actionLoading === svc.serviceKey}
                              onClick={() => { setForceOpenService(svc); setForceOpenReason(''); setForceOpenModal(true); }}
                            >
                              Force Open
                            </Button>
                          )}
                          <Button
                            kind="ghost"
                            size="sm"
                            renderIcon={Activity}
                            onClick={() => { setEventsFilter(svc.serviceKey); loadEvents(svc.serviceKey); }}
                          >
                            Events
                          </Button>
                        </div>
                      </Tile>
                    </Column>
                  ))}
                </Grid>
              </TabPanel>

              {/* ============ TAB 2: Config ============ */}
              <TabPanel>
                <div style={{ marginTop: '1rem' }}>
                  <DataTable rows={configRows} headers={configHeaders} isSortable>
                    {({ rows, headers, getHeaderProps, getRowProps, getTableProps, onInputChange }) => (
                      <TableContainer title="Circuit Breaker Configuration" description="All thresholds are DB-driven, editable per service.">
                        <TableToolbar>
                          <TableToolbarContent>
                            <TableToolbarSearch onChange={(e: React.ChangeEvent<HTMLInputElement>) => onInputChange(e)} />
                            <Button kind="primary" size="sm" renderIcon={Settings} onClick={() => {
                              setEditConfig({ serviceKey: '', name: '' });
                              setConfigEditModal(true);
                            }}>
                              Add Service
                            </Button>
                          </TableToolbarContent>
                        </TableToolbar>
                        <Table {...getTableProps()}>
                          <TableHead>
                            <TableRow>
                              {headers.map((h) => (
                                <TableHeader key={h.key} {...getHeaderProps({ header: h })}>
                                  {h.header}
                                </TableHeader>
                              ))}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {rows.map((row) => {
                              const raw = configRows.find(r => r.id === row.id)?._raw;
                              return (
                                <TableRow key={row.id} {...getRowProps({ row })}>
                                  {row.cells.map((cell) => {
                                    if (cell.info.header === 'fallbackType') {
                                      return (
                                        <TableCell key={cell.id}>
                                          <Tag type="purple" size="sm">{cell.value}</Tag>
                                        </TableCell>
                                      );
                                    }
                                    if (cell.info.header === 'isActive') {
                                      return (
                                        <TableCell key={cell.id}>
                                          <Tag type={cell.value === 'Yes' ? 'green' : 'gray'} size="sm">{cell.value}</Tag>
                                        </TableCell>
                                      );
                                    }
                                    if (cell.info.header === 'actions' && raw) {
                                      return (
                                        <TableCell key={cell.id}>
                                          <div style={{ display: 'flex', gap: '0.25rem' }}>
                                            <Button kind="ghost" size="sm" onClick={() => {
                                              setEditConfig({
                                                id: raw.id,
                                                serviceKey: raw.serviceKey,
                                                name: raw.name,
                                                description: raw.description || undefined,
                                                failureThreshold: raw.failureThreshold,
                                                failureWindowSeconds: raw.failureWindowSeconds,
                                                cooldownSeconds: raw.cooldownSeconds,
                                                halfOpenMaxCalls: raw.halfOpenMaxCalls,
                                                successThreshold: raw.successThreshold,
                                                callTimeoutMs: raw.callTimeoutMs,
                                                fallbackType: raw.fallbackType,
                                                alertOnOpen: raw.alertOnOpen,
                                                alertEmail: raw.alertEmail || undefined,
                                                isActive: raw.isActive,
                                              });
                                              setConfigEditModal(true);
                                            }}>
                                              Edit
                                            </Button>
                                            <Button
                                              kind="ghost"
                                              size="sm"
                                              disabled={actionLoading === raw.id}
                                              onClick={() => handleToggleConfig(raw.id, !raw.isActive)}
                                            >
                                              {raw.isActive ? 'Disable' : 'Enable'}
                                            </Button>
                                          </div>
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
                </div>
              </TabPanel>

              {/* ============ TAB 3: Event Log ============ */}
              <TabPanel>
                <div style={{ marginTop: '1rem' }}>
                  <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', alignItems: 'center' }}>
                    <Dropdown
                      id="events-filter"
                      titleText=""
                      label="All Services"
                      size="sm"
                      items={[
                        { id: '', text: 'All Services' },
                        ...(dashboard?.services || []).map(s => ({ id: s.serviceKey, text: s.name })),
                      ]}
                      itemToString={(item: { id: string; text: string } | null) => item?.text || ''}
                      selectedItem={eventsFilter ? { id: eventsFilter, text: eventsFilter } : { id: '', text: 'All Services' }}
                      onChange={({ selectedItem }: { selectedItem: { id: string; text: string } | null }) => {
                        const key = selectedItem?.id || '';
                        setEventsFilter(key);
                        loadEvents(key || undefined);
                      }}
                    />
                    <Button kind="ghost" size="sm" renderIcon={Renew} onClick={() => loadEvents(eventsFilter || undefined)}>
                      Refresh
                    </Button>
                    {eventsLoading && <InlineLoading description="Loading..." />}
                  </div>

                  <DataTable rows={eventRows} headers={eventHeaders}>
                    {({ rows, headers, getHeaderProps, getRowProps, getTableProps }) => (
                      <TableContainer title="Event Log" description={`${eventsTotal} total events`}>
                        <Table {...getTableProps()} size="sm">
                          <TableHead>
                            <TableRow>
                              {headers.map((h) => (
                                <TableHeader key={h.key} {...getHeaderProps({ header: h })}>
                                  {h.header}
                                </TableHeader>
                              ))}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {rows.map((row) => {
                              const raw = eventRows.find(r => r.id === row.id)?._raw;
                              return (
                                <TableRow key={row.id} {...getRowProps({ row })}>
                                  {row.cells.map((cell) => {
                                    if (cell.info.header === 'eventType' && raw) {
                                      return (
                                        <TableCell key={cell.id}>
                                          <Tag type={EVENT_TAG_TYPE[raw.eventType] || 'gray'} size="sm">
                                            {EVENT_LABEL[raw.eventType] || raw.eventType}
                                          </Tag>
                                        </TableCell>
                                      );
                                    }
                                    if (cell.info.header === 'errorMessage') {
                                      return (
                                        <TableCell key={cell.id}>
                                          <span style={{ fontSize: '0.75rem', wordBreak: 'break-all' }}>{cell.value}</span>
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
                </div>
              </TabPanel>
            </TabPanels>
          </Tabs>
        )}
      </div>

      {/* ============ Reset Modal ============ */}
      <Modal
        open={resetModal}
        modalHeading={`Reset Circuit: ${resetService?.name || ''}`}
        primaryButtonText="Reset to Closed"
        secondaryButtonText="Cancel"
        onRequestClose={() => setResetModal(false)}
        onRequestSubmit={handleReset}
        primaryButtonDisabled={!resetReason.trim()}
        danger={false}
      >
        <p style={{ marginBottom: '1rem' }}>
          This will reset the circuit breaker to CLOSED state, allowing all calls through.
          Only do this if you have confirmed the service has recovered.
        </p>
        <p style={{ marginBottom: '1rem', fontSize: '0.8125rem', color: '#8d8d8d' }}>
          Current state: <Tag type={STATE_TAG_TYPE[resetService?.state || 'closed']} size="sm">
            {STATE_LABEL[resetService?.state || 'closed']}
          </Tag>
        </p>
        <TextArea
          id="reset-reason"
          labelText="Reason"
          placeholder="Explain why this circuit is being manually reset..."
          value={resetReason}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setResetReason(e.target.value)}
        />
      </Modal>

      {/* ============ Force Open Modal ============ */}
      <Modal
        open={forceOpenModal}
        modalHeading={`Force Open Circuit: ${forceOpenService?.name || ''}`}
        primaryButtonText="Force Open"
        secondaryButtonText="Cancel"
        onRequestClose={() => setForceOpenModal(false)}
        onRequestSubmit={handleForceOpen}
        primaryButtonDisabled={!forceOpenReason.trim()}
        danger
      >
        <p style={{ marginBottom: '1rem' }}>
          This will force the circuit to OPEN state, blocking all calls to this service.
          Use this for emergency maintenance or known outages.
        </p>
        <TextArea
          id="force-open-reason"
          labelText="Reason"
          placeholder="Explain why this circuit is being manually opened..."
          value={forceOpenReason}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setForceOpenReason(e.target.value)}
        />
      </Modal>

      {/* ============ Config Edit Modal ============ */}
      <Modal
        open={configEditModal}
        modalHeading={editConfig.id ? `Edit Config: ${editConfig.name}` : 'Add Circuit Breaker Config'}
        primaryButtonText="Save"
        secondaryButtonText="Cancel"
        onRequestClose={() => setConfigEditModal(false)}
        onRequestSubmit={handleSaveConfig}
        primaryButtonDisabled={!editConfig.serviceKey || !editConfig.name}
        size="lg"
      >
        <Grid>
          <Column lg={8} md={4} sm={4}>
            <TextInput
              id="cfg-serviceKey"
              labelText="Service Key"
              value={editConfig.serviceKey}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditConfig({ ...editConfig, serviceKey: e.target.value })}
              disabled={!!editConfig.id}
              style={{ marginBottom: '1rem' }}
            />
          </Column>
          <Column lg={8} md={4} sm={4}>
            <TextInput
              id="cfg-name"
              labelText="Name"
              value={editConfig.name}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditConfig({ ...editConfig, name: e.target.value })}
              style={{ marginBottom: '1rem' }}
            />
          </Column>
          <Column lg={16} md={8} sm={4}>
            <TextInput
              id="cfg-description"
              labelText="Description"
              value={editConfig.description || ''}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditConfig({ ...editConfig, description: e.target.value })}
              style={{ marginBottom: '1rem' }}
            />
          </Column>
          <Column lg={4} md={4} sm={4}>
            <NumberInput
              id="cfg-failureThreshold"
              label="Failure Threshold"
              value={editConfig.failureThreshold ?? 5}
              min={1}
              max={100}
              onChange={(_e: unknown, { value }: { value: number }) => setEditConfig({ ...editConfig, failureThreshold: value })}
              style={{ marginBottom: '1rem' }}
            />
          </Column>
          <Column lg={4} md={4} sm={4}>
            <NumberInput
              id="cfg-failureWindowSeconds"
              label="Failure Window (s)"
              value={editConfig.failureWindowSeconds ?? 60}
              min={10}
              max={3600}
              onChange={(_e: unknown, { value }: { value: number }) => setEditConfig({ ...editConfig, failureWindowSeconds: value })}
              style={{ marginBottom: '1rem' }}
            />
          </Column>
          <Column lg={4} md={4} sm={4}>
            <NumberInput
              id="cfg-cooldownSeconds"
              label="Cooldown (s)"
              value={editConfig.cooldownSeconds ?? 30}
              min={5}
              max={3600}
              onChange={(_e: unknown, { value }: { value: number }) => setEditConfig({ ...editConfig, cooldownSeconds: value })}
              style={{ marginBottom: '1rem' }}
            />
          </Column>
          <Column lg={4} md={4} sm={4}>
            <NumberInput
              id="cfg-callTimeoutMs"
              label="Call Timeout (ms)"
              value={editConfig.callTimeoutMs ?? 10000}
              min={1000}
              max={120000}
              onChange={(_e: unknown, { value }: { value: number }) => setEditConfig({ ...editConfig, callTimeoutMs: value })}
              style={{ marginBottom: '1rem' }}
            />
          </Column>
          <Column lg={4} md={4} sm={4}>
            <NumberInput
              id="cfg-successThreshold"
              label="Success Threshold"
              value={editConfig.successThreshold ?? 2}
              min={1}
              max={20}
              onChange={(_e: unknown, { value }: { value: number }) => setEditConfig({ ...editConfig, successThreshold: value })}
              style={{ marginBottom: '1rem' }}
            />
          </Column>
          <Column lg={4} md={4} sm={4}>
            <NumberInput
              id="cfg-halfOpenMaxCalls"
              label="Half-Open Max Calls"
              value={editConfig.halfOpenMaxCalls ?? 1}
              min={1}
              max={10}
              onChange={(_e: unknown, { value }: { value: number }) => setEditConfig({ ...editConfig, halfOpenMaxCalls: value })}
              style={{ marginBottom: '1rem' }}
            />
          </Column>
          <Column lg={8} md={4} sm={4}>
            <Dropdown
              id="cfg-fallbackType"
              titleText="Fallback Type"
              label="Select fallback type"
              items={FALLBACK_TYPES}
              itemToString={(item: { id: string; text: string } | null) => item?.text || ''}
              selectedItem={FALLBACK_TYPES.find(f => f.id === editConfig.fallbackType) || FALLBACK_TYPES[0]}
              onChange={({ selectedItem }: { selectedItem: { id: string; text: string } | null }) => {
                if (selectedItem) setEditConfig({ ...editConfig, fallbackType: selectedItem.id });
              }}
              style={{ marginBottom: '1rem' }}
            />
          </Column>
          <Column lg={8} md={4} sm={4}>
            <TextInput
              id="cfg-alertEmail"
              labelText="Alert Email"
              value={editConfig.alertEmail || ''}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditConfig({ ...editConfig, alertEmail: e.target.value })}
              style={{ marginBottom: '1rem' }}
            />
          </Column>
          <Column lg={8} md={4} sm={4}>
            <Toggle
              id="cfg-alertOnOpen"
              labelText="Alert on Open"
              labelA="No"
              labelB="Yes"
              toggled={editConfig.alertOnOpen ?? true}
              onToggle={(checked: boolean) => setEditConfig({ ...editConfig, alertOnOpen: checked })}
            />
          </Column>
        </Grid>
      </Modal>
    </Theme>
  );
}
