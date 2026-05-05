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
  TableToolbar,
  TableToolbarContent,
  TableContainer,
  Button,
  Tag,
  TextInput,
  InlineNotification,
  InlineLoading,
  Tile,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Renew,
  Search as SearchIcon,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { requestTracesSDK } from '../lib/sdk';
import type { RequestTrace, TraceFilters } from '../sdk/index';

const HEADERS = [
  { key: 'started_at_display', header: 'Time' },
  { key: 'trace_id_short', header: 'Trace ID' },
  { key: 'function_name', header: 'Function' },
  { key: 'method', header: 'Method' },
  { key: 'user_id_short', header: 'User' },
  { key: 'portal', header: 'Portal' },
  { key: 'duration_display', header: 'Duration (ms)' },
  { key: 'status_display', header: 'Status' },
  { key: 'error_display', header: 'Error' },
];

export default function RequestTracesPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [traces, setTraces] = useState<RequestTrace[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [avgLatency, setAvgLatency] = useState<number | null>(null);

  // Filters
  const [filterFn, setFilterFn] = useState('');
  const [filterTraceId, setFilterTraceId] = useState('');
  const [filterSince, setFilterSince] = useState('');

  const handleSignOut = useCallback(() => {
    signOut();
    navigate('/login');
  }, [signOut, navigate]);

  const loadTraces = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const filters: TraceFilters = { limit: 200 };
      if (filterFn) filters.functionName = filterFn;
      if (filterTraceId) filters.traceId = filterTraceId;
      if (filterSince) filters.since = new Date(filterSince).toISOString();
      const res = await requestTracesSDK.queryTraces(filters);
      setTraces(res.traces);
      setAvgLatency(res.avgLatencyMs);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load traces';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [filterFn, filterTraceId, filterSince]);

  useEffect(() => {
    loadTraces();
  }, [loadTraces]);

  const rows = traces.map((t) => {
    const statusCode = t.status_code;
    let statusTag;
    if (statusCode && statusCode >= 200 && statusCode < 300) {
      statusTag = <Tag size="sm" type="green">{statusCode}</Tag>;
    } else if (statusCode && statusCode >= 400 && statusCode < 500) {
      statusTag = <Tag size="sm" type="red">{statusCode}</Tag>;
    } else if (statusCode && statusCode >= 500) {
      statusTag = <Tag size="sm" type="magenta">{statusCode}</Tag>;
    } else {
      statusTag = <Tag size="sm" type="gray">{statusCode || '-'}</Tag>;
    }

    return {
      id: t.id,
      started_at_display: new Date(t.started_at).toLocaleString(),
      trace_id_short: t.trace_id.length > 12 ? t.trace_id.slice(0, 12) + '...' : t.trace_id,
      function_name: t.function_name,
      method: t.method || '-',
      user_id_short: t.user_id ? (t.user_id.length > 12 ? t.user_id.slice(0, 12) + '...' : t.user_id) : '-',
      portal: t.portal || '-',
      duration_display: t.duration_ms !== null ? (
        <span style={{
          color: t.duration_ms > 2000 ? '#da1e28' : t.duration_ms > 500 ? '#f1c21b' : '#198038',
          fontWeight: 600,
        }}>
          {t.duration_ms}
        </span>
      ) : '-',
      status_display: statusTag,
      error_display: t.error_message
        ? (t.error_message.length > 40 ? t.error_message.slice(0, 37) + '...' : t.error_message)
        : '-',
    };
  });

  return (
    <Theme theme="white">
      <Header aria-label="Certus Terminal">
        <HeaderName href="/dashboard" prefix="Certus">
          Terminal
        </HeaderName>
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
        <div style={{ padding: '2rem', maxWidth: '1600px', margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
            <Button kind="ghost" size="sm" renderIcon={ArrowLeft} onClick={() => navigate('/dashboard')}>
              Dashboard
            </Button>
            <h2 style={{ margin: 0 }}>Request Traces</h2>
          </div>

          <p style={{ marginBottom: '1.5rem', color: '#525252' }}>
            Debug request traces for Edge Functions. Traces are logged explicitly, not for every request.
            Use filters to find specific requests by function name, trace ID, or time range.
          </p>

          {/* Stats tile */}
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
            <Tile style={{ padding: '1rem', minWidth: '180px' }}>
              <p style={{ fontSize: '0.75rem', color: '#525252', marginBottom: '0.25rem' }}>Total Traces</p>
              <p style={{ fontSize: '1.5rem', fontWeight: 600 }}>{traces.length}</p>
            </Tile>
            <Tile style={{ padding: '1rem', minWidth: '180px' }}>
              <p style={{ fontSize: '0.75rem', color: '#525252', marginBottom: '0.25rem' }}>Avg Latency</p>
              <p style={{
                fontSize: '1.5rem',
                fontWeight: 600,
                color: avgLatency !== null && avgLatency > 1000 ? '#da1e28' : '#198038',
              }}>
                {avgLatency !== null ? `${avgLatency} ms` : '-'}
              </p>
            </Tile>
            <Tile style={{ padding: '1rem', minWidth: '180px' }}>
              <p style={{ fontSize: '0.75rem', color: '#525252', marginBottom: '0.25rem' }}>Error Rate</p>
              <p style={{ fontSize: '1.5rem', fontWeight: 600 }}>
                {traces.length > 0
                  ? `${Math.round((traces.filter((t) => t.status_code && t.status_code >= 400).length / traces.length) * 100)}%`
                  : '-'}
              </p>
            </Tile>
          </div>

          {/* Filters */}
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', alignItems: 'flex-end' }}>
            <TextInput
              id="filter-fn"
              labelText="Function Name"
              value={filterFn}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFilterFn(e.target.value)}
              placeholder="e.g., auth-login"
              size="sm"
            />
            <TextInput
              id="filter-trace"
              labelText="Trace ID"
              value={filterTraceId}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFilterTraceId(e.target.value)}
              placeholder="Trace ID"
              size="sm"
            />
            <TextInput
              id="filter-since"
              labelText="Since"
              type="datetime-local"
              value={filterSince}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFilterSince(e.target.value)}
              size="sm"
            />
            <Button kind="primary" size="sm" renderIcon={SearchIcon} onClick={loadTraces}>
              Search
            </Button>
          </div>

          {error && (
            <InlineNotification kind="error" title="Error" subtitle={error} onCloseButtonClick={() => setError('')} style={{ marginBottom: '1rem' }} />
          )}

          {loading ? (
            <InlineLoading description="Loading traces..." />
          ) : (
            <DataTable rows={rows} headers={HEADERS}>
              {({ rows: tableRows, headers: tableHeaders, getTableProps, getHeaderProps, getRowProps }) => (
                <TableContainer>
                  <TableToolbar>
                    <TableToolbarContent>
                      <Button kind="ghost" size="sm" renderIcon={Renew} hasIconOnly iconDescription="Refresh" onClick={loadTraces} />
                    </TableToolbarContent>
                  </TableToolbar>
                  <Table {...getTableProps()}>
                    <TableHead>
                      <TableRow>
                        {tableHeaders.map((header) => (
                          <TableHeader {...getHeaderProps({ header })} key={header.key}>
                            {header.header}
                          </TableHeader>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {tableRows.map((row) => (
                        <TableRow {...getRowProps({ row })} key={row.id}>
                          {row.cells.map((cell) => (
                            <TableCell key={cell.id}>{cell.value}</TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </DataTable>
          )}
        </div>
      </div>
    </Theme>
  );
}
