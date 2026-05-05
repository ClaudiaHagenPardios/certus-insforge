import { useState, useEffect, useCallback, useRef } from 'react';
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
  Dropdown,
  Tag,
  Modal,
  TextInput,
  TextArea,
  Select,
  SelectItem,
  Tile,
  Grid,
  Column,
  ToastNotification,
  InlineLoading,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  Edit,
  Copy,
  DocumentPdf,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { documentSDK } from '../lib/sdk';
import type {
  DocumentTemplate,
  DocumentTemplateDetail,
  DocumentTemplateInput,
} from '../sdk/index';

// ---------------------------------------------------------------------------
// Category + color mapping
// ---------------------------------------------------------------------------

const CATEGORY_COLORS: Record<string, string> = {
  forensic: 'red',
  legal: 'purple',
  financial: 'teal',
  notice: 'magenta',
  communication: 'blue',
  report: 'cyan',
  contract: 'gray',
  custom: 'warm-gray',
};

const CATEGORIES = [
  'forensic',
  'legal',
  'financial',
  'notice',
  'communication',
  'report',
  'contract',
  'custom',
];

const JURISDICTIONS = ['UK', 'DE', 'AU', 'CA', 'HK', 'EU', 'US'];
const LANGUAGES = ['en', 'de', 'fr', 'es', 'it', 'nl', 'pt'];
const PAGE_SIZES = ['A4', 'Letter', 'Legal'];
const ORIENTATIONS = ['portrait', 'landscape'];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function DocumentTemplatesPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{
    kind: 'success' | 'error' | 'info';
    title: string;
    subtitle: string;
  } | null>(null);

  // Filters
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [filterJurisdiction, setFilterJurisdiction] = useState<string>('');
  const [filterLanguage, setFilterLanguage] = useState<string>('');

  // Editor modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorLoading, setEditorLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editTemplate, setEditTemplate] = useState<DocumentTemplateDetail | null>(null);

  // Form state
  const [formKey, setFormKey] = useState('');
  const [formName, setFormName] = useState('');
  const [formType, setFormType] = useState('html');
  const [formCategory, setFormCategory] = useState('custom');
  const [formJurisdiction, setFormJurisdiction] = useState('UK');
  const [formLanguage, setFormLanguage] = useState('en');
  const [formDescription, setFormDescription] = useState('');
  const [formHtml, setFormHtml] = useState('');
  const [formCss, setFormCss] = useState('');
  const [formHeaderHtml, setFormHeaderHtml] = useState('');
  const [formFooterHtml, setFormFooterHtml] = useState('');
  const [formPageSize, setFormPageSize] = useState('A4');
  const [formOrientation, setFormOrientation] = useState('portrait');
  const [formMarginTop, setFormMarginTop] = useState('20mm');
  const [formMarginBottom, setFormMarginBottom] = useState('20mm');
  const [formMarginLeft, setFormMarginLeft] = useState('15mm');
  const [formMarginRight, setFormMarginRight] = useState('15mm');
  const [formVariables, setFormVariables] = useState('');

  // Preview
  const previewRef = useRef<HTMLIFrameElement>(null);

  // --------------- Load templates ---------------
  const loadTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const filters: Record<string, string> = {};
      if (filterCategory) filters.category = filterCategory;
      if (filterJurisdiction) filters.jurisdiction = filterJurisdiction;
      if (filterLanguage) filters.language = filterLanguage;

      const result = await documentSDK.listTemplates(filters);
      setTemplates(result.templates || []);
    } catch (err) {
      setToast({
        kind: 'error',
        title: 'Load Failed',
        subtitle: err instanceof Error ? err.message : 'Failed to load templates',
      });
    } finally {
      setLoading(false);
    }
  }, [filterCategory, filterJurisdiction, filterLanguage]);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  // --------------- Open editor ---------------
  const openEditor = async (templateId?: string) => {
    if (templateId) {
      setEditorLoading(true);
      setEditorOpen(true);
      try {
        const detail = await documentSDK.getTemplate(templateId);
        setEditTemplate(detail);
        setFormKey(detail.template_key);
        setFormName(detail.template_name);
        setFormType(detail.template_type);
        setFormCategory(detail.category);
        setFormJurisdiction(detail.jurisdiction);
        setFormLanguage(detail.language);
        setFormDescription(detail.description || '');
        setFormHtml(detail.html_content || '');
        setFormCss(detail.css_content || '');
        setFormHeaderHtml(detail.header_html || '');
        setFormFooterHtml(detail.footer_html || '');
        setFormPageSize(detail.page_size);
        setFormOrientation(detail.page_orientation);
        setFormMarginTop(detail.margin_top);
        setFormMarginBottom(detail.margin_bottom);
        setFormMarginLeft(detail.margin_left);
        setFormMarginRight(detail.margin_right);
        setFormVariables(
          Array.isArray(detail.variables)
            ? detail.variables.join(', ')
            : '',
        );
      } catch (err) {
        setToast({
          kind: 'error',
          title: 'Load Failed',
          subtitle: err instanceof Error ? err.message : 'Failed to load template',
        });
        setEditorOpen(false);
      } finally {
        setEditorLoading(false);
      }
    } else {
      // New template
      setEditTemplate(null);
      setFormKey('');
      setFormName('');
      setFormType('html');
      setFormCategory('custom');
      setFormJurisdiction('UK');
      setFormLanguage('en');
      setFormDescription('');
      setFormHtml('');
      setFormCss('');
      setFormHeaderHtml('');
      setFormFooterHtml('');
      setFormPageSize('A4');
      setFormOrientation('portrait');
      setFormMarginTop('20mm');
      setFormMarginBottom('20mm');
      setFormMarginLeft('15mm');
      setFormMarginRight('15mm');
      setFormVariables('');
      setEditorOpen(true);
    }
  };

  // --------------- Save template ---------------
  const handleSave = async () => {
    if (!formKey || !formName) {
      setToast({ kind: 'error', title: 'Validation', subtitle: 'Template key and name are required' });
      return;
    }

    setSaving(true);
    try {
      const input: DocumentTemplateInput = {
        ...(editTemplate ? { id: editTemplate.id } : {}),
        template_key: formKey,
        template_name: formName,
        template_type: formType,
        category: formCategory,
        jurisdiction: formJurisdiction,
        language: formLanguage,
        description: formDescription || undefined,
        html_content: formHtml || undefined,
        css_content: formCss || undefined,
        header_html: formHeaderHtml || undefined,
        footer_html: formFooterHtml || undefined,
        page_size: formPageSize,
        page_orientation: formOrientation,
        margin_top: formMarginTop,
        margin_bottom: formMarginBottom,
        margin_left: formMarginLeft,
        margin_right: formMarginRight,
        variables: formVariables
          ? formVariables.split(',').map((v) => v.trim()).filter(Boolean)
          : [],
      };

      const result = await documentSDK.saveTemplate(input);
      setToast({
        kind: 'success',
        title: result.isUpdate ? 'Template Updated' : 'Template Created',
        subtitle: `Version ${result.version}`,
      });
      setEditorOpen(false);
      loadTemplates();
    } catch (err) {
      setToast({
        kind: 'error',
        title: 'Save Failed',
        subtitle: err instanceof Error ? err.message : 'Failed to save template',
      });
    } finally {
      setSaving(false);
    }
  };

  // --------------- Duplicate for translation ---------------
  const handleDuplicate = () => {
    if (!editTemplate) return;
    setEditTemplate(null);
    setFormLanguage('de');
    setFormName(`${formName} (DE)`);
    setToast({
      kind: 'info',
      title: 'Duplicated',
      subtitle: 'Edit the language and content, then save as new template',
    });
  };

  // --------------- Generate test document ---------------
  const handleTestGenerate = async () => {
    if (!editTemplate) return;
    try {
      const testVars: Record<string, unknown> = {};
      const varList = Array.isArray(editTemplate.variables)
        ? editTemplate.variables
        : [];
      for (const v of varList) {
        testVars[v] = `[${v}]`;
      }

      const result = await documentSDK.generate({
        templateKey: editTemplate.template_key,
        jurisdiction: editTemplate.jurisdiction,
        language: editTemplate.language,
        outputFormat: 'html',
        variables: testVars,
      });

      if (result.url) {
        window.open(result.url, '_blank');
      }

      setToast({
        kind: 'success',
        title: 'Test Generated',
        subtitle: `Document ID: ${result.documentId}`,
      });
    } catch (err) {
      setToast({
        kind: 'error',
        title: 'Test Failed',
        subtitle: err instanceof Error ? err.message : 'Generation failed',
      });
    }
  };

  // --------------- Update preview ---------------
  const updatePreview = useCallback(() => {
    if (!previewRef.current) return;
    const doc = previewRef.current.contentDocument;
    if (!doc) return;

    doc.open();
    doc.write(`<!DOCTYPE html>
<html><head><style>
@page { size: ${formPageSize} ${formOrientation}; margin: ${formMarginTop} ${formMarginRight} ${formMarginBottom} ${formMarginLeft}; }
${formCss}
</style></head><body>
${formHeaderHtml ? `<header>${formHeaderHtml}</header>` : ''}
${formHtml}
${formFooterHtml ? `<footer>${formFooterHtml}</footer>` : ''}
</body></html>`);
    doc.close();
  }, [formHtml, formCss, formHeaderHtml, formFooterHtml, formPageSize, formOrientation, formMarginTop, formMarginBottom, formMarginLeft, formMarginRight]);

  useEffect(() => {
    if (editorOpen) {
      // Defer to next frame so iframe is mounted
      requestAnimationFrame(updatePreview);
    }
  }, [editorOpen, updatePreview]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  // --------------- Table headers ---------------
  const headers = [
    { key: 'template_key', header: 'Template Key' },
    { key: 'template_name', header: 'Name' },
    { key: 'category', header: 'Category' },
    { key: 'template_type', header: 'Type' },
    { key: 'jurisdiction', header: 'Jurisdiction' },
    { key: 'language', header: 'Language' },
    { key: 'version', header: 'Version' },
    { key: 'actions', header: 'Actions' },
  ];

  const rows = templates.map((t) => ({
    id: t.id,
    template_key: t.template_key,
    template_name: t.template_name,
    category: t.category,
    template_type: t.template_type,
    jurisdiction: t.jurisdiction,
    language: t.language,
    version: `v${t.version}`,
    actions: t.id,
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
        {toast && (
          <ToastNotification
            kind={toast.kind}
            title={toast.title}
            subtitle={toast.subtitle}
            lowContrast
            onCloseButtonClick={() => setToast(null)}
            style={{ position: 'fixed', top: '1rem', right: '1rem', zIndex: 9999 }}
          />
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
          <Button
            kind="ghost"
            size="sm"
            renderIcon={ArrowLeft}
            onClick={() => navigate('/dashboard')}
          >
            Dashboard
          </Button>
          <h2 style={{ margin: 0 }}>Document Templates</h2>
        </div>

        {/* Filters */}
        <Grid narrow style={{ marginBottom: '1rem' }}>
          <Column sm={4} md={2} lg={4}>
            <Dropdown
              id="filter-category"
              titleText="Category"
              label="All Categories"
              items={['', ...CATEGORIES]}
              itemToString={(item: string) => item || 'All Categories'}
              selectedItem={filterCategory}
              onChange={({ selectedItem }: { selectedItem: string }) =>
                setFilterCategory(selectedItem || '')
              }
            />
          </Column>
          <Column sm={4} md={2} lg={4}>
            <Dropdown
              id="filter-jurisdiction"
              titleText="Jurisdiction"
              label="All Jurisdictions"
              items={['', ...JURISDICTIONS]}
              itemToString={(item: string) => item || 'All Jurisdictions'}
              selectedItem={filterJurisdiction}
              onChange={({ selectedItem }: { selectedItem: string }) =>
                setFilterJurisdiction(selectedItem || '')
              }
            />
          </Column>
          <Column sm={4} md={2} lg={4}>
            <Dropdown
              id="filter-language"
              titleText="Language"
              label="All Languages"
              items={['', ...LANGUAGES]}
              itemToString={(item: string) => item || 'All Languages'}
              selectedItem={filterLanguage}
              onChange={({ selectedItem }: { selectedItem: string }) =>
                setFilterLanguage(selectedItem || '')
              }
            />
          </Column>
        </Grid>

        {loading ? (
          <InlineLoading description="Loading templates..." />
        ) : (
          <DataTable rows={rows} headers={headers}>
            {({
              rows: tableRows,
              headers: tableHeaders,
              getHeaderProps,
              getRowProps,
              getTableProps,
              getTableContainerProps,
              onInputChange,
            }: any) => (
              <TableContainer {...getTableContainerProps()}>
                <TableToolbar>
                  <TableToolbarContent>
                    <TableToolbarSearch onChange={(e: any) => onInputChange(e)} placeholder="Search templates..." />
                    <Button renderIcon={Add} onClick={() => openEditor()}>
                      Create Template
                    </Button>
                  </TableToolbarContent>
                </TableToolbar>
                <Table {...getTableProps()}>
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
                    {tableRows.map((row) => (
                      <TableRow key={row.id} {...getRowProps({ row })}>
                        {row.cells.map((cell) => (
                          <TableCell key={cell.id}>
                            {cell.info.header === 'category' ? (
                              <Tag
                                type={(CATEGORY_COLORS[String(cell.value)] || 'gray') as any}
                                size="sm"
                              >
                                {String(cell.value)}
                              </Tag>
                            ) : cell.info.header === 'actions' ? (
                              <div style={{ display: 'flex', gap: '0.25rem' }}>
                                <Button
                                  kind="ghost"
                                  size="sm"
                                  hasIconOnly
                                  renderIcon={Edit}
                                  iconDescription="Edit"
                                  onClick={() => openEditor(String(cell.value))}
                                />
                                <Button
                                  kind="ghost"
                                  size="sm"
                                  iconDescription="Edit Fields"
                                  onClick={() => navigate(`/admin/document-templates/${String(cell.value)}/fields`)}
                                >
                                  Fields
                                </Button>
                              </div>
                            ) : (
                              String(cell.value)
                            )}
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </DataTable>
        )}

        {/* Editor Modal */}
        <Modal
          open={editorOpen}
          onRequestClose={() => setEditorOpen(false)}
          modalHeading={editTemplate ? `Edit: ${editTemplate.template_name}` : 'Create Document Template'}
          primaryButtonText={saving ? 'Saving...' : 'Save Template'}
          secondaryButtonText="Cancel"
          onRequestSubmit={handleSave}
          primaryButtonDisabled={saving || !formKey || !formName}
          size="lg"
          hasScrollingContent
        >
          {editorLoading ? (
            <InlineLoading description="Loading template..." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Metadata row */}
              <Grid narrow>
                <Column sm={4} md={4} lg={8}>
                  <TextInput
                    id="tpl-key"
                    labelText="Template Key"
                    value={formKey}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormKey(e.target.value)}
                    disabled={!!editTemplate}
                    placeholder="e.g. forensic_package"
                  />
                </Column>
                <Column sm={4} md={4} lg={8}>
                  <TextInput
                    id="tpl-name"
                    labelText="Template Name"
                    value={formName}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormName(e.target.value)}
                    placeholder="e.g. Forensic Evidence Package"
                  />
                </Column>
              </Grid>

              <Grid narrow>
                <Column sm={2} md={2} lg={4}>
                  <Select
                    id="tpl-category"
                    labelText="Category"
                    value={formCategory}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormCategory(e.target.value)}
                  >
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c} text={c} />
                    ))}
                  </Select>
                </Column>
                <Column sm={2} md={2} lg={4}>
                  <Select
                    id="tpl-jurisdiction"
                    labelText="Jurisdiction"
                    value={formJurisdiction}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormJurisdiction(e.target.value)}
                  >
                    {JURISDICTIONS.map((j) => (
                      <SelectItem key={j} value={j} text={j} />
                    ))}
                  </Select>
                </Column>
                <Column sm={2} md={2} lg={4}>
                  <Select
                    id="tpl-language"
                    labelText="Language"
                    value={formLanguage}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormLanguage(e.target.value)}
                  >
                    {LANGUAGES.map((l) => (
                      <SelectItem key={l} value={l} text={l} />
                    ))}
                  </Select>
                </Column>
                <Column sm={2} md={2} lg={4}>
                  <Select
                    id="tpl-type"
                    labelText="Type"
                    value={formType}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormType(e.target.value)}
                  >
                    <SelectItem value="html" text="HTML" />
                    <SelectItem value="docx" text="DOCX" />
                    <SelectItem value="hybrid" text="Hybrid" />
                  </Select>
                </Column>
              </Grid>

              <TextInput
                id="tpl-desc"
                labelText="Description"
                value={formDescription}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormDescription(e.target.value)}
                placeholder="Template description"
              />

              {/* Page settings */}
              <Grid narrow>
                <Column sm={2} md={2} lg={3}>
                  <Select
                    id="tpl-page-size"
                    labelText="Page Size"
                    value={formPageSize}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormPageSize(e.target.value)}
                  >
                    {PAGE_SIZES.map((s) => (
                      <SelectItem key={s} value={s} text={s} />
                    ))}
                  </Select>
                </Column>
                <Column sm={2} md={2} lg={3}>
                  <Select
                    id="tpl-orientation"
                    labelText="Orientation"
                    value={formOrientation}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormOrientation(e.target.value)}
                  >
                    {ORIENTATIONS.map((o) => (
                      <SelectItem key={o} value={o} text={o} />
                    ))}
                  </Select>
                </Column>
                <Column sm={1} md={1} lg={1.5}>
                  <TextInput
                    id="tpl-mt"
                    labelText="Top"
                    value={formMarginTop}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormMarginTop(e.target.value)}
                  />
                </Column>
                <Column sm={1} md={1} lg={1.5}>
                  <TextInput
                    id="tpl-mb"
                    labelText="Bottom"
                    value={formMarginBottom}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormMarginBottom(e.target.value)}
                  />
                </Column>
                <Column sm={1} md={1} lg={1.5}>
                  <TextInput
                    id="tpl-ml"
                    labelText="Left"
                    value={formMarginLeft}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormMarginLeft(e.target.value)}
                  />
                </Column>
                <Column sm={1} md={1} lg={1.5}>
                  <TextInput
                    id="tpl-mr"
                    labelText="Right"
                    value={formMarginRight}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormMarginRight(e.target.value)}
                  />
                </Column>
              </Grid>

              {/* Content tabs */}
              <Tabs>
                <TabList aria-label="Template content">
                  <Tab>HTML Content</Tab>
                  <Tab>CSS</Tab>
                  <Tab>Header HTML</Tab>
                  <Tab>Footer HTML</Tab>
                  <Tab>Preview</Tab>
                </TabList>
                <TabPanels>
                  <TabPanel>
                    <TextArea
                      id="tpl-html"
                      labelText="HTML Content (Mustache {{variables}})"
                      value={formHtml}
                      onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormHtml(e.target.value)}
                      rows={16}
                      style={{ fontFamily: '"IBM Plex Mono", monospace', fontSize: '13px' }}
                      onBlur={updatePreview}
                    />
                  </TabPanel>
                  <TabPanel>
                    <TextArea
                      id="tpl-css"
                      labelText="CSS Styles"
                      value={formCss}
                      onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormCss(e.target.value)}
                      rows={16}
                      style={{ fontFamily: '"IBM Plex Mono", monospace', fontSize: '13px' }}
                      onBlur={updatePreview}
                    />
                  </TabPanel>
                  <TabPanel>
                    <TextArea
                      id="tpl-header"
                      labelText="Header HTML"
                      value={formHeaderHtml}
                      onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormHeaderHtml(e.target.value)}
                      rows={6}
                      style={{ fontFamily: '"IBM Plex Mono", monospace', fontSize: '13px' }}
                      onBlur={updatePreview}
                    />
                  </TabPanel>
                  <TabPanel>
                    <TextArea
                      id="tpl-footer"
                      labelText="Footer HTML"
                      value={formFooterHtml}
                      onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormFooterHtml(e.target.value)}
                      rows={6}
                      style={{ fontFamily: '"IBM Plex Mono", monospace', fontSize: '13px' }}
                      onBlur={updatePreview}
                    />
                  </TabPanel>
                  <TabPanel>
                    <Tile style={{ padding: 0, overflow: 'hidden', border: '1px solid #e0e0e0' }}>
                      <iframe
                        ref={previewRef}
                        title="Template Preview"
                        style={{
                          width: '100%',
                          height: '500px',
                          border: 'none',
                          background: '#fff',
                        }}
                        sandbox="allow-same-origin"
                      />
                    </Tile>
                  </TabPanel>
                </TabPanels>
              </Tabs>

              {/* Variables */}
              <TextInput
                id="tpl-vars"
                labelText="Variables (comma-separated)"
                value={formVariables}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormVariables(e.target.value)}
                placeholder="company_name, case_ref, generation_date, ..."
                helperText="List all {{variable}} names used in the template"
              />

              {/* Action buttons */}
              {editTemplate && (
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <Button
                    kind="tertiary"
                    size="sm"
                    renderIcon={DocumentPdf}
                    onClick={handleTestGenerate}
                  >
                    Generate Test Document
                  </Button>
                  <Button
                    kind="tertiary"
                    size="sm"
                    renderIcon={Copy}
                    onClick={handleDuplicate}
                  >
                    Duplicate for Translation
                  </Button>
                </div>
              )}
            </div>
          )}
        </Modal>
      </div>
    </Theme>
  );
}
