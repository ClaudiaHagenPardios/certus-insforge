import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Button,
  Tag,
  InlineNotification,
  InlineLoading,
  Tile,
  DataTable,
  Table,
  TableHead,
  TableRow,
  TableHeader,
  TableBody,
  TableCell,
  TableContainer,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Renew,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { readinessSDK } from '../lib/sdk';
import type { ReadinessScore, ScoreHistoryEntry, ScoreListEntry } from '../sdk/index';

const COLOR_MAP: Record<string, string> = {
  green: '#198038',
  yellow: '#f1c21b',
  orange: '#ff832b',
  red: '#da1e28',
  darkred: '#750e13',
  gray: '#6f6f6f',
};

const COLOR_TAG_MAP: Record<string, 'green' | 'red' | 'magenta' | 'gray'> = {
  green: 'green',
  yellow: 'green',
  orange: 'magenta',
  red: 'red',
  darkred: 'red',
  gray: 'gray',
};

const TREND_ICONS: Record<string, string> = {
  improving: '+',
  declining: '-',
  stable: '=',
};

const SCORE_LIST_HEADERS = [
  { key: 'entity_id', header: 'Entity ID' },
  { key: 'total_score', header: 'Score' },
  { key: 'color', header: 'Status' },
  { key: 'score_trend', header: 'Trend' },
  { key: 'calculated_at', header: 'Last Calculated' },
  { key: 'actions', header: '' },
];

const COMPONENT_HEADERS = [
  { key: 'name', header: 'Component' },
  { key: 'weight', header: 'Weight' },
  { key: 'raw_score', header: 'Raw Score' },
  { key: 'weighted_score', header: 'Weighted' },
  { key: 'calc_type', header: 'Type' },
];

