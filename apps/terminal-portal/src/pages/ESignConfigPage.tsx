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
  NumberInput,
  Toggle,
  InlineNotification,
  InlineLoading,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  Edit,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { esignSDK } from '../lib/sdk';
import type { ESignConfig, ESignConfigInput } from '../sdk/index';

const CLASS_TAG_KIND: Record<string, 'green' | 'blue' | 'magenta'> = {
  SIMPLE: 'green',
  BIOMETRIC: 'blue',
  CONTRACTUAL_AUTHORITY: 'magenta',
};

const HEADERS = [
  { key: 'document_type', header: 'Document Type' },
  { key: 'jurisdiction', header: 'Jurisdiction' },
  { key: 'signing_class', header: 'Signing Class' },
  { key: 'signing_deadline_business_days', header: 'Deadline (days)' },
  { key: 'minimum_reading_time_seconds', header: 'Min Reading (s)' },
  { key: 'passport_confidence_threshold', header: 'Passport Threshold' },
  { key: 'face_match_confidence_threshold', header: 'Face Match Threshold' },
  { key: 'legal_standard', header: 'Legal Standard' },
  { key: 'is_active', header: 'Active' },
  { key: 'actions', header: '' },
];

export default function ESignConfigPage() {
  const navigate = useNavigate();
  const { signOut } = useAuth();

  const [configs, setConfigs] = useState<ESignConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string } | null>(null);

  // Edit modal
  const [showModal, setShowModal] = useState(false);
  const [editConfig, setEditConfig] = useState<ESignConfig | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [formDocType, setFormDocType] = useState('');
  const [formJurisdiction, setFormJurisdiction] = useState('UK');
  const [formSigningClass, setFormSigningClass] = useState('BIOMETRIC');
  const [formDeadline, setFormDeadline] = useState(5);
  const [formDeemedDeadline, setFormDeemedDeadline] = useState(5);
  const [formReminderHours, setFormReminderHours] = useState(24);
  const [formPassportThreshold, setFormPassportThreshold] = useState(0.80);
  const [formFaceThreshold, setFormFaceThreshold] = useState(0.75);
  const [formLivenessThreshold, setFormLivenessThreshold] = useState(0.80);
  const [formFraudThreshold, setFormFraudThreshold] = useState(0.85);
  const [formReadingTime, setFormReadingTime] = useState(30);
  const [formScrollToEnd, setFormScrollToEnd] = useState(true);
  const [formSigningBlockText, setFormSigningBlockText] = useState('');
  const [formLegalStandard, setFormLegalStandard] = useState('');
  const [formNotifyMailbox, setFormNotifyMailbox] = useState(true);
  const [formNotifyEmail, setFormNotifyEmail] = useState(true);
  const [formIsActive, setFormIsActive] = useState(true);

  const loadConfigs = async () => {
    try {
      setLoading(true);
      const result = await esignSDK.listESignConfig();
      setConfigs(result.configs || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load E-Sign configuration');
    }
    setLoading(false);
  };

  useEffect(() => { loadConfigs(); }, []);

  const openCreate = () => {
    setEditConfig(null);
    setFormDocType('');
    setFormJurisdiction('UK');
    setFormSigningClass('BIOMETRIC');
    setFormDeadline(5);
    setFormDeemedDeadline(5);
    setFormReminderHours(24);
    setFormPassportThreshold(0.80);
    setFormFaceThreshold(0.75);
    setFormLivenessThreshold(0.80);
    setFormFraudThreshold(0.85);
    setFormReadingTime(30);
    setFormScrollToEnd(true);
    setFormSigningBlockText('Executed as a simple contract under the Electronic Communications Act 2000.');
    setFormLegalStandard('Electronic Communications Act 2000');
    setFormNotifyMailbox(true);
    setFormNotifyEmail(true);
    setFormIsActive(true);
    setShowModal(true);
  };

  const openEdit = (config: ESignConfig) => {
    setEditConfig(config);
    setFormDocType(config.document_type);
    setFormJurisdiction(config.jurisdiction);
    setFormSigningClass(config.signing_class);
    setFormDeadline(config.signing_deadline_business_days);
    setFormDeemedDeadline(config.deemed_execution_deadline_business_days);
    setFormReminderHours(config.reminder_before_hours);
    setFormPassportThreshold(config.passport_confidence_threshold);
    setFormFaceThreshold(config.face_match_confidence_threshold);
    setFormLivenessThreshold(config.liveness_confidence_threshold);
    setFormFraudThreshold(config.fraud_review_confidence_threshold);
    setFormReadingTime(config.minimum_reading_time_seconds);
    setFormScrollToEnd(config.require_scroll_to_end);
    setFormSigningBlockText(config.signing_block_text);
    setFormLegalStandard(config.legal_standard);
    setFormNotifyMailbox(config.auto_notify_mailbox);
    setFormNotifyEmail(config.auto_notify_email);
    setFormIsActive(config.is_active);
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!formDocType || !formJurisdiction || !formSigningClass) return;

    setSaving(true);
    try {
      const input: ESignConfigInput = {
        id: editConfig?.id,
        documentType: formDocType,
        jurisdiction: formJurisdiction,
        signingClass: formSigningClass as ESignConfigInput['signingClass'],
        signingDeadlineBusinessDays: formDeadline,
        deemedExecutionDeadlineBusinessDays: formDeemedDeadline,
        reminderBeforeHours: formReminderHours,
        passportConfidenceThreshold: formPassportThreshold,
        faceMatchConfidenceThreshold: formFaceThreshold,
        livenessConfidenceThreshold: formLivenessThreshold,
        fraudReviewConfidenceThreshold: formFraudThreshold,
        minimumReadingTimeSeconds: formReadingTime,
        requireScrollToEnd: formScrollToEnd,
        signingBlockText: formSigningBlockText,
        legalStandard: formLegalStandard,
        autoNotifyMailbox: formNotifyMailbox,
        autoNotifyEmail: formNotifyEmail,
        isActive: formIsActive,
      };

      await esignSDK.saveESignConfig(input);
      setToast({ kind: 'success', title: 'E-Sign configuration saved successfully' });
      setShowModal(false);
      loadConfigs();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Failed to save configuration' });
    }
    setSaving(false);
  };

  const rows = configs.map((c) => ({
    id: c.id,
    document_type: c.document_type,
    jurisdiction: c.jurisdiction,
    signing_class: c.signing_class,
    signing_deadline_business_days: c.signing_deadline_business_days,
    minimum_reading_time_seconds: c.minimum_reading_time_seconds,
    passport_confidence_threshold: c.passport_confidence_threshold,
    face_match_confidence_threshold: c.face_match_confidence_threshold,
    legal_standard: c.legal_standard,
    is_active: c.is_active,
    actions: c,
  }));

  return (
    <Theme theme="white">
      <Header aria-label="Certus Terminal">
        <HeaderName prefix="">
          <span style={{ cursor: 'pointer' }} onClick={() => navigate('/dashboard')}>
            <ArrowLeft size={16} style={{ marginRight: 8 }} />
            E-Sign Configuration
          </span>
        </HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Sign out" onClick={async () => { await signOut(); navigate('/'); }}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '64px 32px 32px' }}>
        {toast && (
          <InlineNotification
            kind={toast.kind}
            title={toast.title}
            onClose={() => setToast(null)}
            style={{ marginBottom: 16 }}
          />
        )}

        {error && (
          <InlineNotification kind="error" title={error} style={{ marginBottom: 16 }} />
        )}

        {loading ? (
          <InlineLoading description="Loading E-Sign configuration..." />
        ) : (
          <DataTable rows={rows} headers={HEADERS}>
            {({ rows: tableRows, headers: tableHeaders, getTableProps, getHeaderProps, getRowProps }) => (
              <TableContainer>
                <TableToolbar>
                  <TableToolbarContent>
                    <TableToolbarSearch onChange={() => {}} />
                    <Button renderIcon={Add} onClick={openCreate}>
                      Add Configuration
                    </Button>
                  </TableToolbarContent>
                </TableToolbar>
                <Table {...getTableProps()}>
                  <TableHead>
                    <TableRow>
                      {tableHeaders.map((header) => (
                        <TableHeader {...getHeaderProps({ header })}>
                          {header.header}
                        </TableHeader>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {tableRows.map((row) => {
                      const config = configs.find(c => c.id === row.id);
                      return (
                        <TableRow {...getRowProps({ row })}>
                          {row.cells.map((cell) => (
                            <TableCell key={cell.id}>
                              {cell.info.header === 'signing_class' ? (
                                <Tag type={CLASS_TAG_KIND[cell.value as string] || 'gray'} size="sm">
                                  {cell.value}
                                </Tag>
                              ) : cell.info.header === 'is_active' ? (
                                <Tag type={cell.value ? 'green' : 'warm-gray'} size="sm">
                                  {cell.value ? 'Active' : 'Inactive'}
                                </Tag>
                              ) : cell.info.header === 'actions' && config ? (
                                <Button
                                  kind="ghost"
                                  size="sm"
                                  renderIcon={Edit}
                                  onClick={() => openEdit(config)}
                                >
                                  Edit
                                </Button>
                              ) : (
                                String(cell.value ?? '')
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
        )}
      </div>

      <Modal
        open={showModal}
        onRequestClose={() => setShowModal(false)}
        onRequestSubmit={handleSave}
        modalHeading={editConfig ? 'Edit E-Sign Configuration' : 'New E-Sign Configuration'}
        primaryButtonText={saving ? 'Saving...' : 'Save'}
        secondaryButtonText="Cancel"
        primaryButtonDisabled={saving || !formDocType || !formJurisdiction}
        size="lg"
      >
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, padding: '16px 0' }}>
          <TextInput
            id="doc-type"
            labelText="Document Type"
            value={formDocType}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormDocType(e.target.value)}
            disabled={!!editConfig}
          />
          <TextInput
            id="jurisdiction"
            labelText="Jurisdiction"
            value={formJurisdiction}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormJurisdiction(e.target.value)}
          />
          <Select
            id="signing-class"
            labelText="Signing Class"
            value={formSigningClass}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormSigningClass(e.target.value)}
          >
            <SelectItem value="SIMPLE" text="SIMPLE (click to sign)" />
            <SelectItem value="BIOMETRIC" text="BIOMETRIC (ID + Liveness)" />
            <SelectItem value="CONTRACTUAL_AUTHORITY" text="CONTRACTUAL AUTHORITY (deemed)" />
          </Select>
          <NumberInput
            id="deadline"
            label="Signing Deadline (business days)"
            value={formDeadline}
            min={1}
            max={30}
            onChange={(_e: unknown, state: { value: string | number }) => setFormDeadline(Number(state.value))}
          />
          <NumberInput
            id="deemed-deadline"
            label="Deemed Execution Deadline (business days)"
            value={formDeemedDeadline}
            min={1}
            max={30}
            onChange={(_e: unknown, state: { value: string | number }) => setFormDeemedDeadline(Number(state.value))}
          />
          <NumberInput
            id="reminder-hours"
            label="Reminder Before (hours)"
            value={formReminderHours}
            min={1}
            max={168}
            onChange={(_e: unknown, state: { value: string | number }) => setFormReminderHours(Number(state.value))}
          />
          <NumberInput
            id="reading-time"
            label="Minimum Reading Time (seconds)"
            value={formReadingTime}
            min={0}
            max={600}
            onChange={(_e: unknown, state: { value: string | number }) => setFormReadingTime(Number(state.value))}
          />
          <NumberInput
            id="passport-threshold"
            label="Passport Confidence Threshold"
            value={formPassportThreshold}
            min={0}
            max={1}
            step={0.05}
            onChange={(_e: unknown, state: { value: string | number }) => setFormPassportThreshold(Number(state.value))}
          />
          <NumberInput
            id="face-threshold"
            label="Face Match Confidence Threshold"
            value={formFaceThreshold}
            min={0}
            max={1}
            step={0.05}
            onChange={(_e: unknown, state: { value: string | number }) => setFormFaceThreshold(Number(state.value))}
          />
          <NumberInput
            id="liveness-threshold"
            label="Liveness Confidence Threshold"
            value={formLivenessThreshold}
            min={0}
            max={1}
            step={0.05}
            onChange={(_e: unknown, state: { value: string | number }) => setFormLivenessThreshold(Number(state.value))}
          />
          <NumberInput
            id="fraud-threshold"
            label="Fraud Review Confidence Threshold"
            value={formFraudThreshold}
            min={0}
            max={1}
            step={0.05}
            onChange={(_e: unknown, state: { value: string | number }) => setFormFraudThreshold(Number(state.value))}
          />
          <div>
            <Toggle
              id="scroll-to-end"
              labelText="Require Scroll to End"
              toggled={formScrollToEnd}
              onToggle={(checked: boolean) => setFormScrollToEnd(checked)}
            />
          </div>
          <div>
            <Toggle
              id="notify-mailbox"
              labelText="Auto Notify Mailbox"
              toggled={formNotifyMailbox}
              onToggle={(checked: boolean) => setFormNotifyMailbox(checked)}
            />
          </div>
          <div>
            <Toggle
              id="notify-email"
              labelText="Auto Notify Email"
              toggled={formNotifyEmail}
              onToggle={(checked: boolean) => setFormNotifyEmail(checked)}
            />
          </div>
          <div>
            <Toggle
              id="is-active"
              labelText="Active"
              toggled={formIsActive}
              onToggle={(checked: boolean) => setFormIsActive(checked)}
            />
          </div>
        </div>
        <TextInput
          id="legal-standard"
          labelText="Legal Standard"
          value={formLegalStandard}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormLegalStandard(e.target.value)}
          style={{ marginBottom: 16 }}
        />
        <TextArea
          id="signing-block"
          labelText="Signing Block Text"
          value={formSigningBlockText}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormSigningBlockText(e.target.value)}
          rows={4}
        />
      </Modal>
    </Theme>
  );
}
