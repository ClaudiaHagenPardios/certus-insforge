import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Grid,
  Column,
  Tile,
  Tag,
  Button,
  InlineLoading,
  ToastNotification,
  Breadcrumb,
  BreadcrumbItem,
  StructuredListWrapper,
  StructuredListHead,
  StructuredListRow,
  StructuredListCell,
  StructuredListBody,
} from '@carbon/react';
import {
  Logout,
  Locked,
  ArrowLeft,
  Checkmark,
  DataBase,
  Code,
  TreeViewAlt,
  Enterprise,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { moduleSDK } from '../lib/sdk';
import type { ModuleDetailResponse } from '../sdk/index';

export default function ModuleDetailPage() {
  const navigate = useNavigate();
  const { moduleKey } = useParams<{ moduleKey: string }>();
  const { user, signOut } = useAuth();

  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<ModuleDetailResponse | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string; subtitle: string } | null>(null);

  const showToast = useCallback((kind: 'success' | 'error', title: string, subtitle: string) => {
    setToast({ kind, title, subtitle });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const loadDetail = useCallback(async () => {
    if (!moduleKey) return;
    try {
      setLoading(true);
      const res = await moduleSDK.getModule(moduleKey);
      setDetail(res);
    } catch (err) {
      showToast('error', 'Load Error', err instanceof Error ? err.message : 'Failed to load module detail');
    } finally {
      setLoading(false);
    }
  }, [moduleKey, showToast]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const mod = detail?.module;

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
          <BreadcrumbItem href="/admin/modules">Module Registry</BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>{mod?.name || moduleKey}</BreadcrumbItem>
        </Breadcrumb>

        <Button
          kind="ghost"
          size="sm"
          renderIcon={ArrowLeft}
          onClick={() => navigate('/admin/modules')}
          style={{ marginBottom: '1rem' }}
        >
          Back to Registry
        </Button>

        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center' }}>
            <InlineLoading description="Loading module details..." />
          </div>
        ) : !mod ? (
          <Tile style={{ padding: '2rem', textAlign: 'center' }}>
            <p>Module not found.</p>
          </Tile>
        ) : (
          <>
            {/* Module Info Header */}
            <Tile style={{ marginBottom: '1rem', padding: '1.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                    {mod.is_system && <Locked size={20} />}
                    <h2 style={{ fontSize: '1.5rem', fontWeight: 600 }}>{mod.name}</h2>
                  </div>
                  <p style={{ fontSize: '0.9375rem', color: '#525252', marginBottom: '0.75rem' }}>
                    {mod.description}
                  </p>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <Tag type={mod.is_active ? 'green' : 'gray'}>{mod.is_active ? 'Active' : 'Inactive'}</Tag>
                    <Tag type="blue">{mod.category}</Tag>
                    <Tag type="cool-gray">v{mod.version}</Tag>
                    {mod.is_system && <Tag type="high-contrast">System</Tag>}
                    {mod.is_beta && <Tag type="magenta">Beta</Tag>}
                  </div>
                </div>
                <div style={{ textAlign: 'right', fontSize: '0.8125rem', color: '#6f6f6f' }}>
                  <div>Author: {mod.author}</div>
                  <div>Key: {mod.module_key}</div>
                  <div>Created: {new Date(mod.created_at).toLocaleDateString()}</div>
                </div>
              </div>
            </Tile>

            <Grid narrow>
              {/* Portals */}
              <Column sm={4} md={4} lg={4}>
                <Tile style={{ marginBottom: '1rem', minHeight: '120px' }}>
                  <h4 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.75rem' }}>Compatible Portals</h4>
                  <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                    {(Array.isArray(mod.compatible_portals) ? mod.compatible_portals : []).map((p: string) => (
                      <Tag key={p} size="sm" type="purple">{p}</Tag>
                    ))}
                  </div>
                </Tile>
              </Column>

              {/* Companies */}
              <Column sm={4} md={4} lg={4}>
                <Tile style={{ marginBottom: '1rem', minHeight: '120px' }}>
                  <h4 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.75rem' }}>
                    <Enterprise size={16} style={{ marginRight: '0.5rem', verticalAlign: 'middle' }} />
                    Companies Using This Module
                  </h4>
                  <p style={{ fontSize: '2rem', fontWeight: 600, color: '#0f62fe' }}>
                    {detail?.companyCount ?? 0}
                  </p>
                </Tile>
              </Column>

              {/* Stats */}
              <Column sm={4} md={4} lg={4}>
                <Tile style={{ marginBottom: '1rem', minHeight: '120px' }}>
                  <h4 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.75rem' }}>Stats</h4>
                  <div style={{ display: 'flex', gap: '1.5rem' }}>
                    <div>
                      <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>
                        {Array.isArray(mod.edge_functions) ? mod.edge_functions.length : 0}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>Functions</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>
                        {Array.isArray(mod.owned_tables) ? mod.owned_tables.length : 0}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>Tables</div>
                    </div>
                    <div>
                      <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>
                        {detail?.dependencies.length ?? 0}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>Dependencies</div>
                    </div>
                  </div>
                </Tile>
              </Column>
            </Grid>

            {/* Edge Functions */}
            <Tile style={{ marginBottom: '1rem' }}>
              <h4 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.75rem' }}>
                <Code size={16} style={{ marginRight: '0.5rem', verticalAlign: 'middle' }} />
                Edge Functions ({Array.isArray(mod.edge_functions) ? mod.edge_functions.length : 0})
              </h4>
              {Array.isArray(mod.edge_functions) && mod.edge_functions.length > 0 ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {mod.edge_functions.map((fn: string) => (
                    <Tag key={fn} size="sm" type="blue">{fn}</Tag>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: '0.8125rem', color: '#6f6f6f' }}>No edge functions registered.</p>
              )}
            </Tile>

            {/* DB Tables */}
            <Tile style={{ marginBottom: '1rem' }}>
              <h4 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.75rem' }}>
                <DataBase size={16} style={{ marginRight: '0.5rem', verticalAlign: 'middle' }} />
                Owned Tables ({Array.isArray(mod.owned_tables) ? mod.owned_tables.length : 0})
              </h4>
              {Array.isArray(mod.owned_tables) && mod.owned_tables.length > 0 ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {mod.owned_tables.map((tbl: string) => (
                    <Tag key={tbl} size="sm" type="teal">{tbl}</Tag>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: '0.8125rem', color: '#6f6f6f' }}>No tables owned.</p>
              )}
            </Tile>

            {/* Dependencies */}
            <Tile style={{ marginBottom: '1rem' }}>
              <h4 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.75rem' }}>
                <TreeViewAlt size={16} style={{ marginRight: '0.5rem', verticalAlign: 'middle' }} />
                Dependencies ({detail?.dependencies.length ?? 0})
              </h4>
              {detail?.dependencies && detail.dependencies.length > 0 ? (
                <StructuredListWrapper isCondensed>
                  <StructuredListHead>
                    <StructuredListRow head>
                      <StructuredListCell head>Module</StructuredListCell>
                      <StructuredListCell head>Type</StructuredListCell>
                      <StructuredListCell head>Version</StructuredListCell>
                      <StructuredListCell head>Status</StructuredListCell>
                    </StructuredListRow>
                  </StructuredListHead>
                  <StructuredListBody>
                    {detail.dependencies.map((dep) => (
                      <StructuredListRow key={dep.depends_on_module_key}>
                        <StructuredListCell>
                          <span
                            style={{ cursor: 'pointer', color: '#0f62fe', textDecoration: 'underline' }}
                            onClick={() => navigate(`/admin/modules/${dep.depends_on_module_key}`)}
                          >
                            {dep.dependency_name || dep.depends_on_module_key}
                          </span>
                        </StructuredListCell>
                        <StructuredListCell>
                          <Tag size="sm" type={dep.dependency_type === 'required' ? 'red' : dep.dependency_type === 'recommended' ? 'blue' : 'gray'}>
                            {dep.dependency_type}
                          </Tag>
                        </StructuredListCell>
                        <StructuredListCell>{dep.dependency_version || '-'}</StructuredListCell>
                        <StructuredListCell>
                          <Tag size="sm" type={dep.dependency_active ? 'green' : 'gray'}>
                            {dep.dependency_active ? 'Active' : 'Inactive'}
                          </Tag>
                        </StructuredListCell>
                      </StructuredListRow>
                    ))}
                  </StructuredListBody>
                </StructuredListWrapper>
              ) : (
                <p style={{ fontSize: '0.8125rem', color: '#6f6f6f' }}>No dependencies.</p>
              )}
            </Tile>

            {/* Dependents (what depends on this module) */}
            {detail?.dependents && detail.dependents.length > 0 && (
              <Tile style={{ marginBottom: '1rem' }}>
                <h4 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.75rem' }}>
                  Dependents ({detail.dependents.length} modules depend on this)
                </h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {detail.dependents.map((dep) => (
                    <Tag
                      key={dep.module_key}
                      size="sm"
                      type="purple"
                      style={{ cursor: 'pointer' }}
                      onClick={() => navigate(`/admin/modules/${dep.module_key}`)}
                    >
                      {dep.dependent_name || dep.module_key}
                    </Tag>
                  ))}
                </div>
              </Tile>
            )}

            {/* Config Schema */}
            {mod.config_schema && Object.keys(mod.config_schema).length > 0 && (
              <Tile style={{ marginBottom: '1rem' }}>
                <h4 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.75rem' }}>Config Schema</h4>
                <pre style={{ fontSize: '0.75rem', background: '#f4f4f4', padding: '1rem', borderRadius: '4px', overflow: 'auto' }}>
                  {JSON.stringify(mod.config_schema, null, 2)}
                </pre>
              </Tile>
            )}

            {/* Configs */}
            {detail?.configs && detail.configs.length > 0 && (
              <Tile style={{ marginBottom: '1rem' }}>
                <h4 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.75rem' }}>
                  Active Configurations ({detail.configs.length})
                </h4>
                <StructuredListWrapper isCondensed>
                  <StructuredListHead>
                    <StructuredListRow head>
                      <StructuredListCell head>Key</StructuredListCell>
                      <StructuredListCell head>Value</StructuredListCell>
                      <StructuredListCell head>Company</StructuredListCell>
                      <StructuredListCell head>Set At</StructuredListCell>
                    </StructuredListRow>
                  </StructuredListHead>
                  <StructuredListBody>
                    {detail.configs.map((cfg) => (
                      <StructuredListRow key={cfg.id}>
                        <StructuredListCell>{cfg.config_key}</StructuredListCell>
                        <StructuredListCell>
                          <code style={{ fontSize: '0.75rem' }}>{JSON.stringify(cfg.config_value)}</code>
                        </StructuredListCell>
                        <StructuredListCell>{cfg.company_id === '__global__' ? 'Global' : cfg.company_id || '-'}</StructuredListCell>
                        <StructuredListCell>{new Date(cfg.set_at).toLocaleDateString()}</StructuredListCell>
                      </StructuredListRow>
                    ))}
                  </StructuredListBody>
                </StructuredListWrapper>
              </Tile>
            )}

            {/* Release Notes */}
            {mod.release_notes && (
              <Tile style={{ marginBottom: '1rem' }}>
                <h4 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.75rem' }}>Release Notes</h4>
                <p style={{ fontSize: '0.8125rem', color: '#525252', whiteSpace: 'pre-wrap' }}>{mod.release_notes}</p>
              </Tile>
            )}
          </>
        )}
      </div>
    </Theme>
  );
}
