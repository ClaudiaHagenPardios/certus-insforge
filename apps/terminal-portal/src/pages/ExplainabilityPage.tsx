/**
 * AI Explainability Dashboard — Terminal Portal
 * CS-PGE-TRM-EXPLAINABILITY
 *
 * Shows all AI decisions with confidence, features, feedback.
 * Terminal-only (Rule 10).
 */

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  Button, Tag, InlineNotification, InlineLoading, Tile,
  Tabs, TabList, Tab, TabPanels, TabPanel,
  StructuredListWrapper, StructuredListHead, StructuredListRow, StructuredListCell, StructuredListBody,
} from '@carbon/react';
import { Logout, ArrowLeft, Renew, Analytics, UserActivity, Checkmark, Close } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { explainabilitySDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';

function confidenceTag(c: number | null) {
  if (c === null) return <Tag type="gray">—</Tag>;
  if (c >= 0.9) return <Tag type="green">{(c * 100).toFixed(0)}%</Tag>;
  if (c >= 0.7) return <Tag type="teal">{(c * 100).toFixed(0)}%</Tag>;
  return <Tag type="red">{(c * 100).toFixed(0)}%</Tag>;
}

export default function ExplainabilityPage() {
  usePageTracking('explainability');
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<Record<string, unknown> | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const s = await explainabilitySDK.getStats(24);
      setStats(s as unknown as Record<string, unknown>);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  return (
    <Theme theme="g100">
      <Header aria-label="LAO Platform">
        <HeaderName prefix="Certus">AI Explainability</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/admin')}><ArrowLeft size={20} /></HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Refresh" onClick={loadData}><Renew size={20} /></HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}><Logout size={20} /></HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ paddingTop: '3rem', padding: '3rem 1rem 1rem' }}>
        {error && <InlineNotification kind="error" title="Error" subtitle={error} onCloseButtonClick={() => setError(null)} style={{ marginBottom: '1rem' }} />}

        {loading ? <InlineLoading description="Loading explainability data..." /> : stats && (
          <>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
              <Tile style={{ minWidth: 160 }}>
                <p style={{ fontSize: 12, color: '#8d8d8d' }}><Analytics size={14} /> Decisions (24h)</p>
                <p style={{ fontSize: 28, fontWeight: 600 }}>{stats.total_decisions as number}</p>
              </Tile>
              <Tile style={{ minWidth: 160 }}>
                <p style={{ fontSize: 12, color: '#8d8d8d' }}>Avg Confidence</p>
                <p style={{ fontSize: 28, fontWeight: 600 }}>
                  {stats.avg_confidence ? `${Math.round((stats.avg_confidence as number) * 100)}%` : '—'}
                </p>
              </Tile>
              <Tile style={{ minWidth: 160 }}>
                <p style={{ fontSize: 12, color: '#8d8d8d' }}>Low Confidence</p>
                <p style={{ fontSize: 28, fontWeight: 600, color: (stats.low_confidence_count as number) > 0 ? '#f1c21b' : '#42be65' }}>
                  {stats.low_confidence_count as number}
                </p>
              </Tile>
              <Tile style={{ minWidth: 160 }}>
                <p style={{ fontSize: 12, color: '#8d8d8d' }}><UserActivity size={14} /> Feedback</p>
                <p style={{ fontSize: 28, fontWeight: 600 }}>{stats.total_feedback as number}</p>
                <p style={{ fontSize: 12, color: '#6f6f6f' }}>{stats.feedback_rate_pct as number}% rate</p>
              </Tile>
              <Tile style={{ minWidth: 160 }}>
                <p style={{ fontSize: 12, color: '#8d8d8d' }}>Override Rate</p>
                <p style={{ fontSize: 28, fontWeight: 600, color: (stats.override_rate_pct as number) > 20 ? '#fa4d56' : '#42be65' }}>
                  {stats.override_rate_pct as number}%
                </p>
              </Tile>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <Tile>
                <h4 style={{ marginBottom: '0.5rem' }}>By Decision Type</h4>
                {Object.entries((stats.by_decision_type as Record<string, number>) || {}).length === 0
                  ? <p style={{ color: '#6f6f6f' }}>No decisions yet</p>
                  : <StructuredListWrapper ariaLabel="By type">
                      <StructuredListHead>
                        <StructuredListRow head>
                          <StructuredListCell head>Type</StructuredListCell>
                          <StructuredListCell head>Count</StructuredListCell>
                        </StructuredListRow>
                      </StructuredListHead>
                      <StructuredListBody>
                        {Object.entries((stats.by_decision_type as Record<string, number>) || {})
                          .sort(([, a], [, b]) => b - a)
                          .map(([type, count]) => (
                            <StructuredListRow key={type}>
                              <StructuredListCell><Tag type="outline">{type}</Tag></StructuredListCell>
                              <StructuredListCell>{count}</StructuredListCell>
                            </StructuredListRow>
                          ))}
                      </StructuredListBody>
                    </StructuredListWrapper>}
              </Tile>

              <Tile>
                <h4 style={{ marginBottom: '0.5rem' }}>Human Feedback</h4>
                {Object.entries((stats.by_feedback_type as Record<string, number>) || {}).length === 0
                  ? <p style={{ color: '#6f6f6f' }}>No feedback yet</p>
                  : <StructuredListWrapper ariaLabel="By feedback">
                      <StructuredListHead>
                        <StructuredListRow head>
                          <StructuredListCell head>Type</StructuredListCell>
                          <StructuredListCell head>Count</StructuredListCell>
                        </StructuredListRow>
                      </StructuredListHead>
                      <StructuredListBody>
                        {Object.entries((stats.by_feedback_type as Record<string, number>) || {}).map(([type, count]) => (
                          <StructuredListRow key={type}>
                            <StructuredListCell>
                              {type === 'confirmed' ? <Tag type="green"><Checkmark size={12} /> Confirmed</Tag>
                                : type === 'overridden' ? <Tag type="red"><Close size={12} /> Overridden</Tag>
                                : <Tag type="outline">{type}</Tag>}
                            </StructuredListCell>
                            <StructuredListCell>{count}</StructuredListCell>
                          </StructuredListRow>
                        ))}
                      </StructuredListBody>
                    </StructuredListWrapper>}
              </Tile>
            </div>
          </>
        )}
      </div>
    </Theme>
  );
}
