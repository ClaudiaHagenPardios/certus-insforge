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
  Modal,
  TextInput,
  TextArea,
  Select,
  SelectItem,
  NumberInput,
  Checkbox,
  InlineNotification,
  InlineLoading,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  Tile,
  Grid,
  Column,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  Edit,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { eventBusSDK } from '../lib/sdk';
import type {
  EventChannel,
  EventChannelInput,
  EventType,
  EventTypeInput,
  EventBusChannelsResponse,
  EventBusEventTypesResponse,
} from '../sdk/index';

const CATEGORY_TAG_KIND: Record<string, 'green' | 'blue' | 'magenta' | 'cyan' | 'purple' | 'gray' | 'teal' | 'red' | 'warm-gray' | 'high-contrast'> = {
  case: 'green',
  mailbox: 'blue',
  chat: 'cyan',
  signing: 'magenta',
  company: 'purple',
  customer: 'teal',
  terminal: 'gray',
  scheduling: 'warm-gray',
  system: 'red',
  custom: 'high-contrast',
};

const SEVERITY_TAG_KIND: Record<string, 'green' | 'blue' | 'gray' | 'warm-gray' | 'red' | 'magenta'> = {
  debug: 'gray',
  info: 'blue',
  warning: 'warm-gray',
  error: 'red',
  critical: 'magenta',
};

const CATEGORIES = ['case', 'mailbox', 'chat', 'signing', 'company', 'customer', 'terminal', 'scheduling', 'system', 'custom'];
const SEVERITIES = ['debug', 'info', 'warning', 'error', 'critical'];

const CHANNEL_HEADERS = [
  { key: 'channel_pattern', header: 'Channel Pattern' },
  { key: 'name', header: 'Name' },
  { key: 'category', header: 'Category' },
  { key: 'portals', header: 'Portals' },
  { key: 'subscribers', header: 'Subscribers' },
  { key: 'last_event', header: 'Last Event' },
  { key: 'count_24h', header: '24h Count' },
  { key: 'active', header: 'Active' },
];

const EVENT_TYPE_HEADERS = [
  { key: 'event_key', header: 'Event Key' },
  { key: 'name', header: 'Name' },
  { key: 'channel', header: 'Channel' },
  { key: 'severity', header: 'Severity' },
  { key: 'log_payload', header: 'Log Payload' },
  { key: 'active', header: 'Active' },
];

function formatTimeAgo(isoStr: string | null): string {
  if (!isoStr) return '-';
  const diff = Date.now() - new Date(isoStr).getTime();
  if (diff < 60_000) return 'just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  return `${Math.floor(diff / 86_400_000)}d ago`;
}

