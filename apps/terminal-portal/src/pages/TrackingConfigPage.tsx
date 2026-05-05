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
  TableContainer,
  Button,
  Tag,
  Toggle,
  Modal,
  NumberInput,
  InlineNotification,
  InlineLoading,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Renew,
  Checkmark,
  Close,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { trackingAnalyticsSDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { TrackingConfigItem } from '../sdk/index';

export default function TrackingConfigPage() {
  usePageTracking('tracking');
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [loading, setLoading] = useState(true);
  const [configs, setConfigs] = useState<TrackingConfigItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  // Edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [editItem, setEditItem] = useState<TrackingConfigItem | null>(null);
  const [editSampleRate, setEditSampleRate] = useState(1.0);

  const loadConfigs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await trackingAnalyticsSDK.getConfig();
      setConfigs(result.configs || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tracking config');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadConfigs(); }, [loadConfigs]);

  const handleToggleActive = async (item: TrackingConfigItem) => {
    setSaving(item.id);
    setError(null);
    try {
      await trackingAnalyticsSDK.saveConfig({
        id: item.id,
        isActive: !item.is_active,
      });
      setConfigs(prev => prev.map(c => c.id === item.id ? { ...c, is_active: !c.is_active } : c));
      setSuccess(`${item.event_type} ${item.is_active ? 'disabled' : 'enabled'}`);
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update config');
    } finally {
      setSaving(null);
    }
  };

  const handleTogglePrivacy = async (item: TrackingConfigItem, field: 'captureIp' | 'captureScrollDepth' | 'captureTimeOnPage') => {
    setSaving(item.id);
    const fieldMap: Record<string, keyof TrackingConfigItem> = {
      captureIp: 'capture_ip',
      captureScrollDepth: 'capture_scroll_depth',
      captureTimeOnPage: 'capture_time_on_page',
    };
    const currentVal = item[fieldMap[field]] as boolean;
    try {
      await trackingAnalyticsSDK.saveConfig({
        id: item.id,
        [field]: !currentVal,
      });
      setConfigs(prev => prev.map(c => c.id === item.id ? { ...c, [fieldMap[field]]: !currentVal } : c));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update');
    } finally {
      setSaving(null);
    }
  };

  const handleSaveSampleRate = async () => {
    if (!editItem) return;
    setSaving(editItem.id);
    try {
      await trackingAnalyticsSDK.saveConfig({
        id: editItem.id,
        sampleRate: editSampleRate,
      });
      setConfigs(prev => prev.map(c => c.id === editItem.id ? { ...c, sample_rate: editSampleRate } : c));
      setEditOpen(false);
      setSuccess(`Sample rate updated to ${(editSampleRate * 100).toFixed(0)}%`);
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update sample rate');
    } finally {
      setSaving(null);
    }
  };

  const portalTags = (portals: string[] | unknown) => {
    const list = Array.isArray(portals) ? portals : [];
    const colorMap: Record<string, 'blue' | 'green' | 'purple' | 'teal'> = {
      terminal: 'blue',
      counterparty: 'green',
      company: 'purple',
      customer: 'teal',
    };
    return list.map((p: string) => (
      <Tag key={p} type={colorMap[p] || 'blue'} size="sm" style={{ marginRight: '2px' }}>
        {p.substring(0, 3).toUpperCase()}
      </Tag>
    ));
  };

  const headers = [
    { key: 'event_type', header: 'Event Type' },
    { key: 'event_category', header: 'Category' },
    { key: 'portals', header: 'Portals' },
    { key: 'sample_rate', header: 'Sample Rate' },
    { key: 'capture_ip', header: 'IP' },
    { key: 'capture_scroll', header: 'Scroll' },
    { key: 'capture_time', header: 'Time' },
    { key: 'is_active', header: 'Active' },
    { key: 'description', header: 'Description' },
  ];

  const rows = configs.map(c => ({
    id: c.id,
    event_type: c.event_type,
    event_category: c.event_category,
    portals: c.portals,
    sample_rate: c.sample_rate,
    capture_ip: c.capture_ip,
    capture_scroll: c.capture_scroll_depth,
    capture_time: c.capture_time_on_page,
    is_active: c.is_active,
    description: c.description || '-',
  }));

  return (
    <Theme theme="g100">
      <Header aria-label="Tracking Config">
        <HeaderName prefix="LAO">Tracking Config</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Logout" onClick={() => { logout(); navigate('/'); }}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
          <Button kind="ghost" size="sm" renderIcon={ArrowLeft} onClick={() => navigate('/admin/tracking')}>
            Tracking Dashboard
          </Button>
          <h2 style={{ margin: 0, flex: 1 }}>Event Tracking Configuration</h2>
          <Button kind="ghost" size="sm" renderIcon={Renew} onClick={loadConfigs} disabled={loading}>
            Refresh
          </Button>
        </div>

        {error && (
          <InlineNotification kind="error" title="Error" subtitle={error} lowContrast style={{ marginBottom: '1rem' }} onClose={() => setError(null)} />
        )}
        {success && (
          <InlineNotification kind="success" title="Success" subtitle={success} lowContrast style={{ marginBottom: '1rem' }} onClose={() => setSuccess(null)} />
        )}

        {loading ? (
          <InlineLoading description="Loading tracking configuration..." />
        ) : (
          <DataTable rows={rows} headers={headers}>
            {({ rows: tableRows, headers: tableHeaders, getTableProps, getHeaderProps, getRowProps }: {
              rows: { id: string; cells: { id: string; value: unknown; info: { header: string } }[] }[];
              headers: { key: string; header: string }[];
              getTableProps: () => Record<string, unknown>;
              getHeaderProps: (opts: { header: { key: string; header: string } }) => Record<string, unknown>;
              getRowProps: (opts: { row: { id: string } }) => Record<string, unknown>;
            }) => (
              <TableContainer title={`${configs.length} tracked event types`}>
                <Table {...getTableProps()} size="sm">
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
                      const config = configs.find(c => c.id === row.id);
                      if (!config) return null;
                      return (
                        <TableRow key={row.id} {...getRowProps({ row })}>
                          {row.cells.map((cell) => {
                            const h = cell.info.header;
                            if (h === 'Portals') {
                              return <TableCell key={cell.id}>{portalTags(cell.value)}</TableCell>;
                            }
                            if (h === 'Sample Rate') {
                              return (
                                <TableCell key={cell.id}>
                                  <Button
                                    kind="ghost"
                                    size="sm"
                                    onClick={() => { setEditItem(config); setEditSampleRate(config.sample_rate); setEditOpen(true); }}
                                    disabled={saving === config.id}
                                  >
                                    {((cell.value as number) * 100).toFixed(0)}%
                                  </Button>
                                </TableCell>
                              );
                            }
                            if (h === 'IP') {
                              return (
                                <TableCell key={cell.id}>
                                  <Toggle
                                    id={`ip-${config.id}`}
                                    size="sm"
                                    toggled={config.capture_ip}
                                    onToggle={() => handleTogglePrivacy(config, 'captureIp')}
                                    disabled={saving === config.id}
                                    labelA=""
                                    labelB=""
                                    hideLabel
                                  />
                                </TableCell>
                              );
                            }
                            if (h === 'Scroll') {
                              return (
                                <TableCell key={cell.id}>
                                  <Toggle
                                    id={`scroll-${config.id}`}
                                    size="sm"
                                    toggled={config.capture_scroll_depth}
                                    onToggle={() => handleTogglePrivacy(config, 'captureScrollDepth')}
                                    disabled={saving === config.id}
                                    labelA=""
                                    labelB=""
                                    hideLabel
                                  />
                                </TableCell>
                              );
                            }
                            if (h === 'Time') {
                              return (
                                <TableCell key={cell.id}>
                                  <Toggle
                                    id={`time-${config.id}`}
                                    size="sm"
                                    toggled={config.capture_time_on_page}
                                    onToggle={() => handleTogglePrivacy(config, 'captureTimeOnPage')}
                                    disabled={saving === config.id}
                                    labelA=""
                                    labelB=""
                                    hideLabel
                                  />
                                </TableCell>
                              );
                            }
                            if (h === 'Active') {
                              return (
                                <TableCell key={cell.id}>
                                  <Button
                                    kind={config.is_active ? 'primary' : 'danger--tertiary'}
                                    size="sm"
                                    renderIcon={config.is_active ? Checkmark : Close}
                                    onClick={() => handleToggleActive(config)}
                                    disabled={saving === config.id}
                                  >
                                    {config.is_active ? 'ON' : 'OFF'}
                                  </Button>
                                </TableCell>
                              );
                            }
                            if (h === 'Category') {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag type="gray" size="sm">{String(cell.value)}</Tag>
                                </TableCell>
                              );
                            }
                            return <TableCell key={cell.id}>{String(cell.value)}</TableCell>;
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

        {/* Sample Rate Edit Modal */}
        <Modal
          open={editOpen}
          onRequestClose={() => setEditOpen(false)}
          onRequestSubmit={handleSaveSampleRate}
          modalHeading={`Edit Sample Rate: ${editItem?.event_type || ''}`}
          primaryButtonText="Save"
          secondaryButtonText="Cancel"
          size="sm"
        >
          <p style={{ marginBottom: '1rem' }}>
            Sample rate controls what percentage of events are tracked.
            1.0 = 100%, 0.5 = 50%, 0.1 = 10%.
          </p>
          <NumberInput
            id="sample-rate-input"
            label="Sample Rate (0.0 - 1.0)"
            min={0}
            max={1}
            step={0.1}
            value={editSampleRate}
            onChange={(_: unknown, state: { value: number }) => setEditSampleRate(state.value)}
          />
        </Modal>
      </div>
    </Theme>
  );
}
