import { useState, useEffect, useCallback, useRef } from 'react';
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
  TextArea,
  InlineNotification,
  InlineLoading,
  Dropdown,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Unlocked,
  Renew,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { rateLimitSDK } from '../lib/sdk';
import type { LockedAccount } from '../sdk/index';

const HEADERS = [
  { key: 'email', header: 'Email' },
  { key: 'portal', header: 'Portal' },
  { key: 'role', header: 'Role' },
  { key: 'failedAttempts', header: 'Failed Attempts' },
  { key: 'lockedUntil', header: 'Locked Until' },
  { key: 'lastIpAddress', header: 'IP Address' },
  { key: 'actions', header: 'Actions' },
];

const PORTALS = [
  { id: 'all', text: 'All Portals' },
  { id: 'terminal', text: 'Terminal' },
  { id: 'counterparty', text: 'Counterparty' },
  { id: 'company', text: 'Company' },
  { id: 'customer', text: 'Customer' },
];

export default function LockedAccountsPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [accounts, setAccounts] = useState<LockedAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [portalFilter, setPortalFilter] = useState('all');

  // Unlock modal
  const [unlockModal, setUnlockModal] = useState(false);
  const [unlockTarget, setUnlockTarget] = useState<LockedAccount | null>(null);
  const [unlockReason, setUnlockReason] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  // Auto-refresh
  const refreshRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadAccounts = useCallback(async () => {
    try {
      const res = await rateLimitSDK.listLockedAccounts();
      setAccounts(res.accounts);
      setError('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load locked accounts';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();

    // Auto-refresh every 30 seconds
    refreshRef.current = setInterval(loadAccounts, 30000);
    return () => {
      if (refreshRef.current) clearInterval(refreshRef.current);
    };
  }, [loadAccounts]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const openUnlockModal = (account: LockedAccount) => {
    setUnlockTarget(account);
    setUnlockReason('');
    setUnlockModal(true);
  };

  const handleUnlock = async () => {
    if (!unlockTarget || !unlockReason.trim()) return;
    setUnlocking(true);
    try {
      await rateLimitSDK.unlockAccount(unlockTarget.id, unlockReason.trim());
      setSuccess(`Account ${unlockTarget.email} unlocked successfully.`);
      setUnlockModal(false);
      setUnlockTarget(null);
      setUnlockReason('');
      await loadAccounts();
      setTimeout(() => setSuccess(''), 5000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to unlock account';
      setError(msg);
    } finally {
      setUnlocking(false);
    }
  };

  const filtered = accounts.filter((a) => {
    const matchesSearch = !searchTerm ||
      a.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (a.displayName && a.displayName.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesPortal = portalFilter === 'all' || a.portal === portalFilter;
    return matchesSearch && matchesPortal;
  });

  const rows = filtered.map((a) => ({
    id: a.id,
    email: a.email,
    portal: a.portal,
    role: a.role,
    failedAttempts: a.failedAttempts,
    lockedUntil: a.lockedUntil,
    lastIpAddress: a.lastIpAddress,
    actions: a,
  }));

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return iso;
    }
  };

  const minutesRemaining = (lockedUntil: string) => {
    const diff = new Date(lockedUntil).getTime() - Date.now();
    if (diff <= 0) return '< 1 min';
    return `${Math.ceil(diff / 60000)} min`;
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
          <Button
            kind="ghost"
            size="sm"
            renderIcon={ArrowLeft}
            onClick={() => navigate('/dashboard')}
          >
            Dashboard
          </Button>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Locked Accounts</h2>
          <Button
            kind="ghost"
            size="sm"
            renderIcon={Renew}
            onClick={loadAccounts}
            disabled={loading}
          >
            Refresh
          </Button>
        </div>

        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            lowContrast
            onCloseButtonClick={() => setError('')}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {success && (
          <InlineNotification
            kind="success"
            title="Success"
            subtitle={success}
            lowContrast
            onCloseButtonClick={() => setSuccess('')}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {loading ? (
          <InlineLoading description="Loading locked accounts..." />
        ) : (
          <DataTable rows={rows} headers={HEADERS} isSortable>
            {({ rows: tableRows, headers, getTableProps, getHeaderProps, getRowProps }) => (
              <TableContainer>
                <TableToolbar>
                  <TableToolbarContent>
                    <TableToolbarSearch
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setSearchTerm(e.target.value)
                      }
                      placeholder="Search by email..."
                    />
                    <Dropdown
                      id="portal-filter"
                      label="Filter by portal"
                      items={PORTALS}
                      itemToString={(item: { text: string } | null) => item?.text ?? ''}
                      selectedItem={PORTALS.find((p) => p.id === portalFilter) || PORTALS[0]}
                      onChange={({ selectedItem }: { selectedItem: { id: string } | null }) =>
                        setPortalFilter(selectedItem?.id || 'all')
                      }
                      size="sm"
                      style={{ minWidth: '10rem' }}
                    />
                  </TableToolbarContent>
                </TableToolbar>
                <Table {...getTableProps()}>
                  <TableHead>
                    <TableRow>
                      {headers.map((header) => (
                        <TableHeader key={header.key} {...getHeaderProps({ header })}>
                          {header.header}
                        </TableHeader>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {tableRows.map((row) => {
                      const account = filtered.find((a) => a.id === row.id);
                      return (
                        <TableRow key={row.id} {...getRowProps({ row })}>
                          {row.cells.map((cell) => {
                            if (cell.info.header === 'actions' && account) {
                              return (
                                <TableCell key={cell.id}>
                                  <Button
                                    kind="danger--tertiary"
                                    size="sm"
                                    renderIcon={Unlocked}
                                    onClick={() => openUnlockModal(account)}
                                  >
                                    Unlock
                                  </Button>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'portal') {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag size="sm" type="blue">{cell.value}</Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'lockedUntil') {
                              return (
                                <TableCell key={cell.id}>
                                  <span>{formatDate(cell.value)}</span>
                                  <Tag size="sm" type="red" style={{ marginLeft: '0.5rem' }}>
                                    {minutesRemaining(cell.value)} remaining
                                  </Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'failedAttempts') {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag size="sm" type={cell.value >= 10 ? 'red' : cell.value >= 5 ? 'magenta' : 'gray'}>
                                    {cell.value}
                                  </Tag>
                                </TableCell>
                              );
                            }
                            return <TableCell key={cell.id}>{cell.value}</TableCell>;
                          })}
                        </TableRow>
                      );
                    })}
                    {tableRows.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={HEADERS.length}>
                          <div style={{ textAlign: 'center', padding: '2rem', color: '#6f6f6f' }}>
                            No locked accounts found.
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </DataTable>
        )}

        {/* Unlock Modal */}
        <Modal
          open={unlockModal}
          modalHeading={`Unlock Account: ${unlockTarget?.email ?? ''}`}
          primaryButtonText={unlocking ? 'Unlocking...' : 'Unlock Account'}
          secondaryButtonText="Cancel"
          onRequestSubmit={handleUnlock}
          onRequestClose={() => setUnlockModal(false)}
          primaryButtonDisabled={unlocking || !unlockReason.trim()}
          danger
        >
          <p style={{ marginBottom: '1rem' }}>
            This will reset the lockout and allow the user to log in again immediately.
            A reason is required for the audit log.
          </p>
          {unlockTarget && (
            <div style={{ marginBottom: '1rem', fontSize: '0.875rem', color: '#6f6f6f' }}>
              <div>Portal: {unlockTarget.portal}</div>
              <div>Failed attempts: {unlockTarget.failedAttempts}</div>
              <div>Locked until: {formatDate(unlockTarget.lockedUntil)}</div>
              <div>Last IP: {unlockTarget.lastIpAddress}</div>
            </div>
          )}
          <TextArea
            id="unlock-reason"
            labelText="Reason for unlocking"
            placeholder="e.g., User confirmed identity via phone call"
            value={unlockReason}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setUnlockReason(e.target.value)}
            rows={3}
          />
        </Modal>
      </div>
    </Theme>
  );
}
