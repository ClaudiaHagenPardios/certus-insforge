import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Breadcrumb,
  BreadcrumbItem,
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
  InlineLoading,
  InlineNotification,
  Modal,
  NumberInput,
  Toggle,
  TextInput,
} from '@carbon/react';
import {
  Logout,
  Renew,
  Edit,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { dlqSDK } from '../lib/sdk';
import type { DLQConfig } from '../sdk/index';

const TABLE_HEADERS = [
  { key: 'operation_type', header: 'Operation Type' },
  { key: 'max_retries', header: 'Max Retries' },
  { key: 'initial_backoff_seconds', header: 'Initial Backoff (s)' },
  { key: 'backoff_multiplier', header: 'Multiplier' },
  { key: 'max_backoff_seconds', header: 'Max Backoff (s)' },
  { key: 'poison_pill_threshold', header: 'Poison Threshold' },
  { key: 'alert_after_failures', header: 'Alert After' },
  { key: 'auto_purge_after_days', header: 'Auto Purge (days)' },
  { key: 'is_active', header: 'Active' },
  { key: 'actions', header: '' },
];

export default function DLQConfigPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [configs, setConfigs] = useState<DLQConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [editConfig, setEditConfig] = useState<DLQConfig | null>(null);
  const [editLoading, setEditLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await dlqSDK.listConfig();
      setConfigs(res.configs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load DLQ configs');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (!user) return null;

  const handleSignOut = async () => { await signOut(); navigate('/'); };

  const openEdit = (config: DLQConfig) => {
    setEditConfig({ ...config });
    setEditOpen(true);
  };

  const doSave = async () => {
    if (!editConfig) return;
    setEditLoading(true);
    try {
      await dlqSDK.saveConfig({
        id: editConfig.id,
        operation_type: editConfig.operation_type,
        max_retries: editConfig.max_retries,
        initial_backoff_seconds: editConfig.initial_backoff_seconds,
        backoff_multiplier: editConfig.backoff_multiplier,
        max_backoff_seconds: editConfig.max_backoff_seconds,
        poison_pill_threshold: editConfig.poison_pill_threshold,
        poison_pill_window_hours: editConfig.poison_pill_window_hours,
        alert_after_failures: editConfig.alert_after_failures,
        alert_email: editConfig.alert_email,
        alert_on_poison_pill: editConfig.alert_on_poison_pill,
        auto_purge_after_days: editConfig.auto_purge_after_days,
        is_active: editConfig.is_active,
      });
      setEditOpen(false);
      load();
    } catch { /* silent */ }
    finally { setEditLoading(false); }
  };

  const rows = configs.map((c) => ({
    id: c.id,
    operation_type: c.operation_type.replace(/_/g, ' '),
    max_retries: String(c.max_retries),
    initial_backoff_seconds: String(c.initial_backoff_seconds),
    backoff_multiplier: String(c.backoff_multiplier),
    max_backoff_seconds: String(c.max_backoff_seconds),
    poison_pill_threshold: String(c.poison_pill_threshold),
    alert_after_failures: String(c.alert_after_failures),
    auto_purge_after_days: String(c.auto_purge_after_days),
    is_active: c.is_active ? 'Yes' : 'No',
    actions: c,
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
        <Breadcrumb noTrailingSlash style={{ marginBottom: '1rem' }}>
          <BreadcrumbItem><Link to="/dashboard">Dashboard</Link></BreadcrumbItem>
          <BreadcrumbItem><Link to="/admin/dlq">Dead Letter Queue</Link></BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Configuration</BreadcrumbItem>
        </Breadcrumb>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 600 }}>DLQ Configuration</h2>
          <Button kind="ghost" size="sm" renderIcon={Renew} onClick={load}>Refresh</Button>
        </div>

        {error && (
          <InlineNotification kind="error" title="Error" subtitle={error} lowContrast style={{ marginBottom: '1rem' }} />
        )}

        {loading ? (
          <InlineLoading description="Loading configs..." />
        ) : (
          <DataTable rows={rows} headers={TABLE_HEADERS}>
            {({
              rows: tableRows,
              headers,
              getHeaderProps,
              getRowProps,
              getTableProps,
              getTableContainerProps,
            }: {
              rows: Array<{ id: string; cells: Array<{ id: string; value: unknown; info: { header: string } }> }>;
              headers: Array<{ key: string; header: string }>;
              getHeaderProps: (opts: { header: { key: string; header: string } }) => Record<string, unknown>;
              getRowProps: (opts: { row: { id: string } }) => Record<string, unknown>;
              getTableProps: () => Record<string, unknown>;
              getTableContainerProps: () => Record<string, unknown>;
            }) => (
              <TableContainer {...getTableContainerProps()}>
                <Table {...getTableProps()} size="lg">
                  <TableHead>
                    <TableRow>
                      {headers.map((header) => (
                        <TableHeader key={header.key} {...getHeaderProps({ header })}>
                          {header.header}
                        </TableHeader>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {tableRows.map((row) => {
                      const rawConfig = configs.find(c => c.id === row.id);
                      return (
                        <TableRow key={row.id} {...getRowProps({ row })}>
                          {row.cells.map((cell) => {
                            if (cell.info.header === 'is_active') {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag type={cell.value === 'Yes' ? 'green' : 'red'} size="sm">
                                    {cell.value as string}
                                  </Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'actions' && rawConfig) {
                              return (
                                <TableCell key={cell.id}>
                                  <Button kind="ghost" size="sm" hasIconOnly renderIcon={Edit} iconDescription="Edit" onClick={() => openEdit(rawConfig)} />
                                </TableCell>
                              );
                            }
                            return <TableCell key={cell.id}>{cell.value as string}</TableCell>;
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

        {/* Edit Modal */}
        <Modal
          open={editOpen}
          onRequestClose={() => setEditOpen(false)}
          modalHeading={`Edit Config: ${editConfig?.operation_type.replace(/_/g, ' ') || ''}`}
          primaryButtonText={editLoading ? 'Saving...' : 'Save'}
          secondaryButtonText="Cancel"
          onRequestSubmit={doSave}
          primaryButtonDisabled={editLoading}
          size="lg"
        >
          {editConfig && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <NumberInput
                id="edit-max-retries"
                label="Max Retries"
                value={editConfig.max_retries}
                min={1}
                max={50}
                onChange={(_e: unknown, { value }: { value: number }) => setEditConfig({ ...editConfig, max_retries: value })}
              />
              <NumberInput
                id="edit-initial-backoff"
                label="Initial Backoff (seconds)"
                value={editConfig.initial_backoff_seconds}
                min={1}
                max={86400}
                onChange={(_e: unknown, { value }: { value: number }) => setEditConfig({ ...editConfig, initial_backoff_seconds: value })}
              />
              <NumberInput
                id="edit-multiplier"
                label="Backoff Multiplier"
                value={editConfig.backoff_multiplier}
                min={1}
                max={10}
                step={0.1}
                onChange={(_e: unknown, { value }: { value: number }) => setEditConfig({ ...editConfig, backoff_multiplier: value })}
              />
              <NumberInput
                id="edit-max-backoff"
                label="Max Backoff (seconds)"
                value={editConfig.max_backoff_seconds}
                min={60}
                max={86400}
                onChange={(_e: unknown, { value }: { value: number }) => setEditConfig({ ...editConfig, max_backoff_seconds: value })}
              />
              <NumberInput
                id="edit-poison-threshold"
                label="Poison Pill Threshold"
                value={editConfig.poison_pill_threshold}
                min={1}
                max={100}
                onChange={(_e: unknown, { value }: { value: number }) => setEditConfig({ ...editConfig, poison_pill_threshold: value })}
              />
              <NumberInput
                id="edit-poison-window"
                label="Poison Window (hours)"
                value={editConfig.poison_pill_window_hours}
                min={1}
                max={168}
                onChange={(_e: unknown, { value }: { value: number }) => setEditConfig({ ...editConfig, poison_pill_window_hours: value })}
              />
              <NumberInput
                id="edit-alert-after"
                label="Alert After Failures"
                value={editConfig.alert_after_failures}
                min={1}
                max={50}
                onChange={(_e: unknown, { value }: { value: number }) => setEditConfig({ ...editConfig, alert_after_failures: value })}
              />
              <NumberInput
                id="edit-purge-days"
                label="Auto Purge After (days)"
                value={editConfig.auto_purge_after_days}
                min={1}
                max={365}
                onChange={(_e: unknown, { value }: { value: number }) => setEditConfig({ ...editConfig, auto_purge_after_days: value })}
              />
              <TextInput
                id="edit-alert-email"
                labelText="Alert Email"
                value={editConfig.alert_email || ''}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditConfig({ ...editConfig, alert_email: e.target.value || null })}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <Toggle
                  id="edit-active"
                  labelText="Active"
                  labelA="No"
                  labelB="Yes"
                  toggled={editConfig.is_active}
                  onToggle={(checked: boolean) => setEditConfig({ ...editConfig, is_active: checked })}
                  size="sm"
                />
                <Toggle
                  id="edit-alert-poison"
                  labelText="Alert on Poison Pill"
                  labelA="No"
                  labelB="Yes"
                  toggled={editConfig.alert_on_poison_pill}
                  onToggle={(checked: boolean) => setEditConfig({ ...editConfig, alert_on_poison_pill: checked })}
                  size="sm"
                />
              </div>
            </div>
          )}
        </Modal>
      </div>
    </Theme>
  );
}
