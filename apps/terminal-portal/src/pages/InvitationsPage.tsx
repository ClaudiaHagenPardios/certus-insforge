import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Breadcrumb,
  BreadcrumbItem,
  DataTable,
  Table,
  TableHead,
  TableRow,
  TableHeader,
  TableBody,
  TableCell,
  TableToolbar,
  TableToolbarContent,
  Button,
  Tag,
  Select,
  SelectItem,
  InlineLoading,
  InlineNotification,
  ToastNotification,
  Modal,
} from '@carbon/react';
import { Logout, Add } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { usersSDK } from '../lib/sdk';
import type { InvitationRow } from '../sdk/index';

/* ------------------------------------------------------------------ */
/*  Table config                                                       */
/* ------------------------------------------------------------------ */

const TABLE_HEADERS = [
  { key: 'email', header: 'Email' },
  { key: 'role', header: 'Role' },
  { key: 'portal', header: 'Portal' },
  { key: 'status', header: 'Status' },
  { key: 'inviter', header: 'Invited By' },
  { key: 'sentAt', header: 'Sent At' },
  { key: 'expiresAt', header: 'Expires At' },
  { key: 'actions', header: 'Actions' },
];

const STATUS_TAG_MAP: Record<string, 'blue' | 'green' | 'gray' | 'red'> = {
  pending: 'blue',
  accepted: 'green',
  expired: 'gray',
  revoked: 'red',
};

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function InvitationsPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [invitations, setInvitations] = useState<InvitationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; subtitle: string; kind: 'success' | 'error' | 'info' } | null>(null);

  // Filters
  const [filterStatus, setFilterStatus] = useState('');
  const [filterPortal, setFilterPortal] = useState('');

  // Revoke modal
  const [revokeTarget, setRevokeTarget] = useState<string | null>(null);
  const [revoking, setRevoking] = useState(false);

  const showToast = useCallback((title: string, subtitle: string, kind: 'success' | 'error' | 'info') => {
    setToast({ title, subtitle, kind });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const fetchInvitations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await usersSDK.listInvitations({
        status: filterStatus || undefined,
        portal: filterPortal || undefined,
      });
      setInvitations(res.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load invitations');
    } finally {
      setLoading(false);
    }
  }, [filterStatus, filterPortal]);

  useEffect(() => { fetchInvitations(); }, [fetchInvitations]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      await usersSDK.revokeInvitation(revokeTarget);
      showToast('Invitation Revoked', 'The invitation has been revoked.', 'success');
      setRevokeTarget(null);
      fetchInvitations();
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Failed to revoke', 'error');
    } finally {
      setRevoking(false);
    }
  };

  const handleResend = async (inv: InvitationRow) => {
    try {
      await usersSDK.inviteUser({
        email: inv.email,
        role: inv.role,
        portal: inv.portal,
        displayName: inv.display_name || undefined,
        jurisdiction: inv.jurisdiction || undefined,
        language: inv.language || undefined,
      });
      showToast('Invitation Resent', `New invitation sent to ${inv.email}`, 'success');
      fetchInvitations();
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Failed to resend', 'error');
    }
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const rows = invitations.map((inv) => ({
    id: inv.id,
    email: inv.email,
    role: inv.role,
    portal: inv.portal,
    status: inv.status,
    inviter: inv.inviter_email || inv.invited_by,
    sentAt: formatDate(inv.created_at),
    expiresAt: formatDate(inv.expires_at),
    actions: inv.status,
    _raw: inv,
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

        <Breadcrumb style={{ marginBottom: '1.5rem' }}>
          <BreadcrumbItem>
            <Link to="/dashboard">Terminal</Link>
          </BreadcrumbItem>
          <BreadcrumbItem>
            <Link to="/users">Users</Link>
          </BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Invitations</BreadcrumbItem>
        </Breadcrumb>

        <div className="page-header">
          <h2>Invitations</h2>
          <Button
            kind="primary"
            size="md"
            renderIcon={Add}
            onClick={() => navigate('/users/invite')}
          >
            Invite User
          </Button>
        </div>

        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
          <Select
            id="filter-status"
            labelText="Status"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            size="sm"
            style={{ maxWidth: '200px' }}
          >
            <SelectItem value="" text="All Statuses" />
            <SelectItem value="pending" text="Pending" />
            <SelectItem value="accepted" text="Accepted" />
            <SelectItem value="expired" text="Expired" />
            <SelectItem value="revoked" text="Revoked" />
          </Select>
          <Select
            id="filter-portal"
            labelText="Portal"
            value={filterPortal}
            onChange={(e) => setFilterPortal(e.target.value)}
            size="sm"
            style={{ maxWidth: '200px' }}
          >
            <SelectItem value="" text="All Portals" />
            <SelectItem value="terminal" text="Terminal" />
            <SelectItem value="counterparty" text="Counterparty" />
            <SelectItem value="company" text="Company" />
            <SelectItem value="customer" text="Customer" />
          </Select>
        </div>

        {loading && <InlineLoading description="Loading invitations..." />}
        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            lowContrast
            style={{ marginBottom: '1rem' }}
          />
        )}

        {!loading && !error && (
          <DataTable rows={rows} headers={TABLE_HEADERS}>
            {({ rows: tableRows, headers, getTableProps, getHeaderProps, getRowProps }) => (
              <Table {...getTableProps()}>
                <TableHead>
                  <TableRow>
                    {headers.map((header) => (
                      <TableHeader {...getHeaderProps({ header })} key={header.key}>
                        {header.header}
                      </TableHeader>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {tableRows.map((row) => {
                    const rawInv = invitations.find((i) => i.id === row.id);
                    return (
                      <TableRow {...getRowProps({ row })} key={row.id}>
                        {row.cells.map((cell) => {
                          let content: React.ReactNode = cell.value;

                          if (cell.info.header === 'status') {
                            const tagType = STATUS_TAG_MAP[cell.value] || 'gray';
                            content = <Tag size="sm" type={tagType}>{cell.value}</Tag>;
                          } else if (cell.info.header === 'role') {
                            content = <span className="role-badge">{cell.value}</span>;
                          } else if (cell.info.header === 'actions' && rawInv) {
                            content = (
                              <div style={{ display: 'flex', gap: '0.25rem' }}>
                                {rawInv.status === 'pending' && (
                                  <Button
                                    kind="danger--ghost"
                                    size="sm"
                                    onClick={(e: React.MouseEvent) => {
                                      e.stopPropagation();
                                      setRevokeTarget(rawInv.id);
                                    }}
                                  >
                                    Revoke
                                  </Button>
                                )}
                                {rawInv.status === 'expired' && (
                                  <Button
                                    kind="ghost"
                                    size="sm"
                                    onClick={(e: React.MouseEvent) => {
                                      e.stopPropagation();
                                      handleResend(rawInv);
                                    }}
                                  >
                                    Resend
                                  </Button>
                                )}
                              </div>
                            );
                          }

                          return <TableCell key={cell.id}>{content}</TableCell>;
                        })}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </DataTable>
        )}

        {/* Revoke confirmation modal */}
        <Modal
          open={!!revokeTarget}
          modalHeading="Revoke Invitation"
          primaryButtonText={revoking ? 'Revoking...' : 'Revoke'}
          secondaryButtonText="Cancel"
          onRequestSubmit={handleRevoke}
          onRequestClose={() => setRevokeTarget(null)}
          danger
          primaryButtonDisabled={revoking}
        >
          <p>Are you sure you want to revoke this invitation? The invitation link will become invalid.</p>
        </Modal>

        <div style={{ marginTop: '1.5rem' }}>
          <Link to="/users" style={{ color: '#0f62fe', fontSize: '0.875rem' }}>
            Back to Users
          </Link>
        </div>
      </div>
    </Theme>
  );
}
