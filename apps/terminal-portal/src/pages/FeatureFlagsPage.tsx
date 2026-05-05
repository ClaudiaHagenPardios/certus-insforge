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
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  Edit,
  WarningAlt,
  Renew,
  Analytics,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { featureFlagSDK } from '../lib/sdk';
import type { FeatureFlag, FeatureFlagInput, FlagListResponse } from '../sdk/index';

const CATEGORY_TAG_KIND: Record<string, 'green' | 'blue' | 'magenta' | 'cyan' | 'purple' | 'gray'> = {
  feature: 'green',
  module: 'blue',
  experiment: 'magenta',
  infrastructure: 'cyan',
  ui: 'purple',
  custom: 'gray',
};

const CATEGORIES = ['feature', 'module', 'experiment', 'infrastructure', 'ui', 'custom'];
const PORTALS = ['terminal', 'counterparty', 'company', 'customer'];

const HEADERS = [
  { key: 'flag_key', header: 'Flag Key' },
  { key: 'name', header: 'Name' },
  { key: 'category', header: 'Category' },
  { key: 'status', header: 'Status' },
  { key: 'rollout', header: 'Rollout %' },
  { key: 'portals', header: 'Portals' },
  { key: 'overrides', header: 'Overrides' },
  { key: 'actions', header: '' },
];

