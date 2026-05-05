import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  Button, Tag, InlineNotification, InlineLoading, Tile,
  Tabs, TabList, Tab, TabPanels, TabPanel,
  DataTable, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, TableContainer,
} from '@carbon/react';
import { Logout, ArrowLeft, Renew, Connect } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { companyIntegrationAdminSDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { CompanyIntegrationProvider } from '../sdk/index';

export default function CompanyIntegrationsPage() {
  usePageTracking('company-integrations-admin');
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [providers, setProviders] = useState<CompanyIntegrationProvider[]>([]);
  const [overview, setOverview] = useState<{ total_connections: number; by_provider: Record<string, number>; by_status: Record<string, number>; companies_with_integrations: number } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [provRes, ovRes] = await Promise.all([
        companyIntegrationAdminSDK.listProviders().catch(() => ({ providers: [] })),
        companyIntegrationAdminSDK.getPortfolioOverview().catch(() => null),
      ]);
      setProviders(provRes.providers as CompanyIntegrationProvider[]);
      setOverview(ovRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const categories = [...new Set(providers.map(p => p.category))];

  return (
    <Theme theme="g100">
      <Header aria-label="Company Integrations">
        <HeaderName prefix="">Company Portal Integrations</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/dashboard')}><ArrowLeft size={20} /></HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}><Logout size={20} /></HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem 2rem', maxWidth: 1400, margin: '0 auto' }}>
        {error && <InlineNotification kind="error" title="Error" subtitle={error} onClose={() => setError(null)} style={{ marginBottom: '1rem' }} />}

        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
          <Button kind="ghost" size="sm" renderIcon={Renew} onClick={loadData} disabled={loading}>Refresh</Button>
        </div>

        {loading ? <InlineLoading description="Loading..." /> : (
          <>
            {/* Portfolio Overview */}
            {overview && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
                <Tile><div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Total Connections</div><div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{overview.total_connections}</div></Tile>
                <Tile><div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Companies Connected</div><div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{overview.companies_with_integrations}</div></Tile>
                <Tile><div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Connected</div><div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#42be65' }}>{overview.by_status['connected'] || 0}</div></Tile>
                <Tile><div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Errors</div><div style={{ fontSize: '1.5rem', fontWeight: 600, color: (overview.by_status['error'] || 0) > 0 ? '#da1e28' : 'inherit' }}>{overview.by_status['error'] || 0}</div></Tile>
                <Tile><div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Available Providers</div><div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{providers.length}</div></Tile>
              </div>
            )}

            {/* Provider by category + connection count */}
            <Tabs>
              <TabList aria-label="Integration categories">
                <Tab>All ({providers.length})</Tab>
                {categories.map(cat => <Tab key={cat}>{cat} ({providers.filter(p => p.category === cat).length})</Tab>)}
              </TabList>
              <TabPanels>
                {/* All */}
                <TabPanel>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
                    {providers.map(p => {
                      const connCount = overview?.by_provider[p.provider_key] || 0;
                      return (
                        <Tile key={p.id} style={{ borderLeft: `4px solid ${connCount > 0 ? '#42be65' : '#525252'}` }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <h4 style={{ fontSize: '0.9rem', fontWeight: 600 }}>{p.name}</h4>
                            {connCount > 0 && <Tag size="sm" type="green">{connCount} connected</Tag>}
                          </div>
                          <p style={{ fontSize: '0.75rem', opacity: 0.7, marginBottom: 8 }}>{p.description}</p>
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            <Tag size="sm" type="teal">{p.category}</Tag>
                            <Tag size="sm" type="cool-gray">{p.auth_type}</Tag>
                          </div>
                        </Tile>
                      );
                    })}
                  </div>
                </TabPanel>

                {/* Per category */}
                {categories.map(cat => (
                  <TabPanel key={cat}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
                      {providers.filter(p => p.category === cat).map(p => {
                        const connCount = overview?.by_provider[p.provider_key] || 0;
                        return (
                          <Tile key={p.id} style={{ borderLeft: `4px solid ${connCount > 0 ? '#42be65' : '#525252'}` }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                              <h4 style={{ fontSize: '0.9rem', fontWeight: 600 }}>{p.name}</h4>
                              {connCount > 0 && <Tag size="sm" type="green">{connCount} connected</Tag>}
                            </div>
                            <p style={{ fontSize: '0.75rem', opacity: 0.7, marginBottom: 8 }}>{p.description}</p>
                            <div style={{ display: 'flex', gap: 4 }}>
                              <Tag size="sm" type="cool-gray">{p.auth_type}</Tag>
                              {p.supported_data_types && <Tag size="sm" type="warm-gray">{(p.supported_data_types as unknown[]).length} data types</Tag>}
                            </div>
                          </Tile>
                        );
                      })}
                    </div>
                  </TabPanel>
                ))}
              </TabPanels>
            </Tabs>
          </>
        )}
      </div>
    </Theme>
  );
}
