import { useState, useEffect } from 'react';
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
  TextInput,
  TextArea,
  Select,
  SelectItem,
  Dropdown,
  DatePicker,
  DatePickerInput,
  Checkbox,
  InlineNotification,
  ToastNotification,
  InlineLoading,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  Edit,
  View,
  DocumentPdf,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { documentFormSDK, documentSDK } from '../lib/sdk';
import type { DocAssignment, DocumentTemplate } from '../sdk/index';

const STATUS_KIND: Record<string, 'green' | 'red' | 'blue' | 'gray' | 'warm-gray' | 'cyan' | 'magenta'> = {
  pending: 'warm-gray',
  in_progress: 'blue',
  submitted: 'cyan',
  under_review: 'cyan',
  approved: 'green',
  rejected: 'red',
  completed: 'green',
};

export default function DocumentAssignmentsPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [assignments, setAssignments] = useState<DocAssignment[]>([]);
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string; subtitle: string } | null>(null);

  // Create modal state
  const [showCreate, setShowCreate] = useState(false);
  const [newTemplateId, setNewTemplateId] = useState('');
  const [newCaseId, setNewCaseId] = useState('');
  const [newRole, setNewRole] = useState('director');
  const [newUserId, setNewUserId] = useState('');
  const [newDeadline, setNewDeadline] = useState('');
  const [newNote, setNewNote] = useState('');
  const [newRequiresApproval, setNewRequiresApproval] = useState(true);
  const [creating, setCreating] = useState(false);

  // Review modal state
  const [reviewAssignment, setReviewAssignment] = useState<DocAssignment | null>(null);
  const [reviewData, setReviewData] = useState<Record<string, unknown> | null>(null);
  const [reviewAction, setReviewAction] = useState<'approve' | 'reject' | 'needs_revision'>('approve');
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [assignResult, tmplResult] = await Promise.all([
        documentFormSDK.listAssignments(),
        documentSDK.listTemplates(),
      ]);
      setAssignments(assignResult.assignments || []);
      setTemplates(tmplResult.templates || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    }
    setLoading(false);
  };

  const handleCreate = async () => {
    if (!newTemplateId) {
      setToast({ kind: 'error', title: 'Error', subtitle: 'Please select a template.' });
      return;
    }
    setCreating(true);
    try {
      const result = await documentFormSDK.createAssignment({
        templateId: newTemplateId,
        caseId: newCaseId || undefined,
        assignedToRole: newRole,
        assignedToUserId: newUserId || undefined,
        deadline: newDeadline || undefined,
        requiresApproval: newRequiresApproval,
        assignmentNote: newNote || undefined,
      });
      setToast({ kind: 'success', title: 'Assignment Created', subtitle: `Assigned "${result.templateName}" successfully.` });
      setShowCreate(false);
      setNewTemplateId('');
      setNewCaseId('');
      setNewNote('');
      setNewUserId('');
      setNewDeadline('');
      await loadData();
    } catch (err) {
      setToast({ kind: 'error', title: 'Create Failed', subtitle: err instanceof Error ? err.message : 'Failed to create' });
    }
    setCreating(false);
  };

  const handleOpenReview = async (assignment: DocAssignment) => {
    setReviewAssignment(assignment);
    setReviewLoading(true);
    setReviewAction('approve');
    setReviewNotes('');
    try {
      const data = await documentFormSDK.getSubmissionForReview(assignment.id);
      setReviewData(data as Record<string, unknown>);
    } catch {
      setReviewData(null);
    }
    setReviewLoading(false);
  };

  const handleReview = async () => {
    if (!reviewData || !reviewAssignment) return;
    const savedDraft = reviewData.savedDraft as Record<string, unknown> | null;
    const submissionId = savedDraft?.id as string;
    if (!submissionId) {
      setToast({ kind: 'error', title: 'Error', subtitle: 'No submission found to review.' });
      return;
    }
    setReviewing(true);
    try {
      await documentFormSDK.reviewSubmission(submissionId, reviewAction, reviewNotes || undefined);
      setToast({ kind: 'success', title: 'Review Complete', subtitle: `Submission ${reviewAction}.` });
      setReviewAssignment(null);
      setReviewData(null);
      await loadData();
    } catch (err) {
      setToast({ kind: 'error', title: 'Review Failed', subtitle: err instanceof Error ? err.message : 'Failed' });
    }
    setReviewing(false);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  const headers = [
    { key: 'templateName', header: 'Template' },
    { key: 'assigned_to_role', header: 'Role' },
    { key: 'status', header: 'Status' },
    { key: 'deadline', header: 'Deadline' },
    { key: 'assigned_at', header: 'Assigned' },
    { key: 'actions', header: '' },
  ];

  const rows = assignments.map((a) => ({
    id: a.id,
    templateName: a.templateName,
    assigned_to_role: a.assigned_to_role,
    status: a.status,
    deadline: a.deadline ? new Date(a.deadline).toLocaleDateString('en-GB') : 'None',
    assigned_at: new Date(a.assigned_at).toLocaleDateString('en-GB'),
    actions: '',
    _raw: a,
  }));

  if (loading) {
    return (
      <Theme theme="g100">
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
          <InlineLoading description="Loading assignments..." />
        </div>
      </Theme>
    );
  }

  return (
    <Theme theme="g100">
      {toast && (
        <div style={{ position: 'fixed', top: '3.5rem', right: '1rem', zIndex: 9999 }}>
          <ToastNotification
            kind={toast.kind}
            title={toast.title}
            subtitle={toast.subtitle}
            lowContrast
            timeout={4000}
            onCloseButtonClick={() => setToast(null)}
            onClose={() => setToast(null)}
          />
        </div>
      )}

      <Header aria-label="LAO Platform">
        <HeaderName prefix="LAO">Terminal</HeaderName>
        <HeaderGlobalBar>
          <span style={{ color: '#c6c6c6', fontSize: '0.875rem', marginRight: '1rem', lineHeight: '3rem' }}>
            {user?.email}
          </span>
          <HeaderGlobalAction aria-label="Sign out" onClick={handleSignOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem' }}>
        <Button
          kind="ghost"
          size="sm"
          renderIcon={ArrowLeft}
          onClick={() => navigate('/dashboard')}
          style={{ marginBottom: '1rem' }}
        >
          Back to Dashboard
        </Button>

        {error && (
          <InlineNotification kind="error" title="Error" subtitle={error} lowContrast hideCloseButton style={{ marginBottom: '1rem' }} />
        )}

        <DataTable rows={rows} headers={headers}>
          {({ rows: tableRows, headers: tableHeaders, getTableProps, getHeaderProps, getRowProps }: {
            rows: typeof rows;
            headers: typeof headers;
            getTableProps: () => Record<string, unknown>;
            getHeaderProps: (opts: { header: typeof headers[0] }) => Record<string, unknown>;
            getRowProps: (opts: { row: typeof rows[0] }) => Record<string, unknown>;
          }) => (
            <TableContainer title="Document Assignments" description="Manage document assignments for counterparty cases.">
              <TableToolbar>
                <TableToolbarContent>
                  <Button
                    kind="primary"
                    renderIcon={Add}
                    onClick={() => setShowCreate(true)}
                  >
                    New Assignment
                  </Button>
                </TableToolbarContent>
              </TableToolbar>
              <Table {...getTableProps()}>
                <TableHead>
                  <TableRow>
                    {tableHeaders.map((h) => (
                      <TableHeader {...getHeaderProps({ header: h })} key={h.key}>
                        {h.header}
                      </TableHeader>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {tableRows.map((row) => {
                    const rawAssignment = assignments.find((a) => a.id === row.id);
                    return (
                      <TableRow {...getRowProps({ row })} key={row.id}>
                        {row.cells.map((cell: { id: string; info: { header: string }; value: unknown }) => (
                          <TableCell key={cell.id}>
                            {cell.info.header === 'Status' ? (
                              <Tag type={STATUS_KIND[cell.value as string] || 'gray'} size="sm">
                                {(cell.value as string).replace(/_/g, ' ')}
                              </Tag>
                            ) : cell.info.header === '' && rawAssignment ? (
                              <div style={{ display: 'flex', gap: '0.5rem' }}>
                                {['submitted', 'under_review'].includes(rawAssignment.status) && (
                                  <Button
                                    kind="primary"
                                    size="sm"
                                    onClick={() => handleOpenReview(rawAssignment)}
                                  >
                                    Review
                                  </Button>
                                )}
                                <Button
                                  kind="ghost"
                                  size="sm"
                                  renderIcon={Edit}
                                  iconDescription="Edit Fields"
                                  hasIconOnly
                                  onClick={() => navigate(`/admin/document-templates/${rawAssignment.template_id}/fields`)}
                                />
                              </div>
                            ) : (
                              String(cell.value)
                            )}
                          </TableCell>
                        ))}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </DataTable>
      </div>

      {/* Create Assignment Modal */}
      <Modal
        open={showCreate}
        modalHeading="Create Document Assignment"
        primaryButtonText={creating ? 'Creating...' : 'Create'}
        secondaryButtonText="Cancel"
        onRequestSubmit={handleCreate}
        onRequestClose={() => setShowCreate(false)}
        primaryButtonDisabled={creating || !newTemplateId}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '0.5rem 0' }}>
          <Select
            id="create-template"
            labelText="Document Template"
            value={newTemplateId}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setNewTemplateId(e.target.value)}
          >
            <SelectItem value="" text="Select a template..." />
            {templates.map((t) => (
              <SelectItem key={t.id} value={t.id} text={`${t.template_name} (${t.jurisdiction}/${t.language})`} />
            ))}
          </Select>
          <TextInput
            id="create-case"
            labelText="Case ID (optional)"
            value={newCaseId}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewCaseId(e.target.value)}
            placeholder="e.g. cpc_test_001"
          />
          <Select
            id="create-role"
            labelText="Assigned To Role"
            value={newRole}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setNewRole(e.target.value)}
          >
            <SelectItem value="director" text="Director" />
            <SelectItem value="solicitor" text="Solicitor" />
            <SelectItem value="employee" text="Employee" />
            <SelectItem value="customer" text="Customer" />
          </Select>
          <TextInput
            id="create-user"
            labelText="Assigned To User ID (optional)"
            value={newUserId}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewUserId(e.target.value)}
            placeholder="User ID"
          />
          <TextInput
            id="create-deadline"
            labelText="Deadline (ISO date, optional)"
            value={newDeadline}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewDeadline(e.target.value)}
            placeholder="2026-04-30T23:59:59Z"
          />
          <TextArea
            id="create-note"
            labelText="Assignment Note (optional)"
            value={newNote}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNewNote(e.target.value)}
            rows={2}
          />
          <Checkbox
            id="create-approval"
            labelText="Requires Approval"
            checked={newRequiresApproval}
            onChange={(_: unknown, { checked }: { checked: boolean }) => setNewRequiresApproval(checked)}
          />
        </div>
      </Modal>

      {/* Review Modal */}
      <Modal
        open={!!reviewAssignment}
        modalHeading={`Review: ${reviewAssignment?.templateName || ''}`}
        primaryButtonText={reviewing ? 'Processing...' : `${reviewAction.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}`}
        secondaryButtonText="Cancel"
        onRequestSubmit={handleReview}
        onRequestClose={() => { setReviewAssignment(null); setReviewData(null); }}
        primaryButtonDisabled={reviewing}
        size="lg"
      >
        {reviewLoading && <InlineLoading description="Loading submission..." />}
        {reviewData && !reviewLoading && (
          <div style={{ display: 'flex', gap: '2rem' }}>
            {/* Left: field values */}
            <div style={{ flex: 1 }}>
              <h5 style={{ color: '#c6c6c6', marginBottom: '0.75rem' }}>Submitted Values</h5>
              {(() => {
                const savedDraft = reviewData.savedDraft as Record<string, unknown> | null;
                const fieldValues = savedDraft?.fieldValues as Record<string, unknown> || {};
                const systemValues = (reviewData.systemValues || savedDraft?.systemValues || {}) as Record<string, string>;
                const merged = { ...systemValues, ...fieldValues };
                return Object.entries(merged).map(([key, val]) => (
                  <div key={key} style={{ marginBottom: '0.5rem' }}>
                    <span style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>{key}</span>
                    <div style={{ color: '#f4f4f4', fontSize: '0.875rem' }}>
                      {typeof val === 'boolean' ? (val ? 'Yes' : 'No') : String(val || '(empty)')}
                    </div>
                  </div>
                ));
              })()}
            </div>
            {/* Right: action */}
            <div style={{ flex: 1 }}>
              <h5 style={{ color: '#c6c6c6', marginBottom: '0.75rem' }}>Review Action</h5>
              <Select
                id="review-action"
                labelText="Action"
                value={reviewAction}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                  setReviewAction(e.target.value as typeof reviewAction)
                }
              >
                <SelectItem value="approve" text="Approve" />
                <SelectItem value="reject" text="Reject" />
                <SelectItem value="needs_revision" text="Needs Revision" />
              </Select>
              <TextArea
                id="review-notes"
                labelText="Review Notes (optional)"
                value={reviewNotes}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setReviewNotes(e.target.value)}
                rows={4}
                style={{ marginTop: '1rem' }}
              />
              {(() => {
                const savedDraft = reviewData.savedDraft as Record<string, unknown> | null;
                return savedDraft && (
                  <div style={{ marginTop: '1rem', fontSize: '0.8125rem', color: '#6f6f6f' }}>
                    <div>Status: {savedDraft.status as string}</div>
                    <div>Version: {savedDraft.version as number}</div>
                  </div>
                );
              })()}
            </div>
          </div>
        )}
      </Modal>
    </Theme>
  );
}
