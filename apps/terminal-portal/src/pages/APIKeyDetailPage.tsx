import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Tile,
  Grid,
  Column,
  Tag,
  Button,
  Modal,
  TextArea,
  NumberInput,
  InlineNotification,
  InlineLoading,
  DataTable,
  Table,
  TableHead,
  TableRow,
  TableHeader,
  TableBody,
  TableCell,
  TableContainer,
  CopyButton,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Renew,
  StopSign,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { apiKeySDK } from '../lib/sdk';
import type { APIKeyDetail, APIKeyUsageStats } from '../sdk/index';

const USAGE_HEADERS = [
  { key: 'endpoint', header: 'Endpoint' },
  { key: 'method', header: 'Method' },
  { key: 'status_code', header: 'Status' },
  { key: 'response_time_ms', header: 'Response (ms)' },
  { key: 'ip_address', header: 'IP' },
  { key: 'created_at_display', header: 'Time' },
];

const ERROR_HEADERS = [
  { key: 'endpoint', header: 'Endpoint' },
  { key: 'method', header: 'Method' },
  { key: 'status_code', header: 'Status' },
  { key: 'error_message', header: 'Error' },
  { key: 'created_at_display', header: 'Time' },
];

const TOP_ENDPOINT_HEADERS = [
  { key: 'endpoint', header: 'Endpoint' },
  { key: 'count', header: 'Requests' },
  { key: 'errors', header: 'Errors' },
  { key: 'avgResponseTime', header: 'Avg Response (ms)' },
];

