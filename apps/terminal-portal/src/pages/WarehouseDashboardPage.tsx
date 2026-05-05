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
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  Modal,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Renew,
  DataBase,
  ChartBar,
  Download,
  Play,
  Calendar,
  Analytics,
  Dashboard,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { warehouseSDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { DailyMetric, WeeklyRollup, MonthlyRollup, FeatureRow } from '../sdk/index';

const GRANULARITY_OPTIONS = [
  { id: 'total', text: 'Total (all combined)' },
  { id: 'portal', text: 'By Portal' },
  { id: 'user', text: 'By User' },
  { id: 'event_type', text: 'By Event Type' },
];

const PORTAL_OPTIONS = [
  { id: '', text: 'All Portals' },
  { id: 'terminal', text: 'Terminal' },
  { id: 'counterparty', text: 'Counterparty' },
  { id: 'company', text: 'Company' },
  { id: 'customer', text: 'Customer' },
];

const RANGE_OPTIONS = [
  { id: '7d', text: 'Last 7 days', days: 7 },
  { id: '30d', text: 'Last 30 days', days: 30 },
  { id: '90d', text: 'Last 90 days', days: 90 },
];

function formatNum(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  return n.toLocaleString();
}

function formatPct(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  const sign = n > 0 ? '+' : '';
  return `${sign}${n.toFixed(1)}%`;
}

function formatMs(ms: number | null | undefined): string {
  if (!ms) return '—';
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export default function WarehouseDashboardPage() {
  usePageTracking('warehouse-dashboard');
  const navigate = useNavigate();
  const { logout, user } = useAuth();

  // State
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState(RANGE_OPTIONS[1]);
  const [granularity, setGranularity] = useState(GRANULARITY_OPTIONS[0]);
  const [portalFilter, setPortalFilter] = useState(PORTAL_OPTIONS[0]);

  // Data
  const [dailyMetrics, setDailyMetrics] = useState<DailyMetric[]>([]);
  const [weeklyRollups, setWeeklyRollups] = useState<WeeklyRollup[]>([]);
  const [monthlyRollups, setMonthlyRollups] = useState<MonthlyRollup[]>([]);
  const [features, setFeatures] = useState<FeatureRow[]>([]);
  const [dailyTotal, setDailyTotal] = useState(0);
  const [weeklyTotal, setWeeklyTotal] = useState(0);
  const [monthlyTotal, setMonthlyTotal] = useState(0);
  const [featuresTotal, setFeaturesTotal] = useState(0);

  // Aggregation modal
  const [showAggModal, setShowAggModal] = useState(false);
  const [aggType, setAggType] = useState<'nightly' | 'weekly' | 'monthly'>('nightly');
  const [aggRunning, setAggRunning] = useState(false);
  const [aggResult, setAggResult] = useState<string | null>(null);

  const dateFrom = new Date(Date.now() - range.days * 86400000).toISOString().substring(0, 10);
  const dateTo = new Date().toISOString().substring(0, 10);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const baseParams = {
        granularity: granularity.id as 'total' | 'portal' | 'user' | 'event_type',
        portal: portalFilter.id || undefined,
        dateFrom,
        dateTo,
        pageSize: 100,
      };

      const [dailyRes, weeklyRes, monthlyRes, featRes] = await Promise.all([
        warehouseSDK.getDailyMetrics(baseParams).catch(() => ({ data: [], pagination: { total: 0, page: 1, pageSize: 100, totalPages: 0 } })),
        warehouseSDK.getWeeklyRollups({ ...baseParams, granularity: 'total' }).catch(() => ({ data: [], pagination: { total: 0, page: 1, pageSize: 100, totalPages: 0 } })),
        warehouseSDK.getMonthlyRollups({ ...baseParams, granularity: 'total' }).catch(() => ({ data: [], pagination: { total: 0, page: 1, pageSize: 100, totalPages: 0 } })),
        warehouseSDK.getFeatures({ entityType: 'user', featureGroup: 'engagement', pageSize: 50 }).catch(() => ({ data: [], pagination: { total: 0, page: 1, pageSize: 50, totalPages: 0 } })),
      ]);

      setDailyMetrics(dailyRes.data as DailyMetric[]);
      setDailyTotal(dailyRes.pagination.total);
      setWeeklyRollups(weeklyRes.data as WeeklyRollup[]);
      setWeeklyTotal(weeklyRes.pagination.total);
      setMonthlyRollups(monthlyRes.data as MonthlyRollup[]);
      setMonthlyTotal(monthlyRes.pagination.total);
      setFeatures(featRes.data as FeatureRow[]);
      setFeaturesTotal(featRes.pagination.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load warehouse data');
    } finally {
      setLoading(false);
    }
  }, [granularity.id, portalFilter.id, dateFrom, dateTo]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleRunAggregation = async () => {
    setAggRunning(true);
    setAggResult(null);
    try {
      let result;
      if (aggType === 'nightly') result = await warehouseSDK.triggerNightlyAggregation();
      else if (aggType === 'weekly') result = await warehouseSDK.triggerWeeklyAggregation();
      else result = await warehouseSDK.triggerMonthlyAggregation();
      setAggResult(`Processed ${result.tenants_processed} tenants, created ${result.total_rows_created} rows in ${result.duration_ms}ms`);
      loadData();
    } catch (err) {
      setAggResult(`Error: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setAggRunning(false);
    }
  };

  const handleExport = async (table: 'daily' | 'weekly' | 'monthly' | 'features') => {
    try {
      await warehouseSDK.exportData({
        table,
        format: 'csv',
        granularity: granularity.id,
        portal: portalFilter.id || undefined,
        dateFrom,
        dateTo,
      });
    } catch {
      setError('Export failed');
    }
  };

  // Summary stats from daily metrics
  const totalEvents = dailyMetrics.reduce((s, d) => s + (d.total_events || 0), 0);
  const totalUsers = dailyMetrics.reduce((s, d) => s + (d.unique_users || 0), 0);
  const totalSessions = dailyMetrics.reduce((s, d) => s + (d.unique_sessions || 0), 0);
  const totalPageViews = dailyMetrics.reduce((s, d) => s + (d.page_views || 0), 0);

  const ADMIN_ROLES = ['platform_admin', 'org_admin', 'super_admin', 'dev'];
  const isAdmin = user?.role && ADMIN_ROLES.includes(user.role);

  return (
    <Theme theme="g100">
      <Header aria-label="Warehouse Dashboard">
        <HeaderName prefix="">Data Warehouse</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/dashboard')}>
            <ArrowLeft size={20} />
          </HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem 2rem', maxWidth: 1400, margin: '0 auto' }}>
        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            onClose={() => setError(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {/* Controls */}
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <Dropdown
            id="range-select"
            titleText="Time Range"
            items={RANGE_OPTIONS}
            itemToString={(item: typeof RANGE_OPTIONS[0]) => item?.text || ''}
            selectedItem={range}
            onChange={({ selectedItem }: { selectedItem: typeof RANGE_OPTIONS[0] }) => selectedItem && setRange(selectedItem)}
            size="sm"
          />
          <Dropdown
            id="granularity-select"
            titleText="Granularity"
            items={GRANULARITY_OPTIONS}
            itemToString={(item: typeof GRANULARITY_OPTIONS[0]) => item?.text || ''}
            selectedItem={granularity}
            onChange={({ selectedItem }: { selectedItem: typeof GRANULARITY_OPTIONS[0] }) => selectedItem && setGranularity(selectedItem)}
            size="sm"
          />
          <Dropdown
            id="portal-select"
            titleText="Portal"
            items={PORTAL_OPTIONS}
            itemToString={(item: typeof PORTAL_OPTIONS[0]) => item?.text || ''}
            selectedItem={portalFilter}
            onChange={({ selectedItem }: { selectedItem: typeof PORTAL_OPTIONS[0] }) => selectedItem && setPortalFilter(selectedItem)}
            size="sm"
          />
          <Button kind="ghost" size="sm" renderIcon={Renew} onClick={loadData} disabled={loading}>
            Refresh
          </Button>
          {isAdmin && (
            <Button kind="tertiary" size="sm" renderIcon={Play} onClick={() => setShowAggModal(true)}>
              Run Aggregation
            </Button>
          )}
        </div>

        {loading ? (
          <InlineLoading description="Loading warehouse data..." />
        ) : (
          <>
            {/* Summary Tiles */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
              <Tile>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Total Events</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{formatNum(totalEvents)}</div>
                <div style={{ opacity: 0.5, fontSize: '0.7rem' }}>{formatNum(dailyTotal)} daily rows</div>
              </Tile>
              <Tile>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Unique Users</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{formatNum(totalUsers)}</div>
              </Tile>
              <Tile>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Sessions</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{formatNum(totalSessions)}</div>
              </Tile>
              <Tile>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Page Views</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{formatNum(totalPageViews)}</div>
              </Tile>
              <Tile>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Weekly Rollups</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{formatNum(weeklyTotal)}</div>
              </Tile>
              <Tile>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Monthly Rollups</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{formatNum(monthlyTotal)}</div>
              </Tile>
              <Tile>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>ML Features</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{formatNum(featuresTotal)}</div>
              </Tile>
            </div>

            {/* Tabs for different warehouse tables */}
            <Tabs>
              <TabList aria-label="Warehouse tables">
                <Tab renderIcon={Calendar}>Daily Metrics</Tab>
                <Tab renderIcon={ChartBar}>Weekly Rollups</Tab>
                <Tab renderIcon={Dashboard}>Monthly Rollups</Tab>
                <Tab renderIcon={Analytics}>ML Features</Tab>
              </TabList>
              <TabPanels>
                {/* Daily Metrics Tab */}
                <TabPanel>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <span style={{ opacity: 0.7 }}>{formatNum(dailyTotal)} rows</span>
                    <Button kind="ghost" size="sm" renderIcon={Download} onClick={() => handleExport('daily')}>Export CSV</Button>
                  </div>
                  <DataTable
                    rows={dailyMetrics.map(d => ({ ...d, id: d.id }))}
                    headers={[
                      { key: 'metric_date', header: 'Date' },
                      { key: 'portal', header: 'Portal' },
                      { key: 'granularity', header: 'Granularity' },
                      { key: 'total_events', header: 'Events' },
                      { key: 'unique_users', header: 'Users' },
                      { key: 'page_views', header: 'Page Views' },
                      { key: 'clicks', header: 'Clicks' },
                      { key: 'form_submits', header: 'Forms' },
                      { key: 'document_opens', header: 'Docs' },
                      { key: 'avg_time_on_page_ms', header: 'Avg Time' },
                      { key: 'avg_scroll_depth_pct', header: 'Scroll %' },
                      { key: 'login_count', header: 'Logins' },
                    ]}
                    isSortable
                    size="sm"
                  >
                    {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                      <TableContainer>
                        <Table {...getTableProps()}>
                          <TableHead>
                            <TableRow>
                              {headers.map(header => (
                                <TableHeader {...getHeaderProps({ header })} key={header.key}>
                                  {header.header}
                                </TableHeader>
                              ))}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {rows.map(row => (
                              <TableRow {...getRowProps({ row })} key={row.id}>
                                {row.cells.map(cell => (
                                  <TableCell key={cell.id}>
                                    {cell.info.header === 'portal' && cell.value ? (
                                      <Tag type="blue" size="sm">{cell.value}</Tag>
                                    ) : cell.info.header === 'avg_time_on_page_ms' ? (
                                      formatMs(cell.value)
                                    ) : cell.info.header === 'avg_scroll_depth_pct' ? (
                                      cell.value ? `${cell.value}%` : '—'
                                    ) : (
                                      cell.value ?? '—'
                                    )}
                                  </TableCell>
                                ))}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    )}
                  </DataTable>
                </TabPanel>

                {/* Weekly Rollups Tab */}
                <TabPanel>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <span style={{ opacity: 0.7 }}>{formatNum(weeklyTotal)} rows</span>
                    <Button kind="ghost" size="sm" renderIcon={Download} onClick={() => handleExport('weekly')}>Export CSV</Button>
                  </div>
                  <DataTable
                    rows={weeklyRollups.map(w => ({ ...w, id: w.id }))}
                    headers={[
                      { key: 'week_start', header: 'Week Start' },
                      { key: 'week_end', header: 'Week End' },
                      { key: 'portal', header: 'Portal' },
                      { key: 'total_events', header: 'Events' },
                      { key: 'unique_users', header: 'Users' },
                      { key: 'page_views', header: 'Page Views' },
                      { key: 'active_days', header: 'Active Days' },
                      { key: 'wow_events_change_pct', header: 'WoW Events' },
                      { key: 'wow_users_change_pct', header: 'WoW Users' },
                    ]}
                    isSortable
                    size="sm"
                  >
                    {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                      <TableContainer>
                        <Table {...getTableProps()}>
                          <TableHead>
                            <TableRow>
                              {headers.map(header => (
                                <TableHeader {...getHeaderProps({ header })} key={header.key}>
                                  {header.header}
                                </TableHeader>
                              ))}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {rows.map(row => (
                              <TableRow {...getRowProps({ row })} key={row.id}>
                                {row.cells.map(cell => (
                                  <TableCell key={cell.id}>
                                    {cell.info.header === 'portal' && cell.value ? (
                                      <Tag type="blue" size="sm">{cell.value}</Tag>
                                    ) : cell.info.header.startsWith('wow_') ? (
                                      <span style={{ color: cell.value > 0 ? '#42be65' : cell.value < 0 ? '#da1e28' : 'inherit' }}>
                                        {formatPct(cell.value)}
                                      </span>
                                    ) : (
                                      cell.value ?? '—'
                                    )}
                                  </TableCell>
                                ))}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    )}
                  </DataTable>
                </TabPanel>

                {/* Monthly Rollups Tab */}
                <TabPanel>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <span style={{ opacity: 0.7 }}>{formatNum(monthlyTotal)} rows</span>
                    <Button kind="ghost" size="sm" renderIcon={Download} onClick={() => handleExport('monthly')}>Export CSV</Button>
                  </div>
                  <DataTable
                    rows={monthlyRollups.map(m => ({ ...m, id: m.id }))}
                    headers={[
                      { key: 'year_month', header: 'Month' },
                      { key: 'portal', header: 'Portal' },
                      { key: 'total_events', header: 'Events' },
                      { key: 'unique_users', header: 'Users' },
                      { key: 'page_views', header: 'Page Views' },
                      { key: 'active_days', header: 'Active Days' },
                      { key: 'active_weeks', header: 'Active Weeks' },
                      { key: 'mom_events_change_pct', header: 'MoM Events' },
                      { key: 'yoy_events_change_pct', header: 'YoY Events' },
                    ]}
                    isSortable
                    size="sm"
                  >
                    {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                      <TableContainer>
                        <Table {...getTableProps()}>
                          <TableHead>
                            <TableRow>
                              {headers.map(header => (
                                <TableHeader {...getHeaderProps({ header })} key={header.key}>
                                  {header.header}
                                </TableHeader>
                              ))}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {rows.map(row => (
                              <TableRow {...getRowProps({ row })} key={row.id}>
                                {row.cells.map(cell => (
                                  <TableCell key={cell.id}>
                                    {cell.info.header === 'portal' && cell.value ? (
                                      <Tag type="blue" size="sm">{cell.value}</Tag>
                                    ) : (cell.info.header.startsWith('mom_') || cell.info.header.startsWith('yoy_')) ? (
                                      <span style={{ color: cell.value > 0 ? '#42be65' : cell.value < 0 ? '#da1e28' : 'inherit' }}>
                                        {formatPct(cell.value)}
                                      </span>
                                    ) : (
                                      cell.value ?? '—'
                                    )}
                                  </TableCell>
                                ))}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    )}
                  </DataTable>
                </TabPanel>

                {/* ML Features Tab */}
                <TabPanel>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                    <span style={{ opacity: 0.7 }}>{formatNum(featuresTotal)} features</span>
                    <Button kind="ghost" size="sm" renderIcon={Download} onClick={() => handleExport('features')}>Export CSV</Button>
                  </div>
                  <DataTable
                    rows={features.map(f => ({ ...f, id: f.id }))}
                    headers={[
                      { key: 'entity_type', header: 'Entity Type' },
                      { key: 'entity_id', header: 'Entity' },
                      { key: 'feature_group', header: 'Group' },
                      { key: 'feature_name', header: 'Feature' },
                      { key: 'value_numeric', header: 'Value' },
                      { key: 'window_type', header: 'Window' },
                      { key: 'confidence', header: 'Confidence' },
                      { key: 'data_points', header: 'Data Points' },
                      { key: 'computed_at', header: 'Computed' },
                    ]}
                    isSortable
                    size="sm"
                  >
                    {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                      <TableContainer>
                        <Table {...getTableProps()}>
                          <TableHead>
                            <TableRow>
                              {headers.map(header => (
                                <TableHeader {...getHeaderProps({ header })} key={header.key}>
                                  {header.header}
                                </TableHeader>
                              ))}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {rows.map(row => (
                              <TableRow {...getRowProps({ row })} key={row.id}>
                                {row.cells.map(cell => (
                                  <TableCell key={cell.id}>
                                    {cell.info.header === 'feature_group' ? (
                                      <Tag type="teal" size="sm">{cell.value}</Tag>
                                    ) : cell.info.header === 'window_type' ? (
                                      <Tag type="cool-gray" size="sm">{cell.value}</Tag>
                                    ) : cell.info.header === 'confidence' ? (
                                      cell.value != null ? `${(cell.value * 100).toFixed(0)}%` : '—'
                                    ) : cell.info.header === 'value_numeric' ? (
                                      cell.value != null ? Number(cell.value).toFixed(3) : '—'
                                    ) : cell.info.header === 'computed_at' ? (
                                      cell.value ? new Date(cell.value).toLocaleString() : '—'
                                    ) : (
                                      cell.value ?? '—'
                                    )}
                                  </TableCell>
                                ))}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    )}
                  </DataTable>
                </TabPanel>
              </TabPanels>
            </Tabs>
          </>
        )}

        {/* Aggregation Modal */}
        <Modal
          open={showAggModal}
          onRequestClose={() => { setShowAggModal(false); setAggResult(null); }}
          modalHeading="Run Manual Aggregation"
          primaryButtonText={aggRunning ? 'Running...' : 'Run'}
          secondaryButtonText="Cancel"
          onRequestSubmit={handleRunAggregation}
          primaryButtonDisabled={aggRunning}
        >
          <p style={{ marginBottom: '1rem' }}>
            Select an aggregation type to run manually. This is normally handled by cron jobs.
          </p>
          <Dropdown
            id="agg-type"
            titleText="Aggregation Type"
            items={[
              { id: 'nightly', text: 'Nightly (tracking_events → daily_metrics + features)' },
              { id: 'weekly', text: 'Weekly (daily_metrics → weekly_rollups)' },
              { id: 'monthly', text: 'Monthly (daily/weekly → monthly_rollups)' },
            ]}
            itemToString={(item: { text: string }) => item?.text || ''}
            selectedItem={{ id: aggType, text: '' }}
            onChange={({ selectedItem }: { selectedItem: { id: string } }) => selectedItem && setAggType(selectedItem.id as 'nightly' | 'weekly' | 'monthly')}
          />
          {aggRunning && <InlineLoading description="Running aggregation..." style={{ marginTop: '1rem' }} />}
          {aggResult && (
            <InlineNotification
              kind={aggResult.startsWith('Error') ? 'error' : 'success'}
              title={aggResult.startsWith('Error') ? 'Failed' : 'Complete'}
              subtitle={aggResult}
              style={{ marginTop: '1rem' }}
            />
          )}
        </Modal>
      </div>
    </Theme>
  );
}
