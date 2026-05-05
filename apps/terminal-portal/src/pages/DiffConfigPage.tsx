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
  Tag,
  Button,
  Modal,
  TextInput,
  TextArea,
  Select,
  SelectItem,
  Toggle,
  InlineNotification,
  Loading,
} from '@carbon/react';
import { Logout, ArrowLeft, Add, Edit, TrashCan } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { versionDiffSDK } from '../lib/sdk';
import type { DiffConfigEntry, DiffConfigInput } from '../sdk/index';

// ---------------------------------------------------------------------------
// Severity tag colors
// ---------------------------------------------------------------------------

const severityTagType: Record<string, 'red' | 'magenta' | 'warm-gray' | 'gray'> = {
  critical: 'red',
  high: 'magenta',
  medium: 'warm-gray',
  low: 'gray',
};

// ---------------------------------------------------------------------------
// Table headers
// ---------------------------------------------------------------------------

const headers = [
  { key: 'field_key_pattern', header: 'Field Pattern' },
  { key: 'is_material', header: 'Material' },
  { key: 'change_severity', header: 'Change Severity' },
  { key: 'reversal_severity', header: 'Reversal Severity' },
  { key: 'description', header: 'Description' },
  { key: 'is_active', header: 'Active' },
  { key: 'actions', header: 'Actions' },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function DiffConfigPage() {
  const navigate = useNavigate();
  const { signOut } = useAuth();

  const [configs, setConfigs] = useState<DiffConfigEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<DiffConfigInput>({
    field_key_pattern: '',
    is_material: true,
    change_severity: 'high',
    reversal_severity: 'critical',
    description: '',
    is_active: true,
  });
  const [submitting, setSubmitting] = useState(false);

  const loadConfigs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await versionDiffSDK.listDiffConfig();
      setConfigs(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load config');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfigs();
  }, [loadConfigs]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      field_key_pattern: '',
      is_material: true,
      change_severity: 'high',
      reversal_severity: 'critical',
      description: '',
      is_active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (cfg: DiffConfigEntry) => {
    setEditingId(cfg.id);
    setForm({
      field_key_pattern: cfg.field_key_pattern,
      is_material: cfg.is_material,
      change_severity: cfg.change_severity,
      reversal_severity: cfg.reversal_severity,
      description: cfg.description || '',
      is_active: cfg.is_active,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.field_key_pattern) {
      setError('Field pattern is required');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const payload: DiffConfigInput = { ...form };
      if (editingId) payload.id = editingId;
      await versionDiffSDK.saveDiffConfig(payload);
      setSuccess(editingId ? 'Config updated' : 'Config created');
      setModalOpen(false);
      loadConfigs();
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save config');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Deactivate this config entry?')) return;
    try {
      await versionDiffSDK.deleteDiffConfig(id);
      setSuccess('Config deactivated');
      loadConfigs();
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to deactivate config');
    }
  };

  return (
    <Theme theme="g100">
      <Header aria-label="Certus Terminal">
        <HeaderName href="/dashboard" prefix="Certus">
          Terminal
        </HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Sign Out" onClick={() => signOut().then(() => navigate('/'))}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div className="shell-content" style={{ paddingTop: '4rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
          <Button kind="ghost" size="sm" renderIcon={ArrowLeft} onClick={() => navigate(-1)}>
            Back
          </Button>
          <h2>Version Diff Configuration</h2>
          <Button kind="primary" size="sm" renderIcon={Add} onClick={openCreate} style={{ marginLeft: 'auto' }}>
            Add Pattern
          </Button>
        </div>

        {error && (
          <InlineNotification kind="error" title="Error" subtitle={error} lowContrast onCloseButtonClick={() => setError(null)} style={{ marginBottom: '1rem' }} />
        )}
        {success && (
          <InlineNotification kind="success" title="Success" subtitle={success} lowContrast onCloseButtonClick={() => setSuccess(null)} style={{ marginBottom: '1rem' }} />
        )}

        {loading ? (
          <Loading description="Loading config..." withOverlay={false} />
        ) : (
          <DataTable rows={configs.map((c) => ({ ...c, id: c.id }))} headers={headers}>
            {({ rows, headers: hdrs, getHeaderProps, getRowProps }) => (
              <Table>
                <TableHead>
                  <TableRow>
                    {hdrs.map((h) => (
                      <TableHeader key={h.key} {...getHeaderProps({ header: h })}>
                        {h.header}
                      </TableHeader>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((row) => {
                    const cfg = configs.find((c) => c.id === row.id)!;
                    return (
                      <TableRow key={row.id} {...getRowProps({ row })}>
                        <TableCell>
                          <code style={{ color: '#78a9ff' }}>{cfg.field_key_pattern}</code>
                        </TableCell>
                        <TableCell>
                          {cfg.is_material ? (
                            <Tag type="red" size="sm">Yes</Tag>
                          ) : (
                            <Tag type="gray" size="sm">No</Tag>
                          )}
                        </TableCell>
                        <TableCell>
                          <Tag type={severityTagType[cfg.change_severity] || 'gray'} size="sm">
                            {cfg.change_severity}
                          </Tag>
                        </TableCell>
                        <TableCell>
                          <Tag type={severityTagType[cfg.reversal_severity] || 'gray'} size="sm">
                            {cfg.reversal_severity}
                          </Tag>
                        </TableCell>
                        <TableCell style={{ maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {cfg.description || '-'}
                        </TableCell>
                        <TableCell>
                          {cfg.is_active ? (
                            <Tag type="green" size="sm">Active</Tag>
                          ) : (
                            <Tag type="gray" size="sm">Inactive</Tag>
                          )}
                        </TableCell>
                        <TableCell>
                          <Button kind="ghost" size="sm" renderIcon={Edit} hasIconOnly iconDescription="Edit" onClick={() => openEdit(cfg)} />
                          <Button kind="danger--ghost" size="sm" renderIcon={TrashCan} hasIconOnly iconDescription="Deactivate" onClick={() => handleDelete(cfg.id)} />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </DataTable>
        )}

        {/* Create/Edit Modal */}
        <Modal
          open={modalOpen}
          onRequestClose={() => setModalOpen(false)}
          modalHeading={editingId ? 'Edit Diff Config' : 'Create Diff Config'}
          primaryButtonText={submitting ? 'Saving...' : 'Save'}
          secondaryButtonText="Cancel"
          onRequestSubmit={handleSave}
          primaryButtonDisabled={submitting}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <TextInput
              id="field-pattern"
              labelText="Field Key Pattern"
              placeholder="e.g. confirm_%, bank_%, director_full_name"
              value={form.field_key_pattern}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, field_key_pattern: e.target.value })}
              helperText="Use % as wildcard. E.g. 'confirm_%' matches 'confirm_terms', 'confirm_data_accuracy', etc."
            />
            <Toggle
              id="is-material"
              labelText="Is Material Field"
              labelA="No"
              labelB="Yes"
              toggled={form.is_material}
              onToggle={(checked: boolean) => setForm({ ...form, is_material: checked })}
            />
            <Select
              id="change-severity"
              labelText="Change Severity"
              value={form.change_severity}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setForm({ ...form, change_severity: e.target.value })}
            >
              <SelectItem value="low" text="Low" />
              <SelectItem value="medium" text="Medium" />
              <SelectItem value="high" text="High" />
              <SelectItem value="critical" text="Critical" />
            </Select>
            <Select
              id="reversal-severity"
              labelText="Reversal Severity"
              value={form.reversal_severity}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setForm({ ...form, reversal_severity: e.target.value })}
            >
              <SelectItem value="low" text="Low" />
              <SelectItem value="medium" text="Medium" />
              <SelectItem value="high" text="High" />
              <SelectItem value="critical" text="Critical" />
            </Select>
            <TextArea
              id="description"
              labelText="Description"
              placeholder="Describe what this pattern detects and why it matters..."
              value={form.description}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setForm({ ...form, description: e.target.value })}
            />
            <Toggle
              id="is-active"
              labelText="Active"
              labelA="Inactive"
              labelB="Active"
              toggled={form.is_active}
              onToggle={(checked: boolean) => setForm({ ...form, is_active: checked })}
            />
          </div>
        </Modal>
      </div>
    </Theme>
  );
}
