import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  Button, Tag, InlineNotification, InlineLoading, Tile, Modal, TextInput, Dropdown,
} from '@carbon/react';
import { Logout, ArrowLeft, Renew, Search, Checkmark, Warning } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { enrichmentSDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { EnrichmentProvider, EnrichmentUsageStats } from '../sdk/index';

export default function EnrichmentPage() {
  usePageTracking('enrichment');
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [providers, setProviders] = useState<EnrichmentProvider[]>([]);
  const [stats, setStats] = useState<EnrichmentUsageStats | null>(null);

  const [showFetch, setShowFetch] = useState(false);
  const [fetchProvider, setFetchProvider] = useState('');
  const [fetchType, setFetchType] = useState('company_profile');
  const [fetchEntityId, setFetchEntityId] = useState('');
  const [fetching, setFetching] = useState(false);
  const [fetchResult, setFetchResult] = useState<Record<string, unknown> | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [provRes, statsRes] = await Promise.all([
        enrichmentSDK.listProviders().catch(() => ({ providers: [] })),
        enrichmentSDK.getUsageStats().catch(() => null),
      ]);
      setProviders(provRes.providers);
      setStats(statsRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleFetch = async () => {
    if (!fetchProvider || !fetchEntityId) return;
    setFetching(true); setFetchResult(null); setFetchError(null);
    try {
      const result = await enrichmentSDK.fetch({ providerKey: fetchProvider, enrichmentType: fetchType, entityId: fetchEntityId });
      setFetchResult(result as unknown as Record<string, unknown>);
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : 'Fetch failed');
    } finally {
      setFetching(false);
    }
  };

  const activeProviders = providers.filter(p => p.is_active);
  const selectedProvider = providers.find(p => p.provider_key === fetchProvider);

  return (
    <Theme theme="g100">
      <Header aria-label="Enrichment">
        <HeaderName prefix="">External Enrichment</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/dashboard')}><ArrowLeft size={20} /></HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}><Logout size={20} /></HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem 2rem', maxWidth: 1400, margin: '0 auto' }}>
        {error && <InlineNotification kind="error" title="Error" subtitle={error} onClose={() => setError(null)} style={{ marginBottom: '1rem' }} />}

        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
          <Button kind="primary" size="sm" renderIcon={Search} onClick={() => setShowFetch(true)}>Enrich Entity</Button>
          <Button kind="ghost" size="sm" renderIcon={Renew} onClick={loadData} disabled={loading}>Refresh</Button>
        </div>

        {loading ? <InlineLoading description="Loading enrichment data..." /> : (
          <>
            {/* Stats */}
            {stats && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
                <Tile><div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Active Providers</div><div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{activeProviders.length}</div></Tile>
                <Tile><div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Total Calls (30d)</div><div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{stats.totalCalls}</div></Tile>
                <Tile><div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Cache Hit Rate</div><div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{stats.cacheHitRate}%</div></Tile>
                <Tile><div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Error Rate</div><div style={{ fontSize: '1.5rem', fontWeight: 600, color: stats.errorRate > 10 ? '#da1e28' : 'inherit' }}>{stats.errorRate}%</div></Tile>
                <Tile><div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Total Cost (30d)</div><div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{stats.totalCostGBP}</div></Tile>
              </div>
            )}

            {/* Provider Cards */}
            <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>Enrichment Providers ({providers.length})</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1rem' }}>
              {providers.map(p => (
                <Tile key={p.id} style={{ borderLeft: `4px solid ${p.is_active ? '#42be65' : '#525252'}` }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <h4 style={{ fontSize: '0.9rem', fontWeight: 600 }}>{p.name}</h4>
                    <Tag size="sm" type={p.is_active ? 'green' : 'cool-gray'}>{p.is_active ? 'Active' : 'Inactive'}</Tag>
                  </div>
                  <p style={{ fontSize: '0.75rem', opacity: 0.7, marginBottom: 8 }}>{p.description}</p>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
                    <Tag size="sm" type="teal">{p.auth_type}</Tag>
                    <Tag size="sm" type="purple">{p.pricing_model}</Tag>
                    {p.cost_per_call_pence > 0 && <Tag size="sm" type="warm-gray">{p.cost_per_call_pence}p/call</Tag>}
                    {p.rate_limit_per_minute && <Tag size="sm" type="cool-gray">{p.rate_limit_per_minute}/min</Tag>}
                  </div>
                  <div style={{ fontSize: '0.7rem', opacity: 0.5 }}>
                    Types: {(p.supported_enrichment_types || []).join(', ')}
                  </div>
                  {p.coverage_regions && (
                    <div style={{ fontSize: '0.7rem', opacity: 0.5, marginTop: 4 }}>
                      Coverage: {p.coverage_regions.join(', ')}
                    </div>
                  )}
                  {stats && stats.byProvider[p.provider_key] && (
                    <div style={{ fontSize: '0.7rem', marginTop: 8, color: '#78a9ff' }}>
                      {stats.byProvider[p.provider_key]} calls in last 30 days
                    </div>
                  )}
                </Tile>
              ))}
            </div>
          </>
        )}

        {/* Fetch Modal */}
        <Modal open={showFetch} onRequestClose={() => { setShowFetch(false); setFetchResult(null); setFetchError(null); }}
          modalHeading="Enrich Entity" primaryButtonText={fetching ? 'Fetching...' : 'Fetch'}
          secondaryButtonText="Cancel" onRequestSubmit={handleFetch}
          primaryButtonDisabled={fetching || !fetchProvider || !fetchEntityId} size="lg">

          <Dropdown id="fetch-provider" titleText="Provider"
            items={activeProviders.map(p => ({ id: p.provider_key, text: `${p.name} (${p.pricing_model}${p.cost_per_call_pence > 0 ? ` — ${p.cost_per_call_pence}p` : ''})` }))}
            itemToString={(item: { text: string }) => item?.text || ''}
            onChange={({ selectedItem }: { selectedItem: { id: string } }) => selectedItem && setFetchProvider(selectedItem.id)}
            style={{ marginBottom: 16 }} />

          {selectedProvider && (
            <Dropdown id="fetch-type" titleText="Enrichment Type"
              items={(selectedProvider.supported_enrichment_types || []).map(t => ({ id: t, text: t }))}
              itemToString={(item: { text: string }) => item?.text || ''}
              selectedItem={{ id: fetchType, text: fetchType }}
              onChange={({ selectedItem }: { selectedItem: { id: string } }) => selectedItem && setFetchType(selectedItem.id)}
              style={{ marginBottom: 16 }} />
          )}

          <TextInput id="fetch-entity" labelText="Entity ID (e.g. company number)"
            value={fetchEntityId} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFetchEntityId(e.target.value)}
            placeholder="e.g. 12345678" style={{ marginBottom: 16 }} />

          {fetching && <InlineLoading description="Fetching from provider..." />}
          {fetchError && <InlineNotification kind="error" title="Error" subtitle={fetchError} style={{ marginTop: 16 }} />}
          {fetchResult && (
            <div style={{ marginTop: 16 }}>
              <InlineNotification kind="success" title="Success"
                subtitle={`Source: ${(fetchResult as { source?: string }).source || 'api'}. ${(fetchResult as { response_time_ms?: number }).response_time_ms ? `${(fetchResult as { response_time_ms: number }).response_time_ms}ms` : ''}`} />
              <pre style={{ marginTop: 8, padding: 12, background: '#161616', borderRadius: 4, fontSize: '0.75rem', maxHeight: 300, overflow: 'auto', whiteSpace: 'pre-wrap' }}>
                {JSON.stringify((fetchResult as { data?: unknown }).data || fetchResult, null, 2)}
              </pre>
            </div>
          )}
        </Modal>
      </div>
    </Theme>
  );
}
