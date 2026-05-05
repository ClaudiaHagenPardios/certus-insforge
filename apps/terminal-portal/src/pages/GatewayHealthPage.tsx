/**
 * Gateway Health Dashboard — Terminal Portal
 * CS-PGE-TRM-GATEWAY-HEALTH
 *
 * Real-time health overview of all Kernel Services via kernel-gateway.
 * Shows circuit breaker status, latency, error counts.
 * Terminal staff can manually reset stuck circuit breakers.
 * Role: platform_admin, org_admin.
 */

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  Button, Tag, InlineNotification, InlineLoading, Tile,
  DataTable, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, TableContainer,
  TableToolbar, TableToolbarContent,
  Modal,
} from '@carbon/react';
import {
  Logout, ArrowLeft, Renew, Checkmark, Warning, Error as ErrorIcon,
  Reset, Activity,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { kernelGatewaySDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { GatewayServiceHealth, GatewayHealthResult } from '../sdk/index';

type ServiceEntry = GatewayServiceHealth & { alias: string };

function circuitTag(state: string) {
  const type = state === 'CLOSED' ? 'green' : state === 'HALF_OPEN' ? 'warm-gray' : 'red';
  return <Tag type={type as Parameters<typeof Tag>[0]['type']}>{state}</Tag>;
}

function statusTag(status: string) {
  if (status === 'healthy') return <Tag type="green"><Checkmark size={12} /> Healthy</Tag>;
  if (status === 'degraded') return <Tag type="warm-gray"><Warning size={12} /> Degraded</Tag>;
  return <Tag type="red"><ErrorIcon size={12} /> Unreachable</Tag>;
}

export default function GatewayHealthPage() {
  usePageTracking('gateway-health');
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [health, setHealth] = useState<GatewayHealthResult | null>(null);
  const [resetTarget, setResetTarget] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await kernelGatewaySDK.health();
      setHealth(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load gateway health');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHealth();
    // Auto-refresh every 30s
    const interval = setInterval(loadHealth, 30000);
    return () => clearInterval(interval);
  }, [loadHealth]);

  const handleResetCircuit = async () => {
    if (!resetTarget) return;
    setResetting(true);
    try {
      await kernelGatewaySDK.resetCircuit(resetTarget);
      setResetSuccess(resetTarget);
      setResetTarget(null);
      await loadHealth();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed');
    } finally {
      setResetting(false);
    }
  };

  const services: ServiceEntry[] = health
    ? Object.entries(health.services).map(([alias, data]) => ({ alias, ...data }))
    : [];

  const openCircuits = services.filter(s => s.circuit === 'OPEN').length;
  const degradedServices = services.filter(s => s.status !== 'healthy').length;
  const avgLatency = services.length > 0
    ? Math.round(services.reduce((sum, s) => sum + s.latency_ms, 0) / services.length)
    : 0;

  const headers = [
    { key: 'alias', header: 'Service' },
    { key: 'status', header: 'Status' },
    { key: 'circuit', header: 'Circuit Breaker' },
    { key: 'failures', header: 'Failures' },
    { key: 'latency_ms', header: 'Latency' },
    { key: 'last_error', header: 'Last Error' },
    { key: 'actions', header: 'Actions' },
  ];

  const rows = services.map(s => ({
    id: s.alias,
    alias: s.alias,
    status: s.status,
    circuit: s.circuit,
    failures: s.failures,
    latency_ms: s.latency_ms,
    last_error: s.last_error ? s.last_error.substring(0, 60) + (s.last_error.length > 60 ? '…' : '') : '—',
    actions: s,
    _service: s,
  }));

  const overallColor = health?.overall === 'healthy' ? '#42be65' : health?.overall === 'degraded' ? '#f1c21b' : '#fa4d56';

  return (
    <Theme theme="g100">
      <Header aria-label="LAO Platform">
        <HeaderName prefix="Certus">Gateway Health</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/admin')}>
            <ArrowLeft size={20} />
          </HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Refresh" onClick={loadHealth}>
            <Renew size={20} />
          </HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ paddingTop: '3rem', padding: '3rem 1rem 1rem' }}>
        {error && (
          <InlineNotification
            kind="error" title="Error" subtitle={error}
            onCloseButtonClick={() => setError(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}
        {resetSuccess && (
          <InlineNotification
            kind="success" title="Circuit Reset"
            subtitle={`Circuit breaker for '${resetSuccess}' has been reset to CLOSED.`}
            onCloseButtonClick={() => setResetSuccess(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {loading && !health ? (
          <InlineLoading description="Checking all kernel services…" />
        ) : (
          <>
            {/* Summary Tiles */}
            <div style={{ marginBottom: '1.5rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              <Tile style={{ minWidth: 180 }}>
                <p style={{ fontSize: 12, color: '#8d8d8d' }}>Overall Status</p>
                <p style={{ fontSize: 22, fontWeight: 600, color: overallColor, textTransform: 'uppercase' }}>
                  <Activity size={16} style={{ marginRight: 6 }} />
                  {health?.overall ?? '—'}
                </p>
              </Tile>
              <Tile style={{ minWidth: 160 }}>
                <p style={{ fontSize: 12, color: '#8d8d8d' }}>Services Checked</p>
                <p style={{ fontSize: 28, fontWeight: 600 }}>{health?.checked_count ?? 0} / {health?.service_count ?? 0}</p>
              </Tile>
              <Tile style={{ minWidth: 160 }}>
                <p style={{ fontSize: 12, color: '#8d8d8d' }}>Open Circuits</p>
                <p style={{ fontSize: 28, fontWeight: 600, color: openCircuits > 0 ? '#fa4d56' : '#42be65' }}>
                  {openCircuits}
                </p>
              </Tile>
              <Tile style={{ minWidth: 160 }}>
                <p style={{ fontSize: 12, color: '#8d8d8d' }}>Degraded</p>
                <p style={{ fontSize: 28, fontWeight: 600, color: degradedServices > 0 ? '#f1c21b' : '#42be65' }}>
                  {degradedServices}
                </p>
              </Tile>
              <Tile style={{ minWidth: 160 }}>
                <p style={{ fontSize: 12, color: '#8d8d8d' }}>Avg Latency</p>
                <p style={{ fontSize: 28, fontWeight: 600 }}>{avgLatency}ms</p>
              </Tile>
              {health?.checked_at && (
                <Tile style={{ minWidth: 200 }}>
                  <p style={{ fontSize: 12, color: '#8d8d8d' }}>Last Checked</p>
                  <p style={{ fontSize: 13 }}>{new Date(health.checked_at).toLocaleTimeString()}</p>
                  <p style={{ fontSize: 11, color: '#6f6f6f' }}>auto-refresh 30s</p>
                </Tile>
              )}
            </div>

            {/* Service Table */}
            <TableContainer title="Kernel Services" description="Circuit breaker state and health per service">
              <TableToolbar>
                <TableToolbarContent>
                  <Button size="sm" kind="ghost" renderIcon={Renew} onClick={loadHealth}>
                    {loading ? 'Refreshing…' : 'Refresh'}
                  </Button>
                </TableToolbarContent>
              </TableToolbar>
              <DataTable rows={rows} headers={headers}>
                {({ rows: tableRows, headers: tableHeaders, getTableProps, getHeaderProps, getRowProps }) => (
                  <Table {...getTableProps()} size="sm">
                    <TableHead>
                      <TableRow>
                        {tableHeaders.map(h => (
                          <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {tableRows.map(row => {
                        const svc = services.find(s => s.alias === row.id);
                        return (
                          <TableRow {...getRowProps({ row })} key={row.id}>
                            {row.cells.map(cell => (
                              <TableCell key={cell.id}>
                                {cell.info.header === 'status'   ? statusTag(cell.value as string) :
                                 cell.info.header === 'circuit'  ? circuitTag(cell.value as string) :
                                 cell.info.header === 'latency_ms' ? `${cell.value}ms` :
                                 cell.info.header === 'actions'  ? (
                                   svc?.circuit === 'OPEN' || svc?.circuit === 'HALF_OPEN' ? (
                                     <Button
                                       size="sm" kind="danger--ghost" renderIcon={Reset}
                                       onClick={() => setResetTarget(svc?.alias ?? null)}
                                     >
                                       Reset Circuit
                                     </Button>
                                   ) : null
                                 ) :
                                 String(cell.value ?? '—')}
                              </TableCell>
                            ))}
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </DataTable>
            </TableContainer>
          </>
        )}
      </div>

      {/* Reset Confirmation Modal */}
      <Modal
        open={resetTarget !== null}
        modalHeading="Reset Circuit Breaker"
        primaryButtonText={resetting ? 'Resetting…' : 'Reset to CLOSED'}
        secondaryButtonText="Cancel"
        danger
        onRequestSubmit={handleResetCircuit}
        onRequestClose={() => setResetTarget(null)}
        primaryButtonDisabled={resetting}
      >
        <p>
          Are you sure you want to manually reset the circuit breaker for <strong>{resetTarget}</strong> to CLOSED?
        </p>
        <p style={{ marginTop: '0.5rem', color: '#c6c6c6', fontSize: 13 }}>
          This forces the service back online immediately. If the underlying issue is not resolved, the circuit will open again after {5} failures.
        </p>
      </Modal>
    </Theme>
  );
}
