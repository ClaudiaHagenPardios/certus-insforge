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
  Button,
  Dropdown,
  Tag,
  InlineLoading,
  InlineNotification,
  ToastNotification,
  Modal,
} from '@carbon/react';
import { Logout, Add, Edit, Copy, SendAlt } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { adminSDK } from '../lib/sdk';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface TemplateRow {
  id: string;
  template_key: string;
  subject: string;
  category: string;
  jurisdiction: string;
  language: string;
  version: number;
  is_active: boolean;
  updated_at: string;
}

interface TemplatesListResponse {
  data: TemplateRow[];
  total: number;
}

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const TABLE_HEADERS = [
  { key: 'template_key', header: 'Template Key' },
  { key: 'subject', header: 'Subject' },
  { key: 'category', header: 'Category' },
  { key: 'jurisdiction', header: 'Jurisdiction' },
  { key: 'language', header: 'Language' },
  { key: 'version', header: 'Version' },
  { key: 'updated_at', header: 'Last Updated' },
  { key: 'actions', header: 'Actions' },
];

const CATEGORIES = [
  { id: 'all', text: 'All Categories' },
  { id: 'auth', text: 'Authentication' },
  { id: 'counterparty', text: 'Counterparty' },
  { id: 'company', text: 'Company' },
  { id: 'customer', text: 'Customer' },
  { id: 'system', text: 'System' },
];

const JURISDICTIONS = [
  { id: 'all', text: 'All Jurisdictions' },
  { id: 'UK', text: 'UK' },
  { id: 'DE', text: 'DE' },
  { id: 'AU', text: 'AU' },
  { id: 'CA', text: 'CA' },
  { id: 'HK', text: 'HK' },
  { id: 'EU', text: 'EU' },
  { id: 'US', text: 'US' },
];

const LANGUAGES = [
  { id: 'all', text: 'All Languages' },
  { id: 'en', text: 'English' },
  { id: 'de', text: 'Deutsch' },
  { id: 'fr', text: 'Français' },
  { id: 'es', text: 'Español' },
  { id: 'it', text: 'Italiano' },
  { id: 'nl', text: 'Nederlands' },
  { id: 'pt', text: 'Português' },
];

