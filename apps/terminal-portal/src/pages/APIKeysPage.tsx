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
  TextInput,
  TextArea,
  Select,
  SelectItem,
  NumberInput,
  DatePicker,
  DatePickerInput,
  Checkbox,
  InlineNotification,
  InlineLoading,
  CopyButton,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  Renew,
  StopSign,
  Copy,
  View,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { apiKeySDK } from '../lib/sdk';
import type { APIKey, APIKeyScope, CreateAPIKeyRequest } from '../sdk/index';

const HEADERS = [
  { key: 'name', header: 'Name' },
  { key: 'key_display', header: 'Key' },
  { key: 'type_display', header: 'Type' },
  { key: 'scopes_display', header: 'Scopes' },
  { key: 'rate_limit_display', header: 'Rate Limit' },
  { key: 'last_used_display', header: 'Last Used' },
  { key: 'status_display', header: 'Status' },
  { key: 'actions', header: 'Actions' },
];

export default function APIKeysPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [keys, setKeys] = useState<APIKey[]>([]);
  const [scopes, setScopes] = useState<APIKeyScope[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Create modal
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<CreateAPIKeyRequest>({
    name: '',
    description: '',
    keyType: 'live',
    scopes: ['read'],
    allowedEndpoints: [],
    allowedIps: [],
    rateLimitPerMinute: 60,
    rateLimitPerHour: 1000,
    rateLimitPerDay: 10000,
    expiresAt: '',
    companyId: '',
  });

  // Key reveal modal (after creation)
  const [revealOpen, setRevealOpen] = useState(false);
  const [revealedKey, setRevealedKey] = useState('');

  // Rotate modal
  const [rotateOpen, setRotateOpen] = useState(false);
  const [rotateKeyId, setRotateKeyId] = useState('');
  const [rotateKeyName, setRotateKeyName] = useState('');
  const [gracePeriod, setGracePeriod] = useState(24);
  const [rotating, setRotating] = useState(false);

  // Revoke modal
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revokeKeyId, setRevokeKeyId] = useState('');
  const [revokeKeyName, setRevokeKeyName] = useState('');
  const [revokeReason, setRevokeReason] = useState('');
  const [revoking, setRevoking] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [keysRes, scopesRes] = await Promise.all([
        apiKeySDK.list(),
        apiKeySDK.listScopes(),
      ]);
      setKeys(keysRes.keys || []);
      setScopes(scopesRes.scopes || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load API keys');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleCreate = async () => {
    setSaving(true);
    setError('');
    try {
      const result = await apiKeySDK.create({
        ...form,
        expiresAt: form.expiresAt || undefined,
        companyId: form.companyId || undefined,
        allowedIps: form.allowedIps && form.allowedIps.length > 0 ? form.allowedIps : undefined,
      });
      setRevealedKey(result.key);
      setCreateOpen(false);
      setRevealOpen(true);
      setForm({
        name: '', description: '', keyType: 'live', scopes: ['read'],
        allowedEndpoints: [], allowedIps: [], rateLimitPerMinute: 60,
        rateLimitPerHour: 1000, rateLimitPerDay: 10000, expiresAt: '', companyId: '',
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create API key');
    } finally {
      setSaving(false);
    }
  };

  const handleRotate = async () => {
    setRotating(true);
    setError('');
    try {
      const result = await apiKeySDK.rotate(rotateKeyId, gracePeriod);
      setRotateOpen(false);
      setRevealedKey(result.newKey);
      setRevealOpen(true);
      setSuccess(`Key "${rotateKeyName}" rotated. Old key valid for ${gracePeriod}h.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rotate key');
    } finally {
      setRotating(false);
    }
  };

  const handleRevoke = async () => {
    setRevoking(true);
    setError('');
    try {
      await apiKeySDK.revoke(revokeKeyId, revokeReason);
      setRevokeOpen(false);
      setRevokeReason('');
      setSuccess(`Key "${revokeKeyName}" permanently revoked.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke key');
    } finally {
      setRevoking(false);
    }
  };

  const toggleScope = (scopeKey: string) => {
    setForm(prev => ({
      ...prev,
      scopes: prev.scopes.includes(scopeKey)
        ? prev.scopes.filter(s => s !== scopeKey)
        : [...prev.scopes, scopeKey],
    }));
  };

  const rows = keys.map(k => {
    const prefix = k.key_type === 'test' ? 'lao_test_' : k.key_type === 'service' ? 'lao_svc_' : 'lao_live_';
    const isExpired = k.expires_at && new Date(k.expires_at) < new Date();
    const statusTag = k.revoked_at
      ? <Tag type="red" size="sm">Revoked</Tag>
      : !k.is_active
        ? <Tag type="gray" size="sm">Inactive</Tag>
        : isExpired
          ? <Tag type="magenta" size="sm">Expired</Tag>
          : <Tag type="green" size="sm">Active</Tag>;

    const typeTag = k.key_type === 'live'
      ? <Tag type="blue" size="sm">Live</Tag>
      : k.key_type === 'test'
        ? <Tag type="teal" size="sm">Test</Tag>
        : <Tag type="purple" size="sm">Service</Tag>;

    const scopeTags = (Array.isArray(k.scopes) ? k.scopes : []).map((s: string) => (
      <Tag key={s} type="cool-gray" size="sm" style={{ marginRight: 4 }}>{s}</Tag>
    ));

    return {
      id: k.id,
      name: k.name,
      key_display: `${prefix}${k.key_prefix}...${k.key_hint}`,
      type_display: typeTag,
      scopes_display: <span>{scopeTags}</span>,
      rate_limit_display: `${k.rate_limit_per_minute}/min`,
      last_used_display: k.last_used_at ? new Date(k.last_used_at).toLocaleString() : 'Never',
      status_display: statusTag,
      actions: (
        <span style={{ display: 'flex', gap: 8 }}>
          <Button size="sm" kind="ghost" renderIcon={View} iconDescription="Details"
            onClick={() => navigate(`/admin/api-keys/${k.id}`)}>
            Details
          </Button>
          {k.is_active && !k.revoked_at && (
            <>
              <Button size="sm" kind="ghost" renderIcon={Renew} iconDescription="Rotate"
                onClick={() => { setRotateKeyId(k.id); setRotateKeyName(k.name); setGracePeriod(24); setRotateOpen(true); }}>
                Rotate
              </Button>
              <Button size="sm" kind="danger--ghost" renderIcon={StopSign} iconDescription="Revoke"
                onClick={() => { setRevokeKeyId(k.id); setRevokeKeyName(k.name); setRevokeOpen(true); }}>
                Revoke
              </Button>
            </>
          )}
        </span>
      ),
    };
  });

  return (
    <Theme theme="g100">
      <div style={{ minHeight: '100vh', background: '#161616' }}>
        <Header aria-label="LAO Platform">
          <HeaderName prefix="LAO">API Keys</HeaderName>
          <HeaderGlobalBar>
            <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/dashboard')}>
              <ArrowLeft size={20} />
            </HeaderGlobalAction>
            <HeaderGlobalAction aria-label="Logout" onClick={signOut}>
              <Logout size={20} />
            </HeaderGlobalAction>
          </HeaderGlobalBar>
        </Header>

        <div style={{ padding: '4rem 2rem 2rem' }}>
          {error && (
            <InlineNotification kind="error" title="Error" subtitle={error}
              onCloseButtonClick={() => setError('')} style={{ marginBottom: '1rem' }} />
          )}
          {success && (
            <InlineNotification kind="success" title="Success" subtitle={success}
              onCloseButtonClick={() => setSuccess('')} style={{ marginBottom: '1rem' }} />
          )}

          {loading ? (
            <InlineLoading description="Loading API keys..." />
          ) : (
            <DataTable rows={rows} headers={HEADERS}>
              {({ rows: tableRows, headers: tableHeaders, getTableProps, getHeaderProps, getRowProps }) => (
                <TableContainer title="API Keys" description={`${keys.length} keys total, ${keys.filter(k => k.is_active && !k.revoked_at).length} active`}>
                  <TableToolbar>
                    <TableToolbarContent>
                      <Button renderIcon={Add} onClick={() => setCreateOpen(true)}>Create Key</Button>
                    </TableToolbarContent>
                  </TableToolbar>
                  <Table {...getTableProps()}>
                    <TableHead>
                      <TableRow>
                        {tableHeaders.map(h => (
                          <TableHeader key={h.key} {...getHeaderProps({ header: h })}>{h.header}</TableHeader>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {tableRows.map(row => (
                        <TableRow key={row.id} {...getRowProps({ row })}>
                          {row.cells.map(cell => (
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
        </div>

        {/* Create Key Modal */}
        <Modal
          open={createOpen}
          modalHeading="Create API Key"
          primaryButtonText={saving ? 'Creating...' : 'Create Key'}
          secondaryButtonText="Cancel"
          onRequestClose={() => setCreateOpen(false)}
          onRequestSubmit={handleCreate}
          primaryButtonDisabled={saving || !form.name.trim() || form.scopes.length === 0}
          size="lg"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <TextInput id="ak-name" labelText="Name" value={form.name}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, name: e.target.value })} />
            <TextArea id="ak-desc" labelText="Description (optional)" value={form.description || ''}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setForm({ ...form, description: e.target.value })} rows={2} />
            <Select id="ak-type" labelText="Key Type" value={form.keyType}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setForm({ ...form, keyType: e.target.value })}>
              <SelectItem value="live" text="Live (Production)" />
              <SelectItem value="test" text="Test (Staging)" />
              <SelectItem value="service" text="Service (Automated)" />
            </Select>

            <fieldset style={{ border: '1px solid #525252', padding: '1rem', borderRadius: 4 }}>
              <legend style={{ color: '#c6c6c6', fontSize: '0.75rem', padding: '0 0.5rem' }}>Scopes</legend>
              {scopes.filter(s => s.is_active).map(s => (
                <Checkbox key={s.scope_key} id={`scope-${s.scope_key}`} labelText={`${s.name} — ${s.description || s.scope_key}`}
                  checked={form.scopes.includes(s.scope_key)}
                  onChange={() => toggleScope(s.scope_key)} />
              ))}
            </fieldset>

            <div style={{ display: 'flex', gap: '1rem' }}>
              <NumberInput id="ak-rpm" label="Rate Limit / Minute" value={form.rateLimitPerMinute || 60} min={1} max={10000}
                onChange={(_e: React.MouseEvent, { value }: { value: number }) => setForm({ ...form, rateLimitPerMinute: value })} />
              <NumberInput id="ak-rph" label="Rate Limit / Hour" value={form.rateLimitPerHour || 1000} min={1} max={100000}
                onChange={(_e: React.MouseEvent, { value }: { value: number }) => setForm({ ...form, rateLimitPerHour: value })} />
              <NumberInput id="ak-rpd" label="Rate Limit / Day" value={form.rateLimitPerDay || 10000} min={1} max={1000000}
                onChange={(_e: React.MouseEvent, { value }: { value: number }) => setForm({ ...form, rateLimitPerDay: value })} />
            </div>

            <TextInput id="ak-ips" labelText="IP Allowlist (comma-separated, empty = all)"
              value={(form.allowedIps || []).join(', ')}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setForm({ ...form, allowedIps: e.target.value ? e.target.value.split(',').map(s => s.trim()).filter(Boolean) : [] })
              } />

            <TextInput id="ak-expires" labelText="Expiry (ISO date, empty = no expiry)"
              placeholder="2026-12-31T23:59:59Z"
              value={form.expiresAt || ''}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, expiresAt: e.target.value })} />

            <TextInput id="ak-company" labelText="Company ID (optional)"
              value={form.companyId || ''}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, companyId: e.target.value })} />
          </div>
        </Modal>

        {/* Key Reveal Modal */}
        <Modal
          open={revealOpen}
          modalHeading="API Key Created"
          primaryButtonText="I have copied the key"
          onRequestClose={() => { setRevealOpen(false); setRevealedKey(''); }}
          onRequestSubmit={() => { setRevealOpen(false); setRevealedKey(''); }}
          passiveModal={false}
          size="md"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <InlineNotification kind="warning" title="Important" hideCloseButton
              subtitle="This key will only be shown ONCE. Copy it now and store it securely. You will NOT be able to see it again." />
            <div style={{
              background: '#262626', border: '2px solid #da1e28', borderRadius: 4,
              padding: '1rem', fontFamily: 'IBM Plex Mono, monospace', fontSize: '0.875rem',
              color: '#f4f4f4', wordBreak: 'break-all', position: 'relative',
            }}>
              {revealedKey}
              <CopyButton
                onClick={() => { navigator.clipboard.writeText(revealedKey); }}
                style={{ position: 'absolute', top: 4, right: 4 }}
              />
            </div>
          </div>
        </Modal>

        {/* Rotate Modal */}
        <Modal
          open={rotateOpen}
          modalHeading={`Rotate Key: ${rotateKeyName}`}
          primaryButtonText={rotating ? 'Rotating...' : 'Rotate Key'}
          secondaryButtonText="Cancel"
          onRequestClose={() => setRotateOpen(false)}
          onRequestSubmit={handleRotate}
          primaryButtonDisabled={rotating}
        >
          <p style={{ color: '#c6c6c6', marginBottom: '1rem' }}>
            A new key will be generated. The old key will remain valid for the grace period below.
          </p>
          <NumberInput id="ak-grace" label="Grace Period (hours)" value={gracePeriod} min={0} max={720}
            onChange={(_e: React.MouseEvent, { value }: { value: number }) => setGracePeriod(value)} />
        </Modal>

        {/* Revoke Modal */}
        <Modal
          open={revokeOpen}
          modalHeading={`Revoke Key: ${revokeKeyName}`}
          primaryButtonText={revoking ? 'Revoking...' : 'Permanently Revoke'}
          secondaryButtonText="Cancel"
          onRequestClose={() => { setRevokeOpen(false); setRevokeReason(''); }}
          onRequestSubmit={handleRevoke}
          primaryButtonDisabled={revoking || !revokeReason.trim()}
          danger
        >
          <InlineNotification kind="error" title="Warning" hideCloseButton
            subtitle="This action is PERMANENT. The key will be immediately invalidated and cannot be restored." />
          <TextArea id="ak-revoke-reason" labelText="Reason for revocation (required)" value={revokeReason}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setRevokeReason(e.target.value)} rows={3} />
        </Modal>
      </div>
    </Theme>
  );
}
