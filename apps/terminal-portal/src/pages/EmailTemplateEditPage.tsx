import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Breadcrumb,
  BreadcrumbItem,
  TextInput,
  TextArea,
  Dropdown,
  Button,
  Tag,
  InlineLoading,
  InlineNotification,
  ToastNotification,
  Tile,
  Toggle,
} from '@carbon/react';
import { Logout, Save, SendAlt, View } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { adminSDK } from '../lib/sdk';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface TemplateData {
  id?: string;
  template_key: string;
  jurisdiction: string;
  language: string;
  category: string;
  subject: string;
  description: string;
  from_name: string;
  from_email: string;
  html_body: string;
  text_body: string;
  variables: string[];
  is_active: boolean;
  version?: number;
}

interface TemplateFetchResponse {
  data: TemplateData & { id: string; version: number };
}

interface TemplateSaveResponse {
  success: boolean;
  id: string;
  version: number;
  action: string;
}

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const JURISDICTIONS = [
  { id: 'UK', text: 'United Kingdom (UK)' },
  { id: 'DE', text: 'Germany (DE)' },
  { id: 'AU', text: 'Australia (AU)' },
  { id: 'CA', text: 'Canada (CA)' },
  { id: 'HK', text: 'Hong Kong (HK)' },
  { id: 'EU', text: 'European Union (EU)' },
  { id: 'US', text: 'United States (US)' },
];

const LANGUAGES = [
  { id: 'en', text: 'English (en)' },
  { id: 'de', text: 'Deutsch (de)' },
  { id: 'fr', text: 'Français (fr)' },
  { id: 'es', text: 'Español (es)' },
  { id: 'it', text: 'Italiano (it)' },
  { id: 'nl', text: 'Nederlands (nl)' },
  { id: 'pt', text: 'Português (pt)' },
];

const CATEGORIES = [
  { id: 'auth', text: 'Authentication' },
  { id: 'counterparty', text: 'Counterparty' },
  { id: 'company', text: 'Company' },
  { id: 'customer', text: 'Customer' },
  { id: 'system', text: 'System' },
];

const SAMPLE_VARIABLES: Record<string, string> = {
  first_name: 'John',
  last_name: 'Doe',
  full_name: 'John Doe',
  email: 'john.doe@example.com',
  company_name: 'Acme Corporation',
  company_type: 'Limited Company',
  counterparty_name: 'Jane Smith',
  counterparty_email: 'jane.smith@example.com',
  portal_url: 'https://portal.certus-capital.com',
  login_url: 'https://portal.certus-capital.com/login',
  reset_url: 'https://portal.certus-capital.com/reset-password?token=sample-token',
  invitation_url: 'https://portal.certus-capital.com/accept-invitation?token=sample-token',
  deadline: '2026-04-30',
  jurisdiction: 'United Kingdom',
  case_reference: 'CASE-2026-001',
  document_name: 'Share Purchase Agreement',
  action_required: 'Please review and sign the document',
  support_email: 'support@certus-capital.com',
  platform_name: 'Certus',
  year: '2026',
  date: '2026-04-01',
  time: '14:30 UTC',
  otp_code: '123456',
  verification_code: 'ABCDEF',
  expiry_hours: '24',
  ip_address: '192.168.1.1',
  browser: 'Chrome 120',
};

/* ------------------------------------------------------------------ */
/*  Helper: render preview                                             */
/* ------------------------------------------------------------------ */

