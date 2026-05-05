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
  Tile,
  Grid,
  Column,
  Tag,
  Button,
  Dropdown,
  InlineLoading,
  InlineNotification,
  DataTable,
  Table,
  TableHead,
  TableRow,
  TableHeader,
  TableBody,
  TableCell,
  TableContainer,
} from '@carbon/react';
import { Logout, Renew } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { portfolioSDK } from '../lib/sdk';
import type { PortfolioGroup, BenchmarkResult, PortfolioCompanySummary } from '../sdk/index';

const BENCH_HEADERS = [
  { key: 'kpiKey', header: 'KPI' },
  { key: 'companyValue', header: 'Company' },
  { key: 'groupAvg', header: 'Group Avg' },
  { key: 'groupMedian', header: 'Median' },
  { key: 'groupMin', header: 'Min' },
  { key: 'groupMax', header: 'Max' },
  { key: 'percentileRank', header: 'Percentile' },
  { key: 'rank', header: 'Rank' },
  { key: 'companyTrend', header: 'Company Trend' },
  { key: 'groupTrend', header: 'Group Trend' },
];

const KPI_LABELS: Record<string, string> = {
  health_score: 'Health Score',
  module_adoption_pct: 'Module Adoption %',
  employee_count: 'Employee Count',
  active_employee_pct: 'Active Employee %',
  revenue_monthly: 'Monthly Revenue',
  revenue_growth_pct: 'Revenue Growth %',
  customer_count: 'Customer Count',
  customer_churn_pct: 'Churn Rate %',
};

const TREND_TAG: Record<string, 'green' | 'red' | 'gray'> = {
  improving: 'green',
  declining: 'red',
  stable: 'gray',
};

