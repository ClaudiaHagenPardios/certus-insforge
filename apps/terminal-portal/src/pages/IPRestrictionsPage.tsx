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
  InlineNotification,
  InlineLoading,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  TrashCan,
  Renew,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { ipRestrictionsSDK } from '../lib/sdk';
import type { IPRestriction, IPRestrictionInput } from '../sdk/index';

const HEADERS = [
  { key: 'restriction_type_display', header: 'Type' },
  { key: 'ip_pattern', header: 'IP Pattern' },
  { key: 'portals_display', header: 'Portals' },
  { key: 'description', header: 'Description' },
  { key: 'is_active_display', header: 'Active' },
  { key: 'created_at_display', header: 'Created' },
  { key: 'actions', header: 'Actions' },
];

export default function IPRestrictionsPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [restrictions, setRestrictions] = useState<IPRestriction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<IPRestrictionInput>({
    restrictionType: 'allowlist',
    ipPattern: '',
    description: '',
    appliesToPortals: ['terminal'],
  });

  // Delete modal
  const [deleteModal, setDeleteModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<IPRestriction | null>(null);

  const handleSignOut = useCallback(() => {
    signOut();
    navigate('/login');
  }, [signOut, navigate]);

  const loadRestrictions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await ipRestrictionsSDK.listIPRestrictions();
      setRestrictions(res);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load IP restrictions';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRestrictions();
  }, [loadRestrictions]);

  const handleCreate = async () => {
    if (!form.ipPattern) {
      setError('IP Pattern is required');
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await ipRestrictionsSDK.saveIPRestriction(form);
      setSuccess('IP restriction created');
      setModalOpen(false);
      await loadRestrictions();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await ipRestrictionsSDK.deleteIPRestriction(deleteTarget.id);
      setSuccess('IP restriction deactivated');
      setDeleteModal(false);
      await loadRestrictions();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to delete';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const rows = restrictions.map((r) => ({
    id: r.id,
    restriction_type_display: r.restriction_type === 'allowlist' ? (
      <Tag size="sm" type="green">Allowlist</Tag>
    ) : (
      <Tag size="sm" type="red">Blocklist</Tag>
    ),
    ip_pattern: r.ip_pattern,
    portals_display: (r.applies_to_portals || []).join(', ') || 'all',
    description: r.description || '-',
    is_active_display: r.is_active ? (
      <Tag size="sm" type="green">Active</Tag>
    ) : (
      <Tag size="sm" type="gray">Inactive</Tag>
    ),
    created_at_display: new Date(r.created_at).toLocaleString(),
    actions: r.is_active ? (
      <Button
        kind="danger--ghost"
        size="sm"
        hasIconOnly
        iconDescription="Delete"
        renderIcon={TrashCan}
        onClick={() => { setDeleteTarget(r); setDeleteModal(true); }}
      />
    ) : null,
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
        <div style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
            <Button kind="ghost" size="sm" renderIcon={ArrowLeft} onClick={() => navigate('/dashboard')}>
              Dashboard
            </Button>
            <h2 style={{ margin: 0 }}>IP Restrictions</h2>
          </div>

          <p style={{ marginBottom: '1.5rem', color: '#525252' }}>
            Manage IP-based access restrictions. Allowlist rules require matching IPs. Blocklist rules
            deny matching IPs. Supports CIDR notation (e.g., 192.168.1.0/24) and wildcards (e.g., 10.0.*.*).
          </p>

          {error && (
            <InlineNotification kind="error" title="Error" subtitle={error} onCloseButtonClick={() => setError('')} style={{ marginBottom: '1rem' }} />
          )}
          {success && (
            <InlineNotification kind="success" title="Success" subtitle={success} onCloseButtonClick={() => setSuccess('')} style={{ marginBottom: '1rem' }} />
          )}

          {loading ? (
            <InlineLoading description="Loading IP restrictions..." />
          ) : (
            <DataTable rows={rows} headers={HEADERS}>
              {({ rows: tableRows, headers: tableHeaders, getTableProps, getHeaderProps, getRowProps }) => (
                <TableContainer>
                  <TableToolbar>
                    <TableToolbarContent>
                      <Button kind="primary" size="sm" renderIcon={Add} onClick={() => {
                        setForm({ restrictionType: 'allowlist', ipPattern: '', description: '', appliesToPortals: ['terminal'] });
                        setModalOpen(true);
                      }}>
                        Add Restriction
                      </Button>
                      <Button kind="ghost" size="sm" renderIcon={Renew} hasIconOnly iconDescription="Refresh" onClick={loadRestrictions} />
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

          {/* Create Modal */}
          <Modal
            open={modalOpen}
            modalHeading="Add IP Restriction"
            primaryButtonText={saving ? 'Saving...' : 'Save'}
            secondaryButtonText="Cancel"
            onRequestSubmit={handleCreate}
            onRequestClose={() => setModalOpen(false)}
            primaryButtonDisabled={saving}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <Select
                id="ip-type"
                labelText="Restriction Type"
                value={form.restrictionType}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setForm({ ...form, restrictionType: e.target.value })}
              >
                <SelectItem value="allowlist" text="Allowlist (permit)" />
                <SelectItem value="blocklist" text="Blocklist (deny)" />
              </Select>
              <TextInput
                id="ip-pattern"
                labelText="IP Pattern"
                value={form.ipPattern}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, ipPattern: e.target.value })}
                placeholder="e.g., 192.168.1.0/24 or 10.0.0.1"
                helperText="Supports exact IP, CIDR notation, and wildcard patterns"
              />
              <TextInput
                id="ip-portals"
                labelText="Applies to Portals (comma-separated)"
                value={(form.appliesToPortals || []).join(', ')}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setForm({ ...form, appliesToPortals: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })
                }
                placeholder="terminal, counterparty, company, customer"
              />
              <TextInput
                id="ip-description"
                labelText="Description"
                value={form.description || ''}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe this restriction"
              />
            </div>
          </Modal>

          {/* Delete Confirmation */}
          <Modal
            open={deleteModal}
            modalHeading="Deactivate IP Restriction"
            primaryButtonText={saving ? 'Deleting...' : 'Deactivate'}
            secondaryButtonText="Cancel"
            onRequestSubmit={handleDelete}
            onRequestClose={() => setDeleteModal(false)}
            primaryButtonDisabled={saving}
            danger
          >
            <p>
              Deactivate restriction for IP pattern <strong>{deleteTarget?.ip_pattern}</strong>?
              This will not delete the record but will set it as inactive.
            </p>
          </Modal>
        </div>
      </div>
    </Theme>
  );
}
