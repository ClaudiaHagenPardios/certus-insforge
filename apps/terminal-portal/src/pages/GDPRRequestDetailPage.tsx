import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  Breadcrumb, BreadcrumbItem,
  Button, Tag, Tile, Grid, Column,
  InlineLoading, InlineNotification,
  TextArea, StructuredListWrapper, StructuredListHead, StructuredListRow,
  StructuredListCell, StructuredListBody,
  Modal, TextInput,
} from '@carbon/react';
import {
  Logout, Renew, DocumentExport, TrashCan, Time, Checkmark, Copy,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { gdprSDK } from '../lib/sdk';
import type { GDPRRequest, GDPRAuditEvent } from '../sdk/index';

const STATUS_TAG: Record<string, 'green' | 'red' | 'blue' | 'cyan' | 'gray' | 'magenta' | 'warm-gray' | 'purple' | 'high-contrast'> = {
  pending: 'gray', in_progress: 'blue', collecting: 'cyan', generating: 'cyan',
  ready: 'green', delivered: 'green', completed: 'green', rejected: 'warm-gray', extended: 'magenta',
};

const TYPE_LABEL: Record<string, string> = {
  subject_access: 'Subject Access Request', data_export: 'Data Export', erasure: 'Right to Erasure',
  rectification: 'Rectification', restriction: 'Restriction', portability: 'Data Portability', objection: 'Objection',
};

function formatDateTime(iso: string | null): string {
  if (!iso) return '-';
  try { return new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  catch { return iso; }
}

function isOverdue(req: GDPRRequest): boolean {
  if (['completed', 'rejected'].includes(req.status)) return false;
  const deadline = req.extended_deadline_at || req.deadline_at;
  return new Date(deadline) < new Date();
}

function formatBytes(bytes: number | null): string {
  if (!bytes) return '-';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

export default function GDPRRequestDetailPage() {
  const { requestId } = useParams<{ requestId: string }>();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [request, setRequest] = useState<GDPRRequest | null>(null);
  const [auditTrail, setAuditTrail] = useState<GDPRAuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [notes, setNotes] = useState('');
  const [notesChanged, setNotesChanged] = useState(false);

  // Extension modal
  const [extendOpen, setExtendOpen] = useState(false);
  const [extendReason, setExtendReason] = useState('');
  const [extendLoading, setExtendLoading] = useState(false);

  const load = useCallback(async () => {
    if (!requestId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await gdprSDK.getRequest(requestId);
      setRequest(res.request);
      setAuditTrail(res.auditTrail);
      setNotes(res.request.internal_notes || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load request');
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => { load(); }, [load]);

  if (!user) return null;
  const handleSignOut = async () => { await signOut(); navigate('/'); };

  const handleProcessExport = async () => {
    if (!requestId) return;
    setActionLoading(true);
    try {
      await gdprSDK.processExport(requestId);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handleProcessErasure = async () => {
    if (!requestId) return;
    setActionLoading(true);
    try {
      await gdprSDK.processErasure(requestId);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erasure failed');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!requestId) return;
    try {
      await gdprSDK.updateRequest(requestId, { internalNotes: notes });
      setNotesChanged(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save notes');
    }
  };

  const handleExtend = async () => {
    if (!requestId || !extendReason) return;
    setExtendLoading(true);
    try {
      await gdprSDK.updateRequest(requestId, { extensionReason: extendReason });
      setExtendOpen(false);
      setExtendReason('');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extend deadline');
    } finally {
      setExtendLoading(false);
    }
  };

  const overdue = request ? isOverdue(request) : false;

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
          <BreadcrumbItem><Link to="/admin/gdpr">GDPR Compliance</Link></BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Request Detail</BreadcrumbItem>
        </Breadcrumb>

        {error && (
          <InlineNotification kind="error" title="Error" subtitle={error} lowContrast
            onCloseButtonClick={() => setError(null)} style={{ marginBottom: '1rem' }} />
        )}

        {loading ? (
          <InlineLoading description="Loading request..." />
        ) : request ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <div>
                <h2 style={{ margin: 0 }}>{TYPE_LABEL[request.request_type] || request.request_type}</h2>
                <p style={{ color: '#525252', margin: '0.25rem 0' }}>{request.id}</p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <Tag type={overdue ? 'red' : (STATUS_TAG[request.status] || 'gray')} size="md">
                  {overdue ? 'OVERDUE' : request.status.toUpperCase()}
                </Tag>
                <Button kind="ghost" size="sm" renderIcon={Renew} onClick={load}>Refresh</Button>
              </div>
            </div>

            {overdue && (
              <InlineNotification kind="error" title="Overdue"
                subtitle={`This request has passed its deadline (${formatDateTime(request.deadline_at)}). Immediate action required.`}
                lowContrast style={{ marginBottom: '1rem' }} />
            )}

            <Grid narrow>
              <Column lg={8} md={4} sm={4}>
                {/* Request Details */}
                <Tile style={{ marginBottom: '1rem' }}>
                  <h4 style={{ marginBottom: '1rem' }}>Request Details</h4>
                  <StructuredListWrapper isCondensed>
                    <StructuredListBody>
                      <StructuredListRow><StructuredListCell>Requester Email</StructuredListCell><StructuredListCell>{request.requester_email}</StructuredListCell></StructuredListRow>
                      <StructuredListRow><StructuredListCell>Requester Name</StructuredListCell><StructuredListCell>{request.requester_name || '-'}</StructuredListCell></StructuredListRow>
                      <StructuredListRow><StructuredListCell>User ID</StructuredListCell><StructuredListCell>{request.requester_user_id || '-'}</StructuredListCell></StructuredListRow>
                      <StructuredListRow><StructuredListCell>Company ID</StructuredListCell><StructuredListCell>{request.requester_company_id || '-'}</StructuredListCell></StructuredListRow>
                      <StructuredListRow><StructuredListCell>Scope</StructuredListCell><StructuredListCell>{request.scope}</StructuredListCell></StructuredListRow>
                      <StructuredListRow><StructuredListCell>Jurisdiction</StructuredListCell><StructuredListCell>{request.jurisdiction}</StructuredListCell></StructuredListRow>
                      <StructuredListRow><StructuredListCell>Legal Basis</StructuredListCell><StructuredListCell>{request.legal_basis}</StructuredListCell></StructuredListRow>
                      <StructuredListRow><StructuredListCell>Priority</StructuredListCell><StructuredListCell><Tag size="sm" type={request.priority === 'urgent' ? 'red' : 'gray'}>{request.priority}</Tag></StructuredListCell></StructuredListRow>
                      <StructuredListRow><StructuredListCell>Created</StructuredListCell><StructuredListCell>{formatDateTime(request.created_at)}</StructuredListCell></StructuredListRow>
                      <StructuredListRow><StructuredListCell>Deadline</StructuredListCell><StructuredListCell style={overdue ? { color: '#da1e28', fontWeight: 600 } : {}}>{formatDateTime(request.deadline_at)}</StructuredListCell></StructuredListRow>
                      {request.extended_deadline_at && (
                        <StructuredListRow><StructuredListCell>Extended Deadline</StructuredListCell><StructuredListCell>{formatDateTime(request.extended_deadline_at)}</StructuredListCell></StructuredListRow>
                      )}
                      {request.extension_reason && (
                        <StructuredListRow><StructuredListCell>Extension Reason</StructuredListCell><StructuredListCell>{request.extension_reason}</StructuredListCell></StructuredListRow>
                      )}
                      <StructuredListRow><StructuredListCell>Assigned To</StructuredListCell><StructuredListCell>{request.assigned_to || 'Unassigned'}</StructuredListCell></StructuredListRow>
                      <StructuredListRow><StructuredListCell>Processed By</StructuredListCell><StructuredListCell>{request.processed_by || '-'}</StructuredListCell></StructuredListRow>
                      <StructuredListRow><StructuredListCell>Processed At</StructuredListCell><StructuredListCell>{formatDateTime(request.processed_at)}</StructuredListCell></StructuredListRow>
                    </StructuredListBody>
                  </StructuredListWrapper>
                </Tile>

                {/* Export Details (if applicable) */}
                {request.export_file_key && (
                  <Tile style={{ marginBottom: '1rem' }}>
                    <h4 style={{ marginBottom: '1rem' }}>Export Details</h4>
                    <StructuredListWrapper isCondensed>
                      <StructuredListBody>
                        <StructuredListRow><StructuredListCell>File Key</StructuredListCell><StructuredListCell>{request.export_file_key}</StructuredListCell></StructuredListRow>
                        <StructuredListRow><StructuredListCell>File Hash (SHA-256)</StructuredListCell><StructuredListCell style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{request.export_file_hash || '-'}</StructuredListCell></StructuredListRow>
                        <StructuredListRow><StructuredListCell>File Size</StructuredListCell><StructuredListCell>{formatBytes(request.export_size_bytes)}</StructuredListCell></StructuredListRow>
                        <StructuredListRow><StructuredListCell>Format</StructuredListCell><StructuredListCell>{request.export_format}</StructuredListCell></StructuredListRow>
                      </StructuredListBody>
                    </StructuredListWrapper>
                    {request.export_file_url && (
                      <Button kind="tertiary" size="sm" renderIcon={DocumentExport}
                        onClick={() => window.open(request.export_file_url!, '_blank')}
                        style={{ marginTop: '0.5rem' }}>
                        Download Export
                      </Button>
                    )}
                  </Tile>
                )}

                {/* Erasure Details (if applicable) */}
                {request.request_type === 'erasure' && request.erasure_completed_at && (
                  <Tile style={{ marginBottom: '1rem' }}>
                    <h4 style={{ marginBottom: '1rem' }}>Erasure Details</h4>
                    <StructuredListWrapper isCondensed>
                      <StructuredListBody>
                        <StructuredListRow><StructuredListCell>Completed At</StructuredListCell><StructuredListCell>{formatDateTime(request.erasure_completed_at)}</StructuredListCell></StructuredListRow>
                        <StructuredListRow><StructuredListCell>Records Anonymized</StructuredListCell><StructuredListCell>{request.erasure_records_anonymized}</StructuredListCell></StructuredListRow>
                        <StructuredListRow><StructuredListCell>Tables Processed</StructuredListCell><StructuredListCell>{Array.isArray(request.erasure_tables_processed) ? request.erasure_tables_processed.join(', ') : '-'}</StructuredListCell></StructuredListRow>
                      </StructuredListBody>
                    </StructuredListWrapper>
                  </Tile>
                )}

                {/* Internal Notes */}
                <Tile style={{ marginBottom: '1rem' }}>
                  <h4 style={{ marginBottom: '0.5rem' }}>Internal Notes</h4>
                  <TextArea id="internal-notes" labelText="" value={notes}
                    onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => { setNotes(e.target.value); setNotesChanged(true); }}
                    rows={4} />
                  {notesChanged && (
                    <Button kind="primary" size="sm" onClick={handleSaveNotes} style={{ marginTop: '0.5rem' }}>
                      Save Notes
                    </Button>
                  )}
                </Tile>
              </Column>

              <Column lg={8} md={4} sm={4}>
                {/* Actions */}
                <Tile style={{ marginBottom: '1rem' }}>
                  <h4 style={{ marginBottom: '1rem' }}>Actions</h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {['pending', 'in_progress', 'extended'].includes(request.status) && request.request_type !== 'erasure' && (
                      <Button kind="primary" renderIcon={DocumentExport} onClick={handleProcessExport}
                        disabled={actionLoading}>
                        {actionLoading ? 'Processing...' : 'Process Data Export'}
                      </Button>
                    )}
                    {request.request_type === 'erasure' && ['pending', 'in_progress', 'extended'].includes(request.status) && (
                      <Button kind="danger" renderIcon={TrashCan} onClick={handleProcessErasure}
                        disabled={actionLoading}>
                        {actionLoading ? 'Processing...' : 'Process Erasure'}
                      </Button>
                    )}
                    {!['completed', 'rejected'].includes(request.status) && (
                      <Button kind="tertiary" renderIcon={Time} onClick={() => setExtendOpen(true)}>
                        Extend Deadline
                      </Button>
                    )}
                    {request.status === 'ready' && (
                      <Button kind="tertiary" renderIcon={Checkmark}
                        onClick={async () => { await gdprSDK.updateRequest(requestId!, { status: 'completed' }); load(); }}>
                        Mark as Completed
                      </Button>
                    )}
                  </div>
                </Tile>

                {/* Audit Trail */}
                <Tile>
                  <h4 style={{ marginBottom: '1rem' }}>Audit Trail</h4>
                  {auditTrail.length === 0 ? (
                    <p style={{ color: '#525252' }}>No audit events recorded yet.</p>
                  ) : (
                    <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                      {auditTrail.map(event => (
                        <div key={event.id} style={{ borderBottom: '1px solid #e0e0e0', padding: '0.5rem 0' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <Tag size="sm" type={event.severity === 'legal' ? 'red' : event.severity === 'high' ? 'magenta' : 'gray'}>
                              {event.severity}
                            </Tag>
                            <span style={{ fontSize: '0.75rem', color: '#525252' }}>{formatDateTime(event.created_at)}</span>
                          </div>
                          <p style={{ fontWeight: 500, margin: '0.25rem 0' }}>{event.event_type}</p>
                          <p style={{ fontSize: '0.75rem', color: '#525252' }}>Actor: {event.actor_id}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </Tile>
              </Column>
            </Grid>

            {/* Extend Modal */}
            <Modal
              open={extendOpen}
              onRequestClose={() => setExtendOpen(false)}
              onRequestSubmit={handleExtend}
              primaryButtonText={extendLoading ? 'Extending...' : 'Extend Deadline'}
              secondaryButtonText="Cancel"
              primaryButtonDisabled={extendLoading || !extendReason}
              modalHeading="Extend GDPR Deadline"
              size="sm"
            >
              <p style={{ marginBottom: '1rem' }}>
                Extending the deadline requires a valid reason per GDPR Article 12(3).
                The new deadline will be calculated from the configured extension period.
              </p>
              <TextInput id="extend-reason" labelText="Extension Reason" required value={extendReason}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setExtendReason(e.target.value)} />
            </Modal>
          </>
        ) : (
          <InlineNotification kind="error" title="Not Found" subtitle="GDPR request not found." lowContrast />
        )}
      </div>
    </Theme>
  );
}