const CATEGORY_TAG_TYPE: Record<string, 'blue' | 'teal' | 'purple' | 'magenta' | 'gray'> = {
  auth: 'blue',
  counterparty: 'teal',
  company: 'purple',
  customer: 'magenta',
  system: 'gray',
};

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function EmailTemplatesPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; subtitle: string; kind: 'success' | 'error' | 'info' } | null>(null);

  const [filterCategory, setFilterCategory] = useState('all');
  const [filterJurisdiction, setFilterJurisdiction] = useState('all');
  const [filterLanguage, setFilterLanguage] = useState('all');

  const [testModalOpen, setTestModalOpen] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testLoading, setTestLoading] = useState(false);

  const showToast = useCallback((title: string, subtitle: string, kind: 'success' | 'error' | 'info' = 'info') => {
    setToast({ title, subtitle, kind });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const fetchTemplates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const filters: { category?: string; jurisdiction?: string; language?: string } = {};
      if (filterCategory !== 'all') filters.category = filterCategory;
      if (filterJurisdiction !== 'all') filters.jurisdiction = filterJurisdiction;
      if (filterLanguage !== 'all') filters.language = filterLanguage;

      const res = await adminSDK.listTemplates(filters);
      setTemplates((res as unknown as TemplateRow[]) ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load templates');
    } finally {
      setLoading(false);
    }
  }, [filterCategory, filterJurisdiction, filterLanguage]);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  const handleDuplicate = useCallback(async (template: TemplateRow) => {
    // Navigate to create page with pre-filled data from this template
    navigate(`/admin/templates/new?duplicateFrom=${template.id}`);
  }, [navigate]);

  const handleSendTest = useCallback(async () => {
    if (!testingId) return;
    setTestLoading(true);
    try {
      await adminSDK.testTemplate(testingId);
      showToast('Test Email Sent', `A test email has been sent to ${user?.email}`, 'success');
      setTestModalOpen(false);
    } catch (err) {
      showToast('Test Failed', err instanceof Error ? err.message : 'Failed to send test email', 'error');
    } finally {
      setTestLoading(false);
    }
  }, [testingId, showToast, user?.email]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const rows = templates.map((t) => ({
    id: t.id,
    template_key: t.template_key,
    subject: t.subject,
    category: t.category,
    jurisdiction: t.jurisdiction,
    language: t.language,
    version: String(t.version ?? 1),
    updated_at: t.updated_at ? new Date(t.updated_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-',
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

        <Breadcrumb style={{ marginBottom: '1.5rem' }}>
          <BreadcrumbItem>
            <Link to="/dashboard">Terminal</Link>
          </BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Email Templates</BreadcrumbItem>
        </Breadcrumb>

        <div className="page-header">
          <h2>Email Templates</h2>
          <Button
            kind="primary"
            size="md"
            renderIcon={Add}
            onClick={() => navigate('/admin/templates/new')}
          >
            Create Template
          </Button>
        </div>

        {/* Filter Bar */}
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
          <Dropdown
            id="filter-category"
            titleText="Category"
            label="Category"
            items={CATEGORIES}
            itemToString={(item: { id: string; text: string } | null) => item?.text ?? ''}
            selectedItem={CATEGORIES.find((c) => c.id === filterCategory) ?? CATEGORIES[0]}
            onChange={({ selectedItem }: { selectedItem: { id: string } | null }) =>
              setFilterCategory(selectedItem?.id ?? 'all')
            }
            size="sm"
            style={{ minWidth: '180px' }}
          />
          <Dropdown
            id="filter-jurisdiction"
            titleText="Jurisdiction"
            label="Jurisdiction"
            items={JURISDICTIONS}
            itemToString={(item: { id: string; text: string } | null) => item?.text ?? ''}
            selectedItem={JURISDICTIONS.find((j) => j.id === filterJurisdiction) ?? JURISDICTIONS[0]}
            onChange={({ selectedItem }: { selectedItem: { id: string } | null }) =>
              setFilterJurisdiction(selectedItem?.id ?? 'all')
            }
            size="sm"
            style={{ minWidth: '180px' }}
          />
          <Dropdown
            id="filter-language"
            titleText="Language"
            label="Language"
            items={LANGUAGES}
            itemToString={(item: { id: string; text: string } | null) => item?.text ?? ''}
            selectedItem={LANGUAGES.find((l) => l.id === filterLanguage) ?? LANGUAGES[0]}
            onChange={({ selectedItem }: { selectedItem: { id: string } | null }) =>
              setFilterLanguage(selectedItem?.id ?? 'all')
            }
            size="sm"
            style={{ minWidth: '180px' }}
          />
        </div>

        {loading && <InlineLoading description="Loading templates..." />}
        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            lowContrast
            style={{ marginBottom: '1rem' }}
          />
        )}

        {!loading && !error && (
          <DataTable rows={rows} headers={TABLE_HEADERS}>
            {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
              <Table {...getTableProps()}>
                <TableHead>
                  <TableRow>
                    {headers.map((header) => (
                      <TableHeader {...getHeaderProps({ header })} key={header.key}>
                        {header.header}
                      </TableHeader>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((row) => (
                    <TableRow {...getRowProps({ row })} key={row.id}>
                      {row.cells.map((cell) => {
                        let content: React.ReactNode = cell.value;

                        if (cell.info.header === 'category') {
                          content = (
                            <Tag
                              size="sm"
                              type={CATEGORY_TAG_TYPE[cell.value as string] ?? 'gray'}
                            >
                              {cell.value}
                            </Tag>
                          );
                        } else if (cell.info.header === 'jurisdiction') {
                          content = <Tag size="sm" type="outline">{cell.value}</Tag>;
                        } else if (cell.info.header === 'language') {
                          content = <Tag size="sm" type="cool-gray">{cell.value}</Tag>;
                        } else if (cell.info.header === 'actions') {
                          content = (
                            <div style={{ display: 'flex', gap: '0.25rem' }}>
                              <Button
                                kind="ghost"
                                size="sm"
                                hasIconOnly
                                renderIcon={Edit}
                                iconDescription="Edit"
                                onClick={() => navigate(`/admin/templates/${cell.value}`)}
                              />
                              <Button
                                kind="ghost"
                                size="sm"
                                hasIconOnly
                                renderIcon={Copy}
                                iconDescription="Duplicate"
                                onClick={() => {
                                  const tpl = templates.find((t) => t.id === cell.value);
                                  if (tpl) handleDuplicate(tpl);
                                }}
                              />
                              <Button
                                kind="ghost"
                                size="sm"
                                hasIconOnly
                                renderIcon={SendAlt}
                                iconDescription="Send Test"
                                onClick={() => {
                                  setTestingId(cell.value as string);
                                  setTestModalOpen(true);
                                }}
                              />
                            </div>
                          );
                        }

                        return <TableCell key={cell.id}>{content}</TableCell>;
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DataTable>
        )}

        {!loading && !error && templates.length === 0 && (
          <InlineNotification
            kind="info"
            title="No templates found"
            subtitle="Create your first email template or adjust the filters."
            lowContrast
            style={{ marginTop: '1rem' }}
          />
        )}

        <div style={{ marginTop: '1.5rem' }}>
          <Link to="/dashboard" style={{ color: '#0f62fe', fontSize: '0.875rem' }}>
            Back to Dashboard
          </Link>
        </div>

        {/* Send Test Modal */}
        <Modal
          open={testModalOpen}
          onRequestClose={() => setTestModalOpen(false)}
          onRequestSubmit={handleSendTest}
          modalHeading="Send Test Email"
          primaryButtonText={testLoading ? 'Sending...' : 'Send Test'}
          secondaryButtonText="Cancel"
          primaryButtonDisabled={testLoading}
        >
          <p style={{ marginBottom: '1rem' }}>
            This will send a test email to <strong>{user.email}</strong> with sample variable data.
          </p>
          <p style={{ fontSize: '0.875rem', color: '#6f6f6f' }}>
            All template variables will be filled with placeholder values so you can preview the final result.
          </p>
        </Modal>
      </div>
    </Theme>
  );
}