export default function ReadinessScorePage() {
  const navigate = useNavigate();
  const { scoreKey, entityId } = useParams<{ scoreKey: string; entityId?: string }>();
  const { user, signOut } = useAuth();

  // Score detail view (when entityId is provided)
  const [score, setScore] = useState<ReadinessScore | null>(null);
  const [history, setHistory] = useState<ScoreHistoryEntry[]>([]);

  // Score list view (when only scoreKey is provided)
  const [scoreList, setScoreList] = useState<ScoreListEntry[]>([]);
  const [colorSummary, setColorSummary] = useState<Record<string, number>>({});

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [recalculating, setRecalculating] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string } | null>(null);

  const isDetailView = !!entityId;

  const loadData = useCallback(async () => {
    if (!scoreKey) return;
    try {
      setLoading(true);
      if (isDetailView && entityId) {
        const [scoreResult, historyResult] = await Promise.all([
          readinessSDK.getScore(scoreKey, entityId),
          readinessSDK.getHistory(scoreKey, entityId, 30),
        ]);
        setScore(scoreResult);
        setHistory(historyResult.history);
      } else {
        const result = await readinessSDK.listScores(scoreKey, undefined, 'total_score', 'asc', 100);
        setScoreList(result.scores);
        setColorSummary(result.color_summary);
      }
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load score data');
    } finally {
      setLoading(false);
    }
  }, [scoreKey, entityId, isDetailView]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const handleRecalculate = async () => {
    if (!scoreKey || !entityId) return;
    setRecalculating(true);
    try {
      await readinessSDK.calculate(scoreKey, entityId);
      setToast({ kind: 'success', title: 'Score recalculated successfully' });
      await loadData();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Recalculation failed' });
    } finally {
      setRecalculating(false);
    }
  };

  return (
    <Theme theme="g100">
      <Header aria-label="Certus LAO Terminal">
        <HeaderName prefix="Certus">
          {isDetailView ? 'Score Detail' : 'Score Overview'}
        </HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Sign out" onClick={handleSignOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem', maxWidth: '1200px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <Button
              kind="ghost"
              size="sm"
              renderIcon={ArrowLeft}
              onClick={() => isDetailView ? navigate(`/scores/${scoreKey}`) : navigate('/admin/readiness-scores')}
            >
              Back
            </Button>
            <h2 style={{ margin: 0, color: '#f4f4f4' }}>
              {scoreKey} {entityId ? ` / ${entityId}` : ''}
            </h2>
          </div>
          {isDetailView && (
            <Button
              renderIcon={Renew}
              onClick={handleRecalculate}
              disabled={recalculating}
            >
              {recalculating ? 'Recalculating...' : 'Recalculate Now'}
            </Button>
          )}
        </div>

        {toast && (
          <InlineNotification
            kind={toast.kind}
            title={toast.title}
            onClose={() => setToast(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            onClose={() => setError('')}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {loading ? (
          <InlineLoading description="Loading..." />
        ) : isDetailView && score ? (
          <>
            {/* Score Gauge */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
              <Tile style={{ padding: '2rem', textAlign: 'center' }}>
                <div style={{
                  width: '160px',
                  height: '160px',
                  borderRadius: '50%',
                  border: `8px solid ${COLOR_MAP[score.color] || COLOR_MAP.gray}`,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 1rem',
                }}>
                  <div style={{ fontSize: '3rem', fontWeight: 700, color: COLOR_MAP[score.color] || '#f4f4f4' }}>
                    {score.total_score}
                  </div>
                  <div style={{ fontSize: '0.875rem', color: '#c6c6c6' }}>/ {score.max_score}</div>
                </div>
                <Tag type={COLOR_TAG_MAP[score.color] || 'gray'} size="md">
                  {score.status_label}
                </Tag>
                <div style={{ marginTop: '1rem', color: '#c6c6c6', fontSize: '0.875rem' }}>
                  Trend: {TREND_ICONS[score.score_trend] || '='} {score.score_trend}
                  {score.score_change !== 0 && ` (${score.score_change > 0 ? '+' : ''}${score.score_change})`}
                </div>
                <div style={{ marginTop: '0.5rem', color: '#8d8d8d', fontSize: '0.75rem' }}>
                  Calculated: {new Date(score.calculated_at).toLocaleString()}
                </div>
                <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>
                  Duration: {score.calculation_duration_ms}ms
                </div>
              </Tile>

              {/* Component Breakdown */}
              <Tile style={{ padding: '1.5rem' }}>
                <h4 style={{ color: '#f4f4f4', marginBottom: '1rem' }}>Component Breakdown</h4>
                <DataTable
                  rows={(score.components || []).map((c, i) => ({
                    id: String(i),
                    name: c.name,
                    weight: (c.weight * 100).toFixed(0) + '%',
                    raw_score: c.raw_score.toFixed(1),
                    weighted_score: c.weighted_score.toFixed(2),
                    calc_type: c.calc_type,
                  }))}
                  headers={COMPONENT_HEADERS}
                >
                  {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                    <TableContainer>
                      <Table {...getTableProps()} size="sm">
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
                                <TableCell key={cell.id}>{cell.value}</TableCell>
                              ))}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </DataTable>

                {/* Stacked bar visualization */}
                <div style={{ marginTop: '1rem' }}>
                  <div style={{ display: 'flex', height: '24px', borderRadius: '4px', overflow: 'hidden' }}>
                    {(score.components || []).map((c, i) => (
                      <div
                        key={i}
                        style={{
                          width: `${c.weight * 100}%`,
                          backgroundColor: c.raw_score >= 80 ? '#198038' : c.raw_score >= 60 ? '#f1c21b' : c.raw_score >= 40 ? '#ff832b' : '#da1e28',
                          opacity: 0.6 + (c.raw_score / 100) * 0.4,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '10px',
                          color: '#fff',
                          fontWeight: 600,
                        }}
                        title={`${c.name}: ${c.weighted_score.toFixed(1)} pts`}
                      >
                        {c.weight >= 0.15 ? c.name.substring(0, 8) : ''}
                      </div>
                    ))}
                  </div>
                </div>
              </Tile>
            </div>

            {/* Score History / Trend */}
            <Tile style={{ padding: '1.5rem' }}>
              <h4 style={{ color: '#f4f4f4', marginBottom: '1rem' }}>
                Score Trend (Last {history.length} calculations)
              </h4>
              {history.length > 0 ? (
                <>
                  {/* Simple text-based trend */}
                  <div style={{ display: 'flex', gap: '4px', alignItems: 'flex-end', height: '120px', padding: '0 0 1rem' }}>
                    {history.slice().reverse().map((h, i) => (
                      <div
                        key={i}
                        style={{
                          flex: 1,
                          maxWidth: '40px',
                          height: `${h.total_score}%`,
                          backgroundColor: COLOR_MAP[h.color] || COLOR_MAP.gray,
                          borderRadius: '2px 2px 0 0',
                          opacity: 0.8,
                          position: 'relative',
                        }}
                        title={`Score: ${h.total_score} (${new Date(h.calculated_at).toLocaleString()})`}
                      />
                    ))}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#8d8d8d', fontSize: '0.75rem' }}>
                    <span>{history.length > 0 ? new Date(history[history.length - 1].calculated_at).toLocaleDateString() : ''}</span>
                    <span>{history.length > 0 ? new Date(history[0].calculated_at).toLocaleDateString() : ''}</span>
                  </div>
                </>
              ) : (
                <div style={{ color: '#8d8d8d', textAlign: 'center', padding: '2rem' }}>
                  No history available yet. Calculate the score to start tracking.
                </div>
              )}
            </Tile>
          </>
        ) : !isDetailView ? (
          <>
            {/* Color Summary */}
            <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
              {Object.entries(colorSummary).filter(([, count]) => count > 0).map(([color, count]) => (
                <Tile key={color} style={{ padding: '1rem', textAlign: 'center', minWidth: '100px' }}>
                  <div style={{ width: '16px', height: '16px', borderRadius: '50%', backgroundColor: COLOR_MAP[color] || COLOR_MAP.gray, margin: '0 auto 0.5rem' }} />
                  <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#f4f4f4' }}>{count}</div>
                  <div style={{ fontSize: '0.75rem', color: '#c6c6c6', textTransform: 'capitalize' }}>{color}</div>
                </Tile>
              ))}
            </div>

            {/* Score List */}
            <DataTable
              rows={scoreList.map(s => ({
                id: s.entity_id,
                entity_id: s.entity_id,
                total_score: s.total_score,
                color: s.color,
                status_label: s.status_label,
                score_trend: s.score_trend,
                calculated_at: s.calculated_at,
              }))}
              headers={SCORE_LIST_HEADERS}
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
                      {rows.map(row => {
                        const scoreData = scoreList.find(s => s.entity_id === row.id);
                        return (
                          <TableRow {...getRowProps({ row })} key={row.id}>
                            {row.cells.map(cell => {
                              if (cell.info.header === 'color') {
                                return (
                                  <TableCell key={cell.id}>
                                    <Tag type={COLOR_TAG_MAP[cell.value] || 'gray'} size="sm">
                                      {scoreData?.status_label || cell.value}
                                    </Tag>
                                  </TableCell>
                                );
                              }
                              if (cell.info.header === 'total_score') {
                                return (
                                  <TableCell key={cell.id}>
                                    <span style={{ fontWeight: 600, color: COLOR_MAP[scoreData?.color || 'gray'] }}>
                                      {cell.value}
                                    </span>
                                  </TableCell>
                                );
                              }
                              if (cell.info.header === 'score_trend') {
                                return (
                                  <TableCell key={cell.id}>
                                    {TREND_ICONS[cell.value] || '='} {cell.value}
                                  </TableCell>
                                );
                              }
                              if (cell.info.header === 'calculated_at') {
                                return (
                                  <TableCell key={cell.id}>
                                    {cell.value ? new Date(cell.value).toLocaleString() : '-'}
                                  </TableCell>
                                );
                              }
                              if (cell.info.header === 'actions') {
                                return (
                                  <TableCell key={cell.id}>
                                    <Button
                                      kind="ghost"
                                      size="sm"
                                      onClick={() => navigate(`/scores/${scoreKey}/${row.id}`)}
                                    >
                                      Details
                                    </Button>
                                  </TableCell>
                                );
                              }
                              return <TableCell key={cell.id}>{cell.value}</TableCell>;
                            })}
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </DataTable>

            {scoreList.length === 0 && (
              <div style={{ textAlign: 'center', padding: '3rem', color: '#c6c6c6' }}>
                No scores calculated yet for this score type.
              </div>
            )}
          </>
        ) : null}
      </div>
    </Theme>
  );
}
