import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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
import type { CompanyReport } from '../sdk/index';

const SEVERITY_TAG: Record<string, 'red' | 'magenta' | 'orange' | 'gray'> = {
  critical: 'red',
  high: 'magenta',
  medium: 'orange',
  low: 'gray',
};

const TREND_TAG: Record<string, 'green' | 'red' | 'gray'> = {
  improving: 'green',
  declining: 'red',
  stable: 'gray',
};

const KPI_LABELS: Record<string, string> = {
  health_score: 'Health Score',
  module_adoption_pct: 'Module Adoption',
  employee_count: 'Employees',
  active_employee_pct: 'Active Employees',
  revenue_monthly: 'Monthly Revenue',
  revenue_growth_pct: 'Revenue Growth',
  customer_count: 'Customers',
  customer_churn_pct: 'Churn Rate',
};

function healthColor(score: number): string {
  if (score >= 80) return '#198038';
  if (score >= 60) return '#f1c21b';
  if (score >= 40) return '#ff832b';
  return '#da1e28';
}

const BENCH_HEADERS = [
  { key: 'kpi', header: 'KPI' },
  { key: 'group', header: 'Group' },
  { key: 'companyValue', header: 'Company' },
  { key: 'groupAvg', header: 'Group Avg' },
  { key: 'percentile', header: 'Percentile' },
  { key: 'trend', header: 'Trend' },
];

