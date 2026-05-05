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
  InlineLoading,
  ToastNotification,
  Breadcrumb,
  BreadcrumbItem,
  Grid,
  Column,
  Tile,
  Checkbox,
  TextInput,
  TextArea,
  Select,
  SelectItem,
  NumberInput,
  Toggle,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Save,
  Locked,
  Checkmark,
  Close,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { permissionsSDK } from '../lib/sdk';
import type { CustomRole, PermissionDefinition, RoleInput } from '../sdk/index';

const CATEGORY_LABELS: Record<string, string> = {
  users: 'Users',
  cases: 'Cases',
  documents: 'Documents',
  finance: 'Finance',
  compliance: 'Compliance',
  system: 'System',
  modules: 'Modules',
  custom: 'Custom',
};

const CATEGORY_COLORS: Record<string, string> = {
  users: '#0f62fe',
  cases: '#198038',
  documents: '#6929c4',
  finance: '#009d9a',
  compliance: '#a56eff',
  system: '#fa4d56',
  modules: '#002d9c',
  custom: '#8a3800',
};

export default function RoleEditorPage() {
  const navigate = useNavigate();
  const { roleKey } = useParams<{ roleKey: string }>();
  const { user, signOut } = useAuth();

  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState<CustomRole | null>(null);
  const [permissions, setPermissions] = useState<PermissionDefinition[]>([]);
  const [permChanges, setPermChanges] = useState<Record<string, boolean>>({});
  const [roleEdits, setRoleEdits] = useState<Partial<RoleInput>>({});
  const [saving, setSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string; subtitle: string } | null>(null);

  const showToast = useCallback((kind: 'success' | 'error', title: string, subtitle: string) => {
    setToast({ kind, title, subtitle });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const loadRole = useCallback(async () => {
    if (!roleKey) return;
    try {
      setLoading(true);
      const res = await permissionsSDK.getRole(roleKey);
      setRole(res.role);
      setPermissions(res.permissions);
      setRoleEdits({
        role_key: res.role.role_key,
        name: res.role.name,
        description: res.role.description || '',
        portal: res.role.portal,
        hierarchy_level: res.role.hierarchy_level,
        mfa_policy: res.role.mfa_policy,
      });
    } catch (err) {
      showToast('error', 'Load Error', err instanceof Error ? err.message : 'Failed to load role');
    } finally {
      setLoading(false);
    }
  }, [roleKey, showToast]);

  useEffect(() => { loadRole(); }, [loadRole]);

  const togglePermission = (permKey: string, currentGranted: boolean) => {
    const newVal = permChanges[permKey] !== undefined ? !permChanges[permKey] : !currentGranted;
    setPermChanges(prev => ({ ...prev, [permKey]: newVal }));
    setHasChanges(true);
  };

  const toggleCategory = (category: string) => {
    const catPerms = permissions.filter(p => p.category === category);
    const allGranted = catPerms.every(p => getEffectiveGranted(p));
    const newVal = !allGranted;
    const updates: Record<string, boolean> = {};
    for (const p of catPerms) {
      updates[p.permission_key] = newVal;
    }
    setPermChanges(prev => ({ ...prev, ...updates }));
    setHasChanges(true);
  };

  const getEffectiveGranted = (p: PermissionDefinition): boolean => {
    if (permChanges[p.permission_key] !== undefined) return permChanges[p.permission_key];
    return p.granted ?? false;
  };

  const handleSave = async () => {
    if (!roleKey) return;
    setSaving(true);
    try {
      // Save role details if changed
      if (roleEdits.name !== role?.name ||
          roleEdits.description !== (role?.description || '') ||
          roleEdits.mfa_policy !== role?.mfa_policy ||
          roleEdits.hierarchy_level !== role?.hierarchy_level) {
        await permissionsSDK.saveRole(roleEdits as RoleInput);
      }

      // Save permission changes
      const changedPerms = Object.entries(permChanges).map(([key, granted]) => ({ key, granted }));
      if (changedPerms.length > 0) {
        const res = await permissionsSDK.setRolePermissions(roleKey, changedPerms);
        showToast('success', 'Permissions Saved',
          `${res.granted} granted, ${res.revoked} revoked`);
      } else {
        showToast('success', 'Role Saved', 'Role details updated');
      }

      setPermChanges({});
      setHasChanges(false);
      await loadRole();
    } catch (err) {
      showToast('error', 'Save Error', err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  // Group permissions by category
  const grouped: Record<string, PermissionDefinition[]> = {};
  for (const p of permissions) {
    if (!grouped[p.category]) grouped[p.category] = [];
    grouped[p.category].push(p);
  }

  const grantedCount = permissions.filter(p => getEffectiveGranted(p)).length;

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
                <BreadcrumbItem isCurrentPage>{role?.name || roleKey}</BreadcrumbItem>
              </Breadcrumb>
            </div>

            {loading ? (
              <InlineLoading description="Loading role..." />
            ) : role ? (
              <>
                {/* Role Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                  <div>
                    <h2 style={{ color: '#f4f4f4', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      {role.is_system && <Locked size={20} />}
                      {role.name}
                    </h2>
                    <p style={{ color: '#a8a8a8', margin: '0.25rem 0 0' }}>
                      {role.role_key} | {grantedCount} of {permissions.length} permissions granted
                    </p>
                  </div>
                  <Button
                    kind="primary"
                    size="md"
                    renderIcon={Save}
                    disabled={saving || !hasChanges}
                    onClick={handleSave}
                  >
                    {saving ? 'Saving...' : 'Save Changes'}
                  </Button>
                </div>

                {/* Role Details */}
                <Tile style={{ marginBottom: '1.5rem', padding: '1.5rem' }}>
                  <h4 style={{ color: '#f4f4f4', marginBottom: '1rem' }}>Role Details</h4>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                    <TextInput
                      id="edit-name"
                      labelText="Display Name"
                      value={roleEdits.name || ''}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                        setRoleEdits(prev => ({ ...prev, name: e.target.value }));
                        setHasChanges(true);
                      }}
                    />
                    <Select
                      id="edit-mfa"
                      labelText="MFA Policy"
                      value={roleEdits.mfa_policy || 'optional'}
                      onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                        setRoleEdits(prev => ({ ...prev, mfa_policy: e.target.value }));
                        setHasChanges(true);
                      }}
                    >
                      <SelectItem value="required" text="Required" />
                      <SelectItem value="encouraged" text="Encouraged" />
                      <SelectItem value="optional" text="Optional" />
                    </Select>
                    <NumberInput
                      id="edit-level"
                      label="Hierarchy Level"
                      value={roleEdits.hierarchy_level ?? 5}
                      min={1}
                      max={11}
                      onChange={(_e: unknown, state: { value: number }) => {
                        setRoleEdits(prev => ({ ...prev, hierarchy_level: state.value }));
                        setHasChanges(true);
                      }}
                    />
                  </div>
                  <div style={{ marginTop: '1rem' }}>
                    <TextArea
                      id="edit-desc"
                      labelText="Description"
                      value={roleEdits.description || ''}
                      onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
                        setRoleEdits(prev => ({ ...prev, description: e.target.value }));
                        setHasChanges(true);
                      }}
                      rows={2}
                    />
                  </div>
                  <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem' }}>
                    <Tag type="blue" size="sm">Portal: {role.portal}</Tag>
                    {role.is_system && <Tag type="red" size="sm">System Role</Tag>}
                    <Tag type={role.is_active ? 'green' : 'gray'} size="sm">
                      {role.is_active ? 'Active' : 'Inactive'}
                    </Tag>
                  </div>
                </Tile>

                {/* Permission Matrix by Category */}
                <h3 style={{ color: '#f4f4f4', marginBottom: '1rem' }}>Permission Matrix</h3>
                {Object.entries(grouped).map(([category, perms]) => {
                  const catGranted = perms.filter(p => getEffectiveGranted(p)).length;
                  const allGranted = catGranted === perms.length;
                  return (
                    <Tile key={category} style={{ marginBottom: '1rem', padding: '1.25rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <div style={{
                            width: 4,
                            height: 24,
                            borderRadius: 2,
                            backgroundColor: CATEGORY_COLORS[category] || '#525252',
                          }} />
                          <h4 style={{ color: '#f4f4f4', margin: 0 }}>
                            {CATEGORY_LABELS[category] || category}
                          </h4>
                          <Tag type="gray" size="sm">{catGranted}/{perms.length}</Tag>
                        </div>
                        <Button
                          kind="ghost"
                          size="sm"
                          onClick={() => toggleCategory(category)}
                        >
                          {allGranted ? 'Revoke All' : 'Grant All'}
                        </Button>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '0.5rem' }}>
                        {perms.map(p => {
                          const isGranted = getEffectiveGranted(p);
                          const isChanged = permChanges[p.permission_key] !== undefined;
                          return (
                            <div
                              key={p.permission_key}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                padding: '0.5rem 0.75rem',
                                borderRadius: 4,
                                backgroundColor: isGranted ? 'rgba(36, 161, 72, 0.1)' : 'rgba(250, 77, 86, 0.05)',
                                border: isChanged ? '1px solid #0f62fe' : '1px solid transparent',
                                cursor: 'pointer',
                              }}
                              onClick={() => togglePermission(p.permission_key, p.granted ?? false)}
                            >
                              <Checkbox
                                id={`perm-${p.permission_key}`}
                                labelText=""
                                checked={isGranted}
                                onChange={() => togglePermission(p.permission_key, p.granted ?? false)}
                              />
                              <div>
                                <div style={{ color: '#f4f4f4', fontSize: '0.875rem' }}>{p.name}</div>
                                <div style={{ color: '#a8a8a8', fontSize: '0.75rem' }}>{p.permission_key}</div>
                              </div>
                              {isGranted && <Checkmark size={16} style={{ color: '#24a148', marginLeft: 'auto' }} />}
                            </div>
                          );
                        })}
                      </div>
                    </Tile>
                  );
                })}
              </>
            ) : (
              <p style={{ color: '#fa4d56' }}>Role not found</p>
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