export default function APIKeyDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { user, signOut } = useAuth();
  const [detail, setDetail] = useState<APIKeyDetail | null>(null);
  const [stats, setStats] = useState<APIKeyUsageStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Rotate modal
  const [rotateOpen, setRotateOpen] = useState(false);
  const [gracePeriod, setGracePeriod] = useState(24);
  const [rotating, setRotating] = useState(false);
  const [revealedKey, setRevealedKey] = useState('');
  const [revealOpen, setRevealOpen] = useState(false);

  // Revoke modal
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revokeReason, setRevokeReason] = useState('');
  const [revoking, setRevoking] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError('');
    try {
      const [detailRes, statsRes] = await Promise.all([
        apiKeySDK.get(id),
        apiKeySDK.getUsageStats(id),
      ]);
      setDetail(detailRes);
      setStats(statsRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load API key details');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleRotate = async () => {
    if (!id) return;
    setRotating(true);
    setError('');
    try {
      const result = await apiKeySDK.rotate(id, gracePeriod);
      setRotateOpen(false);
      setRevealedKey(result.newKey);
      setRevealOpen(true);
      setSuccess(`Key rotated. Old key valid for ${gracePeriod}h.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rotate key');
    } finally {
      setRotating(false);
    }
  };

  const handleRevoke = async () => {
    if (!id) return;
    setRevoking(true);
    setError('');
    try {
      await apiKeySDK.revoke(id, revokeReason);
      setRevokeOpen(false);
      setRevokeReason('');
      setSuccess('Key permanently revoked.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke key');
    } finally {
      setRevoking(false);
    }
  };

  const k = detail?.apiKey;
  const isActive = k?.is_active && !k?.revoked_at;
  const isExpired = k?.expires_at && new Date(k.expires_at) < new Date();

  const prefix = k?.key_type === 'test' ? 'lao_test_' : k?.key_type === 'service' ? 'lao_svc_' : 'lao_live_';

  const usageRows = (detail?.recentUsage || []).map((u, i) => ({
    id: u.id || `u-${i}`,
    endpoint: u.endpoint,
    method: u.method,
    status_code: u.status_code ?? '-',
    response_time_ms: u.response_time_ms ?? '-',
    ip_address: u.ip_address || '-',
    created_at_display: u.created_at ? new Date(u.created_at).toLocaleString() : '-',
  }));

  const errorRows = (detail?.recentErrors || []).map((e, i) => ({
    id: e.id || `e-${i}`,
    endpoint: e.endpoint,
    method: e.method,
    status_code: e.status_code ?? '-',
    error_message: e.error_message || '-',
    created_at_display: e.created_at ? new Date(e.created_at).toLocaleString() : '-',
  }));

  const topEndpointRows = (stats?.topEndpoints || []).map((ep, i) => ({
    id: `te-${i}`,
    endpoint: ep.endpoint,
    count: ep.count,
    errors: ep.errors,
    avgResponseTime: ep.avgResponseTime,
  }));

  return (
    <Theme theme="g100">
      <div style={{ minHeight: '100vh', background: '#161616' }}>
        <Header aria-label="LAO Platform">
          <HeaderName prefix="LAO">API Key Detail</HeaderName>
          <HeaderGlobalBar>
            <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/admin/api-keys')}>
              <ArrowLeft size={20} />
            </HeaderGlobalAction>
            <HeaderGlobalAction aria-label="Logout" onClick={signOut}>
              <Logout size={20} />
            </HeaderGlobalAction>
          </HeaderGlobalBar>
        </Header>

        <div style={{ padding: '4rem 2rem 2rem' }}>
          {error && (
            <InlineNotification kind="error" title="Error" subtitle={error}
              onCloseButtonClick={() => setError('')} style={{ marginBottom: '1rem' }} />
          )}
          {success && (
            <InlineNotification kind="success" title="Success" subtitle={success}
              onCloseButtonClick={() => setSuccess('')} style={{ marginBottom: '1rem' }} />
          )}

          {loading ? (
            <InlineLoading description="Loading..." />
          ) : k ? (
            <>
              {/* Key Info */}
              <Grid narrow style={{ marginBottom: '2rem' }}>
                <Column lg={8} md={4} sm={4}>
                  <Tile style={{ padding: '1.5rem' }}>
                    <h3 style={{ color: '#f4f4f4', marginBottom: '1rem' }}>{k.name}</h3>
                    {k.description && <p style={{ color: '#a8a8a8', marginBottom: '1rem' }}>{k.description}</p>}
                    <p style={{ color: '#c6c6c6', fontFamily: 'IBM Plex Mono, monospace', marginBottom: '0.5rem' }}>
                      {prefix}{k.key_prefix}...{k.key_hint}
                    </p>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: '1rem' }}>
                      <Tag type={k.key_type === 'live' ? 'blue' : k.key_type === 'test' ? 'teal' : 'purple'} size="sm">
                        {k.key_type}
                      </Tag>
                      <Tag type={k.revoked_at ? 'red' : !k.is_active ? 'gray' : isExpired ? 'magenta' : 'green'} size="sm">
                        {k.revoked_at ? 'Revoked' : !k.is_active ? 'Inactive' : isExpired ? 'Expired' : 'Active'}
                      </Tag>
                      <Tag type="cool-gray" size="sm">{k.environment}</Tag>
                    </div>
                    <div style={{ color: '#a8a8a8', fontSize: '0.875rem' }}>
                      <p>Scopes: {(Array.isArray(k.scopes) ? k.scopes : []).join(', ')}</p>
                      <p>Rate Limits: {k.rate_limit_per_minute}/min, {k.rate_limit_per_hour}/hour, {k.rate_limit_per_day}/day</p>
                      {k.expires_at && <p>Expires: {new Date(k.expires_at).toLocaleString()}</p>}
                      {k.company_id && <p>Company: {k.company_id}</p>}
                      <p>Created: {new Date(k.created_at).toLocaleString()}</p>
                      {k.revoked_at && <p style={{ color: '#da1e28' }}>Revoked: {new Date(k.revoked_at).toLocaleString()} — {k.revoke_reason}</p>}
                    </div>
                    {isActive && (
                      <div style={{ display: 'flex', gap: 8, marginTop: '1rem' }}>
                        <Button size="sm" kind="tertiary" renderIcon={Renew} onClick={() => setRotateOpen(true)}>Rotate</Button>
                        <Button size="sm" kind="danger--tertiary" renderIcon={StopSign} onClick={() => setRevokeOpen(true)}>Revoke</Button>
                      </div>
                    )}
                  </Tile>
                </Column>

                {/* Usage Stats Tiles */}
                <Column lg={8} md={4} sm={4}>
                  <Grid narrow>
                    <Column lg={4} md={2} sm={2}>
                      <Tile style={{ padding: '1rem', marginBottom: '1rem' }}>
                        <p style={{ color: '#a8a8a8', fontSize: '0.75rem' }}>Total Requests</p>
                        <p style={{ color: '#f4f4f4', fontSize: '1.5rem', fontWeight: 600 }}>{stats?.totalRequests ?? k.total_requests ?? 0}</p>
                      </Tile>
                    </Column>
                    <Column lg={4} md={2} sm={2}>
                      <Tile style={{ padding: '1rem', marginBottom: '1rem' }}>
                        <p style={{ color: '#a8a8a8', fontSize: '0.75rem' }}>Total Errors</p>
                        <p style={{ color: '#da1e28', fontSize: '1.5rem', fontWeight: 600 }}>{stats?.totalErrors ?? k.total_errors ?? 0}</p>
                      </Tile>
                    </Column>
                    <Column lg={4} md={2} sm={2}>
                      <Tile style={{ padding: '1rem', marginBottom: '1rem' }}>
                        <p style={{ color: '#a8a8a8', fontSize: '0.75rem' }}>Today</p>
                        <p style={{ color: '#f4f4f4', fontSize: '1.5rem', fontWeight: 600 }}>{stats?.requestsToday ?? 0}</p>
                      </Tile>
                    </Column>
                    <Column lg={4} md={2} sm={2}>
                      <Tile style={{ padding: '1rem', marginBottom: '1rem' }}>
                        <p style={{ color: '#a8a8a8', fontSize: '0.75rem' }}>This Week</p>
                        <p style={{ color: '#f4f4f4', fontSize: '1.5rem', fontWeight: 600 }}>{stats?.requestsThisWeek ?? 0}</p>
                      </Tile>
                    </Column>
                    <Column lg={4} md={2} sm={2}>
                      <Tile style={{ padding: '1rem', marginBottom: '1rem' }}>
                        <p style={{ color: '#a8a8a8', fontSize: '0.75rem' }}>Error Rate</p>
                        <p style={{ color: '#f4f4f4', fontSize: '1.5rem', fontWeight: 600 }}>{stats?.errorRate ?? 0}%</p>
                      </Tile>
                    </Column>
                    <Column lg={4} md={2} sm={2}>
                      <Tile style={{ padding: '1rem', marginBottom: '1rem' }}>
                        <p style={{ color: '#a8a8a8', fontSize: '0.75rem' }}>Avg Response</p>
                        <p style={{ color: '#f4f4f4', fontSize: '1.5rem', fontWeight: 600 }}>{stats?.avgResponseTime ?? 0}ms</p>
                      </Tile>
                    </Column>
                    <Column lg={8} md={4} sm={4}>
                      <Tile style={{ padding: '1rem' }}>
                        <p style={{ color: '#a8a8a8', fontSize: '0.75rem' }}>Last Used</p>
                        <p style={{ color: '#f4f4f4', fontSize: '1rem' }}>
                          {k.last_used_at ? new Date(k.last_used_at).toLocaleString() : 'Never'}
                        </p>
                      </Tile>
                    </Column>
                  </Grid>
                </Column>
              </Grid>

              {/* Top Endpoints */}
              {topEndpointRows.length > 0 && (
                <div style={{ marginBottom: '2rem' }}>
                  <DataTable rows={topEndpointRows} headers={TOP_ENDPOINT_HEADERS}>
                    {({ rows: tRows, headers: tHeaders, getTableProps, getHeaderProps, getRowProps }) => (
                      <TableContainer title="Top Endpoints (Last 30 Days)">
                        <Table {...getTableProps()}>
                          <TableHead>
                            <TableRow>
                              {tHeaders.map(h => <TableHeader key={h.key} {...getHeaderProps({ header: h })}>{h.header}</TableHeader>)}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {tRows.map(row => (
                              <TableRow key={row.id} {...getRowProps({ row })}>
                                {row.cells.map(cell => <TableCell key={cell.id}>{cell.value}</TableCell>)}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    )}
                  </DataTable>
                </div>
              )}

              {/* Recent Usage */}
              {usageRows.length > 0 && (
                <div style={{ marginBottom: '2rem' }}>
                  <DataTable rows={usageRows} headers={USAGE_HEADERS}>
                    {({ rows: uRows, headers: uHeaders, getTableProps, getHeaderProps, getRowProps }) => (
                      <TableContainer title="Recent Usage">
                        <Table {...getTableProps()}>
                          <TableHead>
                            <TableRow>
                              {uHeaders.map(h => <TableHeader key={h.key} {...getHeaderProps({ header: h })}>{h.header}</TableHeader>)}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {uRows.map(row => (
                              <TableRow key={row.id} {...getRowProps({ row })}>
                                {row.cells.map(cell => <TableCell key={cell.id}>{cell.value}</TableCell>)}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    )}
                  </DataTable>
                </div>
              )}

              {/* Recent Errors */}
              {errorRows.length > 0 && (
                <div style={{ marginBottom: '2rem' }}>
                  <DataTable rows={errorRows} headers={ERROR_HEADERS}>
                    {({ rows: eRows, headers: eHeaders, getTableProps, getHeaderProps, getRowProps }) => (
                      <TableContainer title="Recent Errors">
                        <Table {...getTableProps()}>
                          <TableHead>
                            <TableRow>
                              {eHeaders.map(h => <TableHeader key={h.key} {...getHeaderProps({ header: h })}>{h.header}</TableHeader>)}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {eRows.map(row => (
                              <TableRow key={row.id} {...getRowProps({ row })}>
                                {row.cells.map(cell => <TableCell key={cell.id}>{cell.value}</TableCell>)}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    )}
                  </DataTable>
                </div>
              )}
            </>
          ) : (
            <InlineNotification kind="error" title="Not Found" subtitle="API key not found." />
          )}
        </div>

        {/* Rotate Modal */}
        <Modal
          open={rotateOpen}
          modalHeading={`Rotate Key: ${k?.name || ''}`}
          primaryButtonText={rotating ? 'Rotating...' : 'Rotate Key'}
          secondaryButtonText="Cancel"
          onRequestClose={() => setRotateOpen(false)}
          onRequestSubmit={handleRotate}
          primaryButtonDisabled={rotating}
        >
          <p style={{ color: '#c6c6c6', marginBottom: '1rem' }}>
            A new key will be generated. The old key will remain valid for the grace period below.
          </p>
          <NumberInput id="akd-grace" label="Grace Period (hours)" value={gracePeriod} min={0} max={720}
            onChange={(_e: React.MouseEvent, { value }: { value: number }) => setGracePeriod(value)} />
        </Modal>

        {/* Revoke Modal */}
        <Modal
          open={revokeOpen}
          modalHeading={`Revoke Key: ${k?.name || ''}`}
          primaryButtonText={revoking ? 'Revoking...' : 'Permanently Revoke'}
          secondaryButtonText="Cancel"
          onRequestClose={() => { setRevokeOpen(false); setRevokeReason(''); }}
          onRequestSubmit={handleRevoke}
          primaryButtonDisabled={revoking || !revokeReason.trim()}
          danger
        >
          <InlineNotification kind="error" title="Warning" hideCloseButton
            subtitle="This action is PERMANENT and cannot be undone." />
          <TextArea id="akd-revoke-reason" labelText="Reason for revocation (required)" value={revokeReason}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setRevokeReason(e.target.value)} rows={3} />
        </Modal>

        {/* Key Reveal Modal */}
        <Modal
          open={revealOpen}
          modalHeading="New API Key"
          primaryButtonText="I have copied the key"
          onRequestClose={() => { setRevealOpen(false); setRevealedKey(''); }}
          onRequestSubmit={() => { setRevealOpen(false); setRevealedKey(''); }}
          size="md"
        >
          <InlineNotification kind="warning" title="Important" hideCloseButton
            subtitle="This key will only be shown ONCE. Copy it now and store it securely." />
          <div style={{
            background: '#262626', border: '2px solid #da1e28', borderRadius: 4,
            padding: '1rem', fontFamily: 'IBM Plex Mono, monospace', fontSize: '0.875rem',
            color: '#f4f4f4', wordBreak: 'break-all', position: 'relative', marginTop: '1rem',
          }}>
            {revealedKey}
            <CopyButton
              onClick={() => { navigator.clipboard.writeText(revealedKey); }}
              style={{ position: 'absolute', top: 4, right: 4 }}
            />
          </div>
        </Modal>
      </div>
    </Theme>
  );
}