function renderPreview(template: string, variables: Record<string, string>): string {
  let result = template;
  for (const [key, value] of Object.entries(variables)) {
    result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value);
  }
  return result;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function EmailTemplateEditPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const duplicateFrom = searchParams.get('duplicateFrom');
  const { user, signOut } = useAuth();

  const isNew = id === 'new';
  const isEdit = !isNew && !!id;

  const [loading, setLoading] = useState(isEdit || !!duplicateFrom);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; subtitle: string; kind: 'success' | 'error' | 'info' } | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [testLoading, setTestLoading] = useState(false);

  const [form, setForm] = useState<TemplateData>({
    template_key: '',
    jurisdiction: 'UK',
    language: 'en',
    category: 'auth',
    subject: '',
    description: '',
    from_name: 'Certus',
    from_email: 'noreply@certus-capital.com',
    html_body: '',
    text_body: '',
    variables: [],
    is_active: true,
  });

  const [variablesText, setVariablesText] = useState('');
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const showToast = useCallback((title: string, subtitle: string, kind: 'success' | 'error' | 'info' = 'info') => {
    setToast({ title, subtitle, kind });
    setTimeout(() => setToast(null), 5000);
  }, []);

  // Fetch template for edit or duplicate
  useEffect(() => {
    const fetchId = isEdit ? id : duplicateFrom;
    if (!fetchId) return;

    (async () => {
      try {
        const res = await adminSDK.getTemplate(fetchId);
        const t = res as unknown as TemplateFetchResponse['data'];
        setForm({
          id: isEdit ? t.id : undefined,
          template_key: isEdit ? t.template_key : `${t.template_key}_copy`,
          jurisdiction: t.jurisdiction,
          language: t.language,
          category: t.category,
          subject: t.subject,
          description: t.description || '',
          from_name: t.from_name || 'Certus',
          from_email: t.from_email || 'noreply@certus-capital.com',
          html_body: t.html_body || '',
          text_body: t.text_body || '',
          variables: Array.isArray(t.variables) ? t.variables : [],
          is_active: t.is_active !== false,
          version: isEdit ? t.version : undefined,
        });
        setVariablesText(
          Array.isArray(t.variables) ? t.variables.join(', ') : ''
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load template');
      } finally {
        setLoading(false);
      }
    })();
  }, [id, duplicateFrom, isEdit]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setError(null);
    try {
      const vars = variablesText
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);

      const payload: Record<string, unknown> = {
        ...form,
        variables: vars,
        templateKey: form.template_key,
      };

      if (isEdit && id) {
        payload.id = id;
      }

      const res = await adminSDK.saveTemplate(payload as Parameters<typeof adminSDK.saveTemplate>[0]);
      const resAny = res as unknown as TemplateSaveResponse;

      showToast(
        resAny.action === 'created' ? 'Template Created' : 'Template Updated',
        `Version ${resAny.version} saved successfully.`,
        'success'
      );

      if (resAny.action === 'created') {
        navigate(`/admin/templates/${resAny.id}`, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save template');
      showToast('Save Failed', err instanceof Error ? err.message : 'Failed to save template', 'error');
    } finally {
      setSaving(false);
    }
  }, [form, variablesText, isEdit, id, showToast, navigate]);

  const handleSendTest = useCallback(async () => {
    const templateId = form.id || id;
    if (!templateId) {
      showToast('Save First', 'Please save the template before sending a test email.', 'info');
      return;
    }
    setTestLoading(true);
    try {
      await adminSDK.testTemplate(templateId);
      showToast('Test Email Sent', `Test email sent to ${user?.email}`, 'success');
    } catch (err) {
      showToast('Test Failed', err instanceof Error ? err.message : 'Failed to send test', 'error');
    } finally {
      setTestLoading(false);
    }
  }, [form.id, id, showToast, user?.email]);

  const previewHtml = useMemo(() => {
    if (!form.html_body) return '';
    return renderPreview(form.html_body, SAMPLE_VARIABLES);
  }, [form.html_body]);

  const previewSubject = useMemo(() => {
    return renderPreview(form.subject, SAMPLE_VARIABLES);
  }, [form.subject]);

  // Write preview to iframe
  useEffect(() => {
    if (showPreview && iframeRef.current) {
      const doc = iframeRef.current.contentDocument;
      if (doc) {
        doc.open();
        doc.write(previewHtml);
        doc.close();
      }
    }
  }, [showPreview, previewHtml]);

  const updateField = useCallback(<K extends keyof TemplateData>(key: K, value: TemplateData[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  }, []);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const pageTitle = isEdit
    ? form.template_key || 'Edit Template'
    : duplicateFrom
      ? 'Duplicate Template'
      : 'Create Template';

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
          <BreadcrumbItem>
            <Link to="/admin/templates">Email Templates</Link>
          </BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>{pageTitle}</BreadcrumbItem>
        </Breadcrumb>

        <div className="page-header" style={{ marginBottom: '1.5rem' }}>
          <h2>{pageTitle}</h2>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {isEdit && form.version && (
              <Tag size="sm" type="cool-gray">v{form.version}</Tag>
            )}
            <Button
              kind="ghost"
              size="md"
              renderIcon={View}
              onClick={() => setShowPreview(!showPreview)}
            >
              {showPreview ? 'Hide Preview' : 'Preview'}
            </Button>
            {(isEdit || form.id) && (
              <Button
                kind="tertiary"
                size="md"
                renderIcon={SendAlt}
                onClick={handleSendTest}
                disabled={testLoading}
              >
                {testLoading ? 'Sending...' : 'Send Test Email'}
              </Button>
            )}
            <Button
              kind="primary"
              size="md"
              renderIcon={Save}
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Save'}
            </Button>
          </div>
        </div>

        {loading && <InlineLoading description="Loading template..." />}
        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            lowContrast
            style={{ marginBottom: '1rem' }}
          />
        )}

        {!loading && (
          <div style={{ display: 'grid', gridTemplateColumns: showPreview ? '1fr 1fr' : '1fr', gap: '1.5rem' }}>
            {/* Form */}
            <div>
              <Tile style={{ padding: '1.5rem', marginBottom: '1rem' }}>
                <h4 style={{ marginBottom: '1rem', fontSize: '0.875rem', fontWeight: 600 }}>Template Settings</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <TextInput
                    id="template_key"
                    labelText="Template Key"
                    value={form.template_key}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateField('template_key', e.target.value)}
                    readOnly={isEdit}
                    helperText={isEdit ? 'Cannot change key for existing templates' : 'e.g. welcome_email, password_reset'}
                  />
                  <Dropdown
                    id="category"
                    titleText="Category"
                    label="Category"
                    items={CATEGORIES}
                    itemToString={(item: { id: string; text: string } | null) => item?.text ?? ''}
                    selectedItem={CATEGORIES.find((c) => c.id === form.category) ?? CATEGORIES[0]}
                    onChange={({ selectedItem }: { selectedItem: { id: string } | null }) =>
                      updateField('category', selectedItem?.id ?? 'auth')
                    }
                  />
                  <Dropdown
                    id="jurisdiction"
                    titleText="Jurisdiction"
                    label="Jurisdiction"
                    items={JURISDICTIONS}
                    itemToString={(item: { id: string; text: string } | null) => item?.text ?? ''}
                    selectedItem={JURISDICTIONS.find((j) => j.id === form.jurisdiction) ?? JURISDICTIONS[0]}
                    onChange={({ selectedItem }: { selectedItem: { id: string } | null }) =>
                      updateField('jurisdiction', selectedItem?.id ?? 'UK')
                    }
                  />
                  <Dropdown
                    id="language"
                    titleText="Language"
                    label="Language"
                    items={LANGUAGES}
                    itemToString={(item: { id: string; text: string } | null) => item?.text ?? ''}
                    selectedItem={LANGUAGES.find((l) => l.id === form.language) ?? LANGUAGES[0]}
                    onChange={({ selectedItem }: { selectedItem: { id: string } | null }) =>
                      updateField('language', selectedItem?.id ?? 'en')
                    }
                  />
                </div>
                <div style={{ marginTop: '1rem' }}>
                  <Toggle
                    id="is_active"
                    labelText="Active"
                    labelA="Inactive"
                    labelB="Active"
                    toggled={form.is_active}
                    onToggle={(checked: boolean) => updateField('is_active', checked)}
                    size="sm"
                  />
                </div>
              </Tile>

              <Tile style={{ padding: '1.5rem', marginBottom: '1rem' }}>
                <h4 style={{ marginBottom: '1rem', fontSize: '0.875rem', fontWeight: 600 }}>Content</h4>
                <TextInput
                  id="subject"
                  labelText="Subject"
                  value={form.subject}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateField('subject', e.target.value)}
                  helperText="Supports {{variable}} placeholders"
                  style={{ marginBottom: '1rem' }}
                />
                <TextArea
                  id="description"
                  labelText="Description"
                  value={form.description}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => updateField('description', e.target.value)}
                  rows={2}
                  helperText="Internal description for admins"
                  style={{ marginBottom: '1rem' }}
                />
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                  <TextInput
                    id="from_name"
                    labelText="From Name"
                    value={form.from_name}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateField('from_name', e.target.value)}
                  />
                  <TextInput
                    id="from_email"
                    labelText="From Email"
                    value={form.from_email}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateField('from_email', e.target.value)}
                  />
                </div>
              </Tile>

              <Tile style={{ padding: '1.5rem', marginBottom: '1rem' }}>
                <h4 style={{ marginBottom: '1rem', fontSize: '0.875rem', fontWeight: 600 }}>HTML Body</h4>
                <TextArea
                  id="html_body"
                  labelText="HTML Template"
                  value={form.html_body}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => updateField('html_body', e.target.value)}
                  rows={16}
                  helperText="Full HTML email template with {{variable}} placeholders"
                  style={{ fontFamily: 'monospace', fontSize: '0.8125rem' }}
                />
              </Tile>

              <Tile style={{ padding: '1.5rem', marginBottom: '1rem' }}>
                <h4 style={{ marginBottom: '1rem', fontSize: '0.875rem', fontWeight: 600 }}>Plain Text Fallback</h4>
                <TextArea
                  id="text_body"
                  labelText="Text Body"
                  value={form.text_body}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => updateField('text_body', e.target.value)}
                  rows={8}
                  helperText="Plain text version for email clients that do not support HTML"
                  style={{ fontFamily: 'monospace', fontSize: '0.8125rem' }}
                />
              </Tile>

              <Tile style={{ padding: '1.5rem', marginBottom: '1rem' }}>
                <h4 style={{ marginBottom: '1rem', fontSize: '0.875rem', fontWeight: 600 }}>Variables</h4>
                <TextInput
                  id="variables"
                  labelText="Template Variables"
                  value={variablesText}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setVariablesText(e.target.value)}
                  helperText="Comma-separated list of variable names used in this template, e.g.: first_name, company_name, portal_url"
                />
                {variablesText && (
                  <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                    {variablesText.split(',').map((v) => v.trim()).filter(Boolean).map((v) => (
                      <Tag key={v} size="sm" type="blue">{`{{${v}}}`}</Tag>
                    ))}
                  </div>
                )}
              </Tile>
            </div>

            {/* Preview panel */}
            {showPreview && (
              <div>
                <Tile style={{ padding: '1.5rem', marginBottom: '1rem' }}>
                  <h4 style={{ marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: 600 }}>Subject Preview</h4>
                  <p style={{ fontSize: '0.875rem', color: '#161616' }}>{previewSubject || '(empty)'}</p>
                </Tile>
                <Tile style={{ padding: '1.5rem', minHeight: '600px' }}>
                  <h4 style={{ marginBottom: '0.5rem', fontSize: '0.875rem', fontWeight: 600 }}>HTML Preview</h4>
                  {previewHtml ? (
                    <iframe
                      ref={iframeRef}
                      title="Template Preview"
                      style={{
                        width: '100%',
                        height: '550px',
                        border: '1px solid #e0e0e0',
                        borderRadius: '4px',
                        background: '#fff',
                      }}
                      sandbox="allow-same-origin"
                    />
                  ) : (
                    <p style={{ fontSize: '0.875rem', color: '#6f6f6f' }}>
                      Enter HTML content to see a preview.
                    </p>
                  )}
                </Tile>
              </div>
            )}
          </div>
        )}

        <div style={{ marginTop: '1.5rem' }}>
          <Link to="/admin/templates" style={{ color: '#0f62fe', fontSize: '0.875rem' }}>
            Back to Email Templates
          </Link>
        </div>
      </div>
    </Theme>
  );
}
