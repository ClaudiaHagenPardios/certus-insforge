import { useState, useEffect, useCallback, useRef } from 'react';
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
  Button,
  Tag,
  InlineLoading,
  InlineNotification,
  ToastNotification,
  TextInput,
} from '@carbon/react';
import { Logout, DocumentExport } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { useRealtime } from '../lib/useRealtime';
import { usersSDK } from '../lib/sdk';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

const TABLE_HEADERS = [
  { key: 'name', header: 'Name' },
  { key: 'email', header: 'Email' },
  { key: 'role', header: 'Role' },
  { key: 'portal', header: 'Portal' },
  { key: 'status', header: 'Status' },
];

const ADMIN_ROLES = ['platform_admin', 'org_admin'];

export default function UsersPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [rows, setRows] = useState<{ id: string; name: string; email: string; role: string; portal: string; status: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; subtitle: string; kind?: 'info' | 'success' | 'error' } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [exporting, setExporting] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((title: string, subtitle: string, kind: 'info' | 'success' | 'error' = 'info') => {
    setToast({ title, subtitle, kind });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await usersSDK.list() as any;
      const users = res.data ?? res.users ?? [];
      const mapped = users.map((u: any) => ({
        id: u.id,
        name: [u.first_name, u.last_name].filter(Boolean).join(' ') || u.email,
        email: u.email,
        role: u.role ?? 'user',
        portal: 'terminal',
        status: u.is_active ? 'active' : 'inactive',
      }));
      setRows(mapped);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, []);

  const searchUsers = useCallback(async (query: string) => {
    if (!query.trim()) {
      fetchUsers();
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await usersSDK.searchUsers(query);
      const mapped = (res.users ?? []).map((u) => ({
        id: u.id,
        name: [u.first_name, u.last_name].filter(Boolean).join(' ') || u.email,
        email: u.email,
        role: u.role ?? 'user',
        portal: u.portal ?? 'terminal',
        status: u.is_active ? 'active' : 'inactive',
      }));
      setRows(mapped);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setLoading(false);
    }
  }, [fetchUsers]);

  const handleSearchChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchQuery(value);

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    debounceRef.current = setTimeout(() => {
      searchUsers(value);
    }, 300);
  }, [searchUsers]);

  const handleExport = useCallback(async () => {
    setExporting(true);
    try {
      const res = await usersSDK.exportUsers();
      if (res.url) {
        window.open(res.url, '_blank');
        showToast('Export Complete', `${res.count} users exported as CSV.`, 'success');
      }
    } catch (err) {
      showToast('Export Failed', err instanceof Error ? err.message : 'Failed to export users', 'error');
    } finally {
      setExporting(false);
    }
  }, [showToast]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  // Realtime: user created / deactivated
  useRealtime('terminal:users', 'user_created', useCallback((payload: any) => {
    const newRow = {
      id: payload.id ?? `new-${Date.now()}`,
      name: [payload.first_name, payload.last_name].filter(Boolean).join(' ') || payload.email || 'New User',
      email: payload.email ?? '',
      role: payload.role ?? 'user',
      portal: 'terminal',
      status: 'active',
    };
    setRows((prev) => [newRow, ...prev]);
    showToast('User Created', `${newRow.name} has been added.`);
  }, [showToast]));

  useRealtime('terminal:users', 'user_deactivated', useCallback((payload: any) => {
    if (!payload.id) return;
    setRows((prev) =>
      prev.map((r) => r.id === payload.id ? { ...r, status: 'inactive' } : r)
    );
    showToast('User Deactivated', payload.email ?? 'A user has been deactivated.');
  }, [showToast]));

  if (!user) return null;

  const isAdmin = ADMIN_ROLES.includes(user.role);

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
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
        {toast && (
          <ToastNotification
            kind={toast.kind ?? 'info'}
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
          <BreadcrumbItem isCurrentPage>Users</BreadcrumbItem>
        </Breadcrumb>

        <div className="page-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
          <h2>Users</h2>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
            {isAdmin && (
              <Button
                kind="tertiary"
                size="md"
                renderIcon={DocumentExport}
                onClick={handleExport}
                disabled={exporting}
              >
                {exporting ? 'Exporting...' : 'Export CSV'}
              </Button>
            )}
            <Button kind="primary" size="md" onClick={() => navigate('/users/invite')}>
              Invite User
            </Button>
          </div>
        </div>

        <div style={{ marginBottom: '1rem', maxWidth: '400px' }}>
          <TextInput
            id="user-search"
            labelText=""
            hideLabel
            placeholder="Search users by name or email..."
            value={searchQuery}
            onChange={handleSearchChange}
            size="md"
          />
        </div>

        {loading && <InlineLoading description="Loading users..." />}
        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            lowContrast
            style={{ marginBottom: '1rem' }}
          />
        )}

        {!loading && !error && <DataTable rows={rows} headers={TABLE_HEADERS}>
          {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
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
                {rows.map((row) => (
                  <TableRow
                    {...getRowProps({ row })}
                    key={row.id}
                    onClick={() => navigate(`/users/${row.id}`)}
                    style={{ cursor: 'pointer' }}
                  >
                    {row.cells.map((cell) => {
                      let content: React.ReactNode = cell.value;

                      if (cell.info.header === 'role') {
                        content = <span className="role-badge">{cell.value}</span>;
                      } else if (cell.info.header === 'status') {
                        content = (
                          <Tag
                            size="sm"
                            type={cell.value === 'active' ? 'green' : 'gray'}
                          >
                            {cell.value}
                          </Tag>
                        );
                      }

                      return <TableCell key={cell.id}>{content}</TableCell>;
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </DataTable>}

        <div style={{ marginTop: '1.5rem' }}>
          <Link to="/dashboard" style={{ color: '#0f62fe', fontSize: '0.875rem' }}>
            Back to Dashboard
          </Link>
        </div>
      </div>
    </Theme>
  );
}
