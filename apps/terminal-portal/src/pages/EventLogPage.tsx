import { useState, useEffect, useCallback, useRef } from 'react';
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
  TableExpandHeader,
  TableExpandRow,
  TableExpandedRow,
  TableToolbar,
  TableToolbarContent,
  TableToolbarSearch,
  TableContainer,
  Button,
  Tag,
  Select,
  SelectItem,
  InlineNotification,
  InlineLoading,
  Tile,
  Grid,
  Column,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Pause,
  Play,
  Renew,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { eventBusSDK } from '../lib/sdk';
import type { EventBusEventLogResponse } from '../sdk/index';

const SEVERITY_TAG_KIND: Record<string, 'green' | 'blue' | 'gray' | 'warm-gray' | 'red' | 'magenta'> = {
  debug: 'gray',
  info: 'blue',
  warning: 'warm-gray',
  error: 'red',
  critical: 'magenta',
};

const HEADERS = [
  { key: 'time', header: 'Time' },
  { key: 'channel', header: 'Channel' },
  { key: 'event_name', header: 'Event' },
  { key: 'severity', header: 'Severity' },
  { key: 'published_by_type', header: 'Source' },
  { key: 'subscriber_count', header: 'Subscribers' },
];

function formatTime(isoStr: string): string {
  try {
    return new Date(isoStr).toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return isoStr;
  }
}

function formatDate(isoStr: string): string {
  try {
    return new Date(isoStr).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return isoStr;
  }
}

