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
  TextArea,
  TextInput,
  InlineNotification,
  InlineLoading,
  Toggle,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Edit,
  Renew,
  View,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { securityHeadersSDK } from '../lib/sdk';
import type { SecurityHeaderConfig } from '../sdk/index';

const HEADERS = [
  { key: 'config_key', header: 'Config Key' },
  { key: 'config_value_display', header: 'Value' },
  { key: 'description', header: 'Description' },
  { key: 'is_active', header: 'Active' },
  { key: 'updated_at_display', header: 'Last Updated' },
  { key: 'actions', header: 'Actions' },
];

const HEADER_PREVIEWS: Record<string, string> = {
  allowed_origins: 'Access-Control-Allow-Origin',
  content_security_policy: 'Content-Security-Policy',
  x_frame_options: 'X-Frame-Options',
  x_content_type_options: 'X-Content-Type-Options',
  strict_transport_security: 'Strict-Transport-Security',
  referrer_policy: 'Referrer-Policy',
  permissions_policy: 'Permissions-Policy',
};

export default function SecurityHeadersPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [configs, setConfigs] = useState<SecurityHeaderConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Edit modal
  const [editModal, setEditModal] = useState(false);
  const [editTarget, setEditTarget] = useState<SecurityHeaderConfig | null>(null);
  const [editValue, setEditValue] = useState('');
  const [saving, setSaving] = useState(false);

  // Preview modal
  const [previewModal, setPreviewModal] = useState(false);

  const handleSignOut = useCallback(() => {
    signOut();
    navigate('/login');
  }, [signOut, navigate]);

  const loadConfigs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await securityHeadersSDK.listConfig();
      setConfigs(res.configs || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load security headers config';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfigs();
  }, [loadConfigs]);

  const openEdit = (config: SecurityHeaderConfig) => {
    setEditTarget(config);
    setEditValue(config.config_value);
    setEditModal(true);
  };

  const handleSave = async () => {
    if (!editTarget) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await securityHeadersSDK.updateConfig(editTarget.config_key, editValue);
      setSuccess(`Updated ${editTarget.config_key} successfully`);
      setEditModal(false);
      await loadConfigs();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update config';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  const rows = configs.map((c) => ({
    id: c.id,
    config_key: c.config_key,
    config_value_display: c.config_value.length > 80
      ? c.config_value.slice(0, 77) + '...'
      : c.config_value,
    description: c.description || '-',
    is_active: c.is_active ? (
      <Tag size="sm" type="green">Active</Tag>
    ) : (
      <Tag size="sm" type="red">Inactive</Tag>
    ),
    updated_at_display: c.updated_at
      ? new Date(c.updated_at).toLocaleString()
      : '-',
    actions: (
      <Button
        kind="ghost"
        size="sm"
        hasIconOnly
        iconDescription="Edit"
        renderIcon={Edit}
        onClick={() => openEdit(c)}
      />
    ),
  }));

  const previewHeaders = configs
    .filter((c) => c.is_active && HEADER_PREVIEWS[c.config_key])
    .map((c) => ({
      header: HEADER_PREVIEWS[c.config_key],
      value: c.config_key === 'allowed_origins'
        ? c.config_value.split(',')[0]?.trim() || '*'
        : c.config_value,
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
        <div style={{ padding: '2rem', maxWidth: '1200px', margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
            <Button
              kind="ghost"
              size="sm"
              renderIcon={ArrowLeft}
              onClick={() => navigate('/dashboard')}
            >
              Dashboard
            </Button>
            <h2 style={{ margin: 0 }}>Security Headers Config</h2>
          </div>

          <p style={{ marginBottom: '1.5rem', color: '#525252' }}>
            Configure CORS allowed origins, Content Security Policy, X-Frame-Options, HSTS, and other
            security response headers. Changes apply to all Edge Functions on next request.
          </p>

          {error && (
            <InlineNotification
              kind="error"
              title="Error"
              subtitle={error}
              onCloseButtonClick={() => setError('')}
              style={{ marginBottom: '1rem' }}
            />
          )}
          {success && (
            <InlineNotification
              kind="success"
              title="Success"
              subtitle={success}
              onCloseButtonClick={() => setSuccess('')}
              style={{ marginBottom: '1rem' }}
            />
          )}

          {loading ? (
            <InlineLoading description="Loading security headers config..." />
          ) : (
            <DataTable rows={rows} headers={HEADERS}>
              {({ rows: tableRows, headers: tableHeaders, getTableProps, getHeaderProps, getRowProps }) => (
                <TableContainer>
                  <TableToolbar>
                    <TableToolbarContent>
                      <Button
                        kind="secondary"
                        size="sm"
                        renderIcon={View}
                        onClick={() => setPreviewModal(true)}
                      >
                        Preview Headers
                      </Button>
                      <Button
                        kind="ghost"
                        size="sm"
                        renderIcon={Renew}
                        hasIconOnly
                        iconDescription="Refresh"
                        onClick={loadConfigs}
                      />
                    </TableToolbarContent>
                  </TableToolbar>
                  <Table {...getTableProps()}>
                    <TableHead>
                      <TableRow>
                        {tableHeaders.map((header) => (
                          <TableHeader {...getHeaderProps({ header })} key={header.key}>
                            {header.header}
                          </TableHeader>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {tableRows.map((row) => (
                        <TableRow {...getRowProps({ row })} key={row.id}>
                          {row.cells.map((cell) => (
                            <TableCell key={cell.id}>{cell.value}</TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </DataTable>
          )}

          {/* Edit Modal */}
          <Modal
            open={editModal}
            modalHeading={`Edit: ${editTarget?.config_key || ''}`}
            primaryButtonText={saving ? 'Saving...' : 'Save'}
            secondaryButtonText="Cancel"
            onRequestSubmit={handleSave}
            onRequestClose={() => setEditModal(false)}
            primaryButtonDisabled={saving}
          >
            {editTarget && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <TextInput
                  id="edit-config-key"
                  labelText="Config Key"
                  value={editTarget.config_key}
                  readOnly
                />
                <TextArea
                  id="edit-config-value"
                  labelText="Value"
                  value={editValue}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditValue(e.target.value)}
                  rows={editTarget.config_key === 'allowed_origins' || editTarget.config_key === 'content_security_policy' ? 6 : 3}
                  helperText={editTarget.description || ''}
                />
                {editTarget.config_key === 'allowed_origins' && (
                  <p style={{ fontSize: '0.75rem', color: '#8d8d8d' }}>
                    Comma-separated list of allowed origins. After saving, the ALLOWED_ORIGINS InsForge secret
                    should also be updated via CLI for immediate effect on all deployed functions.
                  </p>
                )}
              </div>
            )}
          </Modal>

          {/* Preview Modal */}
          <Modal
            open={previewModal}
            modalHeading="Security Headers Preview"
            passiveModal
            onRequestClose={() => setPreviewModal(false)}
          >
            <p style={{ marginBottom: '1rem', color: '#525252' }}>
              These headers will be included on every Edge Function response:
            </p>
            <div style={{ fontFamily: 'IBM Plex Mono, monospace', fontSize: '0.8125rem', background: '#262626', color: '#f4f4f4', padding: '1rem', borderRadius: '4px', overflowX: 'auto' }}>
              {previewHeaders.map(({ header, value }) => (
                <div key={header} style={{ marginBottom: '0.25rem' }}>
                  <span style={{ color: '#78a9ff' }}>{header}:</span>{' '}
                  <span style={{ color: '#a7f0ba' }}>{value}</span>
                </div>
              ))}
              <div style={{ marginBottom: '0.25rem' }}>
                <span style={{ color: '#78a9ff' }}>Access-Control-Allow-Methods:</span>{' '}
                <span style={{ color: '#a7f0ba' }}>GET, POST, PUT, PATCH, DELETE, OPTIONS</span>
              </div>
              <div style={{ marginBottom: '0.25rem' }}>
                <span style={{ color: '#78a9ff' }}>Access-Control-Allow-Headers:</span>{' '}
                <span style={{ color: '#a7f0ba' }}>Content-Type, Authorization, X-Request-ID, X-Trace-ID</span>
              </div>
              <div style={{ marginBottom: '0.25rem' }}>
                <span style={{ color: '#78a9ff' }}>Access-Control-Max-Age:</span>{' '}
                <span style={{ color: '#a7f0ba' }}>86400</span>
              </div>
            </div>
          </Modal>
        </div>
      </div>
    </Theme>
  );
}