export default function FeatureFlagsPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [data, setData] = useState<FlagListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('');

  // Create/Edit modal
  const [showModal, setShowModal] = useState(false);
  const [editFlag, setEditFlag] = useState<FeatureFlag | null>(null);
  const [saving, setSaving] = useState(false);

  // Kill modal
  const [showKillModal, setShowKillModal] = useState(false);
  const [killTarget, setKillTarget] = useState<FeatureFlag | null>(null);
  const [killReason, setKillReason] = useState('');
  const [killing, setKilling] = useState(false);

  // Form fields
  const [formKey, setFormKey] = useState('');
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCategory, setFormCategory] = useState('feature');
  const [formEnabled, setFormEnabled] = useState(false);
  const [formRollout, setFormRollout] = useState(0);
  const [formPortals, setFormPortals] = useState<string[]>([...PORTALS]);

  // Toggling state
  const [togglingFlags, setTogglingFlags] = useState<Set<string>>(new Set());

  const loadFlags = useCallback(async () => {
    try {
      setLoading(true);
      const filters: { category?: string } = {};
      if (filterCategory) filters.category = filterCategory;
      const result = await featureFlagSDK.list(filters);
      setData(result);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load feature flags');
    } finally {
      setLoading(false);
    }
  }, [filterCategory]);

  useEffect(() => {
    loadFlags();
  }, [loadFlags]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const openCreate = () => {
    setEditFlag(null);
    setFormKey('');
    setFormName('');
    setFormDescription('');
    setFormCategory('feature');
    setFormEnabled(false);
    setFormRollout(0);
    setFormPortals([...PORTALS]);
    setShowModal(true);
  };

  const openEdit = (flag: FeatureFlag) => {
    setEditFlag(flag);
    setFormKey(flag.flag_key);
    setFormName(flag.name);
    setFormDescription(flag.description || '');
    setFormCategory(flag.category);
    setFormEnabled(flag.is_enabled);
    setFormRollout(flag.rollout_percentage);
    setFormPortals(flag.target_portals || [...PORTALS]);
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!formKey.trim() || !formName.trim()) return;

    setSaving(true);
    try {
      const input: FeatureFlagInput = {
        flagKey: formKey.trim(),
        name: formName.trim(),
        description: formDescription.trim() || undefined,
        category: formCategory,
        isEnabled: formEnabled,
        rolloutPercentage: formRollout,
        targetPortals: formPortals,
      };
      if (editFlag) {
        input.id = editFlag.id;
      }
      await featureFlagSDK.save(input);
      setToast({ kind: 'success', title: editFlag ? 'Flag updated successfully' : 'Flag created successfully' });
      setShowModal(false);
      await loadFlags();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Failed to save flag' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (flag: FeatureFlag) => {
    const flagKey = flag.flag_key;
    setTogglingFlags((prev) => new Set(prev).add(flagKey));
    try {
      await featureFlagSDK.toggle(flagKey, !flag.is_enabled);
      setToast({ kind: 'success', title: `${flag.name} ${flag.is_enabled ? 'disabled' : 'enabled'}` });
      await loadFlags();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Toggle failed' });
    } finally {
      setTogglingFlags((prev) => {
        const next = new Set(prev);
        next.delete(flagKey);
        return next;
      });
    }
  };

  const openKill = (flag: FeatureFlag) => {
    setKillTarget(flag);
    setKillReason('');
    setShowKillModal(true);
  };

  const handleKill = async () => {
    if (!killTarget || !killReason.trim()) return;

    setKilling(true);
    try {
      const result = await featureFlagSDK.kill(killTarget.flag_key, killReason.trim());
      setToast({
        kind: 'success',
        title: result.action === 'killed'
          ? `KILLED: ${killTarget.name}`
          : `REVIVED: ${killTarget.name}`,
      });
      setShowKillModal(false);
      await loadFlags();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Kill switch failed' });
    } finally {
      setKilling(false);
    }
  };

  const flags = data?.flags || [];
  const filteredFlags = flags.filter((f) => {
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        f.flag_key.toLowerCase().includes(term) ||
        f.name.toLowerCase().includes(term) ||
        (f.description || '').toLowerCase().includes(term)
      );
    }
    return true;
  });

  const rows = filteredFlags.map((f) => ({
    id: f.id,
    flag_key: f.flag_key,
    name: f.name,
    category: f.category,
    status: f.is_killed ? 'killed' : f.is_enabled ? 'enabled' : 'disabled',
    rollout: f.rollout_percentage,
    portals: (f.target_portals || []).join(', '),
    overrides: f.override_count || 0,
    actions: '',
    _raw: f,
  }));

  const renderCell = (cellId: string, value: unknown, row: (typeof rows)[0]) => {
    const key = cellId.split(':')[1];
    const flag = row._raw;

    if (key === 'category') {
      return (
        <Tag type={CATEGORY_TAG_KIND[value as string] || 'gray'} size="sm">
          {(value as string).toUpperCase()}
        </Tag>
      );
    }

    if (key === 'status') {
      if (flag.is_killed) {
        return (
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#da1e28', display: 'inline-block' }} />
            <span style={{ color: '#da1e28', fontWeight: 600 }}>KILLED</span>
          </span>
        );
      }
      if (flag.is_enabled) {
        return (
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#198038', display: 'inline-block' }} />
            Enabled
          </span>
        );
      }
      return (
        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#8d8d8d', display: 'inline-block' }} />
          Disabled
        </span>
      );
    }

    if (key === 'rollout') {
      return `${value}%`;
    }

    if (key === 'portals') {
      return (
        <span style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
          {(flag.target_portals || []).map((p: string) => (
            <Tag key={p} type="outline" size="sm">{p}</Tag>
          ))}
        </span>
      );
    }

    if (key === 'overrides') {
      const count = flag.override_count || 0;
      return count > 0 ? <Tag type="red" size="sm">{count}</Tag> : <span style={{ color: '#8d8d8d' }}>0</span>;
    }

    if (key === 'actions') {
      return (
        <div style={{ display: 'flex', gap: '0.25rem' }}>
          <Toggle
            id={`toggle-${flag.id}`}
            size="sm"
            toggled={flag.is_enabled}
            disabled={flag.is_killed || togglingFlags.has(flag.flag_key)}
            onToggle={() => handleToggle(flag)}
            hideLabel
            labelA=""
            labelB=""
          />
          <Button
            kind="ghost"
            size="sm"
            hasIconOnly
            iconDescription="Edit"
            renderIcon={Edit}
            onClick={() => openEdit(flag)}
          />
          <Button
            kind={flag.is_killed ? 'ghost' : 'danger--ghost'}
            size="sm"
            hasIconOnly
            iconDescription={flag.is_killed ? 'Revive' : 'Kill'}
            renderIcon={flag.is_killed ? Renew : WarningAlt}
            onClick={() => openKill(flag)}
          />
          <Button
            kind="ghost"
            size="sm"
            hasIconOnly
            iconDescription="Details"
            renderIcon={Analytics}
            onClick={() => navigate(`/admin/feature-flags/${flag.id}`)}
          />
        </div>
      );
    }

    return String(value ?? '');
  };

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
          <Button kind="ghost" size="sm" renderIcon={ArrowLeft} onClick={() => navigate('/dashboard')}>
            Dashboard
          </Button>
          <h2 style={{ margin: 0, flex: 1 }}>Feature Flags</h2>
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

        {data && (
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
            <Tag type="green">{data.summary.enabled} Enabled</Tag>
            <Tag type="gray">{data.summary.disabled} Disabled</Tag>
            <Tag type="red">{data.summary.killed} Killed</Tag>
            <Tag type="blue">{data.total} Total</Tag>
          </div>
        )}

        {error && (
          <InlineNotification kind="error" title={error} lowContrast style={{ marginBottom: '1rem' }} />
        )}

        {loading ? (
          <InlineLoading description="Loading feature flags..." />
        ) : (
          <DataTable rows={rows} headers={HEADERS} isSortable>
            {({ rows: tableRows, headers, getHeaderProps, getRowProps, getTableProps, onInputChange }) => (
              <TableContainer>
                <TableToolbar>
                  <TableToolbarContent>
                    <TableToolbarSearch
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                        onInputChange(e);
                        setSearchTerm(e.target.value || '');
                      }}
                      placeholder="Search flags..."
                    />
                    <Dropdown
                      id="category-filter"
                      titleText=""
                      label="All Categories"
                      items={[{ id: '', text: 'All Categories' }, ...CATEGORIES.map((c) => ({ id: c, text: c.toUpperCase() }))]}
                      itemToString={(item: { text: string }) => item?.text || ''}
                      onChange={({ selectedItem }: { selectedItem: { id: string } }) => setFilterCategory(selectedItem?.id || '')}
                      size="sm"
                      style={{ minWidth: '160px' }}
                    />
                    <Button renderIcon={Add} onClick={openCreate} size="sm">
                      Create Flag
                    </Button>
                  </TableToolbarContent>
                </TableToolbar>
                <Table {...getTableProps()}>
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
                      const rawRow = rows.find((r) => r.id === row.id)!;
                      return (
                        <TableRow key={row.id} {...getRowProps({ row })}>
                          {row.cells.map((cell) => (
                            <TableCell key={cell.id}>
                              {renderCell(cell.id, cell.value, rawRow)}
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

        {/* Create/Edit Modal */}
        <Modal
          open={showModal}
          modalHeading={editFlag ? 'Edit Feature Flag' : 'Create Feature Flag'}
          primaryButtonText={saving ? 'Saving...' : 'Save'}
          secondaryButtonText="Cancel"
          onRequestClose={() => setShowModal(false)}
          onRequestSubmit={handleSave}
          primaryButtonDisabled={saving || !formKey.trim() || !formName.trim()}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <TextInput
              id="ff-key"
              labelText="Flag Key"
              placeholder="e.g., feature.my_feature"
              value={formKey}
              onChange={(e) => setFormKey(e.target.value)}
              disabled={!!editFlag}
            />
            <TextInput
              id="ff-name"
              labelText="Name"
              placeholder="Human-readable name"
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
            />
            <TextArea
              id="ff-desc"
              labelText="Description"
              placeholder="What this flag controls"
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              rows={2}
            />
            <Select
              id="ff-category"
              labelText="Category"
              value={formCategory}
              onChange={(e) => setFormCategory(e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <SelectItem key={c} value={c} text={c.charAt(0).toUpperCase() + c.slice(1)} />
              ))}
            </Select>
            <Toggle
              id="ff-enabled"
              labelText="Enabled"
              toggled={formEnabled}
              onToggle={(checked) => setFormEnabled(checked)}
              labelA="Disabled"
              labelB="Enabled"
            />
            <NumberInput
              id="ff-rollout"
              label="Rollout Percentage"
              value={formRollout}
              min={0}
              max={100}
              step={5}
              onChange={(_e: unknown, state: { value: number }) => setFormRollout(state.value)}
            />
            <fieldset style={{ border: '1px solid #525252', padding: '0.75rem', borderRadius: '4px' }}>
              <legend style={{ fontSize: '0.75rem', color: '#c6c6c6' }}>Target Portals</legend>
              {PORTALS.map((p) => (
                <Checkbox
                  key={p}
                  id={`portal-${p}`}
                  labelText={p.charAt(0).toUpperCase() + p.slice(1)}
                  checked={formPortals.includes(p)}
                  onChange={(_: unknown, { checked }: { checked: boolean }) => {
                    if (checked) {
                      setFormPortals([...formPortals, p]);
                    } else {
                      setFormPortals(formPortals.filter((pp) => pp !== p));
                    }
                  }}
                />
              ))}
            </fieldset>
          </div>
        </Modal>

        {/* Kill Switch Modal */}
        <Modal
          open={showKillModal}
          modalHeading={killTarget?.is_killed ? `Revive: ${killTarget?.name}` : `KILL SWITCH: ${killTarget?.name}`}
          danger={!killTarget?.is_killed}
          primaryButtonText={killing ? 'Processing...' : killTarget?.is_killed ? 'Revive Flag' : 'KILL FLAG'}
          secondaryButtonText="Cancel"
          onRequestClose={() => setShowKillModal(false)}
          onRequestSubmit={handleKill}
          primaryButtonDisabled={killing || !killReason.trim()}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {!killTarget?.is_killed && (
              <InlineNotification
                kind="warning"
                title="This will instantly disable the feature for ALL users across ALL portals."
                lowContrast
                hideCloseButton
              />
            )}
            {killTarget?.is_killed && killTarget.kill_reason && (
              <InlineNotification
                kind="info"
                title={`Current kill reason: ${killTarget.kill_reason}`}
                lowContrast
                hideCloseButton
              />
            )}
            <TextArea
              id="kill-reason"
              labelText={killTarget?.is_killed ? 'Revive Reason' : 'Kill Reason (required)'}
              placeholder={killTarget?.is_killed ? 'Why are you reviving this flag?' : 'Why is this flag being killed?'}
              value={killReason}
              onChange={(e) => setKillReason(e.target.value)}
              rows={3}
            />
          </div>
        </Modal>
      </div>
    </Theme>
  );
}
