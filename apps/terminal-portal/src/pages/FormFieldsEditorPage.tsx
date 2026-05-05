import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Button,
  DataTable,
  Table,
  TableHead,
  TableRow,
  TableHeader,
  TableBody,
  TableCell,
  TableContainer,
  TextInput,
  TextArea,
  Select,
  SelectItem,
  Checkbox,
  NumberInput,
  Modal,
  Tile,
  Tag,
  InlineNotification,
  ToastNotification,
  InlineLoading,
  Accordion,
  AccordionItem,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  TrashCan,
  Save,
  View,
  Draggable,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { documentSDK, documentFormSDK } from '../lib/sdk';
import type { DocFormField, DocumentTemplateDetail } from '../sdk/index';

const FIELD_TYPES = [
  'text', 'textarea', 'number', 'currency', 'date', 'email', 'phone',
  'select', 'radio', 'checkbox', 'file_upload', 'signature', 'confirmation',
  'readonly', 'hidden',
];

const FILLED_BY_OPTIONS = ['system', 'director', 'solicitor', 'analyst', 'auto_calculated'];
const WIDTH_OPTIONS = ['full', 'half', 'third'];

interface EditableField extends Partial<DocFormField> {
  _isNew?: boolean;
  _isDeleted?: boolean;
}

