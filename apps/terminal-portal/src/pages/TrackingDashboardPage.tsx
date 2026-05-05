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
  Dropdown,
  InlineNotification,
  InlineLoading,
  Tile,
  ClickableTile,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Renew,
  Activity,
  UserMultiple,
  PageFirst,
  Time,
  Settings,
  ChartBar,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { trackingAnalyticsSDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { TrackingAggregateResult } from '../sdk/index';

const PORTAL_OPTIONS = [
  { id: 'all', text: 'All Portals' },
  { id: 'terminal', text: 'Terminal' },
  { id: 'counterparty', text: 'Counterparty' },
  { id: 'company', text: 'Company' },
  { id: 'customer', text: 'Customer' },
];

const RANGE_OPTIONS = [
  { id: '1d', text: 'Today', days: 1 },
  { id: '7d', text: 'Last 7 days', days: 7 },
  { id: '30d', text: 'Last 30 days', days: 30 },
];

export default function TrackingDashboardPage() {
  usePageTracking('tracking-dashboard');
  const navigate = useNavigate();
  const { logout, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [selectedPortal, setSelectedPortal] = useState('all');
  const [selectedRange, setSelectedRange] = useState('7d');

  // Stats
  const [totalEvents, setTotalEvents] = useState(0);
  const [uniqueUsers, setUniqueUsers] = useState(0);
  const [activeSessions, setActiveSessions] = useState(0);
  const [avgTimeOnPage, setAvgTimeOnPage] = useState(0);

  // Aggregated data
  const [dailyData, setDailyData] = useState<{ date: string; count: number; uniqueUsers: number }[]>([]);
  const [topPages, setTopPages] = useState<{ page: string; count: number; uniqueUsers: number }[]>([]);
  const [portalDist, setPortalDist] = useState<{ portal: string; count: number }[]>([]);
  const [recentEvents, setRecentEvents] = useState<Record<string, unknown>[]>([]);

  const rangeConfig = RANGE_OPTIONS.find(r => r.id === selectedRange) || RANGE_OPTIONS[1];
  const dateFrom = new Date(Date.now() - rangeConfig.days * 24 * 60 * 60 * 1000).toISOString();
  const dateTo = new Date().toISOString();
  const portalFilter = selectedPortal === 'all' ? undefined : selectedPortal;

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [totalRes, dailyRes, pageRes, portalRes, sessionsRes, recentRes] = await Promise.all([
        trackingAnalyticsSDK.aggregate('all', 'total', dateFrom, dateTo, portalFilter),
        trackingAnalyticsSDK.aggregate('all', 'day', dateFrom, dateTo, portalFilter),
        trackingAnalyticsSDK.aggregate('page_views', 'page', dateFrom, dateTo, portalFilter),
        trackingAnalyticsSDK.aggregate('all', 'portal', dateFrom, dateTo),
        trackingAnalyticsSDK.getSessions({ active: true }),
        trackingAnalyticsSDK.query({
          portal: portalFilter,
          dateFrom,
          dateTo,
        }, 50, 0),
      ]);

      // Stats tiles
      const totalData = (totalRes as TrackingAggregateResult).data as { totalEvents: number; uniqueUsers: number; avgTimeOnPageMs: number };
      setTotalEvents(totalData.totalEvents || 0);
      setUniqueUsers(totalData.uniqueUsers || 0);
      setAvgTimeOnPage(totalData.avgTimeOnPageMs || 0);
      setActiveSessions(sessionsRes.sessions?.filter(s => s.is_active).length || 0);

      // Daily chart data
      setDailyData(Array.isArray((dailyRes as TrackingAggregateResult).data) ? (dailyRes as TrackingAggregateResult).data as { date: string; count: number; uniqueUsers: number }[] : []);

      // Top pages
      setTopPages(Array.isArray((pageRes as TrackingAggregateResult).data) ? ((pageRes as TrackingAggregateResult).data as { page: string; count: number; uniqueUsers: number }[]).slice(0, 10) : []);

      // Portal distribution
      setPortalDist(Array.isArray((portalRes as TrackingAggregateResult).data) ? (portalRes as TrackingAggregateResult).data as { portal: string; count: number }[] : []);

      // Recent events
      setRecentEvents(recentRes.events || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tracking data');
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, portalFilter]);

  useEffect(() => { loadData(); }, [loadData]);

  const formatTime = (ms: number): string => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  const portalColor = (portal: string): 'blue' | 'green' | 'purple' | 'teal' => {
    switch (portal) {
      case 'terminal': return 'blue';
      case 'counterparty': return 'green';
      case 'company': return 'purple';
      case 'customer': return 'teal';
      default: return 'blue';
    }
  };

  const recentHeaders = [
    { key: 'time', header: 'Time' },
    { key: 'portal', header: 'Portal' },
    { key: 'event_type', header: 'Event' },
    { key: 'page_url', header: 'Page' },
    { key: 'user_id', header: 'User' },
  ];

  const recentRows = recentEvents.map((evt, i) => ({
    id: String(i),
    time: evt.server_timestamp ? new Date(evt.server_timestamp as string).toLocaleTimeString() : '-',
    portal: evt.portal || '-',
    event_type: evt.event_type || '-',
    page_url: evt.page_url || '-',
    user_id: evt.user_id ? String(evt.user_id).substring(0, 12) + '...' : 'anon',
  }));

  return (
    <Theme theme="g100">
      <Header aria-label="Tracking Dashboard">
        <HeaderName prefix="LAO">Tracking Analytics</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Logout" onClick={() => { logout(); navigate('/'); }}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
          <Button kind="ghost" size="sm" renderIcon={ArrowLeft} onClick={() => navigate('/dashboard')}>
            Dashboard
          </Button>
          <h2 style={{ margin: 0, flex: 1 }}>Event Tracking</h2>
          <Button kind="ghost" size="sm" renderIcon={Settings} onClick={() => navigate('/admin/tracking/config')}>
            Config
          </Button>
          <Dropdown
            id="portal-filter"
            size="sm"
            label="Portal"
            items={PORTAL_OPTIONS}
            itemToString={(item: { text: string } | null) => item?.text || ''}
            selectedItem={PORTAL_OPTIONS.find(p => p.id === selectedPortal)}
            onChange={({ selectedItem }: { selectedItem: { id: string } | null }) => setSelectedPortal(selectedItem?.id || 'all')}
          />
          <Dropdown
            id="range-filter"
            size="sm"
            label="Range"
            items={RANGE_OPTIONS}
            itemToString={(item: { text: string } | null) => item?.text || ''}
            selectedItem={RANGE_OPTIONS.find(r => r.id === selectedRange)}
            onChange={({ selectedItem }: { selectedItem: { id: string } | null }) => setSelectedRange(selectedItem?.id || '7d')}
          />
          <Button kind="ghost" size="sm" renderIcon={Renew} onClick={loadData} disabled={loading}>
            Refresh
          </Button>
        </div>

        {error && (
          <InlineNotification kind="error" title="Error" subtitle={error} lowContrast style={{ marginBottom: '1rem' }} />
        )}

        {loading ? (
          <InlineLoading description="Loading tracking data..." />
        ) : (
          <>
            {/* Stats Tiles */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '2rem' }}>
              <Tile style={{ textAlign: 'center' }}>
                <Activity size={24} style={{ marginBottom: '0.5rem', color: '#0f62fe' }} />
                <div style={{ fontSize: '2rem', fontWeight: 600 }}>{totalEvents.toLocaleString()}</div>
                <div style={{ fontSize: '0.875rem', color: '#a8a8a8' }}>Events ({rangeConfig.text})</div>
              </Tile>
              <Tile style={{ textAlign: 'center' }}>
                <UserMultiple size={24} style={{ marginBottom: '0.5rem', color: '#198038' }} />
                <div style={{ fontSize: '2rem', fontWeight: 600 }}>{uniqueUsers.toLocaleString()}</div>
                <div style={{ fontSize: '0.875rem', color: '#a8a8a8' }}>Unique Users</div>
              </Tile>
              <Tile style={{ textAlign: 'center' }}>
                <PageFirst size={24} style={{ marginBottom: '0.5rem', color: '#6929c4' }} />
                <div style={{ fontSize: '2rem', fontWeight: 600 }}>{activeSessions}</div>
                <div style={{ fontSize: '0.875rem', color: '#a8a8a8' }}>Active Sessions</div>
              </Tile>
              <Tile style={{ textAlign: 'center' }}>
                <Time size={24} style={{ marginBottom: '0.5rem', color: '#a56eff' }} />
                <div style={{ fontSize: '2rem', fontWeight: 600 }}>{formatTime(avgTimeOnPage)}</div>
                <div style={{ fontSize: '0.875rem', color: '#a8a8a8' }}>Avg Time on Page</div>
              </Tile>
            </div>

            {/* Charts row */}
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem', marginBottom: '2rem' }}>
              {/* Events over time */}
              <Tile>
                <h4 style={{ marginBottom: '1rem' }}>Events Over Time</h4>
                {dailyData.length === 0 ? (
                  <p style={{ color: '#a8a8a8' }}>No data for the selected period</p>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: '2px', height: '200px' }}>
                    {dailyData.map((d, i) => {
                      const max = Math.max(...dailyData.map(dd => dd.count), 1);
                      const height = Math.max((d.count / max) * 180, 2);
                      return (
                        <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                          <div
                            style={{
                              width: '100%',
                              maxWidth: '40px',
                              height: `${height}px`,
                              backgroundColor: '#0f62fe',
                              borderRadius: '2px 2px 0 0',
                            }}
                            title={`${d.date}: ${d.count} events, ${d.uniqueUsers} users`}
                          />
                          {dailyData.length <= 14 && (
                            <div style={{ fontSize: '0.625rem', color: '#a8a8a8', marginTop: '4px', transform: 'rotate(-45deg)', whiteSpace: 'nowrap' }}>
                              {d.date.substring(5)}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Tile>

              {/* Portal distribution */}
              <Tile>
                <h4 style={{ marginBottom: '1rem' }}>Portal Distribution</h4>
                {portalDist.length === 0 ? (
                  <p style={{ color: '#a8a8a8' }}>No data</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {portalDist.map((p, i) => {
                      const totalP = portalDist.reduce((s, pp) => s + pp.count, 0);
                      const pct = totalP > 0 ? Math.round((p.count / totalP) * 100) : 0;
                      return (
                        <div key={i}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                            <Tag type={portalColor(p.portal)} size="sm">{p.portal}</Tag>
                            <span style={{ fontSize: '0.875rem' }}>{p.count.toLocaleString()} ({pct}%)</span>
                          </div>
                          <div style={{ height: '8px', backgroundColor: '#393939', borderRadius: '4px' }}>
                            <div style={{ height: '100%', width: `${pct}%`, backgroundColor: '#0f62fe', borderRadius: '4px' }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </Tile>
            </div>

            {/* Top Pages */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '2rem' }}>
              <Tile>
                <h4 style={{ marginBottom: '1rem' }}>Top Pages</h4>
                {topPages.length === 0 ? (
                  <p style={{ color: '#a8a8a8' }}>No page view data</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {topPages.map((p, i) => (
                      <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem', padding: '4px 0', borderBottom: '1px solid #393939' }}>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '70%' }}>{p.page}</span>
                        <span>{p.count.toLocaleString()} views</span>
                      </div>
                    ))}
                  </div>
                )}
              </Tile>

              <ClickableTile onClick={() => navigate('/admin/tracking/config')}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
                  <ChartBar size={20} />
                  <h4 style={{ margin: 0 }}>Quick Actions</h4>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem' }}>
                  <div>Configure tracked events and portals</div>
                  <div>Adjust sample rates and privacy settings</div>
                  <div>Enable/disable event categories</div>
                </div>
              </ClickableTile>
            </div>

            {/* Recent Events Stream */}
            <Tile>
              <h4 style={{ marginBottom: '1rem' }}>Live Event Stream (Last 50)</h4>
              <DataTable rows={recentRows} headers={recentHeaders}>
                {({ rows, headers, getTableProps, getHeaderProps, getRowProps }: {
                  rows: { id: string; cells: { id: string; value: string }[] }[];
                  headers: { key: string; header: string }[];
                  getTableProps: () => Record<string, unknown>;
                  getHeaderProps: (opts: { header: { key: string; header: string } }) => Record<string, unknown>;
                  getRowProps: (opts: { row: { id: string } }) => Record<string, unknown>;
                }) => (
                  <TableContainer>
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
                        {rows.map((row) => (
                          <TableRow key={row.id} {...getRowProps({ row })}>
                            {row.cells.map((cell) => (
                              <TableCell key={cell.id}>
                                {cell.id.includes('portal') ? (
                                  <Tag type={portalColor(String(cell.value))} size="sm">{cell.value}</Tag>
                                ) : cell.value}
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </DataTable>
            </Tile>
          </>
        )}
      </div>
    </Theme>
  );
}
