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
  Toggle,
  Modal,
  TextInput,
  TextArea,
  Select,
  SelectItem,
  NumberInput,
  Checkbox,
  InlineNotification,
  InlineLoading,
  Dropdown,
  Tile,
  Grid,
  Column,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  Play,
  View,
  Renew,
  CheckmarkFilled,
  WarningAlt,
  ErrorFilled,
  Subtract,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { cronRegistrySDK } from '../lib/sdk';
import type { CronJob, CronJobInput, CronListResponse } from '../sdk/index';

const CATEGORY_TAG_KIND: Record<string, 'green' | 'blue' | 'magenta' | 'cyan' | 'purple' | 'gray' | 'teal' | 'red'> = {
  system: 'blue',
  cp: 'green',
  company: 'purple',
  customer: 'cyan',
  scheduling: 'magenta',
  maintenance: 'gray',
  analytics: 'teal',
  custom: 'red',
};

const CATEGORIES = ['system', 'cp', 'company', 'customer', 'scheduling', 'maintenance', 'analytics', 'custom'];

const HEADERS = [
  { key: 'job_key', header: 'Job Key' },
  { key: 'name', header: 'Name' },
  { key: 'category', header: 'Category' },
  { key: 'schedule', header: 'Schedule' },
  { key: 'last_run', header: 'Last Run' },
  { key: 'duration', header: 'Duration' },
  { key: 'status', header: 'Status' },
  { key: 'failures', header: 'Failures' },
  { key: 'active', header: 'Active' },
  { key: 'actions', header: '' },
];

