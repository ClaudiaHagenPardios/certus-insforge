import { useState, useEffect, useCallback } from 'react';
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
  TableContainer,
  Button,
  Tag,
  Toggle,
  Modal,
  TextInput,
  TextArea,
  Select,
  SelectItem,
  NumberInput,
  Checkbox,
  Tile,
  InlineNotification,
  InlineLoading,
  Grid,
  Column,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Play,
  Edit,
  Renew,
  StopFilled,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { cronRegistrySDK } from '../lib/sdk';
import type { CronJob, CronJobInput, CronJobDetail, CronExecutionLog } from '../sdk/index';

const CATEGORIES = ['system', 'cp', 'company', 'customer', 'scheduling', 'maintenance', 'analytics', 'custom'];

const EXEC_HEADERS = [
  { key: 'started_at', header: 'Started' },
  { key: 'duration', header: 'Duration' },
  { key: 'status', header: 'Status' },
  { key: 'triggered_by', header: 'Triggered By' },
  { key: 'error', header: 'Error' },
];

function formatDuration(ms: number | null): string {
  if (ms === null || ms === undefined) return '-';
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatDateTime(dateStr: string | null): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  return d.toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'medium' });
}

const STATUS_TAG: Record<string, 'green' | 'red' | 'blue' | 'gray' | 'magenta'> = {
  completed: 'green',
  failed: 'red',
  running: 'blue',
  timeout: 'magenta',
  skipped: 'gray',
};

function HealthDot({ status }: { status: string }) {
  const colors: Record<string, string> = {
    healthy: '#24a148',
    warning: '#f1c21b',
    critical: '#da1e28',
    disabled: '#8d8d8d',
  };
  const labels: Record<string, string> = {
    healthy: 'Healthy',
    warning: 'Warning',
    critical: 'Critical',
    disabled: 'Disabled',
  };
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
      <span
        style={{
          display: 'inline-block',
          width: '10px',
          height: '10px',
          borderRadius: '50%',
          backgroundColor: colors[status] || '#8d8d8d',
        }}
      />
      <strong>{labels[status] || status}</strong>
    </span>
  );
}

