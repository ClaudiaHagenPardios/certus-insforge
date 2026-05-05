import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  DataTable,
  Table,
  TableHead,
  TableRow,
  TableHeader,
  TableBody,
  TableCell,
  TableToolbar,
  TableToolbarContent,
  TableToolbarSearch,
  TableContainer,
  Button,
  Tag,
  Modal,
  TextInput,
  TextArea,
  Select,
  SelectItem,
  NumberInput,
  InlineLoading,
  ToastNotification,
  Breadcrumb,
  BreadcrumbItem,
  Grid,
  Column,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  Edit,
  TrashCan,
  Security,
  Locked,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { permissionsSDK } from '../lib/sdk';
import type { CustomRole, RoleInput } from '../sdk/index';

const PORTAL_TAG_KIND: Record<string, 'blue' | 'green' | 'purple' | 'cyan' | 'gray'> = {
  terminal: 'blue',
  counterparty: 'green',
  company: 'purple',
  customer: 'cyan',
  all: 'gray',
};

const MFA_TAG_KIND: Record<string, 'red' | 'green' | 'gray'> = {
  required: 'red',
  encouraged: 'green',
  optional: 'gray',
};

export default function RolesPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [loading, setLoading] = useState(true);
  const [roles, setRoles] = useState<CustomRole[]>([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<RoleInput> | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string; subtitle: string } | null>(null);

  const showToast = useCallback((kind: 'success' | 'error', title: string, subtitle: string) => {
    setToast({ kind, title, subtitle });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const loadRoles = useCallback(async () => {
    try {
      setLoading(true);
      const res = await permissionsSDK.listRoles();
      setRoles(res.roles);
    } catch (err) {
      showToast('error', 'Load Error', err instanceof Error ? err.message : 'Failed to load roles');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { loadRoles(); }, [loadRoles]);

  const handleSave = async () => {
    if (!editing?.role_key || !editing?.name) return;
    setSaving(true);
    try {
      const res = await permissionsSDK.saveRole(editing as RoleInput);
      showToast('success', 'Role Saved', `Role "${editing.name}" ${res.action}`);
      setModalOpen(false);
      setEditing(null);
      await loadRoles();
    } catch (err) {
      showToast('error', 'Save Error', err instanceof Error ? err.message : 'Failed to save role');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (roleKey: string, roleName: string) => {
    if (!confirm(`Delete role "${roleName}"? This will deactivate it.`)) return;
    try {
      await permissionsSDK.deleteRole(roleKey);
      showToast('success', 'Role Deleted', `Role "${roleName}" has been deactivated`);
      await loadRoles();
    } catch (err) {
      showToast('error', 'Delete Error', err instanceof Error ? err.message : 'Failed to delete role');
    }
  };

  const filteredRoles = roles.filter(r => {
    if (!search) return true;
    const s = search.toLowerCase();
    return r.role_key.toLowerCase().includes(s) ||
      r.name.toLowerCase().includes(s) ||
      r.portal.toLowerCase().includes(s);
  });

  const headers = [
    { key: 'role_key', header: 'Role Key' },
    { key: 'name', header: 'Name' },
    { key: 'portal', header: 'Portal' },
    { key: 'hierarchy_level', header: 'Level' },
    { key: 'mfa_policy', header: 'MFA' },
    { key: 'permission_count', header: 'Permissions' },
    { key: 'is_system', header: 'System' },
    { key: 'is_active', header: 'Active' },
    { key: 'actions', header: 'Actions' },
  ];

  const rows = filteredRoles.map(r => ({
    id: r.id,
    role_key: r.role_key,
    name: r.name,
    portal: r.portal,
    hierarchy_level: r.hierarchy_level,
    mfa_policy: r.mfa_policy,
    permission_count: r.permission_count ?? 0,
    is_system: r.is_system,
    is_active: r.is_active,
    actions: r,
  }));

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
                <BreadcrumbItem isCurrentPage>Roles &amp; Permissions</BreadcrumbItem>
              </Breadcrumb>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 style={{ color: '#f4f4f4', margin: 0 }}>
                <Security size={24} style={{ marginRight: 8, verticalAlign: 'middle' }} />
                Roles &amp; Permissions
              </h2>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <Button kind="ghost" size="sm" onClick={() => navigate('/admin/permission-matrix')}>
                  Permission Matrix
                </Button>
                <Button kind="ghost" size="sm" onClick={() => navigate('/admin/permission-audit')}>
                  Audit Log
                </Button>
              </div>
            </div>

            {loading ? (
              <InlineLoading description="Loading roles..." />
            ) : (
              <DataTable rows={rows} headers={headers}>
                {({ rows: tableRows, headers: tableHeaders, getTableProps, getHeaderProps, getRowProps }) => (
                  <TableContainer>
                    <TableToolbar>
                      <TableToolbarContent>
                        <TableToolbarSearch
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
                          placeholder="Search roles..."
                        />
                        <Button
                          size="sm"
                          renderIcon={Add}
                          onClick={() => {
                            setEditing({ role_key: '', name: '', portal: 'terminal', hierarchy_level: 5, mfa_policy: 'optional' });
                            setModalOpen(true);
                          }}
                        >
                          Create Custom Role
                        </Button>
                      </TableToolbarContent>
                    </TableToolbar>
                    <Table {...getTableProps()}>
                      <TableHead>
                        <TableRow>
                          {tableHeaders.map((h) => (
                            <TableHeader key={h.key} {...getHeaderProps({ header: h })}>
                              {h.header}
                            </TableHeader>
                          ))}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {tableRows.map((row) => {
                          const roleData = filteredRoles.find(r => r.id === row.id);
                          return (
                            <TableRow key={row.id} {...getRowProps({ row })}>
                              {row.cells.map((cell) => {
                                if (cell.info.header === 'portal') {
                                  return (
                                    <TableCell key={cell.id}>
                                      <Tag type={PORTAL_TAG_KIND[cell.value] || 'gray'} size="sm">
                                        {cell.value}
                                      </Tag>
                                    </TableCell>
                                  );
                                }
                                if (cell.info.header === 'mfa_policy') {
                                  return (
                                    <TableCell key={cell.id}>
                                      <Tag type={MFA_TAG_KIND[cell.value] || 'gray'} size="sm">
                                        {cell.value}
                                      </Tag>
                                    </TableCell>
                                  );
                                }
                                if (cell.info.header === 'is_system') {
                                  return (
                                    <TableCell key={cell.id}>
                                      {cell.value ? <Locked size={16} /> : <span style={{ color: '#a8a8a8' }}>-</span>}
                                    </TableCell>
                                  );
                                }
                                if (cell.info.header === 'is_active') {
                                  return (
                                    <TableCell key={cell.id}>
                                      <Tag type={cell.value ? 'green' : 'red'} size="sm">
                                        {cell.value ? 'Active' : 'Inactive'}
                                      </Tag>
                                    </TableCell>
                                  );
                                }
                                if (cell.info.header === 'permission_count') {
                                  return (
                                    <TableCell key={cell.id}>
                                      <Tag type="blue" size="sm">{cell.value}</Tag>
                                    </TableCell>
                                  );
                                }
                                if (cell.info.header === 'actions') {
                                  return (
                                    <TableCell key={cell.id}>
                                      <div style={{ display: 'flex', gap: '0.25rem' }}>
                                        <Button
                                          kind="ghost"
                                          size="sm"
                                          hasIconOnly
                                          renderIcon={Edit}
                                          iconDescription="Edit permissions"
                                          onClick={() => navigate(`/admin/roles/${roleData?.role_key}`)}
                                        />
                                        {!roleData?.is_system && (
                                          <Button
                                            kind="danger--ghost"
                                            size="sm"
                                            hasIconOnly
                                            renderIcon={TrashCan}
                                            iconDescription="Delete role"
                                            onClick={() => handleDelete(roleData!.role_key, roleData!.name)}
                                          />
                                        )}
                                      </div>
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
            )}
          </Column>
        </Grid>
      </div>

      {/* Create/Edit Role Modal */}
      <Modal
        open={modalOpen}
        modalHeading={editing?.role_key ? 'Edit Role' : 'Create Custom Role'}
        primaryButtonText={saving ? 'Saving...' : 'Save'}
        secondaryButtonText="Cancel"
        onRequestClose={() => { setModalOpen(false); setEditing(null); }}
        onRequestSubmit={handleSave}
        primaryButtonDisabled={saving || !editing?.role_key || !editing?.name}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <TextInput
            id="role-key"
            labelText="Role Key"
            value={editing?.role_key || ''}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditing(prev => ({ ...prev, role_key: e.target.value }))}
            helperText="Unique identifier (e.g. custom_reviewer). Cannot be changed later."
          />
          <TextInput
            id="role-name"
            labelText="Display Name"
            value={editing?.name || ''}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditing(prev => ({ ...prev, name: e.target.value }))}
          />
          <TextArea
            id="role-description"
            labelText="Description"
            value={editing?.description || ''}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditing(prev => ({ ...prev, description: e.target.value }))}
          />
          <Select
            id="role-portal"
            labelText="Portal"
            value={editing?.portal || 'terminal'}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setEditing(prev => ({ ...prev, portal: e.target.value }))}
          >
            <SelectItem value="terminal" text="Terminal" />
            <SelectItem value="counterparty" text="Counterparty" />
            <SelectItem value="company" text="Company" />
            <SelectItem value="customer" text="Customer" />
            <SelectItem value="all" text="All Portals" />
          </Select>
          <NumberInput
            id="role-level"
            label="Hierarchy Level"
            value={editing?.hierarchy_level ?? 5}
            min={1}
            max={10}
            onChange={(_e: unknown, state: { value: number }) => setEditing(prev => ({ ...prev, hierarchy_level: state.value }))}
            helperText="Higher = more authority. Cannot exceed your own level."
          />
          <Select
            id="role-mfa"
            labelText="MFA Policy"
            value={editing?.mfa_policy || 'optional'}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setEditing(prev => ({ ...prev, mfa_policy: e.target.value }))}
          >
            <SelectItem value="required" text="Required" />
            <SelectItem value="encouraged" text="Encouraged" />
            <SelectItem value="optional" text="Optional" />
          </Select>
        </div>
      </Modal>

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
