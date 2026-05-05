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
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  Close,
  Renew,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { tempAccessSDK } from '../lib/sdk';
import type { TempAccessGrant, TempAccessGrantRequest } from '../sdk/index';

const GRANT_TYPES = [
  'permission_grant',
  'role_elevation',
  'resource_access',
  'case_access',
  'time_limited',
];

const HEADERS = [
  { key: 'user_id_short', header: 'User ID' },
  { key: 'grant_type', header: 'Grant Type' },
  { key: 'resource_display', header: 'Resource' },
  { key: 'permission_or_role', header: 'Permission / Role' },
  { key: 'granted_at_display', header: 'Granted At' },
  { key: 'expires_at_display', header: 'Expires At' },
  { key: 'status_display', header: 'Status' },
  { key: 'actions', header: 'Actions' },
];

export default function TempAccessPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [grants, setGrants] = useState<TempAccessGrant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showExpired, setShowExpired] = useState(false);

  // Grant modal
  const [grantModal, setGrantModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<TempAccessGrantRequest>({
    userId: '',
    grantType: 'permission_grant',
    expiresAt: '',
  });

  // Revoke modal
  const [revokeModal, setRevokeModal] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<TempAccessGrant | null>(null);
  const [revokeReason, setRevokeReason] = useState('');

  const handleSignOut = useCallback(() => {
    signOut();
    navigate('/login');
  }, [signOut, navigate]);

  const loadGrants = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await tempAccessSDK.listTempAccess({ showExpired });
      setGrants(res);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load temporary access grants';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [showExpired]);

  useEffect(() => {
    loadGrants();
  }, [loadGrants]);

  const handleGrant = async () => {
    if (!form.userId || !form.expiresAt) {
      setError('User ID and Expires At are required');
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const res = await tempAccessSDK.grantTempAccess(form);
      setSuccess(`Temporary access granted: ${res.grantId}`);
      setGrantModal(false);
      await loadGrants();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to grant access';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const openRevoke = (grant: TempAccessGrant) => {
    setRevokeTarget(grant);
    setRevokeReason('');
    setRevokeModal(true);
  };

  const handleRevoke = async () => {
    if (!revokeTarget || !revokeReason) {
      setError('Reason is required');
      return;
    }
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await tempAccessSDK.revokeTempAccess(revokeTarget.id, revokeReason);
      setSuccess('Temporary access revoked');
      setRevokeModal(false);
      await loadGrants();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to revoke';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const now = new Date();

  const rows = grants.map((g) => {
    const expired = new Date(g.expires_at) < now;
    const revoked = !!g.revoked_at;
    let statusTag;
    if (revoked) {
      statusTag = <Tag size="sm" type="red">Revoked</Tag>;
    } else if (expired) {
      statusTag = <Tag size="sm" type="gray">Expired</Tag>;
    } else if (g.is_active) {
      statusTag = <Tag size="sm" type="green">Active</Tag>;
    } else {
      statusTag = <Tag size="sm" type="gray">Inactive</Tag>;
    }

    return {
      id: g.id,
      user_id_short: g.user_id.length > 16 ? g.user_id.slice(0, 16) + '...' : g.user_id,
      grant_type: g.grant_type,
      resource_display: g.resource_type
        ? `${g.resource_type}${g.resource_id ? `: ${g.resource_id.slice(0, 12)}` : ''}`
        : '-',
      permission_or_role: g.permission_key || g.role_override || '-',
      granted_at_display: new Date(g.granted_at).toLocaleString(),
      expires_at_display: new Date(g.expires_at).toLocaleString(),
      status_display: statusTag,
      actions: g.is_active && !expired && !revoked ? (
        <Button
          kind="danger--ghost"
          size="sm"
          renderIcon={Close}
          onClick={() => openRevoke(g)}
        >
          Revoke
        </Button>
      ) : null,
    };
  });

  // Default expiry: 24 hours from now
  const defaultExpiry = () => {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 16);
  };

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
            <h2 style={{ margin: 0 }}>Temporary Access Grants</h2>
          </div>

          <p style={{ marginBottom: '1.5rem', color: '#525252' }}>
            Grant time-limited access to users. Grants auto-expire and can be revoked at any time.
            All grants are audit-logged with HIGH severity.
          </p>

          {error && (
            <InlineNotification kind="error" title="Error" subtitle={error} onCloseButtonClick={() => setError('')} style={{ marginBottom: '1rem' }} />
          )}
          {success && (
            <InlineNotification kind="success" title="Success" subtitle={success} onCloseButtonClick={() => setSuccess('')} style={{ marginBottom: '1rem' }} />
          )}

          {loading ? (
            <InlineLoading description="Loading grants..." />
          ) : (
            <DataTable rows={rows} headers={HEADERS}>
              {({ rows: tableRows, headers: tableHeaders, getTableProps, getHeaderProps, getRowProps }) => (
                <TableContainer>
                  <TableToolbar>
                    <TableToolbarContent>
                      <Toggle
                        id="show-expired"
                        labelText="Show Expired"
                        labelA="No"
                        labelB="Yes"
                        size="sm"
                        toggled={showExpired}
                        onToggle={(checked: boolean) => setShowExpired(checked)}
                      />
                      <Button kind="primary" size="sm" renderIcon={Add} onClick={() => {
                        setForm({ userId: '', grantType: 'permission_grant', expiresAt: defaultExpiry() });
                        setGrantModal(true);
                      }}>
                        Grant Access
                      </Button>
                      <Button kind="ghost" size="sm" renderIcon={Renew} hasIconOnly iconDescription="Refresh" onClick={loadGrants} />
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

          {/* Grant Modal */}
          <Modal
            open={grantModal}
            modalHeading="Grant Temporary Access"
            primaryButtonText={saving ? 'Granting...' : 'Grant'}
            secondaryButtonText="Cancel"
            onRequestSubmit={handleGrant}
            onRequestClose={() => setGrantModal(false)}
            primaryButtonDisabled={saving}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <TextInput
                id="ta-user-id"
                labelText="User ID"
                value={form.userId}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, userId: e.target.value })}
                placeholder="User ID to grant access to"
              />
              <Select
                id="ta-grant-type"
                labelText="Grant Type"
                value={form.grantType}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setForm({ ...form, grantType: e.target.value })}
              >
                {GRANT_TYPES.map((gt) => (
                  <SelectItem key={gt} value={gt} text={gt.replace(/_/g, ' ')} />
                ))}
              </Select>
              <TextInput
                id="ta-resource-type"
                labelText="Resource Type (optional)"
                value={form.resourceType || ''}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, resourceType: e.target.value || undefined })}
                placeholder="e.g., case, document"
              />
              <TextInput
                id="ta-resource-id"
                labelText="Resource ID (optional)"
                value={form.resourceId || ''}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, resourceId: e.target.value || undefined })}
              />
              <TextInput
                id="ta-permission-key"
                labelText="Permission Key (optional)"
                value={form.permissionKey || ''}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, permissionKey: e.target.value || undefined })}
              />
              <TextInput
                id="ta-role-override"
                labelText="Role Override (optional)"
                value={form.roleOverride || ''}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, roleOverride: e.target.value || undefined })}
              />
              <TextInput
                id="ta-expires-at"
                labelText="Expires At"
                type="datetime-local"
                value={form.expiresAt}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, expiresAt: e.target.value })}
              />
            </div>
          </Modal>

          {/* Revoke Modal */}
          <Modal
            open={revokeModal}
            modalHeading="Revoke Temporary Access"
            primaryButtonText={saving ? 'Revoking...' : 'Revoke'}
            secondaryButtonText="Cancel"
            onRequestSubmit={handleRevoke}
            onRequestClose={() => setRevokeModal(false)}
            primaryButtonDisabled={saving}
            danger
          >
            <p style={{ marginBottom: '1rem' }}>
              Revoking grant for user <strong>{revokeTarget?.user_id}</strong> ({revokeTarget?.grant_type}).
            </p>
            <TextInput
              id="revoke-reason"
              labelText="Reason for revocation"
              value={revokeReason}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRevokeReason(e.target.value)}
              placeholder="Required: explain why this access is being revoked"
            />
          </Modal>
        </div>
      </div>
    </Theme>
  );
}