function formatDuration(ms: number | null): string {
  if (ms === null || ms === undefined) return '-';
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatRelativeTime(dateStr: string | null): string {
  if (!dateStr) return 'Never';
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${diffDays}d ago`;
}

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
          width: '8px',
          height: '8px',
          borderRadius: '50%',
          backgroundColor: colors[status] || '#8d8d8d',
        }}
      />
      {labels[status] || status}
    </span>
  );
}

export default function CronRegistryPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [data, setData] = useState<CronListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('');

  // Create/Edit modal
  const [showModal, setShowModal] = useState(false);
  const [editJob, setEditJob] = useState<CronJob | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [formJobKey, setFormJobKey] = useState('');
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

  // Toggling / running state
  const [togglingJobs, setTogglingJobs] = useState<Set<string>>(new Set());
  const [runningJobs, setRunningJobs] = useState<Set<string>>(new Set());

  // Run Now confirmation
  const [showRunModal, setShowRunModal] = useState(false);
  const [runTarget, setRunTarget] = useState<CronJob | null>(null);

  const loadJobs = useCallback(async () => {
    try {
      setLoading(true);
      const filters: { category?: string } = {};
      if (filterCategory) filters.category = filterCategory;
      const result = await cronRegistrySDK.list(filters);
      setData(result);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load cron jobs');
    } finally {
      setLoading(false);
    }
  }, [filterCategory]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const openCreate = () => {
    setEditJob(null);
    setFormJobKey('');
    setFormName('');
    setFormDescription('');
    setFormCategory('custom');
    setFormCron('');
    setFormSlug('');
    setFormIsCritical(false);
    setFormAlertOnFailure(true);
    setFormAlertEmail('');
    setFormAlertAfterFailures(1);
    setFormMaxFailures(3);
    setShowModal(true);
  };

  const openEdit = (job: CronJob) => {
    setEditJob(job);
    setFormJobKey(job.job_key);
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
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!formJobKey.trim() || !formName.trim() || !formCron.trim() || !formSlug.trim()) {
      setToast({ kind: 'error', title: 'Please fill in all required fields' });
      return;
    }

    try {
      setSaving(true);
      const input: CronJobInput = {
        jobKey: formJobKey.trim(),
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
      const result = await cronRegistrySDK.save(input);
      setToast({ kind: 'success', title: result.isUpdate ? 'Cron job updated' : 'Cron job created' });
      setShowModal(false);
      loadJobs();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Failed to save' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (job: CronJob) => {
    const jobKey = job.job_key;
    setTogglingJobs((prev) => new Set(prev).add(jobKey));
    try {
      const result = await cronRegistrySDK.toggle(jobKey, !job.is_active);
      if (result.changed) {
        setToast({ kind: 'success', title: `${job.name} ${result.active ? 'enabled' : 'disabled'}` });
      }
      loadJobs();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Toggle failed' });
    } finally {
      setTogglingJobs((prev) => {
        const next = new Set(prev);
        next.delete(jobKey);
        return next;
      });
    }
  };

  const handleRunNow = async () => {
    if (!runTarget) return;
    const jobKey = runTarget.job_key;
    setShowRunModal(false);
    setRunningJobs((prev) => new Set(prev).add(jobKey));
    try {
      const result = await cronRegistrySDK.executeManual(jobKey);
      setToast({
        kind: result.success ? 'success' : 'error',
        title: result.success
          ? `${runTarget.name} executed successfully (${result.duration_ms}ms)`
          : `${runTarget.name} execution failed: ${result.error || 'Unknown error'}`,
      });
      loadJobs();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Execution failed' });
    } finally {
      setRunningJobs((prev) => {
        const next = new Set(prev);
        next.delete(jobKey);
        return next;
      });
    }
  };

  const jobs = data?.jobs || [];
  const filtered = searchTerm
    ? jobs.filter(
        (j) =>
          j.job_key.toLowerCase().includes(searchTerm.toLowerCase()) ||
          j.name.toLowerCase().includes(searchTerm.toLowerCase()),
      )
    : jobs;

  const rows = filtered.map((job) => ({
    id: job.id,
    job_key: job.job_key,
    name: job.name,
    category: job.category,
    schedule: job.schedule_human || job.cron_expression,
    last_run: formatRelativeTime(job.last_execution_at),
    duration: formatDuration(job.last_execution_duration_ms),
    status: job.health_status || 'disabled',
    failures: job.consecutive_failures,
    active: job.is_active,
    actions: '',
    _raw: job,
  }));

  const summary = data?.summary;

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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div>
            <Button
              kind="ghost"
              size="sm"
              renderIcon={ArrowLeft}
              onClick={() => navigate('/dashboard')}
            >
              Dashboard
            </Button>
            <h1 style={{ color: '#f4f4f4', margin: '0.5rem 0 0' }}>Cron Job Registry</h1>
          </div>
          <Button renderIcon={Add} onClick={openCreate}>
            Create Job
          </Button>
        </div>

        {/* Health Summary */}
        {summary && (
          <Grid narrow style={{ marginBottom: '1.5rem' }}>
            <Column sm={1} md={2} lg={3}>
              <Tile style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', fontWeight: 600, color: '#24a148' }}>
                  {summary.healthy}
                </div>
                <div style={{ color: '#c6c6c6', fontSize: '0.875rem' }}>Healthy</div>
              </Tile>
            </Column>
            <Column sm={1} md={2} lg={3}>
              <Tile style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', fontWeight: 600, color: '#f1c21b' }}>
                  {summary.warning}
                </div>
                <div style={{ color: '#c6c6c6', fontSize: '0.875rem' }}>Warning</div>
              </Tile>
            </Column>
            <Column sm={1} md={2} lg={3}>
              <Tile style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', fontWeight: 600, color: '#da1e28' }}>
                  {summary.critical}
                </div>
                <div style={{ color: '#c6c6c6', fontSize: '0.875rem' }}>Critical</div>
              </Tile>
            </Column>
            <Column sm={1} md={2} lg={3}>
              <Tile style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', fontWeight: 600, color: '#8d8d8d' }}>
                  {summary.disabled}
                </div>
                <div style={{ color: '#c6c6c6', fontSize: '0.875rem' }}>Disabled</div>
              </Tile>
            </Column>
          </Grid>
        )}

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
          <InlineLoading description="Loading cron jobs..." />
        ) : (
          <DataTable rows={rows} headers={HEADERS}>
            {({ rows: tableRows, headers, getTableProps, getHeaderProps, getRowProps }) => (
              <TableContainer>
                <TableToolbar>
                  <TableToolbarContent>
                    <TableToolbarSearch
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
                      placeholder="Search by key or name..."
                    />
                    <Dropdown
                      id="category-filter"
                      titleText=""
                      label="All Categories"
                      items={['', ...CATEGORIES]}
                      itemToString={(item: string) => item ? item.charAt(0).toUpperCase() + item.slice(1) : 'All Categories'}
                      selectedItem={filterCategory}
                      onChange={({ selectedItem }: { selectedItem: string }) => setFilterCategory(selectedItem || '')}
                      size="sm"
                      style={{ minWidth: '180px' }}
                    />
                    <Button
                      kind="ghost"
                      renderIcon={Renew}
                      iconDescription="Refresh"
                      hasIconOnly
                      onClick={loadJobs}
                      size="sm"
                    />
                  </TableToolbarContent>
                </TableToolbar>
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
                    {tableRows.map((row) => {
                      const raw = filtered.find((j) => j.id === row.id);
                      return (
                        <TableRow {...getRowProps({ row })} key={row.id}>
                          {row.cells.map((cell) => {
                            if (cell.info.header === 'category') {
                              const kind = CATEGORY_TAG_KIND[cell.value as string] || 'gray';
                              return (
                                <TableCell key={cell.id}>
                                  <Tag size="sm" type={kind}>{cell.value}</Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'status') {
                              return (
                                <TableCell key={cell.id}>
                                  <HealthDot status={cell.value as string} />
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'failures') {
                              const val = cell.value as number;
                              return (
                                <TableCell key={cell.id}>
                                  <span style={{ color: val >= 3 ? '#da1e28' : val >= 1 ? '#f1c21b' : '#c6c6c6' }}>
                                    {val}
                                  </span>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'active' && raw) {
                              return (
                                <TableCell key={cell.id}>
                                  {togglingJobs.has(raw.job_key) ? (
                                    <InlineLoading />
                                  ) : (
                                    <Toggle
                                      id={`toggle-${raw.job_key}`}
                                      size="sm"
                                      toggled={raw.is_active}
                                      onToggle={() => handleToggle(raw)}
                                      labelA=""
                                      labelB=""
                                    />
                                  )}
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'actions' && raw) {
                              return (
                                <TableCell key={cell.id}>
                                  <div style={{ display: 'flex', gap: '4px' }}>
                                    <Button
                                      kind="ghost"
                                      size="sm"
                                      hasIconOnly
                                      renderIcon={Play}
                                      iconDescription="Run Now"
                                      disabled={runningJobs.has(raw.job_key)}
                                      onClick={() => {
                                        setRunTarget(raw);
                                        setShowRunModal(true);
                                      }}
                                    />
                                    <Button
                                      kind="ghost"
                                      size="sm"
                                      hasIconOnly
                                      renderIcon={View}
                                      iconDescription="View Detail"
                                      onClick={() => navigate(`/admin/cron-jobs/${encodeURIComponent(raw.job_key)}`)}
                                    />
                                  </div>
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
      </div>

      {/* Create/Edit Modal */}
      <Modal
        open={showModal}
        onRequestClose={() => setShowModal(false)}
        onRequestSubmit={handleSave}
        modalHeading={editJob ? 'Edit Cron Job' : 'Create Cron Job'}
        primaryButtonText={saving ? 'Saving...' : 'Save'}
        primaryButtonDisabled={saving}
        secondaryButtonText="Cancel"
        size="lg"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <TextInput
            id="form-job-key"
            labelText="Job Key"
            placeholder="e.g. cp.my_new_job"
            value={formJobKey}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormJobKey(e.target.value)}
            disabled={!!editJob}
          />
          <TextInput
            id="form-name"
            labelText="Name"
            placeholder="Human-readable name"
            value={formName}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormName(e.target.value)}
          />
          <TextArea
            id="form-description"
            labelText="Description"
            placeholder="What does this job do?"
            value={formDescription}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormDescription(e.target.value)}
          />
          <Select
            id="form-category"
            labelText="Category"
            value={formCategory}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormCategory(e.target.value)}
          >
            {CATEGORIES.map((c) => (
              <SelectItem key={c} value={c} text={c.charAt(0).toUpperCase() + c.slice(1)} />
            ))}
          </Select>
          <TextInput
            id="form-cron"
            labelText="Cron Expression (5-field)"
            placeholder="*/5 * * * *"
            value={formCron}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormCron(e.target.value)}
            helperText="minute hour day-of-month month day-of-week"
          />
          <TextInput
            id="form-slug"
            labelText="Edge Function Slug"
            placeholder="my-edge-function"
            value={formSlug}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormSlug(e.target.value)}
          />
          <Checkbox
            id="form-is-critical"
            labelText="Critical Job (high-severity alerts on failure)"
            checked={formIsCritical}
            onChange={(_: unknown, { checked }: { checked: boolean }) => setFormIsCritical(checked)}
          />
          <Checkbox
            id="form-alert-on-failure"
            labelText="Alert on Failure"
            checked={formAlertOnFailure}
            onChange={(_: unknown, { checked }: { checked: boolean }) => setFormAlertOnFailure(checked)}
          />
          {formAlertOnFailure && (
            <>
              <TextInput
                id="form-alert-email"
                labelText="Alert Email"
                placeholder="ops@certus.com"
                value={formAlertEmail}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormAlertEmail(e.target.value)}
              />
              <NumberInput
                id="form-alert-after"
                label="Alert After N Failures"
                min={1}
                max={10}
                value={formAlertAfterFailures}
                onChange={(_: unknown, { value }: { value: number }) => setFormAlertAfterFailures(value)}
              />
            </>
          )}
          <NumberInput
            id="form-max-failures"
            label="Auto-Disable After N Failures"
            min={1}
            max={50}
            value={formMaxFailures}
            onChange={(_: unknown, { value }: { value: number }) => setFormMaxFailures(value)}
          />
        </div>
      </Modal>

      {/* Run Now Confirmation */}
      <Modal
        open={showRunModal}
        onRequestClose={() => setShowRunModal(false)}
        onRequestSubmit={handleRunNow}
        modalHeading="Run Cron Job Now"
        primaryButtonText="Run Now"
        secondaryButtonText="Cancel"
        danger={false}
        size="sm"
      >
        <p style={{ color: '#c6c6c6' }}>
          Manually trigger <strong>{runTarget?.name}</strong> ({runTarget?.job_key})?
          This will call the edge function <code>{runTarget?.edge_function_slug}</code> immediately.
        </p>
      </Modal>
    </Theme>
  );
}