export default function PortfolioBenchmarkPage() {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const [groups, setGroups] = useState<PortfolioGroup[]>([]);
  const [companies, setCompanies] = useState<PortfolioCompanySummary[]>([]);
  const [selectedCompany, setSelectedCompany] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [benchmarks, setBenchmarks] = useState<BenchmarkResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [initLoading, setInitLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const init = async () => {
      try {
        const [groupsRes, dashRes] = await Promise.all([
          portfolioSDK.listGroups(),
          portfolioSDK.getDashboard(),
        ]);
        setGroups(groupsRes.groups);
        const allCompanies = [...dashRes.topPerformers, ...dashRes.needsAttention];
        const unique = Array.from(new Map(allCompanies.map(c => [c.company_id, c])).values());
        setCompanies(unique);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load');
      } finally {
        setInitLoading(false);
      }
    };
    init();
  }, []);

  const computeBenchmark = useCallback(async () => {
    if (!selectedCompany || !selectedGroup) return;
    setLoading(true);
    setError(null);
    try {
      const result = await portfolioSDK.computeBenchmark(selectedCompany, selectedGroup);
      setBenchmarks(result.benchmarks);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to compute benchmarks');
    } finally {
      setLoading(false);
    }
  }, [selectedCompany, selectedGroup]);

  const rows = benchmarks.map((b, i) => ({
    id: String(i),
    kpiKey: KPI_LABELS[b.kpiKey] || b.kpiKey,
    companyValue: typeof b.companyValue === 'number' ? b.companyValue.toFixed(2) : '-',
    groupAvg: typeof b.groupAvg === 'number' ? b.groupAvg.toFixed(2) : '-',
    groupMedian: typeof b.groupMedian === 'number' ? b.groupMedian.toFixed(2) : '-',
    groupMin: typeof b.groupMin === 'number' ? b.groupMin.toFixed(2) : '-',
    groupMax: typeof b.groupMax === 'number' ? b.groupMax.toFixed(2) : '-',
    percentileRank: `${b.percentileRank?.toFixed(1) || 0}%`,
    rank: `${b.rankPosition}/${b.totalInGroup}`,
    companyTrend: b.companyTrend,
    groupTrend: b.groupTrend,
  }));

  return (
    <Theme theme="g100">
      <Header aria-label="Portfolio Benchmarks">
        <HeaderName prefix="Certus">Benchmarks</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Logout" onClick={signOut}><Logout size={20} /></HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '3rem 2rem 2rem' }}>
        <Breadcrumb style={{ marginBottom: '1rem' }}>
          <BreadcrumbItem href="#" onClick={(e: React.MouseEvent) => { e.preventDefault(); navigate('/dashboard'); }}>Dashboard</BreadcrumbItem>
          <BreadcrumbItem href="#" onClick={(e: React.MouseEvent) => { e.preventDefault(); navigate('/admin/portfolio'); }}>Portfolio</BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Benchmarks</BreadcrumbItem>
        </Breadcrumb>

        <h1 style={{ fontSize: '1.75rem', fontWeight: 600, marginBottom: '1.5rem' }}>Portfolio Benchmarks</h1>

        {error && <InlineNotification kind="error" title="Error" subtitle={error} style={{ marginBottom: '1rem' }} />}

        {initLoading ? <InlineLoading description="Loading..." /> : (
          <>
            <Grid style={{ marginBottom: '1.5rem' }}>
              <Column lg={6} md={4} sm={4}>
                <Dropdown
                  id="company-select"
                  titleText="Select Company"
                  label="Choose a company..."
                  items={companies.map(c => ({ id: c.company_id, label: `${c.company_name} (${c.industry})` }))}
                  onChange={({ selectedItem }: { selectedItem: { id: string } | null }) => setSelectedCompany(selectedItem?.id || null)}
                />
              </Column>
              <Column lg={6} md={4} sm={4}>
                <Dropdown
                  id="group-select"
                  titleText="Comparison Group"
                  label="Choose a group..."
                  items={groups.map(g => ({ id: g.id, label: `${g.name} (${g.group_type})` }))}
                  onChange={({ selectedItem }: { selectedItem: { id: string } | null }) => setSelectedGroup(selectedItem?.id || null)}
                />
              </Column>
              <Column lg={4} md={4} sm={4} style={{ display: 'flex', alignItems: 'flex-end' }}>
                <Button
                  renderIcon={Renew}
                  disabled={!selectedCompany || !selectedGroup || loading}
                  onClick={computeBenchmark}
                >
                  {loading ? 'Computing...' : 'Compute Benchmarks'}
                </Button>
              </Column>
            </Grid>

            {benchmarks.length > 0 && (
              <>
                {/* Bar chart visualization */}
                <Tile style={{ marginBottom: '1.5rem' }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>Company vs Group Average</h3>
                  {benchmarks.map((b) => {
                    const maxVal = Math.max(b.companyValue, b.groupAvg, b.groupMax) || 1;
                    return (
                      <div key={b.kpiKey} style={{ marginBottom: '1rem' }}>
                        <p style={{ fontSize: '0.875rem', marginBottom: '0.25rem' }}>{KPI_LABELS[b.kpiKey] || b.kpiKey}</p>
                        <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
                          <div style={{ flex: 1 }}>
                            <div style={{ height: '12px', background: '#0f62fe', width: `${(b.companyValue / maxVal) * 100}%`, borderRadius: '2px', marginBottom: '2px' }} />
                            <div style={{ height: '12px', background: '#6f6f6f', width: `${(b.groupAvg / maxVal) * 100}%`, borderRadius: '2px' }} />
                          </div>
                          <div style={{ minWidth: '80px', textAlign: 'right', fontSize: '0.75rem' }}>
                            <div style={{ color: '#78a9ff' }}>{b.companyValue.toFixed(1)}</div>
                            <div style={{ color: '#c6c6c6' }}>{b.groupAvg.toFixed(1)}</div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div style={{ display: 'flex', gap: '1rem', fontSize: '0.75rem', marginTop: '0.5rem' }}>
                    <span><span style={{ color: '#0f62fe' }}>&#9632;</span> Company</span>
                    <span><span style={{ color: '#6f6f6f' }}>&#9632;</span> Group Avg</span>
                  </div>
                </Tile>

                {/* Data Table */}
                <DataTable rows={rows} headers={BENCH_HEADERS}>
                  {({ rows: tableRows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                    <TableContainer title="Benchmark Details">
                      <Table {...getTableProps()}>
                        <TableHead>
                          <TableRow>
                            {headers.map((header) => (
                              <TableHeader key={header.key} {...getHeaderProps({ header })}>{header.header}</TableHeader>
                            ))}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {tableRows.map((row) => (
                            <TableRow key={row.id} {...getRowProps({ row })}>
                              {row.cells.map((cell) => (
                                <TableCell key={cell.id}>
                                  {cell.info.header === 'companyTrend' || cell.info.header === 'groupTrend' ? (
                                    <Tag size="sm" type={TREND_TAG[cell.value as string] || 'gray'}>{cell.value}</Tag>
                                  ) : (
                                    cell.value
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
              </>
            )}
          </>
        )}
      </div>
    </Theme>
  );
}