export default function EventBusPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  // Channels state
  const [channelsData, setChannelsData] = useState<EventBusChannelsResponse | null>(null);
  const [channelsLoading, setChannelsLoading] = useState(true);
  const [channelsError, setChannelsError] = useState<string | null>(null);
  const [channelSearch, setChannelSearch] = useState('');

  // Event types state
  const [eventTypesData, setEventTypesData] = useState<EventBusEventTypesResponse | null>(null);
  const [eventTypesLoading, setEventTypesLoading] = useState(true);
  const [eventTypesError, setEventTypesError] = useState<string | null>(null);
  const [eventTypeSearch, setEventTypeSearch] = useState('');

  // Channel modal
  const [channelModalOpen, setChannelModalOpen] = useState(false);
  const [editingChannel, setEditingChannel] = useState<EventChannelInput>({
    channel_pattern: '', name: '', category: 'custom',
  });
  const [channelSaving, setChannelSaving] = useState(false);

  // Event type modal
  const [eventTypeModalOpen, setEventTypeModalOpen] = useState(false);
  const [editingEventType, setEditingEventType] = useState<EventTypeInput>({
    event_key: '', name: '', channel_id: '', severity: 'info',
  });
  const [payloadSchemaText, setPayloadSchemaText] = useState('{}');
  const [eventTypeSaving, setEventTypeSaving] = useState(false);

  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string; subtitle: string } | null>(null);

  const loadChannels = useCallback(async () => {
    setChannelsLoading(true);
    setChannelsError(null);
    try {
      eventBusSDK.invalidateCache();
      const res = await eventBusSDK.listChannels();
      setChannelsData(res);
    } catch (err) {
      setChannelsError(err instanceof Error ? err.message : 'Failed to load channels');
    } finally {
      setChannelsLoading(false);
    }
  }, []);

  const loadEventTypes = useCallback(async () => {
    setEventTypesLoading(true);
    setEventTypesError(null);
    try {
      const res = await eventBusSDK.listEventTypes();
      setEventTypesData(res);
    } catch (err) {
      setEventTypesError(err instanceof Error ? err.message : 'Failed to load event types');
    } finally {
      setEventTypesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadChannels();
    loadEventTypes();
  }, [loadChannels, loadEventTypes]);

  const showToast = useCallback((kind: 'success' | 'error', title: string, subtitle: string) => {
    setToast({ kind, title, subtitle });
    setTimeout(() => setToast(null), 5000);
  }, []);

  // Channel save
  const handleSaveChannel = async () => {
    setChannelSaving(true);
    try {
      const res = await eventBusSDK.saveChannel(editingChannel);
      showToast('success', res.isUpdate ? 'Channel Updated' : 'Channel Created', editingChannel.name);
      setChannelModalOpen(false);
      loadChannels();
    } catch (err) {
      showToast('error', 'Save Failed', err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setChannelSaving(false);
    }
  };

  // Event type save
  const handleSaveEventType = async () => {
    setEventTypeSaving(true);
    try {
      let schema: Record<string, unknown> = {};
      try {
        schema = JSON.parse(payloadSchemaText);
      } catch {
        showToast('error', 'Invalid JSON', 'Payload schema must be valid JSON');
        setEventTypeSaving(false);
        return;
      }
      const res = await eventBusSDK.saveEventType({ ...editingEventType, payload_schema: schema });
      showToast('success', res.isUpdate ? 'Event Type Updated' : 'Event Type Created', editingEventType.name);
      setEventTypeModalOpen(false);
      loadEventTypes();
    } catch (err) {
      showToast('error', 'Save Failed', err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setEventTypeSaving(false);
    }
  };

  const openNewChannel = () => {
    setEditingChannel({ channel_pattern: '', name: '', category: 'custom' });
    setChannelModalOpen(true);
  };

  const openEditChannel = (ch: EventChannel) => {
    setEditingChannel({
      id: ch.id,
      channel_pattern: ch.channel_pattern,
      name: ch.name,
      description: ch.description || undefined,
      category: ch.category,
      allowed_portals: ch.allowed_portals,
      allowed_roles: ch.allowed_roles,
      requires_entity_access: ch.requires_entity_access,
      is_active: ch.is_active,
      retention_hours: ch.retention_hours,
      max_subscribers: ch.max_subscribers,
    });
    setChannelModalOpen(true);
  };

  const openNewEventType = () => {
    setEditingEventType({ event_key: '', name: '', channel_id: '', severity: 'info' });
    setPayloadSchemaText('{}');
    setEventTypeModalOpen(true);
  };

  const openEditEventType = (et: EventType) => {
    setEditingEventType({
      id: et.id,
      event_key: et.event_key,
      name: et.name,
      description: et.description || undefined,
      channel_id: et.channel_id,
      severity: et.severity,
      log_payload: et.log_payload,
      is_active: et.is_active,
    });
    setPayloadSchemaText(JSON.stringify(et.payload_schema || {}, null, 2));
    setEventTypeModalOpen(true);
  };

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  // Filtered channels
  const filteredChannels = (channelsData?.channels || []).filter((ch) => {
    if (!channelSearch) return true;
    const s = channelSearch.toLowerCase();
    return ch.name.toLowerCase().includes(s) || ch.channel_pattern.toLowerCase().includes(s) || ch.category.toLowerCase().includes(s);
  });

  const channelRows = filteredChannels.map((ch) => ({
    id: ch.id,
    channel_pattern: ch.channel_pattern,
    name: ch.name,
    category: ch.category,
    portals: (ch.allowed_portals || []).join(', '),
    subscribers: ch.active_subscribers,
    last_event: formatTimeAgo(ch.last_event_at),
    count_24h: ch.event_count_24h,
    active: ch.is_active ? 'Yes' : 'No',
  }));

  // Filtered event types
  const filteredEventTypes = (eventTypesData?.eventTypes || []).filter((et) => {
    if (!eventTypeSearch) return true;
    const s = eventTypeSearch.toLowerCase();
    return et.event_key.toLowerCase().includes(s) || et.name.toLowerCase().includes(s) || et.severity.toLowerCase().includes(s);
  });

  const eventTypeRows = filteredEventTypes.map((et) => ({
    id: et.id,
    event_key: et.event_key,
    name: et.name,
    channel: et.event_channels?.name || et.channel_id,
    severity: et.severity,
    log_payload: et.log_payload ? 'Yes' : 'No',
    active: et.is_active ? 'Yes' : 'No',
  }));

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
        {toast && (
          <InlineNotification
            kind={toast.kind}
            title={toast.title}
            subtitle={toast.subtitle}
            lowContrast
            onCloseButtonClick={() => setToast(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <Button kind="ghost" size="sm" renderIcon={ArrowLeft} onClick={() => navigate('/dashboard')}>
              Dashboard
            </Button>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Event Bus</h2>
          </div>
          <Button kind="ghost" size="sm" onClick={() => navigate('/admin/event-log')}>
            View Event Log
          </Button>
        </div>

        {/* Summary tiles */}
        {channelsData && (
          <Grid narrow style={{ marginBottom: '1.5rem' }}>
            <Column sm={2} md={2} lg={3}>
              <Tile>
                <div style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>Channels</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{channelsData.summary.total}</div>
                <div style={{ fontSize: '0.75rem' }}>
                  {channelsData.summary.active} active, {channelsData.summary.inactive} inactive
                </div>
              </Tile>
            </Column>
            <Column sm={2} md={2} lg={3}>
              <Tile>
                <div style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>Event Types</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{eventTypesData?.summary.total || 0}</div>
                <div style={{ fontSize: '0.75rem' }}>
                  {eventTypesData?.summary.active || 0} active
                </div>
              </Tile>
            </Column>
            <Column sm={2} md={2} lg={3}>
              <Tile>
                <div style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>Active Subscribers</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{channelsData.summary.totalSubscribers}</div>
              </Tile>
            </Column>
            <Column sm={2} md={2} lg={3}>
              <Tile>
                <div style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>Events (24h)</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{channelsData.summary.totalEvents24h}</div>
              </Tile>
            </Column>
          </Grid>
        )}

        <Tabs>
          <TabList aria-label="Event Bus tabs">
            <Tab>Channels</Tab>
            <Tab>Event Types</Tab>
          </TabList>
          <TabPanels>
            {/* Channels Tab */}
            <TabPanel>
              {channelsLoading && <InlineLoading description="Loading channels..." />}
              {channelsError && (
                <InlineNotification kind="error" title="Error" subtitle={channelsError} lowContrast />
              )}
              {!channelsLoading && !channelsError && (
                <DataTable rows={channelRows} headers={CHANNEL_HEADERS} isSortable>
                  {({ rows, headers, getHeaderProps, getRowProps, getTableProps, onInputChange }: any) => (
                    <TableContainer>
                      <TableToolbar>
                        <TableToolbarContent>
                          <TableToolbarSearch onChange={(e: any) => {
                            onInputChange(e);
                            setChannelSearch(e.target?.value || '');
                          }} />
                          <Button renderIcon={Add} size="sm" onClick={openNewChannel}>
                            Create Channel
                          </Button>
                        </TableToolbarContent>
                      </TableToolbar>
                      <Table {...getTableProps()}>
                        <TableHead>
                          <TableRow>
                            {headers.map((header: any) => (
                              <TableHeader key={header.key} {...getHeaderProps({ header })}>
                                {header.header}
                              </TableHeader>
                            ))}
                            <TableHeader />
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {rows.map((row: any) => {
                            const ch = filteredChannels.find((c) => c.id === row.id);
                            return (
                              <TableRow key={row.id} {...getRowProps({ row })}>
                                {row.cells.map((cell: any) => (
                                  <TableCell key={cell.id}>
                                    {cell.info.header === 'category' ? (
                                      <Tag size="sm" type={CATEGORY_TAG_KIND[cell.value] || 'gray'}>{cell.value}</Tag>
                                    ) : cell.info.header === 'active' ? (
                                      <Tag size="sm" type={cell.value === 'Yes' ? 'green' : 'gray'}>{cell.value}</Tag>
                                    ) : cell.info.header === 'subscribers' ? (
                                      <span>{cell.value}</span>
                                    ) : cell.info.header === 'count_24h' ? (
                                      <span style={{ fontWeight: cell.value > 0 ? 600 : 400 }}>{cell.value}</span>
                                    ) : (
                                      cell.value
                                    )}
                                  </TableCell>
                                ))}
                                <TableCell>
                                  {ch && (
                                    <Button kind="ghost" size="sm" renderIcon={Edit} hasIconOnly iconDescription="Edit" onClick={() => openEditChannel(ch)} />
                                  )}
                                </TableCell>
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

            {/* Event Types Tab */}
            <TabPanel>
              {eventTypesLoading && <InlineLoading description="Loading event types..." />}
              {eventTypesError && (
                <InlineNotification kind="error" title="Error" subtitle={eventTypesError} lowContrast />
              )}
              {!eventTypesLoading && !eventTypesError && (
                <DataTable rows={eventTypeRows} headers={EVENT_TYPE_HEADERS} isSortable>
                  {({ rows, headers, getHeaderProps, getRowProps, getTableProps, onInputChange }: any) => (
                    <TableContainer>
                      <TableToolbar>
                        <TableToolbarContent>
                          <TableToolbarSearch onChange={(e: any) => {
                            onInputChange(e);
                            setEventTypeSearch(e.target?.value || '');
                          }} />
                          <Button renderIcon={Add} size="sm" onClick={openNewEventType}>
                            Create Event Type
                          </Button>
                        </TableToolbarContent>
                      </TableToolbar>
                      <Table {...getTableProps()}>
                        <TableHead>
                          <TableRow>
                            {headers.map((header: any) => (
                              <TableHeader key={header.key} {...getHeaderProps({ header })}>
                                {header.header}
                              </TableHeader>
                            ))}
                            <TableHeader />
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {rows.map((row: any) => {
                            const et = filteredEventTypes.find((e) => e.id === row.id);
                            return (
                              <TableRow key={row.id} {...getRowProps({ row })}>
                                {row.cells.map((cell: any) => (
                                  <TableCell key={cell.id}>
                                    {cell.info.header === 'severity' ? (
                                      <Tag size="sm" type={SEVERITY_TAG_KIND[cell.value] || 'gray'}>{cell.value}</Tag>
                                    ) : cell.info.header === 'active' || cell.info.header === 'log_payload' ? (
                                      <Tag size="sm" type={cell.value === 'Yes' ? 'green' : 'gray'}>{cell.value}</Tag>
                                    ) : (
                                      cell.value
                                    )}
                                  </TableCell>
                                ))}
                                <TableCell>
                                  {et && (
                                    <Button kind="ghost" size="sm" renderIcon={Edit} hasIconOnly iconDescription="Edit" onClick={() => openEditEventType(et)} />
                                  )}
                                </TableCell>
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
          </TabPanels>
        </Tabs>
      </div>

      {/* Channel Modal */}
      <Modal
        open={channelModalOpen}
        onRequestClose={() => setChannelModalOpen(false)}
        onRequestSubmit={handleSaveChannel}
        primaryButtonText={channelSaving ? 'Saving...' : (editingChannel.id ? 'Update Channel' : 'Create Channel')}
        primaryButtonDisabled={channelSaving || !editingChannel.channel_pattern || !editingChannel.name}
        secondaryButtonText="Cancel"
        modalHeading={editingChannel.id ? 'Edit Channel' : 'Create Channel'}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', paddingTop: '0.5rem' }}>
          <TextInput
            id="ch-pattern"
            labelText="Channel Pattern"
            placeholder="e.g. myfeature:{entityId}"
            value={editingChannel.channel_pattern}
            onChange={(e: any) => setEditingChannel((p) => ({ ...p, channel_pattern: e.target.value }))}
          />
          <TextInput
            id="ch-name"
            labelText="Name"
            value={editingChannel.name}
            onChange={(e: any) => setEditingChannel((p) => ({ ...p, name: e.target.value }))}
          />
          <TextArea
            id="ch-desc"
            labelText="Description"
            value={editingChannel.description || ''}
            onChange={(e: any) => setEditingChannel((p) => ({ ...p, description: e.target.value }))}
          />
          <Select
            id="ch-category"
            labelText="Category"
            value={editingChannel.category}
            onChange={(e: any) => setEditingChannel((p) => ({ ...p, category: e.target.value }))}
          >
            {CATEGORIES.map((c) => <SelectItem key={c} value={c} text={c} />)}
          </Select>
          <NumberInput
            id="ch-retention"
            label="Retention Hours"
            value={editingChannel.retention_hours || 24}
            min={1}
            max={720}
            onChange={(_e: any, state: any) => setEditingChannel((p) => ({ ...p, retention_hours: Number(state.value) }))}
          />
          <NumberInput
            id="ch-max-subs"
            label="Max Subscribers"
            value={editingChannel.max_subscribers || 100}
            min={1}
            max={10000}
            onChange={(_e: any, state: any) => setEditingChannel((p) => ({ ...p, max_subscribers: Number(state.value) }))}
          />
          <Checkbox
            id="ch-active"
            labelText="Active"
            checked={editingChannel.is_active !== false}
            onChange={(_e: any, { checked }: { checked: boolean }) => setEditingChannel((p) => ({ ...p, is_active: checked }))}
          />
        </div>
      </Modal>

      {/* Event Type Modal */}
      <Modal
        open={eventTypeModalOpen}
        onRequestClose={() => setEventTypeModalOpen(false)}
        onRequestSubmit={handleSaveEventType}
        primaryButtonText={eventTypeSaving ? 'Saving...' : (editingEventType.id ? 'Update Event Type' : 'Create Event Type')}
        primaryButtonDisabled={eventTypeSaving || !editingEventType.event_key || !editingEventType.name || !editingEventType.channel_id}
        secondaryButtonText="Cancel"
        modalHeading={editingEventType.id ? 'Edit Event Type' : 'Create Event Type'}
        size="lg"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', paddingTop: '0.5rem' }}>
          <TextInput
            id="et-key"
            labelText="Event Key"
            placeholder="e.g. my_event_name"
            value={editingEventType.event_key}
            onChange={(e: any) => setEditingEventType((p) => ({ ...p, event_key: e.target.value }))}
          />
          <TextInput
            id="et-name"
            labelText="Name"
            value={editingEventType.name}
            onChange={(e: any) => setEditingEventType((p) => ({ ...p, name: e.target.value }))}
          />
          <TextArea
            id="et-desc"
            labelText="Description"
            value={editingEventType.description || ''}
            onChange={(e: any) => setEditingEventType((p) => ({ ...p, description: e.target.value }))}
          />
          <Select
            id="et-channel"
            labelText="Channel"
            value={editingEventType.channel_id}
            onChange={(e: any) => setEditingEventType((p) => ({ ...p, channel_id: e.target.value }))}
          >
            <SelectItem value="" text="Select channel..." />
            {(channelsData?.channels || []).map((ch) => (
              <SelectItem key={ch.id} value={ch.id} text={`${ch.name} (${ch.channel_pattern})`} />
            ))}
          </Select>
          <Select
            id="et-severity"
            labelText="Severity"
            value={editingEventType.severity || 'info'}
            onChange={(e: any) => setEditingEventType((p) => ({ ...p, severity: e.target.value }))}
          >
            {SEVERITIES.map((s) => <SelectItem key={s} value={s} text={s} />)}
          </Select>
          <TextArea
            id="et-schema"
            labelText="Payload Schema (JSON)"
            value={payloadSchemaText}
            onChange={(e: any) => setPayloadSchemaText(e.target.value)}
            rows={8}
            style={{ fontFamily: 'monospace', fontSize: '0.8125rem' }}
          />
          <Checkbox
            id="et-log"
            labelText="Log Payload"
            checked={editingEventType.log_payload !== false}
            onChange={(_e: any, { checked }: { checked: boolean }) => setEditingEventType((p) => ({ ...p, log_payload: checked }))}
          />
          <Checkbox
            id="et-active"
            labelText="Active"
            checked={editingEventType.is_active !== false}
            onChange={(_e: any, { checked }: { checked: boolean }) => setEditingEventType((p) => ({ ...p, is_active: checked }))}
          />
        </div>
      </Modal>
    </Theme>
  );
}
