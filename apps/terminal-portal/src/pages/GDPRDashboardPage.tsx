import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  Breadcrumb, BreadcrumbItem,
  DataTable, Table, TableHead, TableRow, TableHeader, TableBody, TableCell,
  TableToolbar, TableToolbarContent, TableToolbarSearch, TableContainer,
  Button, Tag, Tile, Grid, Column,
  InlineLoading, InlineNotification, Dropdown,
  Modal, TextInput, TextArea, Select, SelectItem,
} from '@carbon/react';
import {
  Logout, Add, Renew, DocumentExport, TrashCan, View,
  Settings, WarningAlt, Checkmark, Time, Security,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { gdprSDK } from '../lib/sdk';
import type { GDPRRequest, GDPRRequestStats } from '../sdk/index';

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const STATUS_TAG: Record<string, 'green' | 'red' | 'blue' | 'cyan' | 'gray' | 'magenta' | 'warm-gray' | 'purple' | 'high-contrast'> = {
  pending: 'gray',
  in_progress: 'blue',
  collecting: 'cyan',
  generating: 'cyan',
  ready: 'green',
  delivered: 'green',
  completed: 'green',
  rejected: 'warm-gray',
  extended: 'magenta',
};

const TYPE_TAG: Record<string, 'blue' | 'cyan' | 'green' | 'magenta' | 'purple' | 'red' | 'teal' | 'warm-gray' | 'gray'> = {
  subject_access: 'blue',
  data_export: 'cyan',
  erasure: 'red',
  rectification: 'magenta',
  restriction: 'purple',
  portability: 'teal',
  objection: 'warm-gray',
};

const TYPE_LABEL: Record<string, string> = {
  subject_access: 'SAR',
  data_export: 'Export',
  erasure: 'Erasure',
  rectification: 'Rectification',
  restriction: 'Restriction',
  portability: 'Portability',
  objection: 'Objection',
};

const PRIORITY_TAG: Record<string, 'gray' | 'red' | 'magenta'> = {
  normal: 'gray',
  urgent: 'red',
  legal_order: 'magenta',
};

const TABLE_HEADERS = [
  { key: 'id', header: 'Request ID' },
  { key: 'request_type', header: 'Type' },
  { key: 'requester_email', header: 'Requester' },
  { key: 'scope', header: 'Scope' },
  { key: 'jurisdiction', header: 'Jurisdiction' },
  { key: 'status', header: 'Status' },
  { key: 'priority', header: 'Priority' },
  { key: 'deadline_at', header: 'Deadline' },
  { key: 'assigned_to', header: 'Assigned To' },
  { key: 'actions', header: '' },
];

function formatDate(iso: string | null): string {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch { return iso; }
}

function isOverdue(req: GDPRRequest): boolean {
  if (['completed', 'rejected'].includes(req.status)) return false;
  const deadline = req.extended_deadline_at || req.deadline_at;
  return new Date(deadline) < new Date();
}

function truncate(str: string, max = 30): string {
  if (!str) return '-';
  return str.length > max ? str.slice(0, max) + '...' : str;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function GDPRDashboardPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [requests, setRequests] = useState<GDPRRequest[]>([]);
  const [stats, setStats] = useState<GDPRRequestStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createLoading, setCreateLoading] = useState(false);
  const [formType, setFormType] = useState('subject_access');
  const [formEmail, setFormEmail] = useState('');
  const [formName, setFormName] = useState('');
  const [formScope, setFormScope] = useState('user');
  const [formJurisdiction, setFormJurisdiction] = useState('UK');
  const [formLegalBasis, setFormLegalBasis] = useState('GDPR Article 15 — Right of access');
  const [formPriority, setFormPriority] = useState('normal');
  const [formNotes, setFormNotes] = useState('');

  // Action states
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const filters: Record<string, unknown> = { limit: 200 };
      if (statusFilter) filters.status = statusFilter;
      if (typeFilter) filters.requestType = typeFilter;

      const res = await gdprSDK.listRequests(filters as Parameters<typeof gdprSDK.listRequests>[0]);
      setRequests(res.requests);
      setStats(res.stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load GDPR requests');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter]);

  useEffect(() => { load(); }, [load]);

  if (!user) return null;

  const handleSignOut = async () => { await signOut(); navigate('/'); };

  const handleCreate = async () => {
    if (!formEmail || !formLegalBasis) return;
    setCreateLoading(true);
    try {
      await gdprSDK.createRequest({
        requestType: formType,
        requesterEmail: formEmail,
        requesterName: formName || undefined,
        scope: formScope,
        jurisdiction: formJurisdiction,
        legalBasis: formLegalBasis,
        priority: formPriority,
        internalNotes: formNotes || undefined,
      });
      setCreateOpen(false);
      setFormEmail('');
      setFormName('');
      setFormNotes('');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create request');
    } finally {
      setCreateLoading(false);
    }
  };

  const handleProcessExport = async (requestId: string) => {
    setActionLoading(requestId);
    try {
      await gdprSDK.processExport(requestId);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setActionLoading(null);
    }
  };

  const handleProcessErasure = async (requestId: string) => {
    setActionLoading(requestId);
    try {
      await gdprSDK.processErasure(requestId);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erasure failed');
    } finally {
      setActionLoading(null);
    }
  };

  const filtered = requests.filter(r => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return r.id.toLowerCase().includes(term) ||
      r.requester_email.toLowerCase().includes(term) ||
      (r.requester_name || '').toLowerCase().includes(term);
  });

  const rows = filtered.map(r => ({ ...r, id: r.id }));

  return (
    <Theme theme="white">
      <Header aria-label="Certus Terminal">
        <HeaderName href="/dashboard" prefix="Certus">Terminal</HeaderName>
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
        <Breadcrumb noTrailingSlash style={{ marginBottom: '1rem' }}>
          <BreadcrumbItem><Link to="/dashboard">Dashboard</Link></BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>GDPR Compliance</BreadcrumbItem>
        </Breadcrumb>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h2 style={{ margin: 0 }}>GDPR Compliance</h2>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button kind="ghost" size="sm" renderIcon={Settings} onClick={() => navigate('/admin/gdpr/config')}>Config</Button>
            <Button kind="ghost" size="sm" renderIcon={Security} onClick={() => navigate('/admin/gdpr/consent')}>Consent Records</Button>
            <Button kind="primary" size="sm" renderIcon={Add} onClick={() => setCreateOpen(true)}>New Request</Button>
          </div>
        </div>

        {error && (
          <InlineNotification kind="error" title="Error" subtitle={error} lowContrast
            onCloseButtonClick={() => setError(null)} style={{ marginBottom: '1rem' }} />
        )}

        {/* Stats Row */}
        {stats && (
          <Grid narrow style={{ marginBottom: '1.5rem' }}>
            <Column lg={3} md={2} sm={4}>
              <Tile style={{ textAlign: 'center' }}>
                <p style={{ fontSize: '0.75rem', color: '#525252' }}>Pending</p>
                <p style={{ fontSize: '1.75rem', fontWeight: 600 }}>{stats.pending}</p>
              </Tile>
            </Column>
            <Column lg={3} md={2} sm={4}>
              <Tile style={{ textAlign: 'center' }}>
                <p style={{ fontSize: '0.75rem', color: '#525252' }}>In Progress</p>
                <p style={{ fontSize: '1.75rem', fontWeight: 600, color: '#0f62fe' }}>{stats.inProgress}</p>
              </Tile>
            </Column>
            <Column lg={3} md={2} sm={4}>
              <Tile style={{ textAlign: 'center' }}>
                <p style={{ fontSize: '0.75rem', color: '#525252' }}>Overdue</p>
                <p style={{ fontSize: '1.75rem', fontWeight: 600, color: stats.overdue > 0 ? '#da1e28' : '#198038' }}>
                  {stats.overdue}
                </p>
              </Tile>
            </Column>
            <Column lg={3} md={2} sm={4}>
              <Tile style={{ textAlign: 'center' }}>
                <p style={{ fontSize: '0.75rem', color: '#525252' }}>Ready</p>
                <p style={{ fontSize: '1.75rem', fontWeight: 600, color: '#198038' }}>{stats.ready}</p>
              </Tile>
            </Column>
          </Grid>
        )}

        {/* Filters */}
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
          <Dropdown
            id="status-filter"
            titleText=""
            label="All Statuses"
            size="sm"
            items={[
              { id: '', text: 'All Statuses' },
              { id: 'pending', text: 'Pending' },
              { id: 'in_progress', text: 'In Progress' },
              { id: 'collecting', text: 'Collecting' },
              { id: 'generating', text: 'Generating' },
              { id: 'ready', text: 'Ready' },
              { id: 'completed', text: 'Completed' },
              { id: 'rejected', text: 'Rejected' },
              { id: 'extended', text: 'Extended' },
            ]}
            itemToString={(item: { id: string; text: string } | null) => item?.text || ''}
            onChange={({ selectedItem }: { selectedItem: { id: string } | null }) => setStatusFilter(selectedItem?.id || '')}
          />
          <Dropdown
            id="type-filter"
            titleText=""
            label="All Types"
            size="sm"
            items={[
              { id: '', text: 'All Types' },
              { id: 'subject_access', text: 'SAR' },
              { id: 'data_export', text: 'Data Export' },
              { id: 'erasure', text: 'Erasure' },
              { id: 'rectification', text: 'Rectification' },
              { id: 'portability', text: 'Portability' },
              { id: 'objection', text: 'Objection' },
            ]}
            itemToString={(item: { id: string; text: string } | null) => item?.text || ''}
            onChange={({ selectedItem }: { selectedItem: { id: string } | null }) => setTypeFilter(selectedItem?.id || '')}
          />
          <Button kind="ghost" size="sm" renderIcon={Renew} onClick={load} disabled={loading}>Refresh</Button>
        </div>

        {/* DataTable */}
        {loading ? (
          <InlineLoading description="Loading GDPR requests..." />
        ) : (
          <DataTable rows={rows} headers={TABLE_HEADERS} isSortable>
            {({ rows: tableRows, headers, getHeaderProps, getRowProps, getTableProps, onInputChange }) => (
              <TableContainer>
                <TableToolbar>
                  <TableToolbarContent>
                    <TableToolbarSearch onChange={(e: React.ChangeEvent<HTMLInputElement>) => { onInputChange(e); setSearchTerm(e.target.value); }} />
                  </TableToolbarContent>
                </TableToolbar>
                <Table {...getTableProps()} size="lg">
                  <TableHead>
                    <TableRow>
                      {headers.map(header => (
                        <TableHeader key={header.key} {...getHeaderProps({ header })}>{header.header}</TableHeader>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {tableRows.map(row => {
                      const req = filtered.find(r => r.id === row.id);
                      const overdue = req ? isOverdue(req) : false;
                      return (
                        <TableRow key={row.id} {...getRowProps({ row })}
                          style={overdue ? { backgroundColor: '#fff1f1' } : undefined}>
                          {row.cells.map(cell => {
                            if (cell.info.header === 'request_type') {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag size="sm" type={TYPE_TAG[cell.value] || 'gray'}>
                                    {TYPE_LABEL[cell.value] || cell.value}
                                  </Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'status') {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag size="sm" type={overdue ? 'red' : (STATUS_TAG[cell.value] || 'gray')}>
                                    {overdue ? 'OVERDUE' : (cell.value || '-')}
                                  </Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'priority') {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag size="sm" type={PRIORITY_TAG[cell.value] || 'gray'}>{cell.value}</Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'deadline_at') {
                              return <TableCell key={cell.id}>{formatDate(cell.value)}</TableCell>;
                            }
                            if (cell.info.header === 'requester_email') {
                              return <TableCell key={cell.id}>{truncate(cell.value, 30)}</TableCell>;
                            }
                            if (cell.info.header === 'id') {
                              return <TableCell key={cell.id}>{truncate(cell.value, 20)}</TableCell>;
                            }
                            if (cell.info.header === 'actions') {
                              return (
                                <TableCell key={cell.id}>
                                  <div style={{ display: 'flex', gap: '0.25rem' }}>
                                    <Button kind="ghost" size="sm" renderIcon={View} hasIconOnly iconDescription="View"
                                      onClick={() => navigate(`/admin/gdpr/${row.id}`)} />
                                    {req && ['pending', 'in_progress', 'extended'].includes(req.status) && req.request_type !== 'erasure' && (
                                      <Button kind="ghost" size="sm" renderIcon={DocumentExport} hasIconOnly iconDescription="Process Export"
                                        disabled={actionLoading === row.id}
                                        onClick={() => handleProcessExport(row.id)} />
                                    )}
                                    {req && req.request_type === 'erasure' && ['pending', 'in_progress', 'extended'].includes(req.status) && (
                                      <Button kind="danger--ghost" size="sm" renderIcon={TrashCan} hasIconOnly iconDescription="Process Erasure"
                                        disabled={actionLoading === row.id}
                                        onClick={() => handleProcessErasure(row.id)} />
                                    )}
                                  </div>
                                </TableCell>
                              );
                            }
                            return <TableCell key={cell.id}>{cell.value || '-'}</TableCell>;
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

        {/* Create Request Modal */}
        <Modal
          open={createOpen}
          onRequestClose={() => setCreateOpen(false)}
          onRequestSubmit={handleCreate}
          primaryButtonText={createLoading ? 'Creating...' : 'Create Request'}
          secondaryButtonText="Cancel"
          primaryButtonDisabled={createLoading || !formEmail || !formLegalBasis}
          modalHeading="Create GDPR Request"
          size="md"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', paddingTop: '0.5rem' }}>
            <Select id="form-type" labelText="Request Type" value={formType}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormType(e.target.value)}>
              <SelectItem value="subject_access" text="Subject Access Request (SAR)" />
              <SelectItem value="data_export" text="Data Export" />
              <SelectItem value="erasure" text="Right to Erasure" />
              <SelectItem value="rectification" text="Rectification" />
              <SelectItem value="restriction" text="Restriction" />
              <SelectItem value="portability" text="Data Portability" />
              <SelectItem value="objection" text="Objection" />
            </Select>
            <TextInput id="form-email" labelText="Requester Email" required value={formEmail}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormEmail(e.target.value)} />
            <TextInput id="form-name" labelText="Requester Name (optional)" value={formName}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormName(e.target.value)} />
            <Select id="form-scope" labelText="Scope" value={formScope}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormScope(e.target.value)}>
              <SelectItem value="user" text="User" />
              <SelectItem value="company" text="Company" />
              <SelectItem value="tenant" text="Tenant" />
              <SelectItem value="case" text="Case" />
            </Select>
            <Select id="form-jurisdiction" labelText="Jurisdiction" value={formJurisdiction}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormJurisdiction(e.target.value)}>
              <SelectItem value="UK" text="United Kingdom" />
              <SelectItem value="DE" text="Germany (DSGVO)" />
              <SelectItem value="AU" text="Australia" />
              <SelectItem value="CA" text="Canada" />
              <SelectItem value="HK" text="Hong Kong" />
              <SelectItem value="EU" text="European Union" />
              <SelectItem value="US" text="United States" />
            </Select>
            <TextInput id="form-legal-basis" labelText="Legal Basis" required value={formLegalBasis}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormLegalBasis(e.target.value)} />
            <Select id="form-priority" labelText="Priority" value={formPriority}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormPriority(e.target.value)}>
              <SelectItem value="normal" text="Normal" />
              <SelectItem value="urgent" text="Urgent" />
              <SelectItem value="legal_order" text="Legal Order" />
            </Select>
            <TextArea id="form-notes" labelText="Internal Notes (optional)" value={formNotes}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormNotes(e.target.value)} rows={3} />
          </div>
        </Modal>
      </div>
    </Theme>
  );
}
