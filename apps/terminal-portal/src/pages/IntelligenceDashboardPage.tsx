import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  DataTable, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, TableContainer,
  Button, Tag, Dropdown, InlineNotification, InlineLoading, Tile,
  Tabs, TabList, Tab, TabPanels, TabPanel, Modal,
} from '@carbon/react';
import {
  Logout, ArrowLeft, Renew, Play, Analytics, ChartBar,
  Warning, Checkmark, Close, ArrowUp, ArrowDown,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { intelligenceSDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { IntelligenceBenchmark, IntelligencePrediction, IntelligenceRecommendation } from '../sdk/index';

function fmt(n: number | null | undefined, decimals = 1): string {
  if (n === null || n === undefined) return '—';
  return n.toFixed(decimals);
}

function pctTag(n: number | null | undefined): JSX.Element {
  if (n === null || n === undefined) return <span>—</span>;
  const color = n > 0 ? '#42be65' : n < 0 ? '#da1e28' : '#8d8d8d';
  return <span style={{ color }}>{n > 0 ? '+' : ''}{n.toFixed(1)}%</span>;
}

function priorityTag(p: string): JSX.Element {
  const map: Record<string, string> = { critical: 'red', high: 'magenta', medium: 'warm-gray', low: 'cool-gray' };
  return <Tag size="sm" type={map[p] || 'cool-gray'}>{p}</Tag>;
}

function statusTag(s: string): JSX.Element {
  const map: Record<string, string> = { pending: 'blue', accepted: 'green', rejected: 'warm-gray', completed: 'teal', expired: 'cool-gray' };
  return <Tag size="sm" type={map[s] || 'cool-gray'}>{s}</Tag>;
}

export default function IntelligenceDashboardPage() {
  usePageTracking('intelligence-dashboard');
  const navigate = useNavigate();
  const { logout, user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [benchmarks, setBenchmarks] = useState<IntelligenceBenchmark[]>([]);
  const [predictions, setPredictions] = useState<IntelligencePrediction[]>([]);
  const [recommendations, setRecommendations] = useState<IntelligenceRecommendation[]>([]);
  const [totalBenchmarks, setTotalBenchmarks] = useState(0);
  const [totalPredictions, setTotalPredictions] = useState(0);
  const [totalRecommendations, setTotalRecommendations] = useState(0);

  const [showCompute, setShowCompute] = useState(false);
  const [computeAction, setComputeAction] = useState<string>('compute_benchmarks');
  const [computing, setComputing] = useState(false);
  const [computeResult, setComputeResult] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [benchRes, predRes, recRes] = await Promise.all([
        intelligenceSDK.getBenchmarks({ periodType: 'weekly', pageSize: 100 }).catch(() => ({ data: [], pagination: { total: 0, page: 1, pageSize: 100, totalPages: 0 } })),
        intelligenceSDK.getPredictions({ pageSize: 100 }).catch(() => ({ data: [], pagination: { total: 0, page: 1, pageSize: 100, totalPages: 0 } })),
        intelligenceSDK.getRecommendations({ status: 'pending', pageSize: 100 }).catch(() => ({ data: [], pagination: { total: 0, page: 1, pageSize: 100, totalPages: 0 } })),
      ]);
      setBenchmarks(benchRes.data as IntelligenceBenchmark[]);
      setTotalBenchmarks(benchRes.pagination?.total || 0);
      setPredictions(predRes.data as IntelligencePrediction[]);
      setTotalPredictions(predRes.pagination?.total || 0);
      setRecommendations(recRes.data as IntelligenceRecommendation[]);
      setTotalRecommendations(recRes.pagination?.total || 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleCompute = async () => {
    setComputing(true);
    setComputeResult(null);
    try {
      let result;
      if (computeAction === 'compute_benchmarks') result = await intelligenceSDK.computeBenchmarks('weekly');
      else if (computeAction === 'compute_predictions') result = await intelligenceSDK.computePredictions();
      else result = await intelligenceSDK.generateRecommendations();
      const count = result.benchmarksCreated || result.predictionsCreated || result.recommendationsCreated || 0;
      setComputeResult(`Created ${count} items in ${result.duration_ms}ms`);
      loadData();
    } catch (err) {
      setComputeResult(`Error: ${err instanceof Error ? err.message : 'Unknown'}`);
    } finally {
      setComputing(false);
    }
  };

  const handleRecommendationAction = async (id: string, action: 'accepted' | 'rejected') => {
    try {
      await intelligenceSDK.updateRecommendation(id, action);
      setRecommendations(prev => prev.filter(r => r.id !== id));
    } catch { /* ignore */ }
  };

  // Stats
  const pendingCritical = recommendations.filter(r => r.priority === 'critical').length;
  const pendingHigh = recommendations.filter(r => r.priority === 'high').length;
  const highRiskPredictions = predictions.filter(p => p.predicted_label === 'high_risk' || p.predicted_label === 'likely').length;

  const ADMIN_ROLES = ['platform_admin', 'org_admin', 'lead_counsel', 'super_admin', 'dev'];
  const isAdmin = user?.role && ADMIN_ROLES.includes(user.role);

  return (
    <Theme theme="g100">
      <Header aria-label="Intelligence">
        <HeaderName prefix="">Cross-Portfolio Intelligence</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/dashboard')}><ArrowLeft size={20} /></HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}><Logout size={20} /></HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem 2rem', maxWidth: 1400, margin: '0 auto' }}>
        {error && <InlineNotification kind="error" title="Error" subtitle={error} onClose={() => setError(null)} style={{ marginBottom: '1rem' }} />}

        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', alignItems: 'flex-end' }}>
          <Button kind="ghost" size="sm" renderIcon={Renew} onClick={loadData} disabled={loading}>Refresh</Button>
          {isAdmin && <Button kind="tertiary" size="sm" renderIcon={Play} onClick={() => setShowCompute(true)}>Compute Intelligence</Button>}
        </div>

        {loading ? <InlineLoading description="Loading intelligence data..." /> : (
          <>
            {/* Summary */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
              <Tile>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Benchmarks</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{totalBenchmarks}</div>
              </Tile>
              <Tile>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Predictions</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{totalPredictions}</div>
              </Tile>
              <Tile>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Pending Actions</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{totalRecommendations}</div>
              </Tile>
              <Tile style={{ borderLeft: pendingCritical > 0 ? '4px solid #da1e28' : undefined }}>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Critical Actions</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600, color: pendingCritical > 0 ? '#da1e28' : 'inherit' }}>{pendingCritical}</div>
              </Tile>
              <Tile style={{ borderLeft: highRiskPredictions > 0 ? '4px solid #ff832b' : undefined }}>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>High Risk</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600, color: highRiskPredictions > 0 ? '#ff832b' : 'inherit' }}>{highRiskPredictions}</div>
              </Tile>
            </div>

            <Tabs>
              <TabList aria-label="Intelligence tabs">
                <Tab renderIcon={Warning}>Recommendations ({totalRecommendations})</Tab>
                <Tab renderIcon={Analytics}>Predictions ({totalPredictions})</Tab>
                <Tab renderIcon={ChartBar}>Benchmarks ({totalBenchmarks})</Tab>
              </TabList>
              <TabPanels>
                {/* Recommendations */}
                <TabPanel>
                  {recommendations.length === 0 ? (
                    <Tile><p style={{ opacity: 0.6 }}>No pending recommendations. Run "Generate Recommendations" to create actionable insights.</p></Tile>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {recommendations.map(rec => (
                        <Tile key={rec.id} style={{ borderLeft: `4px solid ${rec.priority === 'critical' ? '#da1e28' : rec.priority === 'high' ? '#ee5396' : '#8d8d8d'}` }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <div style={{ flex: 1 }}>
                              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
                                {priorityTag(rec.priority)}
                                <Tag size="sm" type="cool-gray">{rec.recommendation_type}</Tag>
                                <span style={{ fontFamily: 'monospace', fontSize: '0.7rem', opacity: 0.5 }}>{rec.entity_id?.substring(0, 12)}...</span>
                              </div>
                              <h4 style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: 4 }}>{rec.title}</h4>
                              <p style={{ fontSize: '0.8rem', opacity: 0.8, marginBottom: 8 }}>{rec.description}</p>
                              {rec.suggested_action && (
                                <p style={{ fontSize: '0.75rem', padding: 8, background: 'rgba(255,255,255,0.05)', borderRadius: 4 }}>
                                  <strong>Action:</strong> {rec.suggested_action}
                                </p>
                              )}
                            </div>
                            <div style={{ display: 'flex', gap: 4, flexShrink: 0, marginLeft: 16 }}>
                              <Button kind="primary" size="sm" renderIcon={Checkmark} onClick={() => handleRecommendationAction(rec.id, 'accepted')}>Accept</Button>
                              <Button kind="ghost" size="sm" renderIcon={Close} onClick={() => handleRecommendationAction(rec.id, 'rejected')}>Dismiss</Button>
                            </div>
                          </div>
                        </Tile>
                      ))}
                    </div>
                  )}
                </TabPanel>

                {/* Predictions */}
                <TabPanel>
                  <DataTable
                    rows={predictions.map(p => ({ ...p, id: p.id }))}
                    headers={[
                      { key: 'prediction_type', header: 'Type' },
                      { key: 'entity_type', header: 'Entity' },
                      { key: 'entity_id', header: 'ID' },
                      { key: 'predicted_label', header: 'Prediction' },
                      { key: 'probability', header: 'Probability' },
                      { key: 'horizon_days', header: 'Horizon' },
                      { key: 'confidence', header: 'Confidence' },
                      { key: 'prediction_date', header: 'Date' },
                    ]}
                    isSortable size="sm"
                  >
                    {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                      <TableContainer>
                        <Table {...getTableProps()}>
                          <TableHead>
                            <TableRow>
                              {headers.map(h => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {rows.map(row => (
                              <TableRow {...getRowProps({ row })} key={row.id}>
                                {row.cells.map(cell => (
                                  <TableCell key={cell.id}>
                                    {cell.info.header === 'predicted_label' ? (
                                      <Tag size="sm" type={cell.value === 'high_risk' || cell.value === 'likely' ? 'red' : cell.value === 'medium_risk' || cell.value === 'possible' ? 'warm-gray' : cell.value === 'declining' ? 'magenta' : cell.value === 'improving' ? 'green' : 'blue'}>
                                        {cell.value}
                                      </Tag>
                                    ) : cell.info.header === 'probability' ? (
                                      `${((cell.value || 0) * 100).toFixed(0)}%`
                                    ) : cell.info.header === 'confidence' ? (
                                      `${((cell.value || 0) * 100).toFixed(0)}%`
                                    ) : cell.info.header === 'horizon_days' ? (
                                      cell.value ? `${cell.value}d` : '—'
                                    ) : cell.info.header === 'entity_id' ? (
                                      <span style={{ fontFamily: 'monospace', fontSize: '0.7rem' }}>{String(cell.value).substring(0, 12)}...</span>
                                    ) : cell.info.header === 'prediction_type' ? (
                                      <Tag size="sm" type="cool-gray">{cell.value}</Tag>
                                    ) : cell.value ?? '—'}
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

                {/* Benchmarks */}
                <TabPanel>
                  <DataTable
                    rows={benchmarks.map(b => ({ ...b, id: b.id }))}
                    headers={[
                      { key: 'metric_key', header: 'Metric' },
                      { key: 'period_type', header: 'Period' },
                      { key: 'period_start', header: 'Start' },
                      { key: 'value_mean', header: 'Mean' },
                      { key: 'value_median', header: 'Median' },
                      { key: 'value_p25', header: 'P25' },
                      { key: 'value_p75', header: 'P75' },
                      { key: 'value_stddev', header: 'StdDev' },
                      { key: 'sample_size', header: 'N' },
                      { key: 'change_vs_previous_pct', header: 'Change' },
                      { key: 'trend_direction', header: 'Trend' },
                    ]}
                    isSortable size="sm"
                  >
                    {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                      <TableContainer>
                        <Table {...getTableProps()}>
                          <TableHead>
                            <TableRow>
                              {headers.map(h => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {rows.map(row => (
                              <TableRow {...getRowProps({ row })} key={row.id}>
                                {row.cells.map(cell => (
                                  <TableCell key={cell.id}>
                                    {cell.info.header === 'metric_key' ? (
                                      <Tag size="sm" type="teal">{cell.value}</Tag>
                                    ) : cell.info.header === 'change_vs_previous_pct' ? (
                                      pctTag(cell.value)
                                    ) : cell.info.header === 'trend_direction' ? (
                                      cell.value ? <Tag size="sm" type={cell.value === 'improving' ? 'green' : cell.value === 'declining' ? 'red' : 'cool-gray'}>{cell.value}</Tag> : '—'
                                    ) : typeof cell.value === 'number' ? (
                                      fmt(cell.value)
                                    ) : cell.value ?? '—'}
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

        {/* Compute Modal */}
        <Modal
          open={showCompute}
          onRequestClose={() => { setShowCompute(false); setComputeResult(null); }}
          modalHeading="Compute Intelligence"
          primaryButtonText={computing ? 'Computing...' : 'Run'}
          secondaryButtonText="Cancel"
          onRequestSubmit={handleCompute}
          primaryButtonDisabled={computing}
        >
          <p style={{ marginBottom: '1rem' }}>Run intelligence computations to generate benchmarks, predictions, and recommendations.</p>
          <Dropdown
            id="compute-action"
            titleText="Action"
            items={[
              { id: 'compute_benchmarks', text: 'Compute Benchmarks (portfolio-wide metrics)' },
              { id: 'compute_predictions', text: 'Compute Predictions (churn risk, trajectories, escalation)' },
              { id: 'generate_recommendations', text: 'Generate Recommendations (actionable insights)' },
            ]}
            itemToString={(item: { text: string }) => item?.text || ''}
            selectedItem={{ id: computeAction, text: '' }}
            onChange={({ selectedItem }: { selectedItem: { id: string } }) => selectedItem && setComputeAction(selectedItem.id)}
          />
          {computing && <InlineLoading description="Computing..." style={{ marginTop: '1rem' }} />}
          {computeResult && (
            <InlineNotification
              kind={computeResult.startsWith('Error') ? 'error' : 'success'}
              title={computeResult.startsWith('Error') ? 'Failed' : 'Complete'}
              subtitle={computeResult}
              style={{ marginTop: '1rem' }}
            />
          )}
        </Modal>
      </div>
    </Theme>
  );
}
