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
  Toggle,
  InlineLoading,
  ToastNotification,
  Breadcrumb,
  BreadcrumbItem,
  Modal,
} from '@carbon/react';
import {
  Logout,
  Locked,
  ArrowLeft,
  Checkmark,
  Close,
  Warning,
  InProgress,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { moduleSDK } from '../lib/sdk';
import type { CompanyModuleEntry, CompanyModulesResponse, ModuleActivationStatus } from '../sdk/index';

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

export default function CompanyModulesPage() {
  const navigate = useNavigate();
  const { companyId } = useParams<{ companyId: string }>();
  const { user, signOut } = useAuth();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<CompanyModulesResponse | null>(null);
  const [activationStatus, setActivationStatus] = useState<ModuleActivationStatus[]>([]);
  const [toggling, setToggling] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string; subtitle: string } | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    open: boolean;
    moduleKey: string;
    moduleName: string;
    action: 'activate' | 'deactivate';
    warning?: string;
    dependents?: string[];
    missingDeps?: string[];
  }>({ open: false, moduleKey: '', moduleName: '', action: 'activate' });

  const showToast = useCallback((kind: 'success' | 'error', title: string, subtitle: string) => {
    setToast({ kind, title, subtitle });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const loadModules = useCallback(async () => {
    if (!companyId) return;
    try {
      setLoading(true);
      const [modulesRes, statusRes] = await Promise.all([
        moduleSDK.getCompanyModules(companyId),
        moduleSDK.getActivationStatus(companyId).catch(() => ({ modules: [], companyId })),
      ]);
      setData(modulesRes);
      setActivationStatus(statusRes.modules || []);
    } catch (err) {
      showToast('error', 'Load Error', err instanceof Error ? err.message : 'Failed to load company modules');
    } finally {
      setLoading(false);
    }
  }, [companyId, showToast]);

  useEffect(() => {
    loadModules();
  }, [loadModules]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  // Build status lookup
  const statusMap = new Map<string, ModuleActivationStatus>();
  for (const s of activationStatus) {
    statusMap.set(s.key, s);
  }

  const handleToggle = (mod: CompanyModuleEntry) => {
    const isCurrentlyActive = mod.is_active_for_company;
    const action = isCurrentlyActive ? 'deactivate' : 'activate';
    const modStatus = statusMap.get(mod.module_key);

    let warning = '';
    let dependents: string[] = [];
    let missingDeps: string[] = [];

    if (action === 'activate') {
      // Check dependencies from activation status
      if (modStatus && !modStatus.dependencies_met) {
        missingDeps = modStatus.required_dependencies.filter((dep) => {
          const depStatus = statusMap.get(dep);
          return !depStatus || depStatus.status !== 'active';
        });
        warning = `Missing required dependencies: ${missingDeps.join(', ')}. Activation may fail.`;
      } else {
        // Fallback: check from local data
        const requiredDeps = mod.dependencies.filter((d) => d.type === 'required');
        const activeMods = new Set(
          (data?.modules || []).filter((m) => m.is_active_for_company).map((m) => m.module_key)
        );
        const localMissing = requiredDeps.filter((d) => !activeMods.has(d.depends_on));
        if (localMissing.length > 0) {
          missingDeps = localMissing.map((d) => d.depends_on);
          warning = `Missing required dependencies: ${missingDeps.join(', ')}. Activation may fail.`;
        }
      }
    }

    if (action === 'deactivate') {
      // Check dependents from activation status
      if (modStatus && modStatus.dependents_count > 0) {
        const dependentMods = (data?.modules || []).filter(
          (m) =>
            m.is_active_for_company &&
            m.dependencies.some((d) => d.depends_on === mod.module_key && d.type === 'required')
        );
        dependents = dependentMods.map((m) => m.name);
        if (dependents.length > 0) {
          warning = `${dependents.length} active module(s) depend on this: ${dependents.join(', ')}. Deactivation will be blocked by the server.`;
        }
      } else {
        // Fallback: check from local data
        const dependentMods = (data?.modules || []).filter(
          (m) =>
            m.is_active_for_company &&
            m.dependencies.some((d) => d.depends_on === mod.module_key && d.type === 'required')
        );
        if (dependentMods.length > 0) {
          dependents = dependentMods.map((m) => m.name);
          warning = `Active modules depend on this: ${dependents.join(', ')}. Deactivation will be blocked by the server.`;
        }
      }
    }

    setConfirmModal({
      open: true,
      moduleKey: mod.module_key,
      moduleName: mod.name,
      action,
      warning,
      dependents,
      missingDeps,
    });
  };

  const executeToggle = async () => {
    if (!companyId) return;
    const { moduleKey, action } = confirmModal;
    setConfirmModal((prev) => ({ ...prev, open: false }));
    setToggling(moduleKey);

    try {
      if (action === 'activate') {
        await moduleSDK.activateForCompany(moduleKey, companyId);
        showToast('success', 'Module Activated', `${confirmModal.moduleName} has been activated.`);
      } else {
        await moduleSDK.deactivateForCompany(moduleKey, companyId);
        showToast('success', 'Module Deactivated', `${confirmModal.moduleName} has been deactivated.`);
      }
      await loadModules();
    } catch (err) {
      showToast('error', 'Error', err instanceof Error ? err.message : `Failed to ${action} module`);
    } finally {
      setToggling(null);
    }
  };

  // Group modules by category
  const grouped: Record<string, CompanyModuleEntry[]> = {};
  if (data?.modules) {
    for (const mod of data.modules) {
      const cat = mod.category || 'shared';
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(mod);
    }
  }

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

        <Modal
          open={confirmModal.open}
          modalHeading={`${confirmModal.action === 'activate' ? 'Activate' : 'Deactivate'} Module`}
          primaryButtonText={confirmModal.action === 'activate' ? 'Activate' : 'Deactivate'}
          secondaryButtonText="Cancel"
          danger={confirmModal.action === 'deactivate'}
          onRequestSubmit={executeToggle}
          onRequestClose={() => setConfirmModal((prev) => ({ ...prev, open: false }))}
        >
          <p>
            {confirmModal.action === 'activate'
              ? `Activate "${confirmModal.moduleName}" for this company?`
              : `Deactivate "${confirmModal.moduleName}" for this company?`}
          </p>
          {confirmModal.warning && (
            <div style={{ marginTop: '1rem', padding: '0.75rem', background: '#fff1e6', borderLeft: '3px solid #ff832b', display: 'flex', alignItems: 'flex-start', gap: '0.5rem' }}>
              <Warning size={16} style={{ color: '#ff832b', flexShrink: 0, marginTop: '2px' }} />
              <span style={{ fontSize: '0.8125rem' }}>{confirmModal.warning}</span>
            </div>
          )}
          {confirmModal.dependents && confirmModal.dependents.length > 0 && (
            <div style={{ marginTop: '0.75rem', fontSize: '0.8125rem', color: '#525252' }}>
              <strong>Active dependents:</strong>
              <ul style={{ margin: '0.25rem 0 0 1.25rem', padding: 0 }}>
                {confirmModal.dependents.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
          )}
          {confirmModal.missingDeps && confirmModal.missingDeps.length > 0 && (
            <div style={{ marginTop: '0.75rem', fontSize: '0.8125rem', color: '#525252' }}>
              <strong>Missing dependencies:</strong>
              <ul style={{ margin: '0.25rem 0 0 1.25rem', padding: 0 }}>
                {confirmModal.missingDeps.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
          )}
        </Modal>

        <Breadcrumb noTrailingSlash style={{ marginBottom: '1rem' }}>
          <BreadcrumbItem href="/dashboard">Dashboard</BreadcrumbItem>
          <BreadcrumbItem href="/admin/modules">Module Registry</BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Company Modules</BreadcrumbItem>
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

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '0.25rem' }}>
              Modules for {data?.company?.name || companyId}
            </h2>
            {data && (
              <p style={{ fontSize: '0.875rem', color: '#6f6f6f' }}>
                {data.activeCount} active of {data.total} available modules
              </p>
            )}
          </div>
        </div>

        {loading ? (
          <div style={{ padding: '2rem', textAlign: 'center' }}>
            <InlineLoading description="Loading company modules..." />
          </div>
        ) : !data ? (
          <Tile style={{ padding: '2rem', textAlign: 'center' }}>
            <p>Company not found.</p>
          </Tile>
        ) : (
          Object.entries(grouped).map(([category, mods]) => (
            <div key={category} style={{ marginBottom: '2rem' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.75rem', textTransform: 'capitalize' }}>
                <Tag size="sm" type={CATEGORY_COLORS[category] as any || 'gray'} style={{ marginRight: '0.5rem' }}>
                  {category}
                </Tag>
                {mods.length} modules
              </h3>

              <Grid narrow>
                {mods.map((mod) => {
                  const isActive = mod.is_active_for_company;
                  const isToggling = toggling === mod.module_key;
                  const modStatus = statusMap.get(mod.module_key);
                  const isActivating = modStatus?.status === 'activating';
                  const depsMet = modStatus ? modStatus.dependencies_met : true;
                  const dependentsCount = modStatus?.dependents_count ?? 0;

                  return (
                    <Column key={mod.module_key} sm={4} md={4} lg={4}>
                      <Tile
                        style={{
                          marginBottom: '1rem',
                          minHeight: '160px',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          borderLeft: `3px solid ${isActivating ? '#f1c21b' : isActive ? '#198038' : '#c6c6c6'}`,
                          opacity: mod.registry_active ? 1 : 0.5,
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              {mod.is_system && <Locked size={14} style={{ color: '#6f6f6f' }} />}
                              <span style={{ fontSize: '0.9375rem', fontWeight: 600 }}>{mod.name}</span>
                            </div>
                            {isActivating ? (
                              <InProgress size={20} style={{ color: '#f1c21b' }} />
                            ) : isActive ? (
                              <Checkmark size={20} style={{ color: '#198038' }} />
                            ) : (
                              <Close size={20} style={{ color: '#c6c6c6' }} />
                            )}
                          </div>
                          <p style={{ fontSize: '0.8125rem', color: '#525252', marginBottom: '0.75rem', lineHeight: '1.4' }}>
                            {mod.description}
                          </p>
                          {/* Dependency warning */}
                          {!isActive && !depsMet && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', marginBottom: '0.5rem', fontSize: '0.75rem', color: '#ff832b' }}>
                              <Warning size={12} />
                              <span>Dependencies not met</span>
                            </div>
                          )}
                          {/* Dependents indicator */}
                          {isActive && dependentsCount > 0 && (
                            <div style={{ fontSize: '0.75rem', color: '#6f6f6f', marginBottom: '0.5rem' }}>
                              {dependentsCount} module{dependentsCount > 1 ? 's' : ''} depend{dependentsCount === 1 ? 's' : ''} on this
                            </div>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <Tag size="sm" type="cool-gray">v{mod.version}</Tag>
                          {isToggling || isActivating ? (
                            <InlineLoading description={isActivating ? 'Activating...' : ''} style={{ width: 'auto' }} />
                          ) : mod.is_system ? (
                            <Tag size="sm" type="high-contrast">System (always on)</Tag>
                          ) : mod.registry_active ? (
                            <Toggle
                              id={`toggle-${mod.module_key}`}
                              size="sm"
                              toggled={isActive}
                              onToggle={() => handleToggle(mod)}
                              labelA=""
                              labelB=""
                              hideLabel
                            />
                          ) : (
                            <Tag size="sm" type="gray">Unavailable</Tag>
                          )}
                        </div>

                        {mod.dependencies.length > 0 && (
                          <div style={{ marginTop: '0.5rem', fontSize: '0.75rem', color: '#6f6f6f' }}>
                            Requires: {mod.dependencies.filter((d) => d.type === 'required').map((d) => d.depends_on).join(', ') || 'none'}
                          </div>
                        )}
                      </Tile>
                    </Column>
                  );
                })}
              </Grid>
            </div>
          ))
        )}
      </div>
    </Theme>
  );
}
