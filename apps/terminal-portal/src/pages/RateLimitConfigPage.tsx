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
  TableContainer,
  Button,
  Tag,
  Modal,
  NumberInput,
  Toggle,
  TextInput,
  InlineNotification,
  InlineLoading,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Edit,
  Renew,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { rateLimitSDK } from '../lib/sdk';
import type { RateLimitConfig } from '../sdk/index';

const HEADERS = [
  { key: 'limit_key', header: 'Limit Key' },
  { key: 'scope', header: 'Scope' },
  { key: 'max_attempts', header: 'Max Attempts' },
  { key: 'window_display', header: 'Window' },
  { key: 'lockout_display', header: 'Lockout' },
  { key: 'is_active', header: 'Active' },
  { key: 'description', header: 'Description' },
  { key: 'actions', header: 'Actions' },
];

function formatDuration(seconds: number): string {
  if (seconds === 0) return 'None';
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h`;
  return `${Math.round(seconds / 86400)}d`;
}

const SCOPE_TAG: Record<string, 'blue' | 'green' | 'magenta' | 'cyan'> = {
  email: 'blue',
  ip: 'green',
  email_ip: 'magenta',
  global: 'cyan',
};

export default function RateLimitConfigPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [configs, setConfigs] = useState<RateLimitConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Edit modal
  const [editModal, setEditModal] = useState(false);
  const [editTarget, setEditTarget] = useState<RateLimitConfig | null>(null);
  const [editMaxAttempts, setEditMaxAttempts] = useState(5);
  const [editWindowSeconds, setEditWindowSeconds] = useState(900);
  const [editLockoutSeconds, setEditLockoutSeconds] = useState(900);
  const [editIsActive, setEditIsActive] = useState(true);
  const [editDescription, setEditDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const loadConfigs = useCallback(async () => {
    try {
      const res = await rateLimitSDK.listConfigs();
      setConfigs(res.configs);
      setError('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load rate limit configs';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfigs();
  }, [loadConfigs]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const openEditModal = (config: RateLimitConfig) => {
    setEditTarget(config);
    setEditMaxAttempts(config.max_attempts);
    setEditWindowSeconds(config.window_seconds);
    setEditLockoutSeconds(config.lockout_seconds);
    setEditIsActive(config.is_active);
    setEditDescription(config.description || '');
    setEditModal(true);
  };

  const handleSave = async () => {
    if (!editTarget) return;
    setSaving(true);
    try {
      await rateLimitSDK.updateConfig(editTarget.limit_key, {
        maxAttempts: editMaxAttempts,
        windowSeconds: editWindowSeconds,
        lockoutSeconds: editLockoutSeconds,
        isActive: editIsActive,
        description: editDescription || undefined,
      });
      setSuccess(`Rate limit "${editTarget.limit_key}" updated successfully.`);
      setEditModal(false);
      setEditTarget(null);
      await loadConfigs();
      setTimeout(() => setSuccess(''), 5000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update config';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const rows = configs.map((c) => ({
    id: c.id,
    limit_key: c.limit_key,
    scope: c.scope,
    max_attempts: c.max_attempts,
    window_display: formatDuration(c.window_seconds),
    lockout_display: formatDuration(c.lockout_seconds),
    is_active: c.is_active,
    description: c.description || '-',
    actions: c,
  }));

  return (
    <Theme theme="white">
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
          <Button
            kind="ghost"
            size="sm"
            renderIcon={ArrowLeft}
            onClick={() => navigate('/dashboard')}
          >
            Dashboard
          </Button>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Rate Limit Configuration</h2>
          <Button
            kind="ghost"
            size="sm"
            renderIcon={Renew}
            onClick={loadConfigs}
            disabled={loading}
          >
            Refresh
          </Button>
        </div>

        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            lowContrast
            onCloseButtonClick={() => setError('')}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {success && (
          <InlineNotification
            kind="success"
            title="Success"
            subtitle={success}
            lowContrast
            onCloseButtonClick={() => setSuccess('')}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {loading ? (
          <InlineLoading description="Loading rate limit configs..." />
        ) : (
          <DataTable rows={rows} headers={HEADERS} isSortable>
            {({ rows: tableRows, headers, getTableProps, getHeaderProps, getRowProps }) => (
              <TableContainer>
                <TableToolbar>
                  <TableToolbarContent>
                    <p style={{ fontSize: '0.875rem', color: '#6f6f6f' }}>
                      All values are configurable. No limits are hardcoded in the application.
                    </p>
                  </TableToolbarContent>
                </TableToolbar>
                <Table {...getTableProps()}>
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
                      const config = configs.find((c) => c.id === row.id);
                      return (
                        <TableRow key={row.id} {...getRowProps({ row })}>
                          {row.cells.map((cell) => {
                            if (cell.info.header === 'actions' && config) {
                              return (
                                <TableCell key={cell.id}>
                                  <Button
                                    kind="ghost"
                                    size="sm"
                                    renderIcon={Edit}
                                    iconDescription="Edit"
                                    hasIconOnly
                                    onClick={() => openEditModal(config)}
                                  />
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'scope') {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag size="sm" type={SCOPE_TAG[cell.value as string] || 'gray'}>
                                    {cell.value}
                                  </Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'is_active') {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag size="sm" type={cell.value ? 'green' : 'gray'}>
                                    {cell.value ? 'Active' : 'Disabled'}
                                  </Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'max_attempts') {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag size="sm" type="high-contrast">{cell.value}</Tag>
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

        {/* Edit Modal */}
        <Modal
          open={editModal}
          modalHeading={`Edit Rate Limit: ${editTarget?.limit_key ?? ''}`}
          primaryButtonText={saving ? 'Saving...' : 'Save Changes'}
          secondaryButtonText="Cancel"
          onRequestSubmit={handleSave}
          onRequestClose={() => setEditModal(false)}
          primaryButtonDisabled={saving}
        >
          {editTarget && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <p style={{ fontSize: '0.875rem', color: '#6f6f6f', marginBottom: '0.5rem' }}>
                Scope: <Tag size="sm" type={SCOPE_TAG[editTarget.scope] || 'gray'}>{editTarget.scope}</Tag>
              </p>

              <NumberInput
                id="edit-max-attempts"
                label="Max Attempts"
                helperText="Number of failed attempts before lockout triggers"
                min={1}
                max={100}
                value={editMaxAttempts}
                onChange={(_e: unknown, { value }: { value: number }) => setEditMaxAttempts(value)}
              />

              <NumberInput
                id="edit-window-seconds"
                label="Window (seconds)"
                helperText={`Current: ${formatDuration(editWindowSeconds)} - Time window for counting attempts`}
                min={60}
                max={604800}
                step={60}
                value={editWindowSeconds}
                onChange={(_e: unknown, { value }: { value: number }) => setEditWindowSeconds(value)}
              />

              <NumberInput
                id="edit-lockout-seconds"
                label="Lockout Duration (seconds)"
                helperText={`Current: ${formatDuration(editLockoutSeconds)} - How long the account stays locked`}
                min={0}
                max={604800}
                step={60}
                value={editLockoutSeconds}
                onChange={(_e: unknown, { value }: { value: number }) => setEditLockoutSeconds(value)}
              />

              <Toggle
                id="edit-is-active"
                labelText="Active"
                labelA="Disabled"
                labelB="Enabled"
                toggled={editIsActive}
                onToggle={(val: boolean) => setEditIsActive(val)}
              />

              <TextInput
                id="edit-description"
                labelText="Description"
                value={editDescription}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditDescription(e.target.value)}
              />
            </div>
          )}
        </Modal>
      </div>
    </Theme>
  );
}
