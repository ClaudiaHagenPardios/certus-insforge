/**
 * Knowledge Base — Terminal Portal
 * CS-PGE-TRM-KNOWLEDGE-BASE
 *
 * Organizational memory: decisions, lessons learned, precedents.
 * Terminal-only (Rule 10).
 */

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  Button, Tag, InlineNotification, InlineLoading, Tile, TextInput, Select, SelectItem,
  Tabs, TabList, Tab, TabPanels, TabPanel,
  StructuredListWrapper, StructuredListHead, StructuredListRow, StructuredListCell, StructuredListBody,
} from '@carbon/react';
import { Logout, ArrowLeft, Renew, Search, Add, Idea, Book, TaskComplete } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { knowledgeSDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { DecisionRationale, LessonLearned, DecisionPrecedent } from '../sdk/index';

function ratingStars(r: number | null) {
  if (r === null) return '—';
  return Array.from({ length: 5 }, (_, i) => i < r ? '\u2605' : '\u2606').join('');
}

export default function KnowledgeBasePage() {
  usePageTracking('knowledge-base');
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<Record<string, unknown> | null>(null);
  const [decisions, setDecisions] = useState<DecisionRationale[]>([]);
  const [lessons, setLessons] = useState<LessonLearned[]>([]);
  const [precedents, setPrecedents] = useState<DecisionPrecedent[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchJurisdiction, setSearchJurisdiction] = useState('');

  const loadStats = useCallback(async () => {
    setLoading(true);
    try {
      const s = await knowledgeSDK.getStats();
      setStats(s as unknown as Record<string, unknown>);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadStats(); }, [loadStats]);

  const handleSearchPrecedents = async () => {
    try {
      const res = await knowledgeSDK.searchPrecedents({
        query: searchQuery || undefined,
        jurisdiction: searchJurisdiction || undefined,
      });
      setPrecedents(res.precedents);
      setLessons(res.related_lessons);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
    }
  };

  const handleLoadDecisions = async () => {
    try {
      const res = await knowledgeSDK.getDecisionContext({});
      setDecisions(res.decisions);
    } catch { /* no case context without caseId */ }
  };

  return (
    <Theme theme="g100">
      <Header aria-label="LAO Platform">
        <HeaderName prefix="Certus">Knowledge Base</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/admin')}><ArrowLeft size={20} /></HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Refresh" onClick={loadStats}><Renew size={20} /></HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}><Logout size={20} /></HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ paddingTop: '3rem', padding: '3rem 1rem 1rem' }}>
        {error && <InlineNotification kind="error" title="Error" subtitle={error} onCloseButtonClick={() => setError(null)} style={{ marginBottom: '1rem' }} />}

        {loading ? <InlineLoading description="Loading knowledge base..." /> : (
          <>
            {/* Summary Tiles */}
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
              <Tile style={{ minWidth: 160 }}>
                <p style={{ fontSize: 12, color: '#8d8d8d' }}><TaskComplete size={14} /> Decisions</p>
                <p style={{ fontSize: 28, fontWeight: 600 }}>{stats?.total_decisions ?? 0}</p>
              </Tile>
              <Tile style={{ minWidth: 160 }}>
                <p style={{ fontSize: 12, color: '#8d8d8d' }}><Idea size={14} /> Lessons</p>
                <p style={{ fontSize: 28, fontWeight: 600 }}>{stats?.total_lessons ?? 0}</p>
                <p style={{ fontSize: 12, color: '#6f6f6f' }}>{stats?.published_lessons ?? 0} published</p>
              </Tile>
              <Tile style={{ minWidth: 160 }}>
                <p style={{ fontSize: 12, color: '#8d8d8d' }}><Book size={14} /> Precedents</p>
                <p style={{ fontSize: 28, fontWeight: 600 }}>{stats?.total_precedents ?? 0}</p>
              </Tile>
              <Tile style={{ minWidth: 160 }}>
                <p style={{ fontSize: 12, color: '#8d8d8d' }}>Avg Effectiveness</p>
                <p style={{ fontSize: 28, fontWeight: 600 }}>
                  {stats?.avg_effectiveness_rating ? `${stats.avg_effectiveness_rating}/5` : '—'}
                </p>
              </Tile>
            </div>

            <Tabs>
              <TabList aria-label="Knowledge tabs">
                <Tab><Book size={16} /> Precedent Search</Tab>
                <Tab><Idea size={16} /> Lessons Learned</Tab>
              </TabList>
              <TabPanels>
                {/* Precedent Search */}
                <TabPanel>
                  <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', alignItems: 'flex-end' }}>
                    <TextInput id="prec-search" labelText="Search patterns" placeholder="e.g. non-responsive director..."
                      value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleSearchPrecedents()}
                      style={{ flex: 1 }} />
                    <Select id="prec-jurisdiction" labelText="Jurisdiction" value={searchJurisdiction}
                      onChange={e => setSearchJurisdiction(e.target.value)} style={{ width: 140 }}>
                      <SelectItem value="" text="All" />
                      <SelectItem value="UK" text="UK" />
                      <SelectItem value="DE" text="DE" />
                      <SelectItem value="US" text="US" />
                    </Select>
                    <Button renderIcon={Search} onClick={handleSearchPrecedents}>Search</Button>
                  </div>

                  {precedents.length > 0 && (
                    <StructuredListWrapper ariaLabel="Precedents">
                      <StructuredListHead>
                        <StructuredListRow head>
                          <StructuredListCell head>Pattern</StructuredListCell>
                          <StructuredListCell head>Type</StructuredListCell>
                          <StructuredListCell head>Jurisdiction</StructuredListCell>
                          <StructuredListCell head>Effectiveness</StructuredListCell>
                          <StructuredListCell head>Sample</StructuredListCell>
                        </StructuredListRow>
                      </StructuredListHead>
                      <StructuredListBody>
                        {precedents.map(p => (
                          <StructuredListRow key={p.id}>
                            <StructuredListCell><strong>{p.pattern_description}</strong></StructuredListCell>
                            <StructuredListCell><Tag type="outline">{p.decision_type}</Tag></StructuredListCell>
                            <StructuredListCell>{p.jurisdiction || '—'}</StructuredListCell>
                            <StructuredListCell>{p.effectiveness_score ? `${Math.round(p.effectiveness_score * 100)}%` : '—'}</StructuredListCell>
                            <StructuredListCell>{p.sample_size} cases</StructuredListCell>
                          </StructuredListRow>
                        ))}
                      </StructuredListBody>
                    </StructuredListWrapper>
                  )}

                  {lessons.length > 0 && (
                    <div style={{ marginTop: '1rem' }}>
                      <h4 style={{ marginBottom: '0.5rem' }}>Related Lessons</h4>
                      {lessons.map(l => (
                        <Tile key={l.id} style={{ marginBottom: '0.5rem', padding: '0.75rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <strong>{l.title}</strong>
                            <span>{ratingStars(l.effectiveness_rating)}</span>
                          </div>
                          {l.root_cause && <p style={{ fontSize: 13, color: '#c6c6c6', marginTop: 4 }}>Root cause: {l.root_cause}</p>}
                          <Tag type="outline" size="sm">{l.lesson_type}</Tag>
                          <Tag type={l.status === 'published' ? 'green' : 'gray'} size="sm">{l.status}</Tag>
                        </Tile>
                      ))}
                    </div>
                  )}
                </TabPanel>

                {/* Lessons Tab - placeholder for future filtering */}
                <TabPanel>
                  <InlineNotification kind="info" title="Lessons Learned"
                    subtitle="Use 'Record Lesson' in the Case Detail view to add lessons. Published lessons appear in Precedent Search." />
                </TabPanel>
              </TabPanels>
            </Tabs>
          </>
        )}
      </div>
    </Theme>
  );
}
