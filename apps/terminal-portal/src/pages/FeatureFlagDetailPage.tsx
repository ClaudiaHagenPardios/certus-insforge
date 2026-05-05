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
  Checkbox,
  Tile,
  InlineNotification,
  InlineLoading,
  Slider,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  TrashCan,
  WarningAlt,
  Renew,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { featureFlagSDK } from '../lib/sdk';
import type { FeatureFlag, FeatureFlagOverride, FlagAnalytics } from '../sdk/index';

const PORTALS = ['terminal', 'counterparty', 'company', 'customer'];
const CATEGORIES = ['feature', 'module', 'experiment', 'infrastructure', 'ui', 'custom'];
const OVERRIDE_TYPES = ['user', 'case', 'company', 'portal'];

const OVERRIDE_HEADERS = [
  { key: 'override_type', header: 'Type' },
  { key: 'target_id', header: 'Target' },
  { key: 'is_enabled', header: 'Enabled' },
  { key: 'reason', header: 'Reason' },
  { key: 'expires_at', header: 'Expires' },
  { key: 'set_at', header: 'Set At' },
  { key: 'actions', header: '' },
];

export default function FeatureFlagDetailPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { user, signOut } = useAuth();

  const [flag, setFlag] = useState<FeatureFlag | null>(null);
  const [overrides, setOverrides] = useState<FeatureFlagOverride[]>([]);
  const [analytics, setAnalytics] = useState<FlagAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // Edit state
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCategory, setFormCategory] = useState('feature');
  const [formRollout, setFormRollout] = useState(0);
  const [formPortals, setFormPortals] = useState<string[]>([]);
  const [formRoles, setFormRoles] = useState('');

  // Override modal
  const [showOverrideModal, setShowOverrideModal] = useState(false);
  const [ovType, setOvType] = useState('user');
  const [ovTargetId, setOvTargetId] = useState('');
  const [ovEnabled, setOvEnabled] = useState(true);
  const [ovReason, setOvReason] = useState('');
  const [ovExpires, setOvExpires] = useState('');
  const [ovSaving, setOvSaving] = useState(false);

  // Kill modal
  const [showKillModal, setShowKillModal] = useState(false);
  const [killReason, setKillReason] = useState('');
  const [killing, setKilling] = useState(false);

  const loadFlag = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      const result = await featureFlagSDK.list();
      const found = result.flags.find((f) => f.id === id);
      if (!found) {
        setError('Flag not found');
        return;
      }
      setFlag(found);
      setFormName(found.name);
      setFormDescription(found.description || '');
      setFormCategory(found.category);
      setFormRollout(found.rollout_percentage);
      setFormPortals(found.target_portals || []);
      setFormRoles((found.target_roles || []).join(', '));

      // Load overrides
      const ovResult = await featureFlagSDK.listOverrides(found.flag_key);
      setOverrides(ovResult.overrides || []);

      // Load analytics
      try {
        const analyticsResult = await featureFlagSDK.getAnalytics(found.flag_key, 7);
        setAnalytics(analyticsResult);
      } catch {
        // Analytics may fail — non-critical
      }

      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load flag');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadFlag();
  }, [loadFlag]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const handleSave = async () => {
    if (!flag) return;
    setSaving(true);
    try {
      const rolesArr = formRoles.trim()
        ? formRoles.split(',').map((r) => r.trim()).filter(Boolean)
        : [];

      await featureFlagSDK.save({
        id: flag.id,
        flagKey: flag.flag_key,
        name: formName,
        description: formDescription || undefined,
        category: formCategory,
        rolloutPercentage: formRollout,
        targetPortals: formPortals,
        targetRoles: rolesArr,
      });
      setToast({ kind: 'success', title: 'Flag updated successfully' });
      await loadFlag();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Save failed' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async () => {
    if (!flag) return;
    try {
      await featureFlagSDK.toggle(flag.flag_key, !flag.is_enabled);
      setToast({ kind: 'success', title: `Flag ${flag.is_enabled ? 'disabled' : 'enabled'}` });
      await loadFlag();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Toggle failed' });
    }
  };

  const handleKill = async () => {
    if (!flag || !killReason.trim()) return;
    setKilling(true);
    try {
      const result = await featureFlagSDK.kill(flag.flag_key, killReason.trim());
      setToast({
        kind: 'success',
        title: result.action === 'killed' ? `KILLED: ${flag.name}` : `REVIVED: ${flag.name}`,
      });
      setShowKillModal(false);
      await loadFlag();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Kill switch failed' });
    } finally {
      setKilling(false);
    }
  };

  const handleAddOverride = async () => {
    if (!flag || !ovTargetId.trim()) return;
    setOvSaving(true);
    try {
      await featureFlagSDK.setOverride({
        flagKey: flag.flag_key,
        overrideType: ovType as 'user' | 'case' | 'company' | 'portal',
        targetId: ovTargetId.trim(),
        enabled: ovEnabled,
        reason: ovReason.trim() || undefined,
        expiresAt: ovExpires || undefined,
      });
      setToast({ kind: 'success', title: 'Override added' });
      setShowOverrideModal(false);
      await loadFlag();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Failed to add override' });
    } finally {
      setOvSaving(false);
    }
  };

  const handleDeleteOverride = async (overrideId: string) => {
    try {
      await featureFlagSDK.deleteOverride(overrideId, flag?.flag_key);
      setToast({ kind: 'success', title: 'Override deleted' });
      await loadFlag();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Failed to delete override' });
    }
  };

  const overrideRows = overrides.map((o) => ({
    id: o.id,
    override_type: o.override_type,
    target_id: o.target_id,
    is_enabled: o.is_enabled ? 'Yes' : 'No',
    reason: o.reason || '-',
    expires_at: o.expires_at ? new Date(o.expires_at).toLocaleDateString() : 'Never',
    set_at: new Date(o.set_at).toLocaleDateString(),
    actions: '',
    _raw: o,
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
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem' }}>
          <Button kind="ghost" size="sm" renderIcon={ArrowLeft} onClick={() => navigate('/admin/feature-flags')}>
            Feature Flags
          </Button>
          <h2 style={{ margin: 0, flex: 1 }}>{flag?.name || 'Loading...'}</h2>
        </div>

        {toast && (
          <InlineNotification
            kind={toast.kind}
            title={toast.title}
            lowContrast
            onCloseButtonClick={() => setToast(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {error && <InlineNotification kind="error" title={error} lowContrast />}
        {loading && <InlineLoading description="Loading..." />}

        {flag && !loading && (
          <>
            {/* Status banner */}
            {flag.is_killed && (
              <InlineNotification
                kind="error"
                title={`KILLED by ${flag.killed_by || 'unknown'} at ${flag.killed_at ? new Date(flag.killed_at).toLocaleString() : '-'}`}
                subtitle={`Reason: ${flag.kill_reason || '-'}`}
                lowContrast
                hideCloseButton
                style={{ marginBottom: '1rem' }}
              />
            )}

            {/* Flag Details */}
            <Tile style={{ marginBottom: '1rem' }}>
              <h4 style={{ marginBottom: '1rem' }}>Flag Details</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <TextInput
                    id="detail-key"
                    labelText="Flag Key"
                    value={flag.flag_key}
                    readOnly
                  />
                </div>
                <div>
                  <TextInput
                    id="detail-name"
                    labelText="Name"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                  />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <TextArea
                    id="detail-desc"
                    labelText="Description"
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    rows={2}
                  />
                </div>
                <div>
                  <Select
                    id="detail-category"
                    labelText="Category"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                  >
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c} text={c.charAt(0).toUpperCase() + c.slice(1)} />
                    ))}
                  </Select>
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: '1rem' }}>
                  <Toggle
                    id="detail-enabled"
                    labelText="Status"
                    toggled={flag.is_enabled}
                    onToggle={handleToggle}
                    disabled={flag.is_killed}
                    labelA="Disabled"
                    labelB="Enabled"
                  />
                  <Button
                    kind={flag.is_killed ? 'tertiary' : 'danger--tertiary'}
                    size="sm"
                    renderIcon={flag.is_killed ? Renew : WarningAlt}
                    onClick={() => { setKillReason(''); setShowKillModal(true); }}
                  >
                    {flag.is_killed ? 'Revive' : 'Kill Switch'}
                  </Button>
                </div>
              </div>

              <h4 style={{ marginTop: '1.5rem', marginBottom: '0.5rem' }}>Rollout Percentage</h4>
              <Slider
                id="detail-rollout"
                labelText=""
                value={formRollout}
                min={0}
                max={100}
                step={5}
                onChange={({ value }: { value: number }) => setFormRollout(value)}
              />
              <p style={{ fontSize: '0.75rem', color: '#8d8d8d', marginTop: '0.25rem' }}>
                {formRollout}% of users will see this feature (deterministic hash)
              </p>

              <h4 style={{ marginTop: '1.5rem', marginBottom: '0.5rem' }}>Target Portals</h4>
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                {PORTALS.map((p) => (
                  <Checkbox
                    key={p}
                    id={`detail-portal-${p}`}
                    labelText={p.charAt(0).toUpperCase() + p.slice(1)}
                    checked={formPortals.includes(p)}
                    onChange={(_: unknown, { checked }: { checked: boolean }) => {
                      if (checked) setFormPortals([...formPortals, p]);
                      else setFormPortals(formPortals.filter((pp) => pp !== p));
                    }}
                  />
                ))}
              </div>

              <h4 style={{ marginTop: '1.5rem', marginBottom: '0.5rem' }}>Target Roles</h4>
              <TextInput
                id="detail-roles"
                labelText="Roles (comma-separated, leave empty for all)"
                value={formRoles}
                onChange={(e) => setFormRoles(e.target.value)}
                placeholder="e.g., platform_admin, lead_counsel"
              />

              <div style={{ marginTop: '1.5rem' }}>
                <Button onClick={handleSave} disabled={saving}>
                  {saving ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </Tile>

            {/* Overrides */}
            <Tile style={{ marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h4>Overrides ({overrides.length})</h4>
                <Button
                  size="sm"
                  renderIcon={Add}
                  onClick={() => {
                    setOvType('user');
                    setOvTargetId('');
                    setOvEnabled(true);
                    setOvReason('');
                    setOvExpires('');
                    setShowOverrideModal(true);
                  }}
                >
                  Add Override
                </Button>
              </div>

              {overrides.length === 0 ? (
                <p style={{ color: '#8d8d8d' }}>No overrides configured.</p>
              ) : (
                <DataTable rows={overrideRows} headers={OVERRIDE_HEADERS}>
                  {({ rows: tableRows, headers, getHeaderProps, getRowProps, getTableProps }) => (
                    <TableContainer>
                      <Table {...getTableProps()} size="sm">
                        <TableHead>
                          <TableRow>
                            {headers.map((h) => (
                              <TableHeader key={h.key} {...getHeaderProps({ header: h })}>
                                {h.header}
                              </TableHeader>
                            ))}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {tableRows.map((row) => {
                            const rawRow = overrideRows.find((r) => r.id === row.id)!;
                            return (
                              <TableRow key={row.id} {...getRowProps({ row })}>
                                {row.cells.map((cell) => (
                                  <TableCell key={cell.id}>
                                    {cell.id.includes('actions') ? (
                                      <Button
                                        kind="danger--ghost"
                                        size="sm"
                                        hasIconOnly
                                        iconDescription="Delete"
                                        renderIcon={TrashCan}
                                        onClick={() => handleDeleteOverride(rawRow.id)}
                                      />
                                    ) : cell.id.includes('is_enabled') ? (
                                      <Tag type={rawRow._raw.is_enabled ? 'green' : 'red'} size="sm">
                                        {rawRow._raw.is_enabled ? 'ON' : 'OFF'}
                                      </Tag>
                                    ) : cell.id.includes('override_type') ? (
                                      <Tag type="blue" size="sm">{String(cell.value).toUpperCase()}</Tag>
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
            </Tile>

            {/* Analytics */}
            {analytics && (
              <Tile style={{ marginBottom: '1rem' }}>
                <h4 style={{ marginBottom: '1rem' }}>Analytics (Last 7 Days)</h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1rem' }}>
                  <Tile>
                    <p style={{ fontSize: '0.75rem', color: '#8d8d8d' }}>Total Evaluations</p>
                    <p style={{ fontSize: '1.5rem', fontWeight: 600 }}>{analytics.totalEvaluations}</p>
                  </Tile>
                  <Tile>
                    <p style={{ fontSize: '0.75rem', color: '#8d8d8d' }}>Enable Ratio</p>
                    <p style={{ fontSize: '1.5rem', fontWeight: 600 }}>{analytics.enableRatio}%</p>
                  </Tile>
                  <Tile>
                    <p style={{ fontSize: '0.75rem', color: '#8d8d8d' }}>Unique Users</p>
                    <p style={{ fontSize: '1.5rem', fontWeight: 600 }}>{analytics.uniqueUsers}</p>
                  </Tile>
                  <Tile>
                    <p style={{ fontSize: '0.75rem', color: '#8d8d8d' }}>Overrides</p>
                    <p style={{ fontSize: '1.5rem', fontWeight: 600 }}>{analytics.overrideCount}</p>
                  </Tile>
                </div>

                {analytics.dailyBreakdown && Object.keys(analytics.dailyBreakdown).length > 0 && (
                  <>
                    <h5 style={{ marginBottom: '0.5rem' }}>Daily Breakdown</h5>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.5rem' }}>
                      {Object.entries(analytics.dailyBreakdown)
                        .sort(([a], [b]) => a.localeCompare(b))
                        .map(([day, data]) => (
                          <Tile key={day} style={{ textAlign: 'center' }}>
                            <p style={{ fontSize: '0.625rem', color: '#8d8d8d' }}>{day.slice(5)}</p>
                            <p style={{ fontSize: '0.875rem', fontWeight: 600 }}>{data.total}</p>
                            <p style={{ fontSize: '0.625rem', color: '#198038' }}>{data.enabled} on</p>
                            <p style={{ fontSize: '0.625rem', color: '#da1e28' }}>{data.disabled} off</p>
                          </Tile>
                        ))}
                    </div>
                  </>
                )}

                {analytics.reasonBreakdown && Object.keys(analytics.reasonBreakdown).length > 0 && (
                  <>
                    <h5 style={{ marginTop: '1rem', marginBottom: '0.5rem' }}>Evaluation Reasons</h5>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      {Object.entries(analytics.reasonBreakdown).map(([reason, count]) => (
                        <Tag key={reason} type="outline">
                          {reason}: {count}
                        </Tag>
                      ))}
                    </div>
                  </>
                )}
              </Tile>
            )}
          </>
        )}

        {/* Add Override Modal */}
        <Modal
          open={showOverrideModal}
          modalHeading="Add Override"
          primaryButtonText={ovSaving ? 'Saving...' : 'Add Override'}
          secondaryButtonText="Cancel"
          onRequestClose={() => setShowOverrideModal(false)}
          onRequestSubmit={handleAddOverride}
          primaryButtonDisabled={ovSaving || !ovTargetId.trim()}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <Select
              id="ov-type"
              labelText="Override Type"
              value={ovType}
              onChange={(e) => setOvType(e.target.value)}
            >
              {OVERRIDE_TYPES.map((t) => (
                <SelectItem key={t} value={t} text={t.charAt(0).toUpperCase() + t.slice(1)} />
              ))}
            </Select>
            <TextInput
              id="ov-target"
              labelText="Target ID"
              placeholder={ovType === 'user' ? 'User ID' : ovType === 'case' ? 'Case ID' : ovType === 'company' ? 'Company ID' : 'Portal name'}
              value={ovTargetId}
              onChange={(e) => setOvTargetId(e.target.value)}
            />
            <Toggle
              id="ov-enabled"
              labelText="Override Value"
              toggled={ovEnabled}
              onToggle={(checked) => setOvEnabled(checked)}
              labelA="Feature OFF for target"
              labelB="Feature ON for target"
            />
            <TextArea
              id="ov-reason"
              labelText="Reason"
              value={ovReason}
              onChange={(e) => setOvReason(e.target.value)}
              rows={2}
            />
            <TextInput
              id="ov-expires"
              labelText="Expires At (optional, ISO date)"
              placeholder="e.g., 2026-12-31T23:59:59Z"
              value={ovExpires}
              onChange={(e) => setOvExpires(e.target.value)}
            />
          </div>
        </Modal>

        {/* Kill Switch Modal */}
        <Modal
          open={showKillModal}
          modalHeading={flag?.is_killed ? `Revive: ${flag?.name}` : `KILL SWITCH: ${flag?.name}`}
          danger={!flag?.is_killed}
          primaryButtonText={killing ? 'Processing...' : flag?.is_killed ? 'Revive' : 'KILL'}
          secondaryButtonText="Cancel"
          onRequestClose={() => setShowKillModal(false)}
          onRequestSubmit={handleKill}
          primaryButtonDisabled={killing || !killReason.trim()}
        >
          <TextArea
            id="kill-reason-detail"
            labelText={flag?.is_killed ? 'Revive Reason' : 'Kill Reason (required)'}
            value={killReason}
            onChange={(e) => setKillReason(e.target.value)}
            rows={3}
          />
        </Modal>
      </div>
    </Theme>
  );
}
