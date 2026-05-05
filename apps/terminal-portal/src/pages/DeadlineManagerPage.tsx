import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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
  NumberInput,
  Toggle,
  InlineNotification,
  InlineLoading,
  Tile,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  Edit,
  Time,
  Renew,
  WarningAltFilled,
  CheckmarkFilled,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { deadlineSDK } from '../lib/sdk';
import type { DeadlineConfig } from '../sdk/index';

// ---------------------------------------------------------------------------
// Labels from config pattern
// ---------------------------------------------------------------------------

const DEADLINE_TYPE_LABELS: Record<string, string> = {
  annex_submission: 'Annex Submission',
  notice_response: 'Notice Response',
  daily_report: 'Daily Report',
  signing: 'Signing',
  document_submission: 'Document Submission',
  custom: 'Custom',
};

const EXPIRY_ACTION_LABELS: Record<string, string> = {
  deemed_admission: 'Deemed Admission',
  breach_notice: 'Breach Notice',
  escalation: 'Escalation',
  auto_close: 'Auto Close',
  custom: 'Custom',
  none: 'None',
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function DeadlineManagerPage() {
  const navigate = useNavigate();
  const { caseId } = useParams<{ caseId: string }>();
  const { user, signOut } = useAuth();

  const [deadlines, setDeadlines] = useState<DeadlineConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Configure modal
  const [showConfigure, setShowConfigure] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [configForm, setConfigForm] = useState({
    deadlineType: 'annex_submission',
    referenceId: '',
    deadlineDate: '',
    deadlineTime: '17:00',
    timezone: 'Europe/London',
    jurisdiction: 'UK',
    businessDaysFromStart: 0,
    extensionAllowed: true,
    maxExtensions: 1,
    maxExtensionHours: 24,
    onExpiryAction: 'deemed_admission',
    onExpirySeverity: 'high',
    onExpiryTemplateKey: '',
    reminderHoursBefore: '24, 12, 4',
  });
  const [configuring, setConfiguring] = useState(false);

  // Extension modal
  const [showExtension, setShowExtension] = useState(false);
  const [extensionDeadlineId, setExtensionDeadlineId] = useState<string | null>(null);
  const [extensionHours, setExtensionHours] = useState(24);
  const [extensionReason, setExtensionReason] = useState('');
  const [extending, setExtending] = useState(false);

  useEffect(() => {
    loadDeadlines();
  }, [caseId]);

  async function loadDeadlines() {
    if (!caseId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await deadlineSDK.list(caseId);
      setDeadlines(res.deadlines);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  function openConfigureNew() {
    setEditingId(null);
    setConfigForm({
      deadlineType: 'annex_submission',
      referenceId: '',
      deadlineDate: '',
      deadlineTime: '17:00',
      timezone: 'Europe/London',
      jurisdiction: 'UK',
      businessDaysFromStart: 0,
      extensionAllowed: true,
      maxExtensions: 1,
      maxExtensionHours: 24,
      onExpiryAction: 'deemed_admission',
      onExpirySeverity: 'high',
      onExpiryTemplateKey: '',
      reminderHoursBefore: '24, 12, 4',
    });
    setShowConfigure(true);
  }

  function openConfigureEdit(deadline: DeadlineConfig) {
    setEditingId(deadline.id);
    const d = new Date(deadline.deadline_at);
    setConfigForm({
      deadlineType: deadline.deadline_type,
      referenceId: deadline.reference_id || '',
      deadlineDate: d.toISOString().split('T')[0],
      deadlineTime: d.toISOString().split('T')[1]?.slice(0, 5) || '17:00',
      timezone: deadline.timezone,
      jurisdiction: deadline.jurisdiction,
      businessDaysFromStart: deadline.business_days_from_start || 0,
      extensionAllowed: deadline.extension_allowed,
      maxExtensions: deadline.max_extensions,
      maxExtensionHours: deadline.max_extension_hours,
      onExpiryAction: deadline.on_expiry_action,
      onExpirySeverity: deadline.on_expiry_severity,
      onExpiryTemplateKey: deadline.on_expiry_template_key || '',
      reminderHoursBefore: Array.isArray(deadline.reminder_hours_before)
        ? deadline.reminder_hours_before.join(', ')
        : '24, 12, 4',
    });
    setShowConfigure(true);
  }

  async function handleConfigure() {
    if (!caseId || !configForm.deadlineDate) return;
    setConfiguring(true);
    setError(null);
    try {
      const deadlineAt = new Date(
        `${configForm.deadlineDate}T${configForm.deadlineTime}:00Z`,
      ).toISOString();

      const reminderHours = configForm.reminderHoursBefore
        .split(',')
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => !isNaN(n));

      await deadlineSDK.configure({
        caseId,
        deadlineType: configForm.deadlineType,
        referenceId: configForm.referenceId || undefined,
        deadlineAt,
        timezone: configForm.timezone,
        jurisdiction: configForm.jurisdiction,
        businessDaysFromStart: configForm.businessDaysFromStart || undefined,
        extensionAllowed: configForm.extensionAllowed,
        maxExtensions: configForm.maxExtensions,
        maxExtensionHours: configForm.maxExtensionHours,
        onExpiryAction: configForm.onExpiryAction,
        onExpirySeverity: configForm.onExpirySeverity,
        onExpiryTemplateKey: configForm.onExpiryTemplateKey || undefined,
        reminderHoursBefore: reminderHours,
      });

      setSuccess(editingId ? 'Deadline updated successfully' : 'Deadline configured successfully');
      setShowConfigure(false);
      await loadDeadlines();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
    } finally {
      setConfiguring(false);
    }
  }

  async function handleGrantExtension() {
    if (!extensionDeadlineId || !extensionReason) return;
    setExtending(true);
    setError(null);
    try {
      const res = await deadlineSDK.grantExtension(
        extensionDeadlineId,
        extensionHours,
        extensionReason,
      );
      if (res.approvalRequired) {
        setSuccess(`Extension request submitted for approval (Queue ID: ${res.approvalQueueId})`);
      } else {
        setSuccess(`Extension granted. New deadline: ${res.newDeadline}`);
      }
      setShowExtension(false);
      setExtensionDeadlineId(null);
      setExtensionReason('');
      await loadDeadlines();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
    } finally {
      setExtending(false);
    }
  }

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const filtered = deadlines.filter((d) => {
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        d.deadline_type.toLowerCase().includes(term) ||
        (d.reference_id || '').toLowerCase().includes(term) ||
        d.jurisdiction.toLowerCase().includes(term)
      );
    }
    return true;
  });

  const headers = [
    { key: 'deadline_type', header: 'Type' },
    { key: 'reference_id', header: 'Reference' },
    { key: 'effective_deadline', header: 'Deadline' },
    { key: 'timezone', header: 'Timezone' },
    { key: 'status_tag', header: 'Status' },
    { key: 'hours_remaining', header: 'Hours Left' },
    { key: 'extension_info', header: 'Extension' },
    { key: 'on_expiry_action', header: 'On Expiry' },
    { key: 'actions', header: 'Actions' },
  ];

  const rows = filtered.map((d) => {
    const effective = d.effective_deadline || d.deadline_at;
    return {
      id: d.id,
      deadline_type: DEADLINE_TYPE_LABELS[d.deadline_type] || d.deadline_type,
      reference_id: d.reference_id ? (d.reference_id.length > 16 ? `${d.reference_id.slice(0, 16)}...` : d.reference_id) : '-',
      effective_deadline: new Date(effective).toLocaleString(),
      timezone: d.timezone,
      status_tag: d.is_overdue ? 'overdue' : d.is_urgent ? 'urgent' : 'active',
      hours_remaining: d.hours_remaining !== undefined ? `${d.hours_remaining}h` : '-',
      extension_info: d.extension_granted
        ? `Extended (+${d.max_extension_hours}h)`
        : d.extension_allowed
        ? `${d.extensions_used}/${d.max_extensions}`
        : 'Not allowed',
      on_expiry_action: EXPIRY_ACTION_LABELS[d.on_expiry_action] || d.on_expiry_action,
      actions: d.id,
    };
  });

  const overdueCount = deadlines.filter((d) => d.is_overdue).length;
  const urgentCount = deadlines.filter((d) => d.is_urgent && !d.is_overdue).length;
  const activeCount = deadlines.filter((d) => !d.is_overdue && !d.is_urgent).length;

  return (
    <Theme theme="g100">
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
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '1rem' }}>
          <Button
            kind="ghost"
            size="sm"
            renderIcon={ArrowLeft}
            onClick={() => navigate('/dashboard')}
          >
            Back
          </Button>
          <h2 style={{ marginLeft: '1rem', fontSize: '1.25rem', fontWeight: 600 }}>
            Deadline Manager {caseId ? `- Case ${caseId.slice(0, 12)}...` : ''}
          </h2>
        </div>

        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            lowContrast
            onCloseButtonClick={() => setError(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}
        {success && (
          <InlineNotification
            kind="success"
            title="Success"
            subtitle={success}
            lowContrast
            onCloseButtonClick={() => setSuccess(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {/* Stats */}
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
          <Tile style={{ flex: '1', minWidth: '140px', textAlign: 'center' }}>
            <WarningAltFilled size={24} style={{ color: '#da1e28' }} />
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#da1e28' }}>{overdueCount}</div>
            <div style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>Overdue</div>
          </Tile>
          <Tile style={{ flex: '1', minWidth: '140px', textAlign: 'center' }}>
            <Time size={24} style={{ color: '#f1c21b' }} />
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#f1c21b' }}>{urgentCount}</div>
            <div style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>Urgent (&lt;24h)</div>
          </Tile>
          <Tile style={{ flex: '1', minWidth: '140px', textAlign: 'center' }}>
            <CheckmarkFilled size={24} style={{ color: '#24a148' }} />
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#24a148' }}>{activeCount}</div>
            <div style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>Active</div>
          </Tile>
          <Tile style={{ flex: '1', minWidth: '140px', textAlign: 'center' }}>
            <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{deadlines.length}</div>
            <div style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>Total</div>
          </Tile>
        </div>

        {loading ? (
          <InlineLoading description="Loading deadlines..." />
        ) : (
          <DataTable rows={rows} headers={headers}>
            {({ rows: tableRows, headers: tableHeaders, getHeaderProps, getRowProps, getTableProps, getTableContainerProps }) => (
              <TableContainer {...getTableContainerProps()}>
                <TableToolbar>
                  <TableToolbarContent>
                    <TableToolbarSearch
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
                      placeholder="Search deadlines..."
                    />
                    <Button
                      kind="primary"
                      size="sm"
                      renderIcon={Add}
                      onClick={openConfigureNew}
                    >
                      Configure Deadline
                    </Button>
                  </TableToolbarContent>
                </TableToolbar>
                <Table {...getTableProps()}>
                  <TableHead>
                    <TableRow>
                      {tableHeaders.map((header) => (
                        <TableHeader key={header.key} {...getHeaderProps({ header })}>
                          {header.header}
                        </TableHeader>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {tableRows.map((row) => {
                      const deadline = filtered.find((d) => d.id === row.id);
                      return (
                        <TableRow
                          key={row.id}
                          {...getRowProps({ row })}
                          style={{
                            backgroundColor: deadline?.is_overdue
                              ? 'rgba(218, 30, 40, 0.1)'
                              : deadline?.is_urgent
                              ? 'rgba(241, 194, 27, 0.1)'
                              : undefined,
                          }}
                        >
                          {row.cells.map((cell) => {
                            if (cell.info.header === 'status_tag') {
                              const tagType = cell.value === 'overdue' ? 'red' : cell.value === 'urgent' ? 'warm-gray' : 'green';
                              return (
                                <TableCell key={cell.id}>
                                  <Tag type={tagType} size="sm">
                                    {cell.value}
                                  </Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'actions' && deadline) {
                              return (
                                <TableCell key={cell.id}>
                                  <Button
                                    kind="ghost"
                                    size="sm"
                                    renderIcon={Edit}
                                    onClick={() => openConfigureEdit(deadline)}
                                    hasIconOnly
                                    iconDescription="Edit"
                                  />
                                  {deadline.extension_allowed &&
                                    deadline.extensions_used < deadline.max_extensions && (
                                    <Button
                                      kind="ghost"
                                      size="sm"
                                      renderIcon={Renew}
                                      onClick={() => {
                                        setExtensionDeadlineId(deadline.id);
                                        setExtensionHours(deadline.max_extension_hours);
                                        setShowExtension(true);
                                      }}
                                    >
                                      Extend
                                    </Button>
                                  )}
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
        )}

        {/* Configure Deadline Modal */}
        <Modal
          open={showConfigure}
          modalHeading={editingId ? 'Edit Deadline' : 'Configure Deadline'}
          primaryButtonText={configuring ? 'Saving...' : 'Save'}
          secondaryButtonText="Cancel"
          onRequestClose={() => setShowConfigure(false)}
          onRequestSubmit={handleConfigure}
          primaryButtonDisabled={configuring || !configForm.deadlineDate}
          size="lg"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <Select
              id="deadline-type"
              labelText="Deadline Type"
              value={configForm.deadlineType}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                setConfigForm({ ...configForm, deadlineType: e.target.value })
              }
            >
              {Object.entries(DEADLINE_TYPE_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value} text={label} />
              ))}
            </Select>
            <TextInput
              id="reference-id"
              labelText="Reference ID (Annex ID, Notice ID, etc.)"
              placeholder="Optional reference"
              value={configForm.referenceId}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setConfigForm({ ...configForm, referenceId: e.target.value })
              }
            />
            <div style={{ display: 'flex', gap: '1rem' }}>
              <TextInput
                id="deadline-date"
                labelText="Deadline Date (YYYY-MM-DD)"
                placeholder="2026-04-20"
                value={configForm.deadlineDate}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setConfigForm({ ...configForm, deadlineDate: e.target.value })
                }
                style={{ flex: 1 }}
              />
              <TextInput
                id="deadline-time"
                labelText="Deadline Time (HH:MM)"
                placeholder="17:00"
                value={configForm.deadlineTime}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setConfigForm({ ...configForm, deadlineTime: e.target.value })
                }
                style={{ flex: 1 }}
              />
            </div>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <Select
                id="timezone"
                labelText="Timezone"
                value={configForm.timezone}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                  setConfigForm({ ...configForm, timezone: e.target.value })
                }
              >
                <SelectItem value="Europe/London" text="Europe/London" />
                <SelectItem value="Europe/Berlin" text="Europe/Berlin" />
                <SelectItem value="UTC" text="UTC" />
                <SelectItem value="Australia/Sydney" text="Australia/Sydney" />
                <SelectItem value="America/New_York" text="America/New York" />
                <SelectItem value="Asia/Hong_Kong" text="Asia/Hong Kong" />
              </Select>
              <Select
                id="jurisdiction"
                labelText="Jurisdiction"
                value={configForm.jurisdiction}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                  setConfigForm({ ...configForm, jurisdiction: e.target.value })
                }
              >
                <SelectItem value="UK" text="UK" />
                <SelectItem value="DE" text="Germany" />
                <SelectItem value="AU" text="Australia" />
                <SelectItem value="US" text="United States" />
                <SelectItem value="CA" text="Canada" />
                <SelectItem value="HK" text="Hong Kong" />
                <SelectItem value="EU" text="EU" />
              </Select>
            </div>
            <Toggle
              id="extension-allowed"
              labelText="Extension Allowed"
              toggled={configForm.extensionAllowed}
              onToggle={(val: boolean) => setConfigForm({ ...configForm, extensionAllowed: val })}
            />
            {configForm.extensionAllowed && (
              <div style={{ display: 'flex', gap: '1rem' }}>
                <NumberInput
                  id="max-extensions"
                  label="Max Extensions"
                  min={1}
                  max={10}
                  value={configForm.maxExtensions}
                  onChange={(_e: unknown, state: { value: number }) =>
                    setConfigForm({ ...configForm, maxExtensions: state.value })
                  }
                  style={{ flex: 1 }}
                />
                <NumberInput
                  id="max-extension-hours"
                  label="Max Extension Hours"
                  min={1}
                  max={168}
                  value={configForm.maxExtensionHours}
                  onChange={(_e: unknown, state: { value: number }) =>
                    setConfigForm({ ...configForm, maxExtensionHours: state.value })
                  }
                  style={{ flex: 1 }}
                />
              </div>
            )}
            <Select
              id="expiry-action"
              labelText="On Expiry Action"
              value={configForm.onExpiryAction}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                setConfigForm({ ...configForm, onExpiryAction: e.target.value })
              }
            >
              {Object.entries(EXPIRY_ACTION_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value} text={label} />
              ))}
            </Select>
            <Select
              id="expiry-severity"
              labelText="Expiry Severity"
              value={configForm.onExpirySeverity}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                setConfigForm({ ...configForm, onExpirySeverity: e.target.value })
              }
            >
              <SelectItem value="low" text="Low" />
              <SelectItem value="medium" text="Medium" />
              <SelectItem value="high" text="High" />
              <SelectItem value="critical" text="Critical" />
            </Select>
            <TextInput
              id="reminder-hours"
              labelText="Reminder Hours Before (comma-separated)"
              placeholder="24, 12, 4"
              value={configForm.reminderHoursBefore}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setConfigForm({ ...configForm, reminderHoursBefore: e.target.value })
              }
            />
          </div>
        </Modal>

        {/* Extension Modal */}
        <Modal
          open={showExtension}
          modalHeading="Grant Deadline Extension"
          primaryButtonText={extending ? 'Submitting...' : 'Submit Extension'}
          secondaryButtonText="Cancel"
          onRequestClose={() => { setShowExtension(false); setExtensionDeadlineId(null); }}
          onRequestSubmit={handleGrantExtension}
          primaryButtonDisabled={extending || !extensionReason || extensionReason.length < 5}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <NumberInput
              id="extension-hours"
              label="Extension Hours"
              min={1}
              max={168}
              value={extensionHours}
              onChange={(_e: unknown, state: { value: number }) => setExtensionHours(state.value)}
            />
            <TextArea
              id="extension-reason"
              labelText="Reason (required, min 5 characters)"
              placeholder="Provide reason for extension..."
              value={extensionReason}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setExtensionReason(e.target.value)}
              rows={3}
            />
            <InlineNotification
              kind="info"
              title="Approval Required"
              subtitle="This extension will be routed through the approval queue before taking effect."
              lowContrast
              hideCloseButton
            />
          </div>
        </Modal>
      </div>
    </Theme>
  );
}
