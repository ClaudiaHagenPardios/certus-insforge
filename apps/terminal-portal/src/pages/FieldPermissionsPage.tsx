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
  TableContainer,
  Button,
  Tag,
  Modal,
  TextInput,
  Select,
  SelectItem,
  Toggle,
  InlineNotification,
  InlineLoading,
  Dropdown,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  Edit,
  Renew,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { fieldPermissionsSDK } from '../lib/sdk';
import type { FieldPermission, FieldPermissionInput } from '../sdk/index';

const ENTITY_TYPES = ['user', 'case', 'company', 'document', 'annex', 'invoice', 'custom'];

const HEADERS = [
  { key: 'entity_type', header: 'Entity Type' },
  { key: 'field_key', header: 'Field Key' },
  { key: 'role_key', header: 'Role' },
  { key: 'can_view_display', header: 'Can View' },
  { key: 'can_edit_display', header: 'Can Edit' },
  { key: 'jurisdiction', header: 'Jurisdiction' },
  { key: 'description', header: 'Description' },
  { key: 'is_active_display', header: 'Active' },
  { key: 'actions', header: 'Actions' },
];

export default function FieldPermissionsPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [permissions, setPermissions] = useState<FieldPermission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [filterEntity, setFilterEntity] = useState('');

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editTarget, setEditTarget] = useState<FieldPermission | null>(null);
  const [form, setForm] = useState<FieldPermissionInput>({
    entityType: 'user',
    fieldKey: '',
    roleKey: '',
    canView: true,
    canEdit: false,
    jurisdiction: 'UK',
    description: '',
  });

  const handleSignOut = useCallback(() => {
    signOut();
    navigate('/login');
  }, [signOut, navigate]);

  const loadPermissions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fieldPermissionsSDK.listFieldPermissions(filterEntity || undefined);
      setPermissions(res);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load field permissions';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [filterEntity]);

  useEffect(() => {
    loadPermissions();
  }, [loadPermissions]);

  const openCreate = () => {
    setEditTarget(null);
    setForm({
      entityType: 'user',
      fieldKey: '',
      roleKey: '',
      canView: true,
      canEdit: false,
      jurisdiction: 'UK',
      description: '',
    });
    setModalOpen(true);
  };

  const openEdit = (perm: FieldPermission) => {
    setEditTarget(perm);
    setForm({
      id: perm.id,
      entityType: perm.entity_type,
      fieldKey: perm.field_key,
      roleKey: perm.role_key,
      canView: perm.can_view,
      canEdit: perm.can_edit,
      jurisdiction: perm.jurisdiction,
      description: perm.description || '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.fieldKey || !form.roleKey) {
      setError('Field Key and Role are required');
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await fieldPermissionsSDK.saveFieldPermission(form);
      setSuccess(editTarget ? 'Field permission updated' : 'Field permission created');
      setModalOpen(false);
      await loadPermissions();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const rows = permissions.map((p) => ({
    id: p.id,
    entity_type: p.entity_type,
    field_key: p.field_key,
    role_key: p.role_key,
    can_view_display: p.can_view ? (
      <Tag size="sm" type="green">Yes</Tag>
    ) : (
      <Tag size="sm" type="red">No</Tag>
    ),
    can_edit_display: p.can_edit ? (
      <Tag size="sm" type="green">Yes</Tag>
    ) : (
      <Tag size="sm" type="red">No</Tag>
    ),
    jurisdiction: p.jurisdiction,
    description: p.description || '-',
    is_active_display: p.is_active ? (
      <Tag size="sm" type="green">Active</Tag>
    ) : (
      <Tag size="sm" type="gray">Inactive</Tag>
    ),
    actions: (
      <Button
        kind="ghost"
        size="sm"
        hasIconOnly
        iconDescription="Edit"
        renderIcon={Edit}
        onClick={() => openEdit(p)}
      />
    ),
  }));

  return (
    <Theme theme="white">
      <Header aria-label="Certus Terminal">
        <HeaderName href="/dashboard" prefix="Certus">
          Terminal
        </HeaderName>
        <HeaderGlobalBar>
          <span className="shell-header-user">
            <Tag size="sm" type="gray">{user.role}</Tag>
            {user.email}
          </span>
          <HeaderGlobalAction aria-label="Sign Out" onClick={handleSignOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div className="shell-content" style={{ paddingTop: '4rem' }}>
        <div style={{ padding: '2rem', maxWidth: '1400px', margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
            <Button kind="ghost" size="sm" renderIcon={ArrowLeft} onClick={() => navigate('/dashboard')}>
              Dashboard
            </Button>
            <h2 style={{ margin: 0 }}>Field-Level Permissions</h2>
          </div>

          <p style={{ marginBottom: '1.5rem', color: '#525252' }}>
            Control which roles can view or edit specific fields per entity type. Fields without rules are
            allowed by default (permissive). Add rules to restrict sensitive fields.
          </p>

          {error && (
            <InlineNotification kind="error" title="Error" subtitle={error} onCloseButtonClick={() => setError('')} style={{ marginBottom: '1rem' }} />
          )}
          {success && (
            <InlineNotification kind="success" title="Success" subtitle={success} onCloseButtonClick={() => setSuccess('')} style={{ marginBottom: '1rem' }} />
          )}

          {loading ? (
            <InlineLoading description="Loading field permissions..." />
          ) : (
            <DataTable rows={rows} headers={HEADERS}>
              {({ rows: tableRows, headers: tableHeaders, getTableProps, getHeaderProps, getRowProps }) => (
                <TableContainer>
                  <TableToolbar>
                    <TableToolbarContent>
                      <Dropdown
                        id="filter-entity"
                        titleText=""
                        label="Filter by Entity"
                        items={[{ id: '', text: 'All Entities' }, ...ENTITY_TYPES.map((e) => ({ id: e, text: e }))]}
                        itemToString={(item: { id: string; text: string } | null) => item?.text || ''}
                        onChange={({ selectedItem }: { selectedItem: { id: string } | null }) => setFilterEntity(selectedItem?.id || '')}
                        size="sm"
                      />
                      <Button kind="primary" size="sm" renderIcon={Add} onClick={openCreate}>
                        Add Rule
                      </Button>
                      <Button kind="ghost" size="sm" renderIcon={Renew} hasIconOnly iconDescription="Refresh" onClick={loadPermissions} />
                    </TableToolbarContent>
                  </TableToolbar>
                  <Table {...getTableProps()}>
                    <TableHead>
                      <TableRow>
                        {tableHeaders.map((header) => (
                          <TableHeader {...getHeaderProps({ header })} key={header.key}>
                            {header.header}
                          </TableHeader>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {tableRows.map((row) => (
                        <TableRow {...getRowProps({ row })} key={row.id}>
                          {row.cells.map((cell) => (
                            <TableCell key={cell.id}>{cell.value}</TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </DataTable>
          )}

          {/* Create/Edit Modal */}
          <Modal
            open={modalOpen}
            modalHeading={editTarget ? 'Edit Field Permission' : 'Add Field Permission'}
            primaryButtonText={saving ? 'Saving...' : 'Save'}
            secondaryButtonText="Cancel"
            onRequestSubmit={handleSave}
            onRequestClose={() => setModalOpen(false)}
            primaryButtonDisabled={saving}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <Select
                id="fp-entity-type"
                labelText="Entity Type"
                value={form.entityType}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setForm({ ...form, entityType: e.target.value })}
              >
                {ENTITY_TYPES.map((et) => (
                  <SelectItem key={et} value={et} text={et} />
                ))}
              </Select>
              <TextInput
                id="fp-field-key"
                labelText="Field Key"
                value={form.fieldKey}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, fieldKey: e.target.value })}
                placeholder="e.g., salary, password_hash, total_debt"
              />
              <TextInput
                id="fp-role-key"
                labelText="Role Key"
                value={form.roleKey}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, roleKey: e.target.value })}
                placeholder="e.g., analyst, finance_ops, platform_admin"
              />
              <Toggle
                id="fp-can-view"
                labelText="Can View"
                labelA="No"
                labelB="Yes"
                toggled={form.canView ?? true}
                onToggle={(checked: boolean) => setForm({ ...form, canView: checked })}
              />
              <Toggle
                id="fp-can-edit"
                labelText="Can Edit"
                labelA="No"
                labelB="Yes"
                toggled={form.canEdit ?? false}
                onToggle={(checked: boolean) => setForm({ ...form, canEdit: checked })}
              />
              <TextInput
                id="fp-jurisdiction"
                labelText="Jurisdiction"
                value={form.jurisdiction || 'UK'}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, jurisdiction: e.target.value })}
              />
              <TextInput
                id="fp-description"
                labelText="Description"
                value={form.description || ''}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, description: e.target.value })}
              />
            </div>
          </Modal>
        </div>
      </div>
    </Theme>
  );
}
