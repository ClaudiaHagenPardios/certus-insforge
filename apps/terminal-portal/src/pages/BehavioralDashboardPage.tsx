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
  ExpandableTile,
  TileAboveTheFoldContent,
  TileBelowTheFoldContent,
  StructuredListWrapper,
  StructuredListHead,
  StructuredListRow,
  StructuredListCell,
  StructuredListBody,
  ProgressBar,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Renew,
  Analytics,
  UserProfile,
  Warning,
  Checkmark,
  ChartBar,
  Settings,
  Play,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { behavioralSDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { BehavioralScore, BehavioralArchetype, BehavioralGradeConfig } from '../sdk/index';

const WINDOW_OPTIONS = [
  { id: '7d', text: '7 Days' },
  { id: '30d', text: '30 Days' },
  { id: '90d', text: '90 Days' },
];

function formatScore(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  return n.toFixed(1);
}

function gradeTag(grade: string | null): JSX.Element {
  if (!grade) return <Tag size="sm" type="cool-gray">—</Tag>;
  const typeMap: Record<string, string> = {
    A: 'green', B: 'blue', C: 'warm-gray', D: 'red', F: 'magenta',
  };
  return <Tag size="sm" type={typeMap[grade] || 'cool-gray'}>{grade}</Tag>;
}

function trendIndicator(trend: string | null, pct: number | null): JSX.Element {
  if (!trend) return <span>—</span>;
  const color = trend === 'improving' ? '#42be65' : trend === 'declining' ? '#da1e28' : '#8d8d8d';
  const arrow = trend === 'improving' ? '\u25B2' : trend === 'declining' ? '\u25BC' : '\u25CF';
  return (
    <span style={{ color }}>
      {arrow} {pct !== null ? `${pct > 0 ? '+' : ''}${pct?.toFixed(1)}%` : trend}
    </span>
  );
}

export default function BehavioralDashboardPage() {
  usePageTracking('behavioral-dashboard');
  const navigate = useNavigate();
  const { logout, user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [windowType, setWindowType] = useState(WINDOW_OPTIONS[1]);

  const [scores, setScores] = useState<BehavioralScore[]>([]);
  const [archetypes, setArchetypes] = useState<BehavioralArchetype[]>([]);
  const [grades, setGrades] = useState<BehavioralGradeConfig[]>([]);
  const [totalScores, setTotalScores] = useState(0);

  // Compute modal
  const [showCompute, setShowCompute] = useState(false);
  const [computeUserId, setComputeUserId] = useState('');
  const [computing, setComputing] = useState(false);
  const [computeResult, setComputeResult] = useState<string | null>(null);

  // Detail modal
  const [selectedScore, setSelectedScore] = useState<BehavioralScore | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [scoresRes, archRes, gradeRes] = await Promise.all([
        behavioralSDK.getScores({ windowType: windowType.id, pageSize: 100, orderBy: 'brs_score', orderDir: 'desc' }).catch(() => ({ data: [], pagination: { total: 0, page: 1, pageSize: 100, totalPages: 0 } })),
        behavioralSDK.getArchetypes().catch(() => ({ data: [] })),
        behavioralSDK.getGradeConfig().catch(() => ({ data: [] })),
      ]);
      setScores(scoresRes.data as BehavioralScore[]);
      setTotalScores(scoresRes.pagination?.total || 0);
      setArchetypes(archRes.data as BehavioralArchetype[]);
      setGrades(gradeRes.data as BehavioralGradeConfig[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [windowType.id]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleCompute = async () => {
    setComputing(true);
    setComputeResult(null);
    try {
      const result = await behavioralSDK.computeBRS({
        userId: computeUserId || undefined,
        windowType: windowType.id,
      });
      setComputeResult(`Computed BRS for ${result.results.length} director(s)`);
      loadData();
    } catch (err) {
      setComputeResult(`Error: ${err instanceof Error ? err.message : 'Unknown'}`);
    } finally {
      setComputing(false);
    }
  };

  // Stats
  const avgBRS = scores.length > 0 ? scores.reduce((s, sc) => s + sc.brs_score, 0) / scores.length : 0;
  const gradeDistribution: Record<string, number> = {};
  for (const s of scores) {
    gradeDistribution[s.brs_grade || '?'] = (gradeDistribution[s.brs_grade || '?'] || 0) + 1;
  }
  const archetypeDistribution: Record<string, number> = {};
  for (const s of scores) {
    if (s.archetype_id) {
      const arch = archetypes.find(a => a.id === s.archetype_id);
      const key = arch?.name || s.archetype_id;
      archetypeDistribution[key] = (archetypeDistribution[key] || 0) + 1;
    }
  }

  const ADMIN_ROLES = ['platform_admin', 'org_admin', 'lead_counsel', 'super_admin', 'dev'];
  const isAdmin = user?.role && ADMIN_ROLES.includes(user.role);

  return (
    <Theme theme="g100">
      <Header aria-label="Behavioral Analytics">
        <HeaderName prefix="">Behavioral Analytics</HeaderName>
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
          <InlineNotification kind="error" title="Error" subtitle={error} onClose={() => setError(null)} style={{ marginBottom: '1rem' }} />
        )}

        {/* Controls */}
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <Dropdown
            id="window-select"
            titleText="Time Window"
            items={WINDOW_OPTIONS}
            itemToString={(item: typeof WINDOW_OPTIONS[0]) => item?.text || ''}
            selectedItem={windowType}
            onChange={({ selectedItem }: { selectedItem: typeof WINDOW_OPTIONS[0] }) => selectedItem && setWindowType(selectedItem)}
            size="sm"
          />
          <Button kind="ghost" size="sm" renderIcon={Renew} onClick={loadData} disabled={loading}>Refresh</Button>
          {isAdmin && (
            <Button kind="tertiary" size="sm" renderIcon={Play} onClick={() => setShowCompute(true)}>Compute BRS</Button>
          )}
        </div>

        {loading ? (
          <InlineLoading description="Loading behavioral data..." />
        ) : (
          <>
            {/* Summary Tiles */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
              <Tile>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Directors Scored</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{totalScores}</div>
              </Tile>
              <Tile>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Average BRS</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{formatScore(avgBRS)}</div>
              </Tile>
              {['A', 'B', 'C', 'D', 'F'].map(g => (
                <Tile key={g}>
                  <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Grade {g}</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{gradeDistribution[g] || 0}</div>
                </Tile>
              ))}
            </div>

            {/* Tabs */}
            <Tabs>
              <TabList aria-label="Behavioral tabs">
                <Tab renderIcon={ChartBar}>BRS Scores</Tab>
                <Tab renderIcon={UserProfile}>Archetypes</Tab>
                <Tab renderIcon={Settings}>Grade Config</Tab>
              </TabList>
              <TabPanels>
                {/* BRS Scores */}
                <TabPanel>
                  <DataTable
                    rows={scores.map(s => ({ ...s, id: s.id }))}
                    headers={[
                      { key: 'user_id', header: 'Director' },
                      { key: 'brs_score', header: 'BRS' },
                      { key: 'brs_grade', header: 'Grade' },
                      { key: 'brs_trend', header: 'Trend' },
                      { key: 'cooperation_score', header: 'Cooperation' },
                      { key: 'engagement_score', header: 'Engagement' },
                      { key: 'compliance_score', header: 'Compliance' },
                      { key: 'pressure_score', header: 'Pressure' },
                      { key: 'risk_score', header: 'Risk' },
                      { key: 'data_quality', header: 'Quality' },
                      { key: 'confidence', header: 'Conf.' },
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
                                <TableHeader {...getHeaderProps({ header })} key={header.key}>{header.header}</TableHeader>
                              ))}
                              <TableHeader>Actions</TableHeader>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {rows.map(row => {
                              const score = scores.find(s => s.id === row.id);
                              return (
                                <TableRow {...getRowProps({ row })} key={row.id}>
                                  {row.cells.map(cell => (
                                    <TableCell key={cell.id}>
                                      {cell.info.header === 'brs_grade' ? gradeTag(cell.value) :
                                       cell.info.header === 'brs_trend' ? trendIndicator(cell.value, score?.brs_trend_pct || null) :
                                       cell.info.header === 'data_quality' ? (
                                        <Tag size="sm" type={cell.value === 'high' ? 'green' : cell.value === 'medium' ? 'blue' : cell.value === 'low' ? 'warm-gray' : 'cool-gray'}>
                                          {cell.value}
                                        </Tag>
                                       ) :
                                       cell.info.header === 'confidence' ? `${(cell.value * 100).toFixed(0)}%` :
                                       cell.info.header === 'user_id' ? (
                                        <span style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{String(cell.value).substring(0, 12)}...</span>
                                       ) :
                                       typeof cell.value === 'number' ? formatScore(cell.value) :
                                       cell.value ?? '—'}
                                    </TableCell>
                                  ))}
                                  <TableCell>
                                    <Button kind="ghost" size="sm" onClick={() => score && setSelectedScore(score)}>
                                      Detail
                                    </Button>
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    )}
                  </DataTable>
                </TabPanel>

                {/* Archetypes */}
                <TabPanel>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '1rem' }}>
                    {archetypes.map(arch => (
                      <Tile key={arch.id} style={{ borderLeft: `4px solid ${arch.color || '#393939'}` }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                          <h4 style={{ fontSize: '1rem', fontWeight: 600 }}>{arch.name}</h4>
                          <Tag size="sm" type={arch.category === 'cooperative' ? 'green' : arch.category === 'neutral' ? 'blue' : arch.category === 'resistant' ? 'red' : 'magenta'}>
                            {arch.category}
                          </Tag>
                        </div>
                        <p style={{ fontSize: '0.8rem', opacity: 0.8, marginBottom: 8 }}>{arch.description}</p>
                        <div style={{ fontSize: '0.75rem', opacity: 0.6, marginBottom: 4 }}>
                          Escalation: <Tag size="sm" type={arch.escalation_likelihood === 'low' ? 'green' : arch.escalation_likelihood === 'medium' ? 'warm-gray' : 'red'}>{arch.escalation_likelihood}</Tag>
                          {' '}Matches: {archetypeDistribution[arch.name] || 0}
                        </div>
                        {arch.typical_behaviors && arch.typical_behaviors.length > 0 && (
                          <div style={{ fontSize: '0.75rem', marginTop: 8 }}>
                            <strong>Typical:</strong>
                            <ul style={{ paddingLeft: 16, margin: '4px 0' }}>
                              {arch.typical_behaviors.slice(0, 3).map((b, i) => <li key={i}>{b}</li>)}
                            </ul>
                          </div>
                        )}
                        {arch.recommended_strategy && (
                          <div style={{ fontSize: '0.75rem', marginTop: 8, padding: 8, background: 'rgba(255,255,255,0.05)', borderRadius: 4 }}>
                            <strong>Strategy:</strong> {arch.recommended_strategy}
                          </div>
                        )}
                      </Tile>
                    ))}
                  </div>
                </TabPanel>

                {/* Grade Config */}
                <TabPanel>
                  <StructuredListWrapper>
                    <StructuredListHead>
                      <StructuredListRow head>
                        <StructuredListCell head>Grade</StructuredListCell>
                        <StructuredListCell head>Label</StructuredListCell>
                        <StructuredListCell head>Score Range</StructuredListCell>
                        <StructuredListCell head>Recommendation</StructuredListCell>
                      </StructuredListRow>
                    </StructuredListHead>
                    <StructuredListBody>
                      {grades.map(g => (
                        <StructuredListRow key={g.id}>
                          <StructuredListCell>
                            <span style={{ color: g.color, fontWeight: 600, fontSize: '1.2rem' }}>{g.grade}</span>
                          </StructuredListCell>
                          <StructuredListCell>{g.label}</StructuredListCell>
                          <StructuredListCell>{g.min_score} — {g.max_score}</StructuredListCell>
                          <StructuredListCell style={{ fontSize: '0.8rem' }}>{g.enforcement_recommendation}</StructuredListCell>
                        </StructuredListRow>
                      ))}
                    </StructuredListBody>
                  </StructuredListWrapper>
                </TabPanel>
              </TabPanels>
            </Tabs>
          </>
        )}

        {/* Score Detail Modal */}
        <Modal
          open={!!selectedScore}
          onRequestClose={() => setSelectedScore(null)}
          modalHeading={`BRS Detail — ${selectedScore?.user_id?.substring(0, 16)}...`}
          passiveModal
          size="lg"
        >
          {selectedScore && (
            <div>
              <div style={{ display: 'flex', gap: '2rem', marginBottom: '1.5rem' }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '3rem', fontWeight: 700 }}>{formatScore(selectedScore.brs_score)}</div>
                  <div>{gradeTag(selectedScore.brs_grade)}</div>
                  <div style={{ marginTop: 4 }}>{trendIndicator(selectedScore.brs_trend, selectedScore.brs_trend_pct)}</div>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ marginBottom: 8 }}>
                    <span style={{ opacity: 0.7, fontSize: '0.75rem' }}>Cooperation</span>
                    <ProgressBar value={selectedScore.cooperation_score} max={100} size="small" />
                  </div>
                  <div style={{ marginBottom: 8 }}>
                    <span style={{ opacity: 0.7, fontSize: '0.75rem' }}>Engagement</span>
                    <ProgressBar value={selectedScore.engagement_score} max={100} size="small" />
                  </div>
                  <div style={{ marginBottom: 8 }}>
                    <span style={{ opacity: 0.7, fontSize: '0.75rem' }}>Compliance</span>
                    <ProgressBar value={selectedScore.compliance_score} max={100} size="small" />
                  </div>
                  <div style={{ marginBottom: 8 }}>
                    <span style={{ opacity: 0.7, fontSize: '0.75rem' }}>Pressure Response</span>
                    <ProgressBar value={selectedScore.pressure_score} max={100} size="small" />
                  </div>
                  <div style={{ marginBottom: 8 }}>
                    <span style={{ opacity: 0.7, fontSize: '0.75rem' }}>Risk/Transparency</span>
                    <ProgressBar value={selectedScore.risk_score} max={100} size="small" />
                  </div>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', fontSize: '0.8rem' }}>
                <div>
                  <strong>Data Quality:</strong>{' '}
                  <Tag size="sm" type={selectedScore.data_quality === 'high' ? 'green' : selectedScore.data_quality === 'medium' ? 'blue' : 'warm-gray'}>
                    {selectedScore.data_quality}
                  </Tag>
                </div>
                <div><strong>Confidence:</strong> {(selectedScore.confidence * 100).toFixed(0)}%</div>
                <div><strong>Signals Computed:</strong> {selectedScore.signals_computed}</div>
                <div><strong>Window:</strong> {selectedScore.window_type}</div>
                <div><strong>Computed:</strong> {new Date(selectedScore.computed_at).toLocaleString()}</div>
                {selectedScore.archetype_id && (
                  <div><strong>Archetype:</strong> {selectedScore.archetype_id} ({((selectedScore.archetype_match_confidence || 0) * 100).toFixed(0)}% match)</div>
                )}
              </div>

              {selectedScore.signal_breakdown && Object.keys(selectedScore.signal_breakdown).length > 0 && (
                <div style={{ marginTop: '1.5rem' }}>
                  <h5 style={{ marginBottom: 8 }}>Signal Breakdown</h5>
                  <StructuredListWrapper isCondensed>
                    <StructuredListHead>
                      <StructuredListRow head>
                        <StructuredListCell head>Signal</StructuredListCell>
                        <StructuredListCell head>Raw</StructuredListCell>
                        <StructuredListCell head>Normalized</StructuredListCell>
                        <StructuredListCell head>Weighted</StructuredListCell>
                        <StructuredListCell head>Data</StructuredListCell>
                      </StructuredListRow>
                    </StructuredListHead>
                    <StructuredListBody>
                      {Object.entries(selectedScore.signal_breakdown).map(([key, val]) => {
                        const v = val as { raw?: number; normalized?: number; weighted?: number; has_data?: boolean };
                        return (
                          <StructuredListRow key={key}>
                            <StructuredListCell>{key}</StructuredListCell>
                            <StructuredListCell>{v.raw?.toFixed(3) ?? '—'}</StructuredListCell>
                            <StructuredListCell>{v.normalized?.toFixed(1) ?? '—'}</StructuredListCell>
                            <StructuredListCell>{v.weighted?.toFixed(1) ?? '—'}</StructuredListCell>
                            <StructuredListCell>{v.has_data ? <Checkmark size={16} /> : <Warning size={16} />}</StructuredListCell>
                          </StructuredListRow>
                        );
                      })}
                    </StructuredListBody>
                  </StructuredListWrapper>
                </div>
              )}
            </div>
          )}
        </Modal>

        {/* Compute Modal */}
        <Modal
          open={showCompute}
          onRequestClose={() => { setShowCompute(false); setComputeResult(null); }}
          modalHeading="Compute BRS"
          primaryButtonText={computing ? 'Computing...' : 'Compute'}
          secondaryButtonText="Cancel"
          onRequestSubmit={handleCompute}
          primaryButtonDisabled={computing}
        >
          <p style={{ marginBottom: '1rem' }}>Compute Behavioral Response Score for a specific director or all directors.</p>
          <div style={{ marginBottom: '1rem' }}>
            <label htmlFor="compute-user" style={{ display: 'block', fontSize: '0.75rem', marginBottom: 4 }}>
              Director User ID (leave empty for all)
            </label>
            <input
              id="compute-user"
              type="text"
              value={computeUserId}
              onChange={(e) => setComputeUserId(e.target.value)}
              placeholder="usr_..."
              style={{ width: '100%', padding: 8, background: '#262626', border: '1px solid #525252', color: '#f4f4f4', borderRadius: 4 }}
            />
          </div>
          {computing && <InlineLoading description="Computing BRS..." style={{ marginTop: '1rem' }} />}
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
