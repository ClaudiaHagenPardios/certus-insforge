import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Grid,
  Column,
  Tile,
  ClickableTile,
  Tag,
  Button,
  Search,
  Tabs,
  TabList,
  Tab,
  ToastNotification,
  InlineLoading,
  Breadcrumb,
  BreadcrumbItem,
} from '@carbon/react';
import {
  Logout,
  Locked,
  Catalog,
  Checkmark,
  Close,
  Development,
  ArrowRight,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { moduleSDK, moduleHealthSDK } from '../lib/sdk';
import type { ModuleRegistryEntry, ModuleListFilters, ModuleHealth } from '../sdk/index';

const CATEGORIES = [
  { key: 'all', label: 'All' },
  { key: 'shared', label: 'Shared' },
  { key: 'legal', label: 'Legal' },
  { key: 'industry', label: 'Industry' },
  { key: 'communication', label: 'Communication' },
  { key: 'analytics', label: 'Analytics' },
  { key: 'finance', label: 'Finance' },
  { key: 'hr', label: 'HR' },
  { key: 'integration', label: 'Integration' },
  { key: 'custom', label: 'Custom' },
];

const CATEGORY_COLORS: Record<string, string> = {
  shared: 'blue',
  legal: 'red',
  industry: 'purple',
  communication: 'teal',
  analytics: 'cyan',
  finance: 'green',
  hr: 'magenta',
  integration: 'warm-gray',
  custom: 'gray',
};

export default function ModuleRegistryPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [loading, setLoading] = useState(true);
  const [modules, setModules] = useState<ModuleRegistryEntry[]>([]);
  const [summary, setSummary] = useState<{
    categories: Record<string, number>;
    system: number;
    active: number;
    beta: number;
  } | null>(null);
  const [selectedCategory, setSelectedCategory] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [healthMap, setHealthMap] = useState<Record<string, ModuleHealth>>({});
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string; subtitle: string } | null>(null);

  const showToast = useCallback((kind: 'success' | 'error', title: string, subtitle: string) => {
    setToast({ kind, title, subtitle });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const loadModules = useCallback(async () => {
    try {
      setLoading(true);
      const filters: ModuleListFilters = {};
      const cat = CATEGORIES[selectedCategory]?.key;
      if (cat && cat !== 'all') {
        filters.category = cat;
      }
      if (searchQuery.trim()) {
        filters.search = searchQuery.trim();
      }
      const res = await moduleSDK.listModules(filters);
      setModules(res.modules);
      setSummary(res.summary);
    } catch (err) {
      showToast('error', 'Load Error', err instanceof Error ? err.message : 'Failed to load modules');
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, searchQuery, showToast]);

  const loadHealth = useCallback(async () => {
    try {
      const dashboard = await moduleHealthSDK.getHealthDashboard();
      const map: Record<string, ModuleHealth> = {};
      for (const m of dashboard.modules) {
        map[m.moduleKey] = m;
      }
      setHealthMap(map);
    } catch {
      // Health data is optional — graceful degradation
    }
  }, []);

  useEffect(() => {
    loadModules();
    loadHealth();
  }, [loadModules, loadHealth]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <Theme theme="white">
      <Header aria-label="Certus Terminal">
        <HeaderName href="/dashboard" prefix="Certus">
          Terminal
        </HeaderName>
        <HeaderGlobalBar>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginRight: '1rem', fontSize: '0.875rem' }}>
            <Tag size="sm" type="gray">{user.role}</Tag>
            {user.email}
          </span>
          <HeaderGlobalAction aria-label="Sign Out" onClick={handleSignOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ paddingTop: '4rem', padding: '4rem 2rem 2rem' }}>
        {toast && (
          <ToastNotification
            kind={toast.kind}
            title={toast.title}
            subtitle={toast.subtitle}
            lowContrast
            onCloseButtonClick={() => setToast(null)}
            style={{ position: 'fixed', top: '1rem', right: '1rem', zIndex: 9999 }}
          />
        )}

        <Breadcrumb noTrailingSlash style={{ marginBottom: '1rem' }}>
          <BreadcrumbItem href="/dashboard">Dashboard</BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Module Registry</BreadcrumbItem>
        </Breadcrumb>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '0.25rem' }}>
              Module Registry
            </h2>
            {summary && (
              <p style={{ fontSize: '0.875rem', color: '#6f6f6f' }}>
                {summary.active} active of {modules.length} modules | {summary.system} system | {summary.beta} beta
              </p>
            )}
          </div>
          <Catalog size={32} />
        </div>

        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 300px', maxWidth: '400px' }}>
            <Search
              size="lg"
              placeholder="Search modules..."
              labelText="Search"
              value={searchQuery}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <Tabs selectedIndex={selectedCategory} onChange={({ selectedIndex }: { selectedIndex: number }) => setSelectedCategory(selectedIndex)}>
          <TabList aria-label="Module categories" contained>
            {CATEGORIES.map((cat) => (
              <Tab key={cat.key}>
                {cat.label}
                {summary?.categories[cat.key] !== undefined && (
                  <Tag size="sm" type="gray" style={{ marginLeft: '0.5rem' }}>
                    {summary.categories[cat.key]}
                  </Tag>
                )}
              </Tab>
            ))}
          </TabList>
        </Tabs>

        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center' }}>
            <InlineLoading description="Loading modules..." />
          </div>
        ) : modules.length === 0 ? (
          <Tile style={{ marginTop: '1rem', textAlign: 'center', padding: '2rem' }}>
            <p style={{ color: '#6f6f6f' }}>No modules found for the selected filters.</p>
          </Tile>
        ) : (
          <Grid narrow style={{ marginTop: '1rem' }}>
            {modules.map((mod) => (
              <Column key={mod.module_key} sm={4} md={4} lg={4}>
                <ClickableTile
                  style={{
                    marginBottom: '1rem',
                    minHeight: '180px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    borderLeft: `3px solid ${mod.is_active ? '#0f62fe' : '#c6c6c6'}`,
                  }}
                  onClick={() => navigate(`/admin/modules/${mod.module_key}`)}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        {mod.is_system && <Locked size={16} style={{ color: '#6f6f6f' }} />}
                        {(() => {
                          const h = healthMap[mod.module_key];
                          const color = !h ? '#a8a8a8' : h.overallStatus === 'healthy' ? '#198038' : h.overallStatus === 'degraded' ? '#f1c21b' : '#da1e28';
                          const title = !h ? 'No health data' : `${h.overallStatus} (${h.totalErrors24h} errors 24h)`;
                          return (
                            <span
                              title={title}
                              style={{
                                display: 'inline-block',
                                width: '10px',
                                height: '10px',
                                borderRadius: '50%',
                                backgroundColor: color,
                                flexShrink: 0,
                              }}
                            />
                          );
                        })()}
                        <span style={{ fontSize: '1rem', fontWeight: 600 }}>{mod.name}</span>
                      </div>
                      <Tag size="sm" type={mod.is_active ? 'green' : 'gray'}>
                        {mod.is_active ? 'Active' : 'Inactive'}
                      </Tag>
                    </div>
                    <p style={{ fontSize: '0.8125rem', color: '#525252', marginBottom: '0.75rem', lineHeight: '1.4' }}>
                      {mod.description}
                    </p>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.25rem' }}>
                    <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                      <Tag size="sm" type={CATEGORY_COLORS[mod.category] as any || 'gray'}>
                        {mod.category}
                      </Tag>
                      <Tag size="sm" type="cool-gray">v{mod.version}</Tag>
                      {mod.is_beta && <Tag size="sm" type="magenta">Beta</Tag>}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', color: '#6f6f6f' }}>
                      {Array.isArray(mod.edge_functions) ? mod.edge_functions.length : 0} fn
                      {' | '}
                      {Array.isArray(mod.owned_tables) ? mod.owned_tables.length : 0} tbl
                      <ArrowRight size={14} />
                    </div>
                  </div>
                </ClickableTile>
              </Column>
            ))}
          </Grid>
        )}
      </div>
    </Theme>
  );
}
