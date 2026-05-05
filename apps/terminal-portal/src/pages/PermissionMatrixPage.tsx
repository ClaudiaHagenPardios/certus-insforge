import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Button,
  Tag,
  InlineLoading,
  ToastNotification,
  Breadcrumb,
  BreadcrumbItem,
  Grid,
  Column,
  Tile,
  Select,
  SelectItem,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Save,
  Checkmark,
  Close,
  Subtract,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { permissionsSDK } from '../lib/sdk';
import type { CustomRole, PermissionDefinition } from '../sdk/index';

export default function PermissionMatrixPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [loading, setLoading] = useState(true);
  const [roles, setRoles] = useState<CustomRole[]>([]);
  const [definitions, setDefinitions] = useState<PermissionDefinition[]>([]);
  const [matrix, setMatrix] = useState<Record<string, Record<string, boolean>>>({});
  const [changes, setChanges] = useState<Record<string, Record<string, boolean>>>({});
  const [saving, setSaving] = useState(false);
  const [portalFilter, setPortalFilter] = useState<string>('all');
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string; subtitle: string } | null>(null);

  const showToast = useCallback((kind: 'success' | 'error', title: string, subtitle: string) => {
    setToast({ kind, title, subtitle });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [rolesRes, defsRes] = await Promise.all([
        permissionsSDK.listRoles(),
        permissionsSDK.listPermissionDefinitions(),
      ]);

      setRoles(rolesRes.roles);
      setDefinitions(defsRes.definitions);

      // Load permissions for each role
      const matrixData: Record<string, Record<string, boolean>> = {};
      for (const role of rolesRes.roles) {
        try {
          const detail = await permissionsSDK.getRole(role.role_key);
          matrixData[role.role_key] = {};
          for (const p of detail.permissions) {
            matrixData[role.role_key][p.permission_key] = p.granted ?? false;
          }
        } catch {
          matrixData[role.role_key] = {};
        }
      }
      setMatrix(matrixData);
    } catch (err) {
      showToast('error', 'Load Error', err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { loadData(); }, [loadData]);

  const getEffective = (roleKey: string, permKey: string): boolean => {
    if (changes[roleKey]?.[permKey] !== undefined) return changes[roleKey][permKey];
    return matrix[roleKey]?.[permKey] ?? false;
  };

  const toggleCell = (roleKey: string, permKey: string) => {
    const current = getEffective(roleKey, permKey);
    setChanges(prev => ({
      ...prev,
      [roleKey]: {
        ...(prev[roleKey] || {}),
        [permKey]: !current,
      },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      let totalGranted = 0;
      let totalRevoked = 0;

      for (const [roleKey, perms] of Object.entries(changes)) {
        const permList = Object.entries(perms).map(([key, granted]) => ({ key, granted }));
        if (permList.length > 0) {
          const res = await permissionsSDK.setRolePermissions(roleKey, permList);
          totalGranted += res.granted;
          totalRevoked += res.revoked;
        }
      }

      showToast('success', 'Matrix Saved', `${totalGranted} granted, ${totalRevoked} revoked across all roles`);
      setChanges({});
      await loadData();
    } catch (err) {
      showToast('error', 'Save Error', err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const hasChanges = Object.keys(changes).length > 0;

  const filteredRoles = portalFilter === 'all'
    ? roles
    : roles.filter(r => r.portal === portalFilter);

  // Group definitions by category
  const categories = [...new Set(definitions.map(d => d.category))];

  return (
    <Theme theme="g100">
      <Header aria-label="LAO Terminal">
        <HeaderName prefix="Certus">LAO Terminal</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Logout" onClick={signOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ paddingTop: '3rem' }}>
        <Grid>
          <Column lg={16} md={8} sm={4}>
            <div style={{ padding: '1rem 0' }}>
              <Breadcrumb>
                <BreadcrumbItem onClick={() => navigate('/dashboard')} style={{ cursor: 'pointer' }}>
                  Dashboard
                </BreadcrumbItem>
                <BreadcrumbItem onClick={() => navigate('/admin/roles')} style={{ cursor: 'pointer' }}>
                  Roles
                </BreadcrumbItem>
                <BreadcrumbItem isCurrentPage>Permission Matrix</BreadcrumbItem>
              </Breadcrumb>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 style={{ color: '#f4f4f4', margin: 0 }}>Permission Matrix</h2>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <Select
                  id="portal-filter"
                  labelText=""
                  size="sm"
                  value={portalFilter}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setPortalFilter(e.target.value)}
                  style={{ minWidth: 160 }}
                >
                  <SelectItem value="all" text="All Portals" />
                  <SelectItem value="terminal" text="Terminal" />
                  <SelectItem value="counterparty" text="Counterparty" />
                  <SelectItem value="company" text="Company" />
                  <SelectItem value="customer" text="Customer" />
                </Select>
                {hasChanges && (
                  <Button kind="primary" size="sm" renderIcon={Save} onClick={handleSave} disabled={saving}>
                    {saving ? 'Saving...' : 'Save All Changes'}
                  </Button>
                )}
              </div>
            </div>

            {/* Legend */}
            <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <div style={{ width: 16, height: 16, borderRadius: 2, backgroundColor: '#24a148' }} />
                <span style={{ color: '#c6c6c6', fontSize: '0.75rem' }}>Granted</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <div style={{ width: 16, height: 16, borderRadius: 2, backgroundColor: '#da1e28' }} />
                <span style={{ color: '#c6c6c6', fontSize: '0.75rem' }}>Denied</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <div style={{ width: 16, height: 16, borderRadius: 2, backgroundColor: '#525252' }} />
                <span style={{ color: '#c6c6c6', fontSize: '0.75rem' }}>N/A</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                <div style={{ width: 16, height: 16, borderRadius: 2, border: '2px solid #0f62fe' }} />
                <span style={{ color: '#c6c6c6', fontSize: '0.75rem' }}>Changed</span>
              </div>
            </div>

            {loading ? (
              <InlineLoading description="Loading permission matrix..." />
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 800 }}>
                  <thead>
                    <tr>
                      <th style={{
                        position: 'sticky',
                        left: 0,
                        backgroundColor: '#262626',
                        zIndex: 2,
                        padding: '0.5rem',
                        borderBottom: '1px solid #525252',
                        textAlign: 'left',
                        color: '#c6c6c6',
                        fontSize: '0.75rem',
                        minWidth: 160,
                      }}>
                        Role / Permission
                      </th>
                      {definitions.map(d => (
                        <th
                          key={d.permission_key}
                          style={{
                            padding: '0.25rem',
                            borderBottom: '1px solid #525252',
                            textAlign: 'center',
                            color: '#c6c6c6',
                            fontSize: '0.625rem',
                            writingMode: 'vertical-lr',
                            transform: 'rotate(180deg)',
                            height: 120,
                            whiteSpace: 'nowrap',
                          }}
                          title={`${d.name} (${d.permission_key})`}
                        >
                          {d.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRoles.map(role => (
                      <tr key={role.role_key}>
                        <td style={{
                          position: 'sticky',
                          left: 0,
                          backgroundColor: '#262626',
                          zIndex: 1,
                          padding: '0.5rem',
                          borderBottom: '1px solid #393939',
                          color: '#f4f4f4',
                          fontSize: '0.8125rem',
                          whiteSpace: 'nowrap',
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            {role.name}
                            <Tag type="blue" size="sm" style={{ marginLeft: '0.25rem' }}>{role.portal}</Tag>
                          </div>
                        </td>
                        {definitions.map(d => {
                          const granted = getEffective(role.role_key, d.permission_key);
                          const isChanged = changes[role.role_key]?.[d.permission_key] !== undefined;
                          const portalApplies = Array.isArray(d.applies_to_portals)
                            ? d.applies_to_portals.includes(role.portal) || role.portal === 'all'
                            : true;

                          return (
                            <td
                              key={d.permission_key}
                              style={{
                                padding: '0.125rem',
                                borderBottom: '1px solid #393939',
                                textAlign: 'center',
                              }}
                            >
                              <div
                                onClick={() => portalApplies && toggleCell(role.role_key, d.permission_key)}
                                style={{
                                  width: 24,
                                  height: 24,
                                  margin: '0 auto',
                                  borderRadius: 3,
                                  cursor: portalApplies ? 'pointer' : 'default',
                                  backgroundColor: !portalApplies
                                    ? '#393939'
                                    : granted
                                      ? '#24a148'
                                      : '#525252',
                                  border: isChanged ? '2px solid #0f62fe' : '1px solid transparent',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  transition: 'background-color 0.15s',
                                }}
                                title={`${role.name}: ${d.name} = ${!portalApplies ? 'N/A' : granted ? 'Granted' : 'Denied'}`}
                              >
                                {!portalApplies ? (
                                  <Subtract size={12} style={{ color: '#6f6f6f' }} />
                                ) : granted ? (
                                  <Checkmark size={14} style={{ color: '#fff' }} />
                                ) : (
                                  <Close size={12} style={{ color: '#a8a8a8' }} />
                                )}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Column>
        </Grid>
      </div>

      {toast && (
        <div style={{ position: 'fixed', top: '3.5rem', right: '1rem', zIndex: 9999 }}>
          <ToastNotification
            kind={toast.kind}
            title={toast.title}
            subtitle={toast.subtitle}
            onClose={() => setToast(null)}
            timeout={5000}
          />
        </div>
      )}
    </Theme>
  );
}
