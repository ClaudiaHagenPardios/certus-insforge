import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Breadcrumb,
  BreadcrumbItem,
  Tile,
  ClickableTile,
  Grid,
  Column,
  Tag,
  Button,
  InlineLoading,
  InlineNotification,
  ProgressBar,
} from '@carbon/react';
import {
  Logout,
  Analytics,
  WarningAlt,
  CheckmarkFilled,
  ErrorFilled,
  Renew,
  ChartBar,
  Partnership,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { portfolioSDK } from '../lib/sdk';
import type { PortfolioDashboard, PortfolioCompanySummary, PortfolioAnomalySummary } from '../sdk/index';

const SEVERITY_TAG: Record<string, 'red' | 'magenta' | 'orange' | 'gray'> = {
  critical: 'red',
  high: 'magenta',
  medium: 'orange',
  low: 'gray',
};

const SCOPE_LABEL: Record<string, string> = {
  single_company: 'Single Company',
  industry_group: 'Industry Group',
  region: 'Region',
  portfolio_wide: 'Portfolio-Wide',
};

function healthColor(score: number, thresholds: { greenMin: number; yellowMin: number; orangeMin: number }): string {
  if (score >= thresholds.greenMin) return '#198038';
  if (score >= thresholds.yellowMin) return '#f1c21b';
  if (score >= thresholds.orangeMin) return '#ff832b';
  return '#da1e28';
}

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export default function PortfolioDashboardPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [dashboard, setDashboard] = useState<PortfolioDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await portfolioSDK.getDashboard();
      setDashboard(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const totalHealth = dashboard?.healthDistribution
    ? dashboard.healthDistribution.green + dashboard.healthDistribution.yellow + dashboard.healthDistribution.orange + dashboard.healthDistribution.red
    : 0;

  return (
    <Theme theme="g100">
      <Header aria-label="Portfolio Intelligence">
        <HeaderName prefix="Certus">Portfolio Intelligence</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Logout" onClick={signOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '3rem 2rem 2rem' }}>
        <Breadcrumb style={{ marginBottom: '1rem' }}>
          <BreadcrumbItem href="#" onClick={(e: React.MouseEvent) => { e.preventDefault(); navigate('/dashboard'); }}>Dashboard</BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Portfolio Intelligence</BreadcrumbItem>
        </Breadcrumb>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 600 }}>K-PI Portfolio Intelligence</h1>
          <Button kind="ghost" size="sm" renderIcon={Renew} onClick={load}>Refresh</Button>
        </div>

        {error && <InlineNotification kind="error" title="Error" subtitle={error} style={{ marginBottom: '1rem' }} />}

        {loading && !dashboard ? (
          <InlineLoading description="Loading portfolio data..." />
        ) : dashboard ? (
          <>
            {/* Summary Tiles */}
            <Grid style={{ marginBottom: '1.5rem' }}>
              <Column lg={4} md={4} sm={4}>
                <Tile style={{ height: '100%' }}>
                  <p style={{ color: '#c6c6c6', fontSize: '0.875rem', marginBottom: '0.5rem' }}>Total Companies</p>
                  <p style={{ fontSize: '2rem', fontWeight: 600 }}>{dashboard.summary.totalCompanies}</p>
                  <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                    {dashboard.lifecycleStages.map((s) => (
                      <Tag key={s.lifecycle_stage} size="sm" type="gray">{s.lifecycle_stage}: {s.count}</Tag>
                    ))}
                  </div>
                </Tile>
              </Column>
              <Column lg={4} md={4} sm={4}>
                <Tile style={{ height: '100%' }}>
                  <p style={{ color: '#c6c6c6', fontSize: '0.875rem', marginBottom: '0.5rem' }}>Total Employees</p>
                  <p style={{ fontSize: '2rem', fontWeight: 600 }}>{formatNumber(dashboard.summary.totalEmployees)}</p>
                </Tile>
              </Column>
              <Column lg={4} md={4} sm={4}>
                <Tile style={{ height: '100%' }}>
                  <p style={{ color: '#c6c6c6', fontSize: '0.875rem', marginBottom: '0.5rem' }}>Average Health Score</p>
                  <p style={{ fontSize: '2rem', fontWeight: 600, color: healthColor(dashboard.summary.avgHealthScore, dashboard.healthThresholds) }}>
                    {dashboard.summary.avgHealthScore}%
                  </p>
                </Tile>
              </Column>
              <Column lg={4} md={4} sm={4}>
                <Tile style={{ height: '100%' }}>
                  <p style={{ color: '#c6c6c6', fontSize: '0.875rem', marginBottom: '0.5rem' }}>Portfolio Revenue</p>
                  <p style={{ fontSize: '2rem', fontWeight: 600 }}>{dashboard.summary.currency} {formatNumber(dashboard.summary.totalRevenue)}</p>
                </Tile>
              </Column>
            </Grid>

            {/* Health Distribution */}
            <Tile style={{ marginBottom: '1.5rem' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>Health Distribution</h3>
              <div style={{ display: 'flex', height: '2rem', borderRadius: '4px', overflow: 'hidden', marginBottom: '0.75rem' }}>
                {totalHealth > 0 && (
                  <>
                    {dashboard.healthDistribution.green > 0 && (
                      <div style={{ width: `${(dashboard.healthDistribution.green / totalHealth) * 100}%`, background: '#198038', cursor: 'pointer' }} title={`Green: ${dashboard.healthDistribution.green}`} />
                    )}
                    {dashboard.healthDistribution.yellow > 0 && (
                      <div style={{ width: `${(dashboard.healthDistribution.yellow / totalHealth) * 100}%`, background: '#f1c21b', cursor: 'pointer' }} title={`Yellow: ${dashboard.healthDistribution.yellow}`} />
                    )}
                    {dashboard.healthDistribution.orange > 0 && (
                      <div style={{ width: `${(dashboard.healthDistribution.orange / totalHealth) * 100}%`, background: '#ff832b', cursor: 'pointer' }} title={`Orange: ${dashboard.healthDistribution.orange}`} />
                    )}
                    {dashboard.healthDistribution.red > 0 && (
                      <div style={{ width: `${(dashboard.healthDistribution.red / totalHealth) * 100}%`, background: '#da1e28', cursor: 'pointer' }} title={`Red: ${dashboard.healthDistribution.red}`} />
                    )}
                  </>
                )}
              </div>
              <div style={{ display: 'flex', gap: '1.5rem', fontSize: '0.875rem' }}>
                <span><span style={{ color: '#198038' }}>&#9679;</span> Green: {dashboard.healthDistribution.green}</span>
                <span><span style={{ color: '#f1c21b' }}>&#9679;</span> Yellow: {dashboard.healthDistribution.yellow}</span>
                <span><span style={{ color: '#ff832b' }}>&#9679;</span> Orange: {dashboard.healthDistribution.orange}</span>
                <span><span style={{ color: '#da1e28' }}>&#9679;</span> Red: {dashboard.healthDistribution.red}</span>
              </div>
            </Tile>

            {/* Company Rankings */}
            <Grid style={{ marginBottom: '1.5rem' }}>
              <Column lg={8} md={8} sm={4}>
                <Tile style={{ height: '100%' }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <CheckmarkFilled size={20} style={{ color: '#198038' }} /> Top Performers
                  </h3>
                  {dashboard.topPerformers.length === 0 ? (
                    <p style={{ color: '#c6c6c6' }}>No data available</p>
                  ) : (
                    dashboard.topPerformers.map((c: PortfolioCompanySummary) => (
                      <ClickableTile
                        key={c.company_id}
                        style={{ marginBottom: '0.5rem', padding: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                        onClick={() => navigate(`/admin/portfolio/company/${c.company_id}`)}
                      >
                        <div>
                          <p style={{ fontWeight: 600 }}>{c.company_name}</p>
                          <p style={{ fontSize: '0.75rem', color: '#c6c6c6' }}>{c.industry} | {c.lifecycle_stage}</p>
                        </div>
                        <span style={{ fontSize: '1.25rem', fontWeight: 600, color: healthColor(c.health_score, dashboard.healthThresholds) }}>
                          {c.health_score}
                        </span>
                      </ClickableTile>
                    ))
                  )}
                </Tile>
              </Column>
              <Column lg={8} md={8} sm={4}>
                <Tile style={{ height: '100%' }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <WarningAlt size={20} style={{ color: '#da1e28' }} /> Needs Attention
                  </h3>
                  {dashboard.needsAttention.length === 0 ? (
                    <p style={{ color: '#c6c6c6' }}>No data available</p>
                  ) : (
                    dashboard.needsAttention.map((c: PortfolioCompanySummary) => (
                      <ClickableTile
                        key={c.company_id}
                        style={{ marginBottom: '0.5rem', padding: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
                        onClick={() => navigate(`/admin/portfolio/company/${c.company_id}`)}
                      >
                        <div>
                          <p style={{ fontWeight: 600 }}>{c.company_name}</p>
                          <p style={{ fontSize: '0.75rem', color: '#c6c6c6' }}>{c.industry} | {c.lifecycle_stage}</p>
                        </div>
                        <span style={{ fontSize: '1.25rem', fontWeight: 600, color: healthColor(c.health_score, dashboard.healthThresholds) }}>
                          {c.health_score}
                        </span>
                      </ClickableTile>
                    ))
                  )}
                </Tile>
              </Column>
            </Grid>

            {/* Recent Anomalies */}
            <Tile style={{ marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <ErrorFilled size={20} style={{ color: '#ff832b' }} /> Recent Anomalies
                </h3>
                <Button kind="ghost" size="sm" onClick={() => navigate('/admin/portfolio/anomalies')}>View All</Button>
              </div>
              {dashboard.recentAnomalies.length === 0 ? (
                <p style={{ color: '#c6c6c6' }}>No active anomalies detected</p>
              ) : (
                dashboard.recentAnomalies.slice(0, 5).map((a: PortfolioAnomalySummary) => (
                  <div key={a.id} style={{ padding: '0.75rem', borderBottom: '1px solid #393939', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <p style={{ fontWeight: 500 }}>{a.title}</p>
                      <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.25rem' }}>
                        <Tag size="sm" type={SEVERITY_TAG[a.severity] || 'gray'}>{a.severity}</Tag>
                        <Tag size="sm" type="blue">{SCOPE_LABEL[a.anomaly_scope] || a.anomaly_scope}</Tag>
                        {a.affected_count > 1 && <Tag size="sm" type="cyan">{a.affected_count} companies</Tag>}
                      </div>
                    </div>
                    <span style={{ fontSize: '0.75rem', color: '#c6c6c6' }}>{new Date(a.detected_at).toLocaleDateString()}</span>
                  </div>
                ))
              )}
            </Tile>

            {/* Quick Links */}
            <Grid>
              <Column lg={4} md={4} sm={4}>
                <ClickableTile onClick={() => navigate('/admin/portfolio/benchmarks')} style={{ textAlign: 'center', padding: '1.5rem' }}>
                  <ChartBar size={32} style={{ marginBottom: '0.5rem' }} />
                  <p style={{ fontWeight: 600 }}>Benchmarks</p>
                  <p style={{ fontSize: '0.75rem', color: '#c6c6c6' }}>Compare companies against groups</p>
                </ClickableTile>
              </Column>
              <Column lg={4} md={4} sm={4}>
                <ClickableTile onClick={() => navigate('/admin/portfolio/anomalies')} style={{ textAlign: 'center', padding: '1.5rem' }}>
                  <WarningAlt size={32} style={{ marginBottom: '0.5rem' }} />
                  <p style={{ fontWeight: 600 }}>Anomalies</p>
                  <p style={{ fontSize: '0.75rem', color: '#c6c6c6' }}>Review detected patterns</p>
                </ClickableTile>
              </Column>
              <Column lg={4} md={4} sm={4}>
                <ClickableTile onClick={() => navigate('/admin/portfolio/synergies')} style={{ textAlign: 'center', padding: '1.5rem' }}>
                  <Partnership size={32} style={{ marginBottom: '0.5rem' }} />
                  <p style={{ fontWeight: 600 }}>Synergies</p>
                  <p style={{ fontSize: '0.75rem', color: '#c6c6c6' }}>Track cross-company value</p>
                </ClickableTile>
              </Column>
              <Column lg={4} md={4} sm={4}>
                <ClickableTile onClick={() => navigate('/admin/portfolio/anomalies')} style={{ textAlign: 'center', padding: '1.5rem' }}>
                  <Analytics size={32} style={{ marginBottom: '0.5rem' }} />
                  <p style={{ fontWeight: 600 }}>Portfolio Groups</p>
                  <p style={{ fontSize: '0.75rem', color: '#c6c6c6' }}>Manage comparison groups</p>
                </ClickableTile>
              </Column>
            </Grid>
          </>
        ) : null}
      </div>
    </Theme>
  );
}