export default function PortfolioCompanyReportPage() {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { companyId } = useParams<{ companyId: string }>();
  const [report, setReport] = useState<CompanyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!companyId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await portfolioSDK.getCompanyReport(companyId);
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load report');
    } finally {
      setLoading(false);
    }
  }, [companyId]);

  useEffect(() => { load(); }, [load]);

  const benchRows = (report?.benchmarks || []).map((b, i) => ({
    id: String(i),
    kpi: KPI_LABELS[b.kpi_key as unknown as string] || (b as Record<string, unknown>).kpi_key,
    group: b.group_name || '-',
    companyValue: String(((b as Record<string, unknown>).company_value as number)?.toFixed(2) || '-'),
    groupAvg: String(((b as Record<string, unknown>).group_avg as number)?.toFixed(2) || '-'),
    percentile: `${((b as Record<string, unknown>).percentile_rank as number)?.toFixed(1) || 0}%`,
    trend: (b as Record<string, unknown>).company_trend || 'stable',
  }));

  return (
    <Theme theme="g100">
      <Header aria-label="Company Report">
        <HeaderName prefix="Certus">Company Report</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Logout" onClick={signOut}><Logout size={20} /></HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '3rem 2rem 2rem' }}>
        <Breadcrumb style={{ marginBottom: '1rem' }}>
          <BreadcrumbItem href="#" onClick={(e: React.MouseEvent) => { e.preventDefault(); navigate('/dashboard'); }}>Dashboard</BreadcrumbItem>
          <BreadcrumbItem href="#" onClick={(e: React.MouseEvent) => { e.preventDefault(); navigate('/admin/portfolio'); }}>Portfolio</BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Company Report</BreadcrumbItem>
        </Breadcrumb>

        {error && <InlineNotification kind="error" title="Error" subtitle={error} style={{ marginBottom: '1rem' }} />}

        {loading ? <InlineLoading description="Loading company report..." /> : report ? (
          <>
            {/* Company Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <div>
                <h1 style={{ fontSize: '1.75rem', fontWeight: 600 }}>{report.company.name}</h1>
                <p style={{ color: '#c6c6c6' }}>{report.company.industry} | {report.company.country} | {report.company.lifecycleStage}</p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <p style={{ fontSize: '3rem', fontWeight: 700, color: healthColor(report.company.healthScore) }}>
                  {report.company.healthScore}
                </p>
                <p style={{ color: '#c6c6c6', fontSize: '0.875rem' }}>Health Score</p>
              </div>
            </div>

            {/* KPI Summary Tiles */}
            {report.kpiHistory.length > 0 && (
              <Grid style={{ marginBottom: '1.5rem' }}>
                {(() => {
                  const latest = report.kpiHistory[0];
                  return (
                    <>
                      <Column lg={3} md={4} sm={4}>
                        <Tile>
                          <p style={{ color: '#c6c6c6', fontSize: '0.75rem' }}>Employees</p>
                          <p style={{ fontSize: '1.25rem', fontWeight: 600 }}>{latest.employee_count || 0}</p>
                        </Tile>
                      </Column>
                      <Column lg={3} md={4} sm={4}>
                        <Tile>
                          <p style={{ color: '#c6c6c6', fontSize: '0.75rem' }}>Active %</p>
                          <p style={{ fontSize: '1.25rem', fontWeight: 600 }}>{((latest.active_employee_pct || 0) * 100).toFixed(1)}%</p>
                        </Tile>
                      </Column>
                      <Column lg={3} md={4} sm={4}>
                        <Tile>
                          <p style={{ color: '#c6c6c6', fontSize: '0.75rem' }}>Module Adoption</p>
                          <p style={{ fontSize: '1.25rem', fontWeight: 600 }}>{((latest.module_adoption_pct || 0) * 100).toFixed(1)}%</p>
                        </Tile>
                      </Column>
                      <Column lg={3} md={4} sm={4}>
                        <Tile>
                          <p style={{ color: '#c6c6c6', fontSize: '0.75rem' }}>Revenue</p>
                          <p style={{ fontSize: '1.25rem', fontWeight: 600 }}>{latest.currency_code} {(latest.revenue_monthly || 0).toLocaleString()}</p>
                        </Tile>
                      </Column>
                    </>
                  );
                })()}
              </Grid>
            )}

            {/* KPI History Chart */}
            {report.kpiHistory.length > 1 && (
              <Tile style={{ marginBottom: '1.5rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>Health Score Trend ({report.lookbackDays} days)</h3>
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: '2px', height: '100px' }}>
                  {[...report.kpiHistory].reverse().map((snap, i) => {
                    const maxHealth = 100;
                    const height = Math.max(2, ((snap.health_score || 0) / maxHealth) * 100);
                    return (
                      <div
                        key={snap.snapshot_date || i}
                        style={{
                          flex: 1,
                          height: `${height}%`,
                          background: healthColor(snap.health_score || 0),
                          borderRadius: '2px 2px 0 0',
                          minWidth: '4px',
                        }}
                        title={`${snap.snapshot_date}: ${snap.health_score}`}
                      />
                    );
                  })}
                </div>
              </Tile>
            )}

            {/* Benchmarks */}
            {benchRows.length > 0 && (
              <div style={{ marginBottom: '1.5rem' }}>
                <DataTable rows={benchRows} headers={BENCH_HEADERS}>
                  {({ rows: tableRows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                    <TableContainer title="Benchmarks vs Groups">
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
                                  {cell.info.header === 'trend' ? (
                                    <Tag size="sm" type={TREND_TAG[cell.value as string] || 'gray'}>{cell.value}</Tag>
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
              </div>
            )}

            {/* Anomalies */}
            {report.anomalies.length > 0 && (
              <Tile style={{ marginBottom: '1.5rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>Active Anomalies</h3>
                {report.anomalies.map((a) => (
                  <div key={a.id} style={{ padding: '0.75rem', borderBottom: '1px solid #393939' }}>
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                      <Tag size="sm" type={SEVERITY_TAG[a.severity] || 'gray'}>{a.severity}</Tag>
                      <span style={{ fontWeight: 500 }}>{a.title}</span>
                    </div>
                    {a.ai_analysis && <p style={{ fontSize: '0.875rem', color: '#c6c6c6', marginTop: '0.25rem' }}>{a.ai_analysis}</p>}
                  </div>
                ))}
              </Tile>
            )}

            {/* Synergies */}
            {report.synergies.length > 0 && (
              <Tile style={{ marginBottom: '1.5rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>Synergies</h3>
                {report.synergies.map((s) => (
                  <div key={s.id} style={{ padding: '0.75rem', borderBottom: '1px solid #393939', display: 'flex', justifyContent: 'space-between' }}>
                    <div>
                      <p style={{ fontWeight: 500 }}>{s.title}</p>
                      <p style={{ fontSize: '0.75rem', color: '#c6c6c6' }}>{s.synergy_type?.replace(/_/g, ' ')}</p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      {s.actual_value ? (
                        <p style={{ color: '#198038' }}>{s.currency_code} {s.actual_value.toLocaleString()}</p>
                      ) : s.estimated_value ? (
                        <p style={{ color: '#c6c6c6' }}>Est: {s.currency_code} {s.estimated_value.toLocaleString()}</p>
                      ) : null}
                      <Tag size="sm" type="blue">{s.status}</Tag>
                    </div>
                  </div>
                ))}
              </Tile>
            )}

            {/* Lifecycle Progress */}
            {report.lifecycleStages.length > 0 && (
              <Tile>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>Lifecycle Progress</h3>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  {report.lifecycleStages.map((stage) => {
                    const isCurrent = stage.key === report.company.lifecycleStage;
                    const isPast = report.lifecycleStages.findIndex(s => s.key === report.company.lifecycleStage) >
                      report.lifecycleStages.findIndex(s => s.key === stage.key);
                    return (
                      <div
                        key={stage.key}
                        style={{
                          flex: 1,
                          padding: '0.5rem',
                          textAlign: 'center',
                          borderRadius: '4px',
                          background: isCurrent ? '#0f62fe' : isPast ? '#393939' : '#262626',
                          border: isCurrent ? '2px solid #78a9ff' : '1px solid #525252',
                        }}
                      >
                        <p style={{ fontSize: '0.75rem', fontWeight: isCurrent ? 600 : 400 }}>{stage.name}</p>
                      </div>
                    );
                  })}
                </div>
              </Tile>
            )}
          </>
        ) : (
          <p style={{ color: '#c6c6c6' }}>No data available for this company</p>
        )}
      </div>
    </Theme>
  );
}