export default function EventLogPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [data, setData] = useState<EventBusEventLogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  // Filters
  const [channelFilter, setChannelFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [limit, setLimit] = useState(100);

  // Live stream
  const [isLive, setIsLive] = useState(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Channel list for filter dropdown
  const [channelOptions, setChannelOptions] = useState<string[]>([]);

  const loadEvents = useCallback(async () => {
    try {
      const filters: Record<string, unknown> = { limit };
      if (channelFilter) filters.channel = channelFilter;
      if (severityFilter) filters.severity = severityFilter;

      const res = await eventBusSDK.queryEventLog(filters as any);
      setData(res);
      setError(null);

      // Extract unique channels for filter
      const channels = [...new Set(res.events.map((e) => e.channel))].sort();
      setChannelOptions(channels);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load event log');
    } finally {
      setLoading(false);
    }
  }, [channelFilter, severityFilter, limit]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  // Auto-refresh every 5 seconds when live
  useEffect(() => {
    if (isLive) {
      intervalRef.current = setInterval(loadEvents, 5000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isLive, loadEvents]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const filteredEvents = (data?.events || []).filter((evt) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      evt.channel.toLowerCase().includes(s) ||
      evt.event_key.toLowerCase().includes(s) ||
      evt.event_name.toLowerCase().includes(s) ||
      (evt.published_by_type || '').toLowerCase().includes(s)
    );
  });

  const rows = filteredEvents.map((evt) => ({
    id: evt.id,
    time: `${formatDate(evt.published_at)} ${formatTime(evt.published_at)}`,
    channel: evt.channel,
    event_name: evt.event_name || evt.event_key,
    severity: evt.severity,
    published_by_type: evt.published_by_type,
    subscriber_count: evt.subscriber_count,
  }));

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
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <Button kind="ghost" size="sm" renderIcon={ArrowLeft} onClick={() => navigate('/admin/event-bus')}>
              Event Bus
            </Button>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Event Log</h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Button
              kind={isLive ? 'danger--tertiary' : 'primary'}
              size="sm"
              renderIcon={isLive ? Pause : Play}
              onClick={() => setIsLive(!isLive)}
            >
              {isLive ? 'Pause' : 'Resume'}
            </Button>
            <Button kind="ghost" size="sm" renderIcon={Renew} hasIconOnly iconDescription="Refresh" onClick={loadEvents} />
            {isLive && (
              <Tag size="sm" type="green">LIVE</Tag>
            )}
          </div>
        </div>

        {/* Summary */}
        {data && (
          <Grid narrow style={{ marginBottom: '1rem' }}>
            <Column sm={2} md={2} lg={2}>
              <Tile>
                <div style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>Total</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 600 }}>{data.summary.total}</div>
              </Tile>
            </Column>
            <Column sm={1} md={1} lg={2}>
              <Tile>
                <div style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>Info</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 600 }}>{data.summary.bySeverity.info || 0}</div>
              </Tile>
            </Column>
            <Column sm={1} md={1} lg={2}>
              <Tile>
                <div style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>Warning</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 600, color: '#f1c21b' }}>{data.summary.bySeverity.warning || 0}</div>
              </Tile>
            </Column>
            <Column sm={1} md={1} lg={2}>
              <Tile>
                <div style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>Error</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 600, color: '#da1e28' }}>{data.summary.bySeverity.error || 0}</div>
              </Tile>
            </Column>
            <Column sm={1} md={1} lg={2}>
              <Tile>
                <div style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>Critical</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 600, color: '#a2191f' }}>{data.summary.bySeverity.critical || 0}</div>
              </Tile>
            </Column>
          </Grid>
        )}

        {/* Filters */}
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
          <Select
            id="filter-channel"
            labelText="Channel"
            size="sm"
            value={channelFilter}
            onChange={(e: any) => setChannelFilter(e.target.value)}
            style={{ minWidth: '12rem' }}
          >
            <SelectItem value="" text="All channels" />
            {channelOptions.map((ch) => (
              <SelectItem key={ch} value={ch} text={ch} />
            ))}
          </Select>
          <Select
            id="filter-severity"
            labelText="Severity"
            size="sm"
            value={severityFilter}
            onChange={(e: any) => setSeverityFilter(e.target.value)}
            style={{ minWidth: '8rem' }}
          >
            <SelectItem value="" text="All severities" />
            <SelectItem value="debug" text="debug" />
            <SelectItem value="info" text="info" />
            <SelectItem value="warning" text="warning" />
            <SelectItem value="error" text="error" />
            <SelectItem value="critical" text="critical" />
          </Select>
          <Select
            id="filter-limit"
            labelText="Limit"
            size="sm"
            value={String(limit)}
            onChange={(e: any) => setLimit(Number(e.target.value))}
            style={{ minWidth: '6rem' }}
          >
            <SelectItem value="25" text="25" />
            <SelectItem value="50" text="50" />
            <SelectItem value="100" text="100" />
            <SelectItem value="250" text="250" />
            <SelectItem value="500" text="500" />
          </Select>
        </div>

        {loading && <InlineLoading description="Loading event log..." />}
        {error && <InlineNotification kind="error" title="Error" subtitle={error} lowContrast />}

        {!loading && !error && (
          <DataTable rows={rows} headers={HEADERS} isSortable>
            {({ rows, headers, getHeaderProps, getRowProps, getTableProps, onInputChange }: any) => (
              <TableContainer>
                <TableToolbar>
                  <TableToolbarContent>
                    <TableToolbarSearch onChange={(e: any) => {
                      onInputChange(e);
                      setSearch(e.target?.value || '');
                    }} />
                  </TableToolbarContent>
                </TableToolbar>
                <Table {...getTableProps()}>
                  <TableHead>
                    <TableRow>
                      <TableExpandHeader />
                      {headers.map((header: any) => (
                        <TableHeader key={header.key} {...getHeaderProps({ header })}>
                          {header.header}
                        </TableHeader>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rows.map((row: any) => {
                      const evt = filteredEvents.find((e) => e.id === row.id);
                      return (
                        <>
                          <TableExpandRow key={row.id} {...getRowProps({ row })}>
                            {row.cells.map((cell: any) => (
                              <TableCell key={cell.id}>
                                {cell.info.header === 'severity' ? (
                                  <Tag size="sm" type={SEVERITY_TAG_KIND[cell.value] || 'gray'}>{cell.value}</Tag>
                                ) : cell.info.header === 'subscriber_count' ? (
                                  <span>{cell.value}</span>
                                ) : (
                                  cell.value
                                )}
                              </TableCell>
                            ))}
                          </TableExpandRow>
                          <TableExpandedRow key={`${row.id}-expanded`} colSpan={headers.length + 1}>
                            {evt && (
                              <div style={{ padding: '1rem' }}>
                                <div style={{ marginBottom: '0.5rem' }}>
                                  <strong>Event Key:</strong> {evt.event_key}
                                </div>
                                <div style={{ marginBottom: '0.5rem' }}>
                                  <strong>Published By:</strong> {evt.published_by || '-'} ({evt.published_by_type})
                                </div>
                                {evt.target_entity_type && (
                                  <div style={{ marginBottom: '0.5rem' }}>
                                    <strong>Target:</strong> {evt.target_entity_type}:{evt.target_entity_id}
                                  </div>
                                )}
                                <div style={{ marginBottom: '0.5rem' }}>
                                  <strong>Delivered:</strong> {evt.delivered_count}/{evt.subscriber_count} subscribers
                                </div>
                                <div>
                                  <strong>Payload:</strong>
                                  <pre style={{ marginTop: '0.5rem', padding: '0.75rem', background: '#f4f4f4', borderRadius: '4px', fontSize: '0.8125rem', fontFamily: 'monospace', whiteSpace: 'pre-wrap', wordBreak: 'break-all', maxHeight: '16rem', overflow: 'auto' }}>
                                    {JSON.stringify(evt.payload, null, 2)}
                                  </pre>
                                </div>
                              </div>
                            )}
                          </TableExpandedRow>
                        </>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </DataTable>
        )}
      </div>
    </Theme>
  );
}