export default function FormFieldsEditorPage() {
  const { templateId } = useParams<{ templateId: string }>();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [template, setTemplate] = useState<DocumentTemplateDetail | null>(null);
  const [fields, setFields] = useState<EditableField[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string; subtitle: string } | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [expandedField, setExpandedField] = useState<string | null>(null);

  useEffect(() => {
    if (!templateId) return;
    (async () => {
      try {
        const [tmpl, fieldsResult] = await Promise.all([
          documentSDK.getTemplate(templateId),
          documentFormSDK.listFormFields(templateId),
        ]);
        setTemplate(tmpl);
        setFields(fieldsResult.fields || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load template');
      }
      setLoading(false);
    })();
  }, [templateId]);

  const handleAddField = () => {
    const newField: EditableField = {
      id: `ff_new_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      field_key: '',
      field_label: '',
      field_type: 'text',
      field_group: 'general',
      filled_by: 'director',
      is_required: false,
      validation_rules: {},
      sort_order: fields.length * 10 + 10,
      width: 'full',
      options: [],
      placeholder: null,
      help_text: null,
      description: null,
      default_value: null,
      condition_field: null,
      condition_value: null,
      jurisdiction: 'UK',
      language: 'en',
      is_active: true,
      _isNew: true,
    };
    setFields([...fields, newField]);
    setExpandedField(newField.id!);
  };

  const handleFieldUpdate = (fieldId: string, updates: Partial<EditableField>) => {
    setFields((prev) =>
      prev.map((f) => (f.id === fieldId ? { ...f, ...updates } : f))
    );
  };

  const handleDeleteField = async (fieldId: string) => {
    const field = fields.find((f) => f.id === fieldId);
    if (field?._isNew) {
      // Remove unsaved field
      setFields((prev) => prev.filter((f) => f.id !== fieldId));
    } else {
      // Mark for deletion
      try {
        await documentFormSDK.deleteFormField(templateId!, fieldId);
        setFields((prev) => prev.filter((f) => f.id !== fieldId));
        setToast({ kind: 'success', title: 'Field Deleted', subtitle: 'Field has been removed.' });
      } catch (err) {
        setToast({ kind: 'error', title: 'Delete Failed', subtitle: err instanceof Error ? err.message : 'Failed to delete' });
      }
    }
  };

  const handleMoveField = (fieldId: string, direction: 'up' | 'down') => {
    const idx = fields.findIndex((f) => f.id === fieldId);
    if (idx < 0) return;
    if (direction === 'up' && idx === 0) return;
    if (direction === 'down' && idx === fields.length - 1) return;

    const newFields = [...fields];
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    [newFields[idx], newFields[swapIdx]] = [newFields[swapIdx], newFields[idx]];
    // Update sort_order
    newFields.forEach((f, i) => { f.sort_order = (i + 1) * 10; });
    setFields(newFields);
  };

  const handleSaveAll = async () => {
    if (!templateId) return;
    setSaving(true);
    try {
      const activeFields = fields.filter((f) => !f._isDeleted);

      // Validate fields
      for (const f of activeFields) {
        if (!f.field_key) {
          setToast({ kind: 'error', title: 'Validation Error', subtitle: `Field key is required for "${f.field_label || 'unnamed field'}"` });
          setSaving(false);
          return;
        }
        if (!f.field_label) {
          setToast({ kind: 'error', title: 'Validation Error', subtitle: `Field label is required for key "${f.field_key}"` });
          setSaving(false);
          return;
        }
      }

      const result = await documentFormSDK.saveFormFields(
        templateId,
        activeFields.map((f) => ({
          id: f._isNew ? undefined : f.id,
          field_key: f.field_key!,
          field_label: f.field_label!,
          field_type: f.field_type || 'text',
          field_group: f.field_group || 'general',
          filled_by: f.filled_by || 'director',
          is_required: f.is_required || false,
          validation_rules: f.validation_rules || {},
          sort_order: f.sort_order || 0,
          width: f.width || 'full',
          condition_field: f.condition_field || null,
          condition_value: f.condition_value || null,
          options: f.options || [],
          default_value: f.default_value || null,
          placeholder: f.placeholder || null,
          help_text: f.help_text || null,
          description: f.description || null,
          jurisdiction: f.jurisdiction || 'UK',
          language: f.language || 'en',
        })),
      );

      if (result.success) {
        setToast({ kind: 'success', title: 'Saved', subtitle: `${result.savedCount} fields saved successfully.` });
        // Reload fields
        const refreshed = await documentFormSDK.listFormFields(templateId);
        setFields(refreshed.fields || []);
      }
    } catch (err) {
      setToast({ kind: 'error', title: 'Save Failed', subtitle: err instanceof Error ? err.message : 'Failed to save fields' });
    }
    setSaving(false);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  if (loading) {
    return (
      <Theme theme="g100">
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
          <InlineLoading description="Loading form fields..." />
        </div>
      </Theme>
    );
  }

  return (
    <Theme theme="g100">
      {/* Toast */}
      {toast && (
        <div style={{ position: 'fixed', top: '3.5rem', right: '1rem', zIndex: 9999 }}>
          <ToastNotification
            kind={toast.kind}
            title={toast.title}
            subtitle={toast.subtitle}
            lowContrast
            timeout={4000}
            onCloseButtonClick={() => setToast(null)}
            onClose={() => setToast(null)}
          />
        </div>
      )}

      <Header aria-label="LAO Platform">
        <HeaderName prefix="LAO">Terminal</HeaderName>
        <HeaderGlobalBar>
          <span style={{ color: '#c6c6c6', fontSize: '0.875rem', marginRight: '1rem', lineHeight: '3rem' }}>
            {user?.email}
          </span>
          <HeaderGlobalAction aria-label="Sign out" onClick={handleSignOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem' }}>
        <Button
          kind="ghost"
          size="sm"
          renderIcon={ArrowLeft}
          onClick={() => navigate('/admin/document-templates')}
          style={{ marginBottom: '1rem' }}
        >
          Back to Templates
        </Button>

        {error && (
          <InlineNotification kind="error" title="Error" subtitle={error} lowContrast hideCloseButton />
        )}

        {template && (
          <div style={{ marginBottom: '2rem' }}>
            <h2 style={{ color: '#f4f4f4', marginBottom: '0.25rem' }}>
              Form Fields: {template.template_name}
            </h2>
            <p style={{ color: '#8d8d8d', fontSize: '0.875rem' }}>
              {template.description || 'Configure the fields that users will fill out for this template.'}
            </p>
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
              <Tag type="blue" size="sm">{template.jurisdiction}</Tag>
              <Tag type="gray" size="sm">{template.language}</Tag>
              <Tag type="gray" size="sm">{fields.length} fields</Tag>
            </div>
          </div>
        )}

        {/* Field list */}
        <div style={{ marginBottom: '1rem' }}>
          {fields.map((field, idx) => (
            <div
              key={field.id}
              style={{
                background: '#262626',
                border: '1px solid #393939',
                borderRadius: '4px',
                marginBottom: '0.5rem',
                overflow: 'hidden',
              }}
            >
              {/* Field header (always visible) */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0.75rem 1rem',
                  cursor: 'pointer',
                  gap: '0.75rem',
                }}
                onClick={() => setExpandedField(expandedField === field.id ? null : field.id!)}
              >
                <span style={{ color: '#6f6f6f', fontSize: '0.75rem', width: '2rem' }}>
                  #{idx + 1}
                </span>
                <span style={{ color: '#f4f4f4', flex: 1, fontWeight: 500 }}>
                  {field.field_label || '(unnamed)'}
                </span>
                <Tag type="gray" size="sm">{field.field_type}</Tag>
                <Tag type={field.filled_by === 'system' ? 'blue' : 'green'} size="sm">
                  {field.filled_by}
                </Tag>
                {field.is_required && <Tag type="red" size="sm">Required</Tag>}
                <Tag type="warm-gray" size="sm">{field.width}</Tag>
                <div style={{ display: 'flex', gap: '0.25rem' }}>
                  <Button
                    kind="ghost"
                    size="sm"
                    hasIconOnly
                    iconDescription="Move Up"
                    onClick={(e: React.MouseEvent) => { e.stopPropagation(); handleMoveField(field.id!, 'up'); }}
                    disabled={idx === 0}
                  >
                    <span style={{ fontSize: '1rem' }}>&#8593;</span>
                  </Button>
                  <Button
                    kind="ghost"
                    size="sm"
                    hasIconOnly
                    iconDescription="Move Down"
                    onClick={(e: React.MouseEvent) => { e.stopPropagation(); handleMoveField(field.id!, 'down'); }}
                    disabled={idx === fields.length - 1}
                  >
                    <span style={{ fontSize: '1rem' }}>&#8595;</span>
                  </Button>
                  <Button
                    kind="danger--ghost"
                    size="sm"
                    hasIconOnly
                    renderIcon={TrashCan}
                    iconDescription="Delete"
                    onClick={(e: React.MouseEvent) => { e.stopPropagation(); handleDeleteField(field.id!); }}
                  />
                </div>
              </div>

              {/* Expanded field editor */}
              {expandedField === field.id && (
                <div style={{ padding: '1rem', borderTop: '1px solid #393939', background: '#1c1c1c' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
                    <div style={{ width: 'calc(50% - 0.5rem)' }}>
                      <TextInput
                        id={`fk-${field.id}`}
                        labelText="Field Key"
                        value={field.field_key || ''}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          handleFieldUpdate(field.id!, { field_key: e.target.value })
                        }
                        placeholder="e.g. director_full_name"
                      />
                    </div>
                    <div style={{ width: 'calc(50% - 0.5rem)' }}>
                      <TextInput
                        id={`fl-${field.id}`}
                        labelText="Field Label"
                        value={field.field_label || ''}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          handleFieldUpdate(field.id!, { field_label: e.target.value })
                        }
                        placeholder="e.g. Director Full Legal Name"
                      />
                    </div>
                    <div style={{ width: 'calc(33% - 0.67rem)' }}>
                      <Select
                        id={`ft-${field.id}`}
                        labelText="Type"
                        value={field.field_type || 'text'}
                        onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                          handleFieldUpdate(field.id!, { field_type: e.target.value })
                        }
                      >
                        {FIELD_TYPES.map((t) => (
                          <SelectItem key={t} value={t} text={t} />
                        ))}
                      </Select>
                    </div>
                    <div style={{ width: 'calc(33% - 0.67rem)' }}>
                      <Select
                        id={`fb-${field.id}`}
                        labelText="Filled By"
                        value={field.filled_by || 'director'}
                        onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                          handleFieldUpdate(field.id!, { filled_by: e.target.value })
                        }
                      >
                        {FILLED_BY_OPTIONS.map((o) => (
                          <SelectItem key={o} value={o} text={o} />
                        ))}
                      </Select>
                    </div>
                    <div style={{ width: 'calc(33% - 0.67rem)' }}>
                      <Select
                        id={`fw-${field.id}`}
                        labelText="Width"
                        value={field.width || 'full'}
                        onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                          handleFieldUpdate(field.id!, { width: e.target.value })
                        }
                      >
                        {WIDTH_OPTIONS.map((w) => (
                          <SelectItem key={w} value={w} text={w} />
                        ))}
                      </Select>
                    </div>
                    <div style={{ width: 'calc(50% - 0.5rem)' }}>
                      <TextInput
                        id={`fg-${field.id}`}
                        labelText="Field Group"
                        value={field.field_group || 'general'}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          handleFieldUpdate(field.id!, { field_group: e.target.value })
                        }
                        placeholder="e.g. director_details"
                      />
                    </div>
                    <div style={{ width: 'calc(50% - 0.5rem)' }}>
                      <TextInput
                        id={`ph-${field.id}`}
                        labelText="Placeholder"
                        value={field.placeholder || ''}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          handleFieldUpdate(field.id!, { placeholder: e.target.value })
                        }
                      />
                    </div>
                    <div style={{ width: '100%' }}>
                      <TextInput
                        id={`ht-${field.id}`}
                        labelText="Help Text"
                        value={field.help_text || ''}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          handleFieldUpdate(field.id!, { help_text: e.target.value })
                        }
                      />
                    </div>
                    <div style={{ width: 'calc(50% - 0.5rem)' }}>
                      <TextInput
                        id={`dv-${field.id}`}
                        labelText="Default Value"
                        value={field.default_value || ''}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          handleFieldUpdate(field.id!, { default_value: e.target.value })
                        }
                      />
                    </div>
                    <div style={{ width: 'calc(25% - 0.75rem)' }}>
                      <Checkbox
                        id={`req-${field.id}`}
                        labelText="Required"
                        checked={!!field.is_required}
                        onChange={(_: unknown, { checked }: { checked: boolean }) =>
                          handleFieldUpdate(field.id!, { is_required: checked })
                        }
                      />
                    </div>
                    <div style={{ width: '100%' }}>
                      <TextArea
                        id={`vr-${field.id}`}
                        labelText="Validation Rules (JSON)"
                        value={typeof field.validation_rules === 'object'
                          ? JSON.stringify(field.validation_rules, null, 2)
                          : '{}'}
                        rows={3}
                        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
                          try {
                            const parsed = JSON.parse(e.target.value);
                            handleFieldUpdate(field.id!, { validation_rules: parsed });
                          } catch {
                            // Allow partial JSON editing
                          }
                        }}
                      />
                    </div>
                    <div style={{ width: 'calc(50% - 0.5rem)' }}>
                      <TextInput
                        id={`cf-${field.id}`}
                        labelText="Condition Field (show if...)"
                        value={field.condition_field || ''}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          handleFieldUpdate(field.id!, { condition_field: e.target.value })
                        }
                        placeholder="field_key of condition"
                      />
                    </div>
                    <div style={{ width: 'calc(50% - 0.5rem)' }}>
                      <TextInput
                        id={`cv-${field.id}`}
                        labelText="Condition Value"
                        value={field.condition_value || ''}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                          handleFieldUpdate(field.id!, { condition_value: e.target.value })
                        }
                        placeholder="expected value"
                      />
                    </div>
                    {['select', 'radio'].includes(field.field_type || '') && (
                      <div style={{ width: '100%' }}>
                        <TextArea
                          id={`opts-${field.id}`}
                          labelText="Options (JSON array: [{value, label}])"
                          value={Array.isArray(field.options)
                            ? JSON.stringify(field.options, null, 2)
                            : '[]'}
                          rows={4}
                          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
                            try {
                              const parsed = JSON.parse(e.target.value);
                              handleFieldUpdate(field.id!, { options: parsed });
                            } catch { /* allow partial editing */ }
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Action buttons */}
        <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
          <Button
            kind="tertiary"
            renderIcon={Add}
            onClick={handleAddField}
          >
            Add Field
          </Button>
          <Button
            kind="primary"
            renderIcon={Save}
            onClick={handleSaveAll}
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save All Fields'}
          </Button>
          <Button
            kind="ghost"
            renderIcon={View}
            onClick={() => setShowPreview(true)}
          >
            Preview Form
          </Button>
        </div>

        {/* Preview Modal */}
        <Modal
          open={showPreview}
          modalHeading="Form Preview"
          passiveModal
          onRequestClose={() => setShowPreview(false)}
          size="lg"
        >
          <div style={{ padding: '1rem' }}>
            <p style={{ color: '#a8a8a8', marginBottom: '1.5rem' }}>
              This is how the director will see the form.
            </p>
            {/* Group fields by field_group */}
            {Object.entries(
              fields.reduce<Record<string, EditableField[]>>((acc, f) => {
                const g = f.field_group || 'general';
                if (!acc[g]) acc[g] = [];
                acc[g].push(f);
                return acc;
              }, {})
            ).map(([group, groupFields]) => (
              <div key={group} style={{ marginBottom: '1.5rem' }}>
                <h4 style={{ color: '#c6c6c6', borderBottom: '1px solid #393939', paddingBottom: '0.5rem', marginBottom: '0.75rem' }}>
                  {group.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                </h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
                  {groupFields
                    .filter((f) => f.field_type !== 'hidden')
                    .map((f) => (
                      <div
                        key={f.id}
                        style={{
                          width: f.width === 'half' ? 'calc(50% - 0.5rem)' : f.width === 'third' ? 'calc(33% - 0.67rem)' : '100%',
                        }}
                      >
                        <TextInput
                          id={`preview-${f.id}`}
                          labelText={`${f.field_label}${f.is_required ? ' *' : ''}`}
                          helperText={f.help_text || undefined}
                          placeholder={f.placeholder || undefined}
                          disabled={f.filled_by === 'system'}
                          value={f.filled_by === 'system' ? '(Auto-filled)' : ''}
                          readOnly
                        />
                      </div>
                    ))}
                </div>
              </div>
            ))}
          </div>
        </Modal>
      </div>
    </Theme>
  );
}
