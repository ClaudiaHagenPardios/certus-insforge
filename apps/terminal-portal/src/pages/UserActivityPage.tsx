import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Breadcrumb,
  BreadcrumbItem,
  Tile,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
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
  Modal,
} from '@carbon/react';
import { Logout } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { usersSDK } from '../lib/sdk';
import type { ActivityEvent, LoginHistoryEntry, SessionRecord } from '../sdk/index';

/* ------------------------------------------------------------------ */
/*  Table headers                                                      */
/* ------------------------------------------------------------------ */

const LOGIN_HEADERS = [
  { key: 'time', header: 'Time' },
  { key: 'ip', header: 'IP Address' },
  { key: 'portal', header: 'Portal' },
  { key: 'status', header: 'Status' },
  { key: 'userAgent', header: 'User Agent' },
];

const SESSION_HEADERS = [
  { key: 'sessionId', header: 'Session ID' },
  { key: 'ip', header: 'IP' },
  { key: 'userAgent', header: 'User Agent' },
  { key: 'created', header: 'Created' },
  { key: 'lastActive', header: 'Last Active' },
  { key: 'actions', header: 'Actions' },
];

const ACTION_HEADERS = [
  { key: 'time', header: 'Time' },
  { key: 'eventType', header: 'Event' },
  { key: 'category', header: 'Category' },
  { key: 'severity', header: 'Severity' },
  { key: 'detail', header: 'Detail' },
];

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function UserActivityPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user: currentUser, signOut } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; subtitle: string; kind: 'success' | 'error' } | null>(null);

  const [actions, setActions] = useState<ActivityEvent[]>([]);
  const [loginHistory, setLoginHistory] = useState<LoginHistoryEntry[]>([]);
  const [sessions, setSessions] = useState<SessionRecord[]>([]);

  // Terminate modal
  const [terminateTarget, setTerminateTarget] = useState<string | null>(null);
  const [terminating, setTerminating] = useState(false);

  const showToast = useCallback((title: string, subtitle: string, kind: 'success' | 'error') => {
    setToast({ title, subtitle, kind });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const fetchData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [activityRes, sessionsRes] = await Promise.all([
        usersSDK.getUserActivity(id, 50),
        usersSDK.listSessions(id),
      ]);
      setActions(activityRes.actions ?? []);
      setLoginHistory(activityRes.loginHistory ?? []);
      setSessions(sessionsRes.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load activity');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  if (!currentUser) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const handleTerminate = async () => {
    if (!terminateTarget) return;
    setTerminating(true);
    try {
      await usersSDK.terminateSession(terminateTarget);
      showToast('Session Terminated', 'The session has been force-terminated.', 'success');
      setTerminateTarget(null);
      fetchData();
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Failed to terminate session', 'error');
    } finally {
      setTerminating(false);
    }
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const truncate = (s: string | null, max: number) =>
    s && s.length > max ? s.slice(0, max) + '...' : s || '';

  // Map data to table rows
  const loginRows = loginHistory.map((entry, i) => ({
    id: `login-${i}`,
    time: formatDate(entry.created_at),
    ip: entry.ip || 'N/A',
    portal: entry.portal || 'N/A',
    status: entry.is_blacklisted ? 'terminated' : entry.is_active ? 'active' : 'ended',
    userAgent: truncate(entry.user_agent, 60),
  }));

  const sessionRows = sessions.map((s) => ({
    id: s.session_id,
    sessionId: s.session_id.slice(0, 12) + '...',
    ip: s.ip || 'N/A',
    userAgent: truncate(s.user_agent, 50),
    created: formatDate(s.created_at),
    lastActive: s.last_active_at ? formatDate(s.last_active_at) : 'N/A',
    actions: s.session_id,
  }));

  const actionRows = actions.map((a, i) => {
    let detail = '';
    try {
      const meta = typeof a.metadata === 'string' ? JSON.parse(a.metadata) : a.metadata;
      detail = Object.entries(meta || {})
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ');
    } catch {
      detail = String(a.metadata || '');
    }
    return {
      id: `action-${i}`,
      time: formatDate(a.created_at),
      eventType: a.event_type,
      category: a.event_category,
      severity: a.severity,
      detail: truncate(detail, 80),
    };
  });

  const SEVERITY_TAG: Record<string, 'green' | 'blue' | 'red' | 'gray'> = {
    INFO: 'blue',
    MEDIUM: 'gray',
    HIGH: 'red',
    LEGAL: 'red',
  };

  return (
    <Theme theme="white">
      <Header aria-label="Certus Terminal">
        <HeaderName href="/dashboard" prefix="Certus">
          Terminal
        </HeaderName>
        <HeaderGlobalBar>
          <span className="shell-header-user">
            <Tag size="sm" type="gray">{currentUser.role}</Tag>
            {currentUser.email}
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
          <BreadcrumbItem>
            <Link to={`/users/${id}`}>User</Link>
          </BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Activity</BreadcrumbItem>
        </Breadcrumb>

        <h2>User Activity</h2>

        {loading && <InlineLoading description="Loading activity..." />}
        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            lowContrast
            style={{ marginTop: '1rem', marginBottom: '1rem' }}
          />
        )}

        {!loading && !error && (
          <Tabs>
            <TabList aria-label="Activity tabs" style={{ marginTop: '1rem' }}>
              <Tab>Login History ({loginRows.length})</Tab>
              <Tab>Active Sessions ({sessionRows.length})</Tab>
              <Tab>Recent Actions ({actionRows.length})</Tab>
            </TabList>
            <TabPanels>
              {/* Login History */}
              <TabPanel>
                <DataTable rows={loginRows} headers={LOGIN_HEADERS}>
                  {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                    <Table {...getTableProps()}>
                      <TableHead>
                        <TableRow>
                          {headers.map((h) => (
                            <TableHeader {...getHeaderProps({ header: h })} key={h.key}>
                              {h.header}
                            </TableHeader>
                          ))}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {rows.map((row) => (
                          <TableRow {...getRowProps({ row })} key={row.id}>
                            {row.cells.map((cell) => {
                              let content: React.ReactNode = cell.value;
                              if (cell.info.header === 'status') {
                                const type = cell.value === 'active' ? 'green' : cell.value === 'terminated' ? 'red' : 'gray';
                                content = <Tag size="sm" type={type}>{cell.value}</Tag>;
                              }
                              return <TableCell key={cell.id}>{content}</TableCell>;
                            })}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </DataTable>
              </TabPanel>

              {/* Active Sessions */}
              <TabPanel>
                <DataTable rows={sessionRows} headers={SESSION_HEADERS}>
                  {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                    <Table {...getTableProps()}>
                      <TableHead>
                        <TableRow>
                          {headers.map((h) => (
                            <TableHeader {...getHeaderProps({ header: h })} key={h.key}>
                              {h.header}
                            </TableHeader>
                          ))}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {rows.map((row) => {
                          const rawSessionId = sessions.find((s) => s.session_id === row.id)?.session_id;
                          return (
                            <TableRow {...getRowProps({ row })} key={row.id}>
                              {row.cells.map((cell) => {
                                let content: React.ReactNode = cell.value;
                                if (cell.info.header === 'actions' && rawSessionId) {
                                  content = (
                                    <Button
                                      kind="danger--ghost"
                                      size="sm"
                                      onClick={() => setTerminateTarget(rawSessionId)}
                                    >
                                      Terminate
                                    </Button>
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
              </TabPanel>

              {/* Recent Actions */}
              <TabPanel>
                <DataTable rows={actionRows} headers={ACTION_HEADERS}>
                  {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                    <Table {...getTableProps()}>
                      <TableHead>
                        <TableRow>
                          {headers.map((h) => (
                            <TableHeader {...getHeaderProps({ header: h })} key={h.key}>
                              {h.header}
                            </TableHeader>
                          ))}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {rows.map((row) => (
                          <TableRow {...getRowProps({ row })} key={row.id}>
                            {row.cells.map((cell) => {
                              let content: React.ReactNode = cell.value;
                              if (cell.info.header === 'severity') {
                                const type = SEVERITY_TAG[cell.value] || 'gray';
                                content = <Tag size="sm" type={type}>{cell.value}</Tag>;
                              }
                              return <TableCell key={cell.id}>{content}</TableCell>;
                            })}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </DataTable>
              </TabPanel>
            </TabPanels>
          </Tabs>
        )}

        {/* Terminate confirmation modal */}
        <Modal
          open={!!terminateTarget}
          modalHeading="Terminate Session"
          primaryButtonText={terminating ? 'Terminating...' : 'Terminate'}
          secondaryButtonText="Cancel"
          onRequestSubmit={handleTerminate}
          onRequestClose={() => setTerminateTarget(null)}
          danger
          primaryButtonDisabled={terminating}
        >
          <p>
            Are you sure you want to force-terminate this session? The user will be logged out
            immediately and their JWT will be blacklisted.
          </p>
        </Modal>

        <div style={{ marginTop: '1.5rem' }}>
          <Link to={`/users/${id}`} style={{ color: '#0f62fe', fontSize: '0.875rem' }}>
            Back to User Detail
          </Link>
        </div>
      </div>
    </Theme>
  );
}
