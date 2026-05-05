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
  InlineLoading,
  ToastNotification,
  Breadcrumb,
  BreadcrumbItem,
  Grid,
  Column,
  Select,
  SelectItem,
  Pagination,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Renew,
  Activity,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { permissionsSDK } from '../lib/sdk';
import type { PermissionAuditEntry } from '../sdk/index';

const ACTION_TAG_KIND: Record<string, 'green' | 'blue' | 'red' | 'magenta' | 'gray' | 'cyan' | 'purple'> = {
  role_created: 'green',
  role_updated: 'blue',
  role_deleted: 'red',
  permission_granted: 'cyan',
  permission_revoked: 'magenta',
  role_assigned: 'purple',
  role_unassigned: 'gray',
};

const ACTION_LABELS: Record<string, string> = {
  role_created: 'Role Created',
  role_updated: 'Role Updated',
  role_deleted: 'Role Deleted',
  permission_granted: 'Permission Granted',
  permission_revoked: 'Permission Revoked',
  role_assigned: 'Role Assigned',
  role_unassigned: 'Role Unassigned',
};

export default function PermissionAuditPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState<PermissionAuditEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('');
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string; subtitle: string } | null>(null);

  const showToast = useCallback((kind: 'success' | 'error', title: string, subtitle: string) => {
    setToast({ kind, title, subtitle });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const loadAudit = useCallback(async () => {
    try {
      setLoading(true);
      const offset = (page - 1) * pageSize;
      const res = await permissionsSDK.getPermissionAudit({
        action: actionFilter || undefined,
        limit: pageSize,
        offset,
      });
      setEntries(res.entries);
      setTotal(res.total);
    } catch (err) {
      showToast('error', 'Load Error', err instanceof Error ? err.message : 'Failed to load audit log');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, actionFilter, showToast]);

  useEffect(() => { loadAudit(); }, [loadAudit]);

  const filteredEntries = entries.filter(e => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      (e.target_role || '').toLowerCase().includes(s) ||
      (e.permission_key || '').toLowerCase().includes(s) ||
      (e.changed_by || '').toLowerCase().includes(s) ||
      (e.action || '').toLowerCase().includes(s)
    );
  });

  const formatTime = (ts: string) => {
    try {
      return new Date(ts).toLocaleString('en-GB', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
      });
    } catch {
      return ts;
    }
  };

  const headers = [
    { key: 'changed_at', header: 'Time' },
    { key: 'action', header: 'Action' },
    { key: 'target_role', header: 'Role' },
    { key: 'permission_key', header: 'Permission' },
    { key: 'before_after', header: 'Before / After' },
    { key: 'changed_by', header: 'Changed By' },
    { key: 'reason', header: 'Reason' },
  ];

  const rows = filteredEntries.map(e => ({
    id: e.id,
    changed_at: e.changed_at,
    action: e.action,
    target_role: e.target_role || '-',
    permission_key: e.permission_key || '-',
    before_after: e,
    changed_by: e.changed_by,
    reason: e.reason || '-',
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
                <BreadcrumbItem onClick={() => navigate('/admin/roles')} style={{ cursor: 'pointer' }}>
                  Roles
                </BreadcrumbItem>
                <BreadcrumbItem isCurrentPage>Permission Audit</BreadcrumbItem>
              </Breadcrumb>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 style={{ color: '#f4f4f4', margin: 0 }}>
                <Activity size={24} style={{ marginRight: 8, verticalAlign: 'middle' }} />
                Permission Audit Log
              </h2>
              <Button kind="ghost" size="sm" renderIcon={Renew} onClick={loadAudit}>
                Refresh
              </Button>
            </div>

            {loading ? (
              <InlineLoading description="Loading audit log..." />
            ) : (
              <>
                <DataTable rows={rows} headers={headers}>
                  {({ rows: tableRows, headers: tableHeaders, getTableProps, getHeaderProps, getRowProps }) => (
                    <TableContainer>
                      <TableToolbar>
                        <TableToolbarContent>
                          <TableToolbarSearch
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
                            placeholder="Search audit entries..."
                          />
                          <Select
                            id="action-filter"
                            labelText=""
                            size="sm"
                            value={actionFilter}
                            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                              setActionFilter(e.target.value);
                              setPage(1);
                            }}
                            style={{ minWidth: 180 }}
                          >
                            <SelectItem value="" text="All Actions" />
                            <SelectItem value="role_created" text="Role Created" />
                            <SelectItem value="role_updated" text="Role Updated" />
                            <SelectItem value="role_deleted" text="Role Deleted" />
                            <SelectItem value="permission_granted" text="Permission Granted" />
                            <SelectItem value="permission_revoked" text="Permission Revoked" />
                            <SelectItem value="role_assigned" text="Role Assigned" />
                            <SelectItem value="role_unassigned" text="Role Unassigned" />
                          </Select>
                        </TableToolbarContent>
                      </TableToolbar>
                      <Table {...getTableProps()}>
                        <TableHead>
                          <TableRow>
                            {tableHeaders.map(h => (
                              <TableHeader key={h.key} {...getHeaderProps({ header: h })}>
                                {h.header}
                              </TableHeader>
                            ))}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {tableRows.map(row => {
                            const entry = filteredEntries.find(e => e.id === row.id);
                            return (
                              <TableRow key={row.id} {...getRowProps({ row })}>
                                {row.cells.map(cell => {
                                  if (cell.info.header === 'changed_at') {
                                    return (
                                      <TableCell key={cell.id}>
                                        <span style={{ fontSize: '0.8125rem', whiteSpace: 'nowrap' }}>
                                          {formatTime(cell.value)}
                                        </span>
                                      </TableCell>
                                    );
                                  }
                                  if (cell.info.header === 'action') {
                                    return (
                                      <TableCell key={cell.id}>
                                        <Tag type={ACTION_TAG_KIND[cell.value] || 'gray'} size="sm">
                                          {ACTION_LABELS[cell.value] || cell.value}
                                        </Tag>
                                      </TableCell>
                                    );
                                  }
                                  if (cell.info.header === 'before_after' && entry) {
                                    if (entry.before_value === null && entry.after_value === null) {
                                      return <TableCell key={cell.id}>-</TableCell>;
                                    }
                                    return (
                                      <TableCell key={cell.id}>
                                        <span style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
                                          <Tag type={entry.before_value ? 'green' : 'red'} size="sm">
                                            {entry.before_value === null ? '-' : entry.before_value ? 'granted' : 'denied'}
                                          </Tag>
                                          <span style={{ color: '#a8a8a8' }}>&#8594;</span>
                                          <Tag type={entry.after_value ? 'green' : 'red'} size="sm">
                                            {entry.after_value === null ? '-' : entry.after_value ? 'granted' : 'denied'}
                                          </Tag>
                                        </span>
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
                <Pagination
                  totalItems={total}
                  page={page}
                  pageSize={pageSize}
                  pageSizes={[10, 25, 50, 100]}
                  onChange={({ page: newPage, pageSize: newSize }: { page: number; pageSize: number }) => {
                    setPage(newPage);
                    setPageSize(newSize);
                  }}
                />
              </>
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
