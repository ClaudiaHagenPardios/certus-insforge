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
  InlineNotification,
  Loading,
} from '@carbon/react';
import { Logout, ArrowLeft, Add, Edit, Copy, TrashCan, View } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { cpTemplateSDK } from '../lib/sdk';
import type { CPTemplate } from '../sdk/index';

// ---------------------------------------------------------------------------
// Template type tag mapping
// ---------------------------------------------------------------------------

const typeTagType: Record<string, 'blue' | 'red' | 'teal' | 'purple' | 'cyan' | 'gray' | 'magenta'> = {
  notice: 'red',
  deemed_admission: 'magenta',
  mailbox_message: 'blue',
  daily_report_field: 'teal',
  milestone_label: 'purple',
  score_message: 'cyan',
  legal_effect: 'red',
};

const TEMPLATE_TYPES = [
  'notice',
  'deemed_admission',
  'mailbox_message',
  'daily_report_field',
  'milestone_label',
  'score_message',
  'legal_effect',
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function CPTemplatesPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [templates, setTemplates] = useState<CPTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('');
  const [languageFilter, setLanguageFilter] = useState('');

  // Edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editType, setEditType] = useState('notice');
  const [editName, setEditName] = useState('');
  const [editJurisdiction, setEditJurisdiction] = useState('UK');
  const [editLanguage, setEditLanguage] = useState('en');
  const [editContent, setEditContent] = useState('{}');
  const [editVariables, setEditVariables] = useState('');

  // Preview modal
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState<CPTemplate | null>(null);

  const [actionLoading, setActionLoading] = useState(false);
  const [actionResult, setActionResult] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // ---------------------------------------------------------------------------
  // Fetch
  // ---------------------------------------------------------------------------

  const fetchTemplates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const filters: Record<string, string> = {};
      if (typeFilter) filters.templateType = typeFilter;
      if (jurisdictionFilter) filters.jurisdiction = jurisdictionFilter;
      if (languageFilter) filters.language = languageFilter;
      const result = await cpTemplateSDK.list(filters);
      setTemplates(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load templates');
    } finally {
      setLoading(false);
    }
  }, [typeFilter, jurisdictionFilter, languageFilter]);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------

  const openCreateModal = () => {
    setEditId(null);
    setEditType('notice');
    setEditName('');
    setEditJurisdiction('UK');
    setEditLanguage('en');
    setEditContent('{}');
    setEditVariables('');
    setEditOpen(true);
  };

  const openEditModal = (t: CPTemplate) => {
    setEditId(t.id);
    setEditType(t.template_type);
    setEditName(t.template_name);
    setEditJurisdiction(t.jurisdiction);
    setEditLanguage(t.language);
    setEditContent(JSON.stringify(t.content, null, 2));
    setEditVariables(Array.isArray(t.variables) ? t.variables.join(', ') : '');
    setEditOpen(true);
  };

  const handleDuplicate = async (t: CPTemplate) => {
    setEditId(null);
    setEditType(t.template_type);
    setEditName(`${t.template_name} (Copy)`);
    setEditJurisdiction(t.jurisdiction);
    setEditLanguage(t.language === 'en' ? 'de' : 'en'); // toggle language for translation
    setEditContent(JSON.stringify(t.content, null, 2));
    setEditVariables(Array.isArray(t.variables) ? t.variables.join(', ') : '');
    setEditOpen(true);
  };

  const handleSave = async () => {
    if (!editName.trim() || !editType) return;
    setActionLoading(true);
    setActionResult(null);
    try {
      let parsedContent: Record<string, unknown>;
      try {
        parsedContent = JSON.parse(editContent);
      } catch {
        parsedContent = { body: editContent };
      }

      const parsedVars = editVariables.split(',').map((v) => v.trim()).filter(Boolean);

      await cpTemplateSDK.save({
        id: editId || undefined,
        template_type: editType,
        template_name: editName,
        jurisdiction: editJurisdiction,
        language: editLanguage,
        content: parsedContent,
        variables: parsedVars,
      });

      setActionResult({ kind: 'success', text: `Template "${editName}" saved` });
      setEditOpen(false);
      fetchTemplates();
    } catch (err) {
      setActionResult({ kind: 'error', text: err instanceof Error ? err.message : 'Save failed' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async (t: CPTemplate) => {
    if (!confirm(`Delete template "${t.template_name}"?`)) return;
    setActionLoading(true);
    setActionResult(null);
    try {
      await cpTemplateSDK.delete(t.id);
      setActionResult({ kind: 'success', text: `Deleted "${t.template_name}"` });
      fetchTemplates();
    } catch (err) {
      setActionResult({ kind: 'error', text: err instanceof Error ? err.message : 'Delete failed' });
    } finally {
      setActionLoading(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Table
  // ---------------------------------------------------------------------------

  const headers = [
    { key: 'template_name', header: 'Name' },
    { key: 'template_type', header: 'Type' },
    { key: 'jurisdiction', header: 'Jurisdiction' },
    { key: 'language', header: 'Language' },
    { key: 'variables', header: 'Variables' },
    { key: 'is_active', header: 'Active' },
    { key: 'version', header: 'Version' },
    { key: 'actions', header: 'Actions' },
  ];

  const rows = templates.map((t) => ({
    id: t.id,
    template_name: t.template_name,
    template_type: t.template_type,
    jurisdiction: t.jurisdiction,
    language: t.language,
    variables: Array.isArray(t.variables) ? t.variables.length : 0,
    is_active: t.is_active,
    version: t.version,
    actions: t,
  }));

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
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

      <div className="shell-content" style={{ paddingTop: '4rem', padding: '4rem 2rem 2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
          <Button
            kind="ghost"
            size="sm"
            renderIcon={ArrowLeft}
            onClick={() => navigate('/dashboard')}
          >
            Dashboard
          </Button>
          <h2 style={{ margin: 0 }}>CP Templates</h2>
          <div style={{ marginLeft: 'auto' }}>
            <Button
              kind="primary"
              size="sm"
              renderIcon={Add}
              onClick={openCreateModal}
            >
              Create Template
            </Button>
          </div>
        </div>

        {actionResult && (
          <InlineNotification
            kind={actionResult.kind === 'success' ? 'success' : 'error'}
            title={actionResult.kind === 'success' ? 'Done' : 'Error'}
            subtitle={actionResult.text}
            lowContrast
            onCloseButtonClick={() => setActionResult(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {/* Filters */}
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
          <Select
            id="type-filter"
            labelText="Type"
            value={typeFilter}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setTypeFilter(e.target.value)}
            size="sm"
          >
            <SelectItem value="" text="All Types" />
            {TEMPLATE_TYPES.map((tt) => (
              <SelectItem key={tt} value={tt} text={tt.replace(/_/g, ' ')} />
            ))}
          </Select>
          <Select
            id="juris-filter"
            labelText="Jurisdiction"
            value={jurisdictionFilter}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setJurisdictionFilter(e.target.value)}
            size="sm"
          >
            <SelectItem value="" text="All" />
            <SelectItem value="UK" text="UK" />
            <SelectItem value="DE" text="Germany" />
          </Select>
          <Select
            id="lang-filter"
            labelText="Language"
            value={languageFilter}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setLanguageFilter(e.target.value)}
            size="sm"
          >
            <SelectItem value="" text="All" />
            <SelectItem value="en" text="English" />
            <SelectItem value="de" text="German" />
            <SelectItem value="fr" text="French" />
          </Select>
        </div>

        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            lowContrast
            style={{ marginBottom: '1rem' }}
          />
        )}

        {loading ? (
          <Loading withOverlay={false} description="Loading templates..." />
        ) : (
          <DataTable rows={rows} headers={headers}>
            {({ rows: tableRows, headers: tableHeaders, getHeaderProps, getRowProps }) => (
              <Table>
                <TableHead>
                  <TableRow>
                    {tableHeaders.map((header) => {
                      const { key: _hk, ...headerProps } = getHeaderProps({ header });
                      return (
                        <TableHeader key={header.key} {...headerProps}>
                          {header.header}
                        </TableHeader>
                      );
                    })}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {tableRows.map((row) => {
                    const t = templates.find((tpl) => tpl.id === row.id)!;
                    const { key: _rk, ...rowProps } = getRowProps({ row });
                    return (
                      <TableRow key={row.id} {...rowProps}>
                        {row.cells.map((cell) => {
                          if (cell.info.header === 'template_type') {
                            return (
                              <TableCell key={cell.id}>
                                <Tag type={typeTagType[cell.value] || 'gray'} size="sm">
                                  {String(cell.value).replace(/_/g, ' ')}
                                </Tag>
                              </TableCell>
                            );
                          }
                          if (cell.info.header === 'is_active') {
                            return (
                              <TableCell key={cell.id}>
                                {cell.value
                                  ? <Tag type="green" size="sm">Active</Tag>
                                  : <Tag type="gray" size="sm">Inactive</Tag>}
                              </TableCell>
                            );
                          }
                          if (cell.info.header === 'actions') {
                            return (
                              <TableCell key={cell.id}>
                                <div style={{ display: 'flex', gap: '0.25rem' }}>
                                  <Button
                                    kind="ghost"
                                    size="sm"
                                    renderIcon={View}
                                    iconDescription="Preview"
                                    hasIconOnly
                                    onClick={() => {
                                      setPreviewTemplate(t);
                                      setPreviewOpen(true);
                                    }}
                                  />
                                  <Button
                                    kind="ghost"
                                    size="sm"
                                    renderIcon={Edit}
                                    iconDescription="Edit"
                                    hasIconOnly
                                    onClick={() => openEditModal(t)}
                                  />
                                  <Button
                                    kind="ghost"
                                    size="sm"
                                    renderIcon={Copy}
                                    iconDescription="Duplicate for Translation"
                                    hasIconOnly
                                    onClick={() => handleDuplicate(t)}
                                  />
                                  <Button
                                    kind="danger--ghost"
                                    size="sm"
                                    renderIcon={TrashCan}
                                    iconDescription="Delete"
                                    hasIconOnly
                                    disabled={actionLoading}
                                    onClick={() => handleDelete(t)}
                                  />
                                </div>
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
            )}
          </DataTable>
        )}

        {!loading && templates.length === 0 && (
          <p style={{ textAlign: 'center', color: '#6f6f6f', marginTop: '2rem' }}>
            No CP templates found. Create one to get started.
          </p>
        )}
      </div>

      {/* Edit/Create Modal */}
      <Modal
        open={editOpen}
        onRequestClose={() => setEditOpen(false)}
        modalHeading={editId ? 'Edit CP Template' : 'Create CP Template'}
        primaryButtonText="Save"
        primaryButtonDisabled={actionLoading || !editName.trim()}
        onRequestSubmit={handleSave}
        size="lg"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <TextInput
              id="tpl-name"
              labelText="Template Name"
              value={editName}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditName(e.target.value)}
              placeholder="e.g. cp_initial_contact"
            />
            <Select
              id="tpl-type"
              labelText="Type"
              value={editType}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setEditType(e.target.value)}
            >
              {TEMPLATE_TYPES.map((tt) => (
                <SelectItem key={tt} value={tt} text={tt.replace(/_/g, ' ')} />
              ))}
            </Select>
            <Select
              id="tpl-jurisdiction"
              labelText="Jurisdiction"
              value={editJurisdiction}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setEditJurisdiction(e.target.value)}
            >
              <SelectItem value="UK" text="UK" />
              <SelectItem value="DE" text="Germany" />
              <SelectItem value="CH" text="Switzerland" />
              <SelectItem value="US" text="United States" />
            </Select>
            <Select
              id="tpl-language"
              labelText="Language"
              value={editLanguage}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setEditLanguage(e.target.value)}
            >
              <SelectItem value="en" text="English" />
              <SelectItem value="de" text="German" />
              <SelectItem value="fr" text="French" />
            </Select>
          </div>
          <TextInput
            id="tpl-vars"
            labelText="Variables (comma-separated)"
            value={editVariables}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditVariables(e.target.value)}
            placeholder="company_name, director_name, deadline_date"
            helperText="Template variables that will be substituted at render time"
          />
          <TextArea
            id="tpl-content"
            labelText="Content (JSON)"
            value={editContent}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditContent(e.target.value)}
            rows={10}
            style={{ fontFamily: 'monospace', fontSize: '0.8125rem' }}
            helperText="Template content as JSON. Use {{variable_name}} for placeholders."
          />
        </div>
      </Modal>

      {/* Preview Modal */}
      <Modal
        open={previewOpen}
        onRequestClose={() => setPreviewOpen(false)}
        modalHeading={previewTemplate ? `Preview: ${previewTemplate.template_name}` : 'Preview'}
        passiveModal
        size="lg"
      >
        {previewTemplate && (
          <div style={{ fontFamily: 'monospace', fontSize: '0.8125rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '1rem' }}>
              <p><strong>Type:</strong> {previewTemplate.template_type}</p>
              <p><strong>Jurisdiction:</strong> {previewTemplate.jurisdiction}</p>
              <p><strong>Language:</strong> {previewTemplate.language}</p>
              <p><strong>Version:</strong> {previewTemplate.version}</p>
              <p><strong>Active:</strong> {previewTemplate.is_active ? 'Yes' : 'No'}</p>
              <p><strong>Variables:</strong> {Array.isArray(previewTemplate.variables) ? previewTemplate.variables.join(', ') : 'None'}</p>
            </div>
            <hr style={{ margin: '1rem 0' }} />
            <p><strong>Content:</strong></p>
            <pre style={{ background: '#f4f4f4', padding: '1rem', borderRadius: '4px', overflow: 'auto', whiteSpace: 'pre-wrap' }}>
              {JSON.stringify(previewTemplate.content, null, 2)}
            </pre>
          </div>
        )}
      </Modal>
    </Theme>
  );
}
