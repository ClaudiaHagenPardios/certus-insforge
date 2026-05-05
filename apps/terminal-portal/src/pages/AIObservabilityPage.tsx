import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  DataTable, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, TableContainer,
  Button, Tag, InlineNotification, InlineLoading, Tile, Modal, TextInput, TextArea,
  Tabs, TabList, Tab, TabPanels, TabPanel,
} from '@carbon/react';
import {
  Logout, ArrowLeft, Renew, Play, Warning, Checkmark, Close,
  Analytics, Security, Debug, ChartBar, Time,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { aiObservabilitySDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { AIErrorPattern, AIAnomalyAlert, AIAnalysisRun, AIPerformanceInsight, AISecurityFinding } from '../sdk/index';

export default function AIObservabilityPage() {
  usePageTracking('ai-observability');
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [patterns, setPatterns] = useState<AIErrorPattern[]>([]);
  const [alerts, setAlerts] = useState<AIAnomalyAlert[]>([]);
  const [runs, setRuns] = useState<AIAnalysisRun[]>([]);
  const [perfInsights, setPerfInsights] = useState<AIPerformanceInsight[]>([]);
  const [secFindings, setSecFindings] = useState<AISecurityFinding[]>([]);
  const [totalPatterns, setTotalPatterns] = useState(0);
  const [totalAlerts, setTotalAlerts] = useState(0);

  // Debug assistant
  const [showDebug, setShowDebug] = useState(false);
  const [debugQuery, setDebugQuery] = useState('');
  const [debugErrorId, setDebugErrorId] = useState('');
  const [debugging, setDebugging] = useState(false);
  const [debugResult, setDebugResult] = useState<Record<string, unknown> | null>(null);
  const [debugSessionId, setDebugSessionId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [insightsRes, runsRes] = await Promise.all([
        aiObservabilitySDK.getInsights().catch(() => ({
          top_patterns: [], active_alerts: [], recent_runs: [],
          performance_bottlenecks: [], security_findings: [],
          unresolved_patterns: 0, active_alerts_count: 0, security_findings_count: 0,
        })),
        aiObservabilitySDK.getRuns().catch(() => ({ runs: [], total: 0 })),
      ]);
      setPatterns(insightsRes.top_patterns);
      setAlerts(insightsRes.active_alerts);
      setRuns(runsRes.runs);
      setPerfInsights(insightsRes.performance_bottlenecks);
      setSecFindings(insightsRes.security_findings);
      setTotalPatterns(insightsRes.unresolved_patterns);
      setTotalAlerts(insightsRes.active_alerts_count);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleDebug = async () => {
    if (!debugQuery.trim()) return;
    setDebugging(true); setDebugResult(null);
    try {
      const res = await aiObservabilitySDK.askDebugAssistant(debugQuery, debugErrorId || undefined);
      setDebugResult(res.response as Record<string, unknown>);
      setDebugSessionId(res.session_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Debug failed');
    } finally {
      setDebugging(false);
    }
  };

  const handleResolvePattern = async (id: string) => {
    await aiObservabilitySDK.resolvePattern(id);
    setPatterns(prev => prev.filter(p => p.id !== id));
  };

  const handleAcknowledgeAlert = async (id: string) => {
    await aiObservabilitySDK.acknowledgeAlert(id);
    loadData();
  };

  const handleResolveAlert = async (id: string) => {
    await aiObservabilitySDK.resolveAlert(id);
    setAlerts(prev => prev.filter(a => a.id !== id));
  };

  const handleRateDebug = async (rating: number) => {
    if (debugSessionId) await aiObservabilitySDK.rateDebugSession(debugSessionId, rating);
  };

  const severityColor = (s: string | null) => s === 'critical' ? '#da1e28' : s === 'high' ? '#ee5396' : s === 'warning' ? '#f1c21b' : s === 'medium' ? '#ff832b' : '#8d8d8d';

  return (
    <Theme theme="g100">
      <Header aria-label="AI Observability">
        <HeaderName prefix="">AI Observability</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/dashboard')}><ArrowLeft size={20} /></HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}><Logout size={20} /></HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem 2rem', maxWidth: 1400, margin: '0 auto' }}>
        {error && <InlineNotification kind="error" title="Error" subtitle={error} onClose={() => setError(null)} style={{ marginBottom: '1rem' }} />}

        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
          <Button kind="primary" size="sm" renderIcon={Debug} onClick={() => setShowDebug(true)}>Debug Assistant</Button>
          <Button kind="ghost" size="sm" renderIcon={Renew} onClick={loadData} disabled={loading}>Refresh</Button>
        </div>

        {loading ? <InlineLoading description="Loading AI observability..." /> : (
          <>
            {/* Summary */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
              <Tile style={{ borderLeft: totalPatterns > 0 ? '4px solid #ff832b' : undefined }}>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Error Patterns</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{totalPatterns}</div>
              </Tile>
              <Tile style={{ borderLeft: totalAlerts > 0 ? '4px solid #da1e28' : undefined }}>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Active Alerts</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{totalAlerts}</div>
              </Tile>
              <Tile style={{ borderLeft: perfInsights.length > 0 ? '4px solid #f1c21b' : undefined }}>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Bottlenecks</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{perfInsights.length}</div>
              </Tile>
              <Tile style={{ borderLeft: secFindings.length > 0 ? '4px solid #ee5396' : undefined }}>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Security Findings</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{secFindings.length}</div>
              </Tile>
              <Tile>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Analysis Runs</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{runs.length}</div>
              </Tile>
            </div>

            <Tabs>
              <TabList aria-label="AI Observability tabs">
                <Tab renderIcon={Warning}>Patterns ({totalPatterns})</Tab>
                <Tab renderIcon={Analytics}>Alerts ({totalAlerts})</Tab>
                <Tab renderIcon={ChartBar}>Performance</Tab>
                <Tab renderIcon={Security}>Security</Tab>
                <Tab renderIcon={Time}>Runs</Tab>
              </TabList>
              <TabPanels>
                {/* Patterns */}
                <TabPanel>
                  {patterns.length === 0 ? <Tile><p style={{ opacity: 0.6 }}>No unresolved error patterns. Run batch analysis to detect patterns.</p></Tile> : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {patterns.map(p => (
                        <Tile key={p.id} style={{ borderLeft: `4px solid ${severityColor(p.ai_severity)}` }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                            <div style={{ flex: 1 }}>
                              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
                                <Tag size="sm" type={p.ai_severity === 'critical' ? 'red' : p.ai_severity === 'high' ? 'magenta' : 'warm-gray'}>{p.ai_severity || 'unknown'}</Tag>
                                <Tag size="sm" type="blue">{p.occurrence_count}x</Tag>
                                {p.regression_detected && <Tag size="sm" type="red">REGRESSION</Tag>}
                                {p.portals_affected?.map(portal => <Tag key={portal} size="sm" type="teal">{portal}</Tag>)}
                              </div>
                              <h4 style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 4 }}>{p.pattern_description || p.error_type}</h4>
                              {p.ai_root_cause && <p style={{ fontSize: '0.8rem', opacity: 0.8, marginBottom: 4 }}><strong>Root Cause:</strong> {p.ai_root_cause}</p>}
                              {p.ai_fix_suggestion && <p style={{ fontSize: '0.75rem', padding: 8, background: 'rgba(255,255,255,0.05)', borderRadius: 4 }}><strong>Fix:</strong> {p.ai_fix_suggestion}</p>}
                              <div style={{ fontSize: '0.7rem', opacity: 0.5, marginTop: 4 }}>First: {new Date(p.first_seen_at).toLocaleDateString()} | Last: {new Date(p.last_seen_at).toLocaleDateString()} | {p.source_function}</div>
                            </div>
                            <Button kind="ghost" size="sm" renderIcon={Checkmark} onClick={() => handleResolvePattern(p.id)}>Resolve</Button>
                          </div>
                        </Tile>
                      ))}
                    </div>
                  )}
                </TabPanel>

                {/* Alerts */}
                <TabPanel>
                  {alerts.length === 0 ? <Tile><p style={{ opacity: 0.6 }}>No active anomaly alerts.</p></Tile> : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {alerts.map(a => (
                        <Tile key={a.id} style={{ borderLeft: `4px solid ${severityColor(a.severity)}` }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <div style={{ flex: 1 }}>
                              <div style={{ display: 'flex', gap: 8, marginBottom: 4 }}>
                                <Tag size="sm" type={a.severity === 'critical' ? 'red' : 'warm-gray'}>{a.severity}</Tag>
                                <Tag size="sm" type="cool-gray">{a.alert_type}</Tag>
                                {a.is_acknowledged && <Tag size="sm" type="blue">Acknowledged</Tag>}
                              </div>
                              <h4 style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 4 }}>{a.title}</h4>
                              <p style={{ fontSize: '0.8rem', opacity: 0.8 }}>{a.description}</p>
                              {a.ai_recommendation && <p style={{ fontSize: '0.75rem', marginTop: 8, padding: 8, background: 'rgba(255,255,255,0.05)', borderRadius: 4 }}><strong>AI Recommendation:</strong> {a.ai_recommendation}</p>}
                            </div>
                            <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                              {!a.is_acknowledged && <Button kind="tertiary" size="sm" onClick={() => handleAcknowledgeAlert(a.id)}>Ack</Button>}
                              <Button kind="ghost" size="sm" renderIcon={Checkmark} onClick={() => handleResolveAlert(a.id)}>Resolve</Button>
                            </div>
                          </div>
                        </Tile>
                      ))}
                    </div>
                  )}
                </TabPanel>

                {/* Performance */}
                <TabPanel>
                  {perfInsights.length === 0 ? <Tile><p style={{ opacity: 0.6 }}>No performance bottlenecks detected. Run performance analysis to detect issues.</p></Tile> : (
                    <DataTable
                      rows={perfInsights.map(p => ({ ...p, id: p.id }))}
                      headers={[
                        { key: 'function_name', header: 'Function' },
                        { key: 'avg_duration_ms', header: 'Avg (ms)' },
                        { key: 'p95_duration_ms', header: 'P95 (ms)' },
                        { key: 'error_rate_pct', header: 'Error %' },
                        { key: 'throughput_rpm', header: 'RPM' },
                        { key: 'trend', header: 'Trend' },
                        { key: 'optimization_suggestion', header: 'Suggestion' },
                      ]}
                      isSortable size="sm"
                    >
                      {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                        <TableContainer><Table {...getTableProps()}>
                          <TableHead><TableRow>{headers.map(h => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}</TableRow></TableHead>
                          <TableBody>{rows.map(row => (
                            <TableRow {...getRowProps({ row })} key={row.id}>
                              {row.cells.map(cell => (
                                <TableCell key={cell.id}>
                                  {cell.info.header === 'function_name' ? <code style={{ color: '#78a9ff' }}>{cell.value}</code> :
                                   cell.info.header === 'trend' ? <Tag size="sm" type={cell.value === 'degrading' ? 'red' : cell.value === 'improving' ? 'green' : 'cool-gray'}>{cell.value || '—'}</Tag> :
                                   cell.info.header === 'error_rate_pct' ? `${(cell.value || 0).toFixed(1)}%` :
                                   cell.info.header === 'optimization_suggestion' ? <span style={{ fontSize: '0.75rem' }}>{(cell.value || '—').toString().substring(0, 100)}</span> :
                                   cell.value ?? '—'}
                                </TableCell>
                              ))}
                            </TableRow>
                          ))}</TableBody>
                        </Table></TableContainer>
                      )}
                    </DataTable>
                  )}
                </TabPanel>

                {/* Security */}
                <TabPanel>
                  {secFindings.length === 0 ? <Tile><p style={{ opacity: 0.6 }}>No active security findings.</p></Tile> : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {secFindings.map(f => (
                        <Tile key={f.id} style={{ borderLeft: `4px solid ${severityColor(f.severity)}` }}>
                          <div style={{ display: 'flex', gap: 8, marginBottom: 4 }}>
                            <Tag size="sm" type={f.severity === 'critical' ? 'red' : 'warm-gray'}>{f.severity}</Tag>
                            <Tag size="sm" type="magenta">{f.finding_type}</Tag>
                          </div>
                          <h4 style={{ fontSize: '0.85rem', fontWeight: 600, marginBottom: 4 }}>{f.title}</h4>
                          <p style={{ fontSize: '0.8rem', opacity: 0.8 }}>{f.description}</p>
                          {f.ai_recommendation && <p style={{ fontSize: '0.75rem', marginTop: 8, padding: 8, background: 'rgba(255,255,255,0.05)', borderRadius: 4 }}><strong>AI:</strong> {f.ai_recommendation}</p>}
                          <div style={{ fontSize: '0.7rem', opacity: 0.5, marginTop: 4 }}>Users: {f.affected_users?.length || 0} | IPs: {f.affected_ips?.length || 0} | Confidence: {(f.confidence_score * 100).toFixed(0)}%</div>
                        </Tile>
                      ))}
                    </div>
                  )}
                </TabPanel>

                {/* Runs */}
                <TabPanel>
                  <DataTable
                    rows={runs.map(r => ({ ...r, id: r.id }))}
                    headers={[
                      { key: 'run_type', header: 'Type' },
                      { key: 'status', header: 'Status' },
                      { key: 'errors_analyzed', header: 'Errors' },
                      { key: 'anomalies_detected', header: 'Anomalies' },
                      { key: 'patterns_found', header: 'Patterns' },
                      { key: 'kimi_calls_made', header: 'Kimi Calls' },
                      { key: 'tokens_used', header: 'Tokens' },
                      { key: 'duration_ms', header: 'Duration' },
                      { key: 'started_at', header: 'Started' },
                    ]}
                    isSortable size="sm"
                  >
                    {({ rows: tableRows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                      <TableContainer><Table {...getTableProps()}>
                        <TableHead><TableRow>{headers.map(h => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}</TableRow></TableHead>
                        <TableBody>{tableRows.map(row => (
                          <TableRow {...getRowProps({ row })} key={row.id}>
                            {row.cells.map(cell => (
                              <TableCell key={cell.id}>
                                {cell.info.header === 'run_type' ? <Tag size="sm" type="teal">{cell.value}</Tag> :
                                 cell.info.header === 'status' ? <Tag size="sm" type={cell.value === 'completed' ? 'green' : cell.value === 'failed' ? 'red' : 'blue'}>{cell.value}</Tag> :
                                 cell.info.header === 'duration_ms' ? (cell.value ? `${(cell.value / 1000).toFixed(1)}s` : '—') :
                                 cell.info.header === 'started_at' ? new Date(cell.value).toLocaleString() :
                                 cell.value ?? '—'}
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}</TableBody>
                      </Table></TableContainer>
                    )}
                  </DataTable>
                </TabPanel>
              </TabPanels>
            </Tabs>
          </>
        )}

        {/* Debug Assistant Modal */}
        <Modal open={showDebug} onRequestClose={() => { setShowDebug(false); setDebugResult(null); setDebugSessionId(null); }}
          modalHeading="AI Debug Assistant" primaryButtonText={debugging ? 'Analyzing...' : 'Ask Kimi'}
          secondaryButtonText="Close" onRequestSubmit={handleDebug}
          primaryButtonDisabled={debugging || !debugQuery.trim()} size="lg">
          <TextArea id="debug-query" labelText="What do you want to debug?" rows={3}
            value={debugQuery} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setDebugQuery(e.target.value)}
            placeholder="e.g. Why is form-submit failing with timeout errors in the CP Portal?" />
          <TextInput id="debug-error-id" labelText="Error ID (optional)" value={debugErrorId}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDebugErrorId(e.target.value)}
            placeholder="err_..." style={{ marginTop: 16 }} />

          {debugging && <InlineLoading description="Kimi is analyzing..." style={{ marginTop: 16 }} />}

          {debugResult && (
            <div style={{ marginTop: 16 }}>
              <InlineNotification kind="success" title="Analysis complete" />
              {(debugResult as { root_cause?: string }).root_cause && (
                <div style={{ marginTop: 8 }}><strong>Root Cause:</strong><p style={{ fontSize: '0.85rem', marginTop: 4 }}>{(debugResult as { root_cause: string }).root_cause}</p></div>
              )}
              {Array.isArray((debugResult as { fix_steps?: string[] }).fix_steps) && (
                <div style={{ marginTop: 12 }}><strong>Fix Steps:</strong>
                  <ol style={{ paddingLeft: 20, marginTop: 4 }}>
                    {((debugResult as { fix_steps: string[] }).fix_steps).map((step, i) => <li key={i} style={{ fontSize: '0.85rem', marginBottom: 4 }}>{step}</li>)}
                  </ol>
                </div>
              )}
              {Array.isArray((debugResult as { follow_up_questions?: string[] }).follow_up_questions) && (debugResult as { follow_up_questions: string[] }).follow_up_questions.length > 0 && (
                <div style={{ marginTop: 12 }}><strong>Follow-up Questions:</strong>
                  <ul style={{ paddingLeft: 20, marginTop: 4 }}>
                    {((debugResult as { follow_up_questions: string[] }).follow_up_questions).map((q, i) => (
                      <li key={i} style={{ fontSize: '0.8rem', color: '#78a9ff', cursor: 'pointer', marginBottom: 4 }}
                        onClick={() => { setDebugQuery(q); setDebugResult(null); }}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
              {debugSessionId && (
                <div style={{ marginTop: 16, display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span style={{ fontSize: '0.8rem' }}>Rate this response:</span>
                  {[1,2,3,4,5].map(r => (
                    <Button key={r} kind="ghost" size="sm" onClick={() => handleRateDebug(r)}>{r}</Button>
                  ))}
                </div>
              )}
            </div>
          )}
        </Modal>
      </div>
    </Theme>
  );
}