export default function CronJobDetailPage() {
  const navigate = useNavigate();
  const { jobKey: rawJobKey } = useParams<{ jobKey: string }>();
  const jobKey = rawJobKey ? decodeURIComponent(rawJobKey) : '';
  const { user, signOut } = useAuth();

  const [detail, setDetail] = useState<CronJobDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string } | null>(null);
  const [running, setRunning] = useState(false);
  const [toggling, setToggling] = useState(false);

  // Edit modal
  const [showEditModal, setShowEditModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCategory, setFormCategory] = useState('custom');
  const [formCron, setFormCron] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [formIsCritical, setFormIsCritical] = useState(false);
  const [formAlertOnFailure, setFormAlertOnFailure] = useState(true);
  const [formAlertEmail, setFormAlertEmail] = useState('');
  const [formAlertAfterFailures, setFormAlertAfterFailures] = useState(1);
  const [formMaxFailures, setFormMaxFailures] = useState(3);

  // Disable confirmation
  const [showDisableModal, setShowDisableModal] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!jobKey) return;
    try {
      setLoading(true);
      const result = await cronRegistrySDK.get(jobKey);
      setDetail(result);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load cron job');
    } finally {
      setLoading(false);
    }
  }, [jobKey]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const job = detail?.job;

  const openEdit = () => {
    if (!job) return;
    setFormName(job.name);
    setFormDescription(job.description || '');
    setFormCategory(job.category);
    setFormCron(job.cron_expression);
    setFormSlug(job.edge_function_slug);
    setFormIsCritical(job.is_critical);
    setFormAlertOnFailure(job.alert_on_failure);
    setFormAlertEmail(job.alert_email || '');
    setFormAlertAfterFailures(job.alert_after_failures);
    setFormMaxFailures(job.max_consecutive_failures);
    setShowEditModal(true);
  };

  const handleSave = async () => {
    if (!job) return;
    try {
      setSaving(true);
      const input: CronJobInput = {
        jobKey: job.job_key,
        name: formName.trim(),
        description: formDescription.trim() || undefined,
        category: formCategory,
        cronExpression: formCron.trim(),
        edgeFunctionSlug: formSlug.trim(),
        isCritical: formIsCritical,
        alertOnFailure: formAlertOnFailure,
        alertEmail: formAlertEmail.trim() || undefined,
        alertAfterFailures: formAlertAfterFailures,
        maxConsecutiveFailures: formMaxFailures,
      };
      await cronRegistrySDK.save(input);
      setToast({ kind: 'success', title: 'Cron job updated' });
      setShowEditModal(false);
      loadDetail();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Failed to save' });
    } finally {
      setSaving(false);
    }
  };

  const handleRunNow = async () => {
    if (!job) return;
    setRunning(true);
    try {
      const result = await cronRegistrySDK.executeManual(job.job_key);
      setToast({
        kind: result.success ? 'success' : 'error',
        title: result.success
          ? `Executed successfully (${result.duration_ms}ms)`
          : `Execution failed: ${result.error || 'Unknown error'}`,
      });
      loadDetail();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Execution failed' });
    } finally {
      setRunning(false);
    }
  };

  const handleToggle = async () => {
    if (!job) return;
    setToggling(true);
    setShowDisableModal(false);
    try {
      const newActive = !job.is_active;
      await cronRegistrySDK.toggle(job.job_key, newActive);
      setToast({ kind: 'success', title: `Job ${newActive ? 'enabled' : 'disabled'}` });
      loadDetail();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Toggle failed' });
    } finally {
      setToggling(false);
    }
  };

  const execLogs = detail?.execution_logs || [];
  const stats = detail?.stats;

  const execRows = execLogs.map((log, idx) => ({
    id: log.id || `log-${idx}`,
    started_at: formatDateTime(log.started_at),
    duration: formatDuration(log.duration_ms),
    status: log.status,
    triggered_by: log.triggered_by,
    error: log.error_message || '-',
  }));

  return (
    <Theme theme="g100">
      <Header aria-label="Certus Terminal">
        <HeaderName href="/dashboard" prefix="Certus">
          Terminal
        </HeaderName>
        <HeaderGlobalBar>
          <span style={{ color: '#c6c6c6', fontSize: '0.875rem', marginRight: '1rem' }}>
            <Tag size="sm" type="gray">{user.role}</Tag>
            {user.email}
          </span>
          <HeaderGlobalAction aria-label="Sign Out" onClick={handleSignOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem' }}>
        <Button
          kind="ghost"
          size="sm"
          renderIcon={ArrowLeft}
          onClick={() => navigate('/admin/cron-jobs')}
          style={{ marginBottom: '0.5rem' }}
        >
          Cron Jobs
        </Button>

        {toast && (
          <InlineNotification
            kind={toast.kind}
            title={toast.title}
            onClose={() => setToast(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {error && (
          <InlineNotification kind="error" title={error} style={{ marginBottom: '1rem' }} />
        )}

        {loading ? (
          <InlineLoading description="Loading cron job..." />
        ) : job ? (
          <>
            {/* Job Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
              <div>
                <h1 style={{ color: '#f4f4f4', margin: 0 }}>{job.name}</h1>
                <p style={{ color: '#8d8d8d', margin: '0.25rem 0 0', fontFamily: 'monospace' }}>{job.job_key}</p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <Button
                  kind="primary"
                  size="sm"
                  renderIcon={Play}
                  onClick={handleRunNow}
                  disabled={running}
                >
                  {running ? 'Running...' : 'Run Now'}
                </Button>
                <Button
                  kind="secondary"
                  size="sm"
                  renderIcon={Edit}
                  onClick={openEdit}
                >
                  Edit
                </Button>
                <Button
                  kind={job.is_active ? 'danger--tertiary' : 'tertiary'}
                  size="sm"
                  renderIcon={job.is_active ? StopFilled : Renew}
                  onClick={() => {
                    if (job.is_active && job.is_critical) {
                      setShowDisableModal(true);
                    } else {
                      handleToggle();
                    }
                  }}
                  disabled={toggling}
                >
                  {toggling ? 'Toggling...' : job.is_active ? 'Disable' : 'Enable'}
                </Button>
              </div>
            </div>

            {/* Job Info Grid */}
            <Grid narrow style={{ marginBottom: '2rem' }}>
              <Column sm={4} md={4} lg={4}>
                <Tile style={{ marginBottom: '1rem' }}>
                  <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Health Status</div>
                  <HealthDot status={job.health_status || 'disabled'} />
                </Tile>
              </Column>
              <Column sm={4} md={4} lg={4}>
                <Tile style={{ marginBottom: '1rem' }}>
                  <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Schedule</div>
                  <div style={{ color: '#f4f4f4' }}>
                    {job.schedule_human || job.cron_expression}
                    <span style={{ color: '#8d8d8d', marginLeft: '0.5rem', fontFamily: 'monospace', fontSize: '0.8rem' }}>
                      ({job.cron_expression})
                    </span>
                  </div>
                </Tile>
              </Column>
              <Column sm={4} md={4} lg={4}>
                <Tile style={{ marginBottom: '1rem' }}>
                  <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Edge Function</div>
                  <code style={{ color: '#78a9ff' }}>{job.edge_function_slug}</code>
                </Tile>
              </Column>
              <Column sm={4} md={4} lg={4}>
                <Tile style={{ marginBottom: '1rem' }}>
                  <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Category</div>
                  <Tag size="sm" type="blue">{job.category}</Tag>
                  {job.is_critical && <Tag size="sm" type="red" style={{ marginLeft: '0.25rem' }}>Critical</Tag>}
                </Tile>
              </Column>
              <Column sm={4} md={4} lg={4}>
                <Tile style={{ marginBottom: '1rem' }}>
                  <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Last Execution</div>
                  <div style={{ color: '#f4f4f4' }}>
                    {job.last_execution_at ? formatDateTime(job.last_execution_at) : 'Never'}
                  </div>
                </Tile>
              </Column>
              <Column sm={4} md={4} lg={4}>
                <Tile style={{ marginBottom: '1rem' }}>
                  <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Consecutive Failures</div>
                  <div style={{
                    color: job.consecutive_failures >= 3 ? '#da1e28'
                      : job.consecutive_failures >= 1 ? '#f1c21b'
                      : '#24a148',
                    fontSize: '1.5rem',
                    fontWeight: 600,
                  }}>
                    {job.consecutive_failures}
                    <span style={{ fontSize: '0.875rem', color: '#8d8d8d', marginLeft: '0.25rem' }}>
                      / {job.max_consecutive_failures} max
                    </span>
                  </div>
                </Tile>
              </Column>
            </Grid>

            {/* Description */}
            {job.description && (
              <Tile style={{ marginBottom: '1.5rem' }}>
                <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Description</div>
                <div style={{ color: '#c6c6c6' }}>{job.description}</div>
              </Tile>
            )}

            {/* Alert Config */}
            <Tile style={{ marginBottom: '1.5rem' }}>
              <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginBottom: '0.5rem' }}>Alert Configuration</div>
              <div style={{ color: '#c6c6c6', display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
                <span>Alert on failure: <strong>{job.alert_on_failure ? 'Yes' : 'No'}</strong></span>
                <span>Alert after: <strong>{job.alert_after_failures} failure(s)</strong></span>
                <span>Auto-disable after: <strong>{job.max_consecutive_failures} failure(s)</strong></span>
                {job.alert_email && <span>Alert email: <strong>{job.alert_email}</strong></span>}
              </div>
            </Tile>

            {/* Stats */}
            {stats && stats.total_executions > 0 && (
              <Grid narrow style={{ marginBottom: '2rem' }}>
                <Column sm={2} md={2} lg={2}>
                  <Tile style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#f4f4f4' }}>
                      {stats.total_executions}
                    </div>
                    <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Total Runs</div>
                  </Tile>
                </Column>
                <Column sm={2} md={2} lg={2}>
                  <Tile style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#24a148' }}>
                      {stats.success_rate}%
                    </div>
                    <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Success Rate</div>
                  </Tile>
                </Column>
                <Column sm={2} md={2} lg={2}>
                  <Tile style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#da1e28' }}>
                      {stats.failure_rate}%
                    </div>
                    <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Failure Rate</div>
                  </Tile>
                </Column>
                <Column sm={2} md={2} lg={2}>
                  <Tile style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#78a9ff' }}>
                      {formatDuration(stats.avg_duration_ms)}
                    </div>
                    <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Avg Duration</div>
                  </Tile>
                </Column>
                <Column sm={2} md={2} lg={2}>
                  <Tile style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#c6c6c6' }}>
                      {formatDuration(stats.min_duration_ms)}
                    </div>
                    <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Min Duration</div>
                  </Tile>
                </Column>
                <Column sm={2} md={2} lg={2}>
                  <Tile style={{ textAlign: 'center' }}>
                    <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#c6c6c6' }}>
                      {formatDuration(stats.max_duration_ms)}
                    </div>
                    <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Max Duration</div>
                  </Tile>
                </Column>
              </Grid>
            )}

            {/* Execution History */}
            <h2 style={{ color: '#f4f4f4', marginBottom: '1rem' }}>Execution History</h2>
            {execRows.length === 0 ? (
              <Tile>
                <p style={{ color: '#8d8d8d' }}>No execution logs yet.</p>
              </Tile>
            ) : (
              <DataTable rows={execRows} headers={EXEC_HEADERS}>
                {({ rows: tableRows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                  <TableContainer>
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
                        {tableRows.map((row) => (
                          <TableRow {...getRowProps({ row })} key={row.id}>
                            {row.cells.map((cell) => {
                              if (cell.info.header === 'status') {
                                const kind = STATUS_TAG[cell.value as string] || 'gray';
                                return (
                                  <TableCell key={cell.id}>
                                    <Tag size="sm" type={kind}>{cell.value}</Tag>
                                  </TableCell>
                                );
                              }
                              if (cell.info.header === 'error') {
                                const val = cell.value as string;
                                return (
                                  <TableCell key={cell.id}>
                                    <span style={{
                                      color: val !== '-' ? '#da1e28' : '#8d8d8d',
                                      fontSize: '0.8rem',
                                      maxWidth: '300px',
                                      overflow: 'hidden',
                                      textOverflow: 'ellipsis',
                                      whiteSpace: 'nowrap',
                                      display: 'inline-block',
                                    }}>
                                      {val}
                                    </span>
                                  </TableCell>
                                );
                              }
                              return <TableCell key={cell.id}>{cell.value}</TableCell>;
                            })}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </DataTable>
            )}
          </>
        ) : (
          <InlineNotification kind="error" title="Cron job not found" />
        )}
      </div>

      {/* Edit Modal */}
      <Modal
        open={showEditModal}
        onRequestClose={() => setShowEditModal(false)}
        onRequestSubmit={handleSave}
        modalHeading="Edit Cron Job"
        primaryButtonText={saving ? 'Saving...' : 'Save'}
        primaryButtonDisabled={saving}
        secondaryButtonText="Cancel"
        size="lg"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <TextInput
            id="edit-name"
            labelText="Name"
            value={formName}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormName(e.target.value)}
          />
          <TextArea
            id="edit-description"
            labelText="Description"
            value={formDescription}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormDescription(e.target.value)}
          />
          <Select
            id="edit-category"
            labelText="Category"
            value={formCategory}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormCategory(e.target.value)}
          >
            {CATEGORIES.map((c) => (
              <SelectItem key={c} value={c} text={c.charAt(0).toUpperCase() + c.slice(1)} />
            ))}
          </Select>
          <TextInput
            id="edit-cron"
            labelText="Cron Expression"
            value={formCron}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormCron(e.target.value)}
            helperText="5-field: minute hour day-of-month month day-of-week"
          />
          <TextInput
            id="edit-slug"
            labelText="Edge Function Slug"
            value={formSlug}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormSlug(e.target.value)}
          />
          <Checkbox
            id="edit-is-critical"
            labelText="Critical Job"
            checked={formIsCritical}
            onChange={(_: unknown, { checked }: { checked: boolean }) => setFormIsCritical(checked)}
          />
          <Checkbox
            id="edit-alert"
            labelText="Alert on Failure"
            checked={formAlertOnFailure}
            onChange={(_: unknown, { checked }: { checked: boolean }) => setFormAlertOnFailure(checked)}
          />
          {formAlertOnFailure && (
            <>
              <TextInput
                id="edit-alert-email"
                labelText="Alert Email"
                value={formAlertEmail}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormAlertEmail(e.target.value)}
              />
              <NumberInput
                id="edit-alert-after"
                label="Alert After N Failures"
                min={1}
                max={10}
                value={formAlertAfterFailures}
                onChange={(_: unknown, { value }: { value: number }) => setFormAlertAfterFailures(value)}
              />
            </>
          )}
          <NumberInput
            id="edit-max-failures"
            label="Auto-Disable After N Failures"
            min={1}
            max={50}
            value={formMaxFailures}
            onChange={(_: unknown, { value }: { value: number }) => setFormMaxFailures(value)}
          />
        </div>
      </Modal>

      {/* Disable Critical Job Confirmation */}
      <Modal
        open={showDisableModal}
        onRequestClose={() => setShowDisableModal(false)}
        onRequestSubmit={handleToggle}
        modalHeading="Disable Critical Cron Job"
        primaryButtonText="Disable"
        secondaryButtonText="Cancel"
        danger
        size="sm"
      >
        <p style={{ color: '#c6c6c6' }}>
          <strong>{job?.name}</strong> is marked as critical. Disabling it may affect system operations.
          Are you sure you want to disable this job?
        </p>
      </Modal>
    </Theme>
  );
}
