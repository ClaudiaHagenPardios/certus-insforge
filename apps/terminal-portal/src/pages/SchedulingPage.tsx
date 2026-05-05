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
  Select,
  SelectItem,
  DatePicker,
  DatePickerInput,
  Toggle,
  InlineNotification,
  InlineLoading,
  Tile,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  Close,
  Time,
  Calendar,
  Renew,
  CheckmarkOutline,
  ErrorOutline,
  WarningAlt,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { schedulingSDK } from '../lib/sdk';
import type { ScheduledDelivery } from '../sdk/index';

// ---------------------------------------------------------------------------
// Item type labels (from config in production, hardcoded labels for display only)
// ---------------------------------------------------------------------------

const ITEM_TYPE_LABELS: Record<string, string> = {
  notice: 'Notice',
  mailbox_message: 'Mailbox Message',
  chat_response: 'Chat Response',
  annex_request: 'Annex Request',
  document_assignment: 'Document Assignment',
  signing_request: 'Signing Request',
  deadline_change: 'Deadline Change',
  custom: 'Custom',
};

const STATUS_TAG_TYPE: Record<string, string> = {
  scheduled: 'blue',
  delivered: 'green',
  failed: 'red',
  cancelled: 'gray',
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function SchedulingPage() {
  const navigate = useNavigate();
  const { caseId } = useParams<{ caseId: string }>();
  const { user, signOut } = useAuth();

  const [deliveries, setDeliveries] = useState<ScheduledDelivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Create modal
  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    itemType: 'notice',
    itemId: '',
    scheduledAt: '',
    scheduledTime: '09:00',
    timezone: 'UTC',
    notifyEmail: true,
    notifyMailbox: true,
    notifyRealtime: true,
  });
  const [creating, setCreating] = useState(false);

  // Reschedule modal
  const [showReschedule, setShowReschedule] = useState(false);
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('09:00');
  const [rescheduling, setRescheduling] = useState(false);

  useEffect(() => {
    loadDeliveries();
  }, [caseId, filter]);

  async function loadDeliveries() {
    if (!caseId) return;
    setLoading(true);
    setError(null);
    try {
      const filters: Record<string, string> = {};
      if (filter !== 'all') filters.status = filter;
      const res = await schedulingSDK.list(caseId, filters);
      setDeliveries(res.deliveries);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate() {
    if (!caseId || !createForm.itemId || !createForm.scheduledAt) return;
    setCreating(true);
    setError(null);
    try {
      const scheduledAt = new Date(`${createForm.scheduledAt}T${createForm.scheduledTime}:00Z`).toISOString();
      await schedulingSDK.create({
        caseId,
        itemType: createForm.itemType,
        itemId: createForm.itemId,
        scheduledAt,
        timezone: createForm.timezone,
        notifyEmail: createForm.notifyEmail,
        notifyMailbox: createForm.notifyMailbox,
        notifyRealtime: createForm.notifyRealtime,
      });
      setSuccess('Delivery scheduled successfully');
      setShowCreate(false);
      setCreateForm({
        itemType: 'notice',
        itemId: '',
        scheduledAt: '',
        scheduledTime: '09:00',
        timezone: 'UTC',
        notifyEmail: true,
        notifyMailbox: true,
        notifyRealtime: true,
      });
      await loadDeliveries();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
    } finally {
      setCreating(false);
    }
  }

  async function handleCancel(id: string) {
    setError(null);
    try {
      await schedulingSDK.cancel(id);
      setSuccess('Delivery cancelled');
      await loadDeliveries();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
    }
  }

  async function handleReschedule() {
    if (!rescheduleId || !rescheduleDate) return;
    setRescheduling(true);
    setError(null);
    try {
      const scheduledAt = new Date(`${rescheduleDate}T${rescheduleTime}:00Z`).toISOString();
      await schedulingSDK.update(rescheduleId, { scheduledAt });
      setSuccess('Delivery rescheduled successfully');
      setShowReschedule(false);
      setRescheduleId(null);
      await loadDeliveries();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
    } finally {
      setRescheduling(false);
    }
  }

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const filtered = deliveries.filter((d) => {
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        d.item_type.toLowerCase().includes(term) ||
        d.item_id.toLowerCase().includes(term) ||
        d.status.toLowerCase().includes(term)
      );
    }
    return true;
  });

  const headers = [
    { key: 'item_type', header: 'Type' },
    { key: 'item_id', header: 'Item ID' },
    { key: 'scheduled_at', header: 'Scheduled At' },
    { key: 'status', header: 'Status' },
    { key: 'delivered_at', header: 'Delivered At' },
    { key: 'notifications', header: 'Notifications' },
    { key: 'actions', header: 'Actions' },
  ];

  const rows = filtered.map((d) => ({
    id: d.id,
    item_type: ITEM_TYPE_LABELS[d.item_type] || d.item_type,
    item_id: d.item_id.length > 20 ? `${d.item_id.slice(0, 20)}...` : d.item_id,
    scheduled_at: new Date(d.scheduled_at).toLocaleString(),
    status: d.status,
    delivered_at: d.delivered_at ? new Date(d.delivered_at).toLocaleString() : '-',
    notifications: [
      d.notify_email ? 'Email' : null,
      d.notify_mailbox ? 'Mailbox' : null,
      d.notify_realtime ? 'Realtime' : null,
    ].filter(Boolean).join(', ') || 'None',
    actions: d.status,
  }));

  // Timeline stats
  const scheduled = deliveries.filter((d) => d.status === 'scheduled').length;
  const delivered = deliveries.filter((d) => d.status === 'delivered').length;
  const failed = deliveries.filter((d) => d.status === 'failed').length;
  const cancelled = deliveries.filter((d) => d.status === 'cancelled').length;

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
            Scheduling Engine {caseId ? `- Case ${caseId.slice(0, 12)}...` : ''}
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

        {/* Stats tiles */}
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
          <Tile style={{ flex: '1', minWidth: '140px', textAlign: 'center' }}>
            <Time size={24} />
            <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem' }}>{scheduled}</div>
            <div style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>Scheduled</div>
          </Tile>
          <Tile style={{ flex: '1', minWidth: '140px', textAlign: 'center' }}>
            <CheckmarkOutline size={24} />
            <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#24a148' }}>{delivered}</div>
            <div style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>Delivered</div>
          </Tile>
          <Tile style={{ flex: '1', minWidth: '140px', textAlign: 'center' }}>
            <ErrorOutline size={24} />
            <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#da1e28' }}>{failed}</div>
            <div style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>Failed</div>
          </Tile>
          <Tile style={{ flex: '1', minWidth: '140px', textAlign: 'center' }}>
            <WarningAlt size={24} />
            <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '0.25rem', color: '#6f6f6f' }}>{cancelled}</div>
            <div style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>Cancelled</div>
          </Tile>
        </div>

        {/* Filter tabs */}
        <Tabs>
          <TabList aria-label="Filter status">
            <Tab onClick={() => setFilter('all')}>All</Tab>
            <Tab onClick={() => setFilter('scheduled')}>Scheduled</Tab>
            <Tab onClick={() => setFilter('delivered')}>Delivered</Tab>
            <Tab onClick={() => setFilter('failed')}>Failed</Tab>
            <Tab onClick={() => setFilter('cancelled')}>Cancelled</Tab>
          </TabList>
          <TabPanels>
            {['all', 'scheduled', 'delivered', 'failed', 'cancelled'].map((tab) => (
              <TabPanel key={tab}>
                {loading ? (
                  <InlineLoading description="Loading scheduled deliveries..." />
                ) : (
                  <DataTable rows={rows} headers={headers}>
                    {({ rows: tableRows, headers: tableHeaders, getHeaderProps, getRowProps, getTableProps, getTableContainerProps }) => (
                      <TableContainer {...getTableContainerProps()}>
                        <TableToolbar>
                          <TableToolbarContent>
                            <TableToolbarSearch
                              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
                              placeholder="Search deliveries..."
                            />
                            <Button
                              kind="primary"
                              size="sm"
                              renderIcon={Add}
                              onClick={() => setShowCreate(true)}
                            >
                              Schedule New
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
                              const delivery = filtered.find((d) => d.id === row.id);
                              return (
                                <TableRow key={row.id} {...getRowProps({ row })}>
                                  {row.cells.map((cell) => {
                                    if (cell.info.header === 'status') {
                                      return (
                                        <TableCell key={cell.id}>
                                          <Tag type={STATUS_TAG_TYPE[cell.value] || 'gray'} size="sm">
                                            {cell.value}
                                          </Tag>
                                        </TableCell>
                                      );
                                    }
                                    if (cell.info.header === 'actions' && delivery?.status === 'scheduled') {
                                      return (
                                        <TableCell key={cell.id}>
                                          <Button
                                            kind="ghost"
                                            size="sm"
                                            renderIcon={Renew}
                                            onClick={() => {
                                              setRescheduleId(delivery.id);
                                              setShowReschedule(true);
                                            }}
                                          >
                                            Reschedule
                                          </Button>
                                          <Button
                                            kind="danger--ghost"
                                            size="sm"
                                            renderIcon={Close}
                                            onClick={() => handleCancel(delivery.id)}
                                          >
                                            Cancel
                                          </Button>
                                        </TableCell>
                                      );
                                    }
                                    if (cell.info.header === 'actions') {
                                      return <TableCell key={cell.id}>-</TableCell>;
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
              </TabPanel>
            ))}
          </TabPanels>
        </Tabs>

        {/* Create Modal */}
        <Modal
          open={showCreate}
          modalHeading="Schedule New Delivery"
          primaryButtonText={creating ? 'Scheduling...' : 'Schedule'}
          secondaryButtonText="Cancel"
          onRequestClose={() => setShowCreate(false)}
          onRequestSubmit={handleCreate}
          primaryButtonDisabled={creating || !createForm.itemId || !createForm.scheduledAt}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <Select
              id="item-type"
              labelText="Item Type"
              value={createForm.itemType}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                setCreateForm({ ...createForm, itemType: e.target.value })
              }
            >
              {Object.entries(ITEM_TYPE_LABELS).map(([value, label]) => (
                <SelectItem key={value} value={value} text={label} />
              ))}
            </Select>
            <TextInput
              id="item-id"
              labelText="Item ID"
              placeholder="ID of the item to deliver"
              value={createForm.itemId}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setCreateForm({ ...createForm, itemId: e.target.value })
              }
            />
            <TextInput
              id="scheduled-date"
              labelText="Scheduled Date (YYYY-MM-DD)"
              placeholder="2026-04-15"
              value={createForm.scheduledAt}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setCreateForm({ ...createForm, scheduledAt: e.target.value })
              }
            />
            <TextInput
              id="scheduled-time"
              labelText="Scheduled Time (HH:MM)"
              placeholder="09:00"
              value={createForm.scheduledTime}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setCreateForm({ ...createForm, scheduledTime: e.target.value })
              }
            />
            <Select
              id="timezone"
              labelText="Timezone"
              value={createForm.timezone}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                setCreateForm({ ...createForm, timezone: e.target.value })
              }
            >
              <SelectItem value="UTC" text="UTC" />
              <SelectItem value="Europe/London" text="Europe/London" />
              <SelectItem value="Europe/Berlin" text="Europe/Berlin" />
              <SelectItem value="Australia/Sydney" text="Australia/Sydney" />
              <SelectItem value="America/New_York" text="America/New York" />
              <SelectItem value="America/Toronto" text="America/Toronto" />
              <SelectItem value="Asia/Hong_Kong" text="Asia/Hong Kong" />
            </Select>
            <Toggle
              id="notify-email"
              labelText="Notify via Email"
              toggled={createForm.notifyEmail}
              onToggle={(val: boolean) => setCreateForm({ ...createForm, notifyEmail: val })}
            />
            <Toggle
              id="notify-mailbox"
              labelText="Notify via Mailbox"
              toggled={createForm.notifyMailbox}
              onToggle={(val: boolean) => setCreateForm({ ...createForm, notifyMailbox: val })}
            />
            <Toggle
              id="notify-realtime"
              labelText="Notify via Realtime"
              toggled={createForm.notifyRealtime}
              onToggle={(val: boolean) => setCreateForm({ ...createForm, notifyRealtime: val })}
            />
          </div>
        </Modal>

        {/* Reschedule Modal */}
        <Modal
          open={showReschedule}
          modalHeading="Reschedule Delivery"
          primaryButtonText={rescheduling ? 'Rescheduling...' : 'Reschedule'}
          secondaryButtonText="Cancel"
          onRequestClose={() => { setShowReschedule(false); setRescheduleId(null); }}
          onRequestSubmit={handleReschedule}
          primaryButtonDisabled={rescheduling || !rescheduleDate}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <TextInput
              id="reschedule-date"
              labelText="New Date (YYYY-MM-DD)"
              placeholder="2026-04-20"
              value={rescheduleDate}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRescheduleDate(e.target.value)}
            />
            <TextInput
              id="reschedule-time"
              labelText="New Time (HH:MM)"
              placeholder="09:00"
              value={rescheduleTime}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRescheduleTime(e.target.value)}
            />
          </div>
        </Modal>
      </div>
    </Theme>
  );
}
