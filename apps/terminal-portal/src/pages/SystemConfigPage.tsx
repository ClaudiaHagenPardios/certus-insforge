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
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  TextInput,
  Button,
  Tag,
  Tile,
  InlineLoading,
  InlineNotification,
  ToastNotification,
} from '@carbon/react';
import { Logout, Save } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { adminSDK } from '../lib/sdk';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface ConfigRow {
  id: string;
  config_key?: string;
  key?: string;
  config_value?: string;
  value?: string;
  description?: string;
  category?: string;
  updated_at?: string;
  [k: string]: unknown;
}

interface ConfigListResponse {
  data: {
    general: ConfigRow[];
    counterparty_portal: ConfigRow[];
    email: ConfigRow[];
    security: ConfigRow[];
  };
  tenant_id: string;
}

interface ConfigUpdateResponse {
  success: boolean;
  key: string;
  previousValue: string | null;
  newValue: string;
}

/* ------------------------------------------------------------------ */
/*  Helper: get key/value from a config row (different schemas)        */
/* ------------------------------------------------------------------ */

function getKey(row: ConfigRow): string {
  return row.config_key || row.key || row.id;
}

function getValue(row: ConfigRow): string {
  return String(row.config_value ?? row.value ?? '');
}

function getTable(category: string): string {
  return category === 'counterparty_portal' ? 'cp_portal_config' : 'tenant_config';
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function SystemConfigPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; subtitle: string; kind: 'success' | 'error' | 'info' | 'warning' } | null>(null);
  const [saving, setSaving] = useState<string | null>(null); // tab being saved

  const [config, setConfig] = useState<ConfigListResponse['data']>({
    general: [],
    counterparty_portal: [],
    email: [],
    security: [],
  });

  // Edited values: { rowId: newValue }
  const [edits, setEdits] = useState<Record<string, string>>({});

  const showToast = useCallback((title: string, subtitle: string, kind: 'success' | 'error' | 'info' | 'warning' = 'info') => {
    setToast({ title, subtitle, kind });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const fetchConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminSDK.listConfig();
      setConfig(res as unknown as ConfigListResponse['data']);
      setEdits({});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load configuration');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  const handleEdit = useCallback((rowId: string, value: string) => {
    setEdits((prev) => ({ ...prev, [rowId]: value }));
  }, []);

  const handleSaveTab = useCallback(async (tabKey: keyof ConfigListResponse['data']) => {
    const rows = config[tabKey];
    const table = getTable(tabKey);

    // Find rows that were edited
    const changedRows = rows.filter((row) => {
      const editedValue = edits[row.id];
      return editedValue !== undefined && editedValue !== getValue(row);
    });

    if (changedRows.length === 0) {
      showToast('No Changes', 'No configuration values have been modified.', 'info');
      return;
    }

    setSaving(tabKey);
    let successCount = 0;
    let failCount = 0;

    for (const row of changedRows) {
      try {
        await adminSDK.updateConfig(table, getKey(row), edits[row.id]);
        successCount++;
      } catch {
        failCount++;
      }
    }

    setSaving(null);

    if (failCount === 0) {
      showToast('Configuration Saved', `${successCount} value${successCount !== 1 ? 's' : ''} updated successfully.`, 'success');
      fetchConfig(); // Reload to get fresh data
    } else {
      showToast(
        'Partial Save',
        `${successCount} saved, ${failCount} failed. Please retry the failed changes.`,
        'warning'
      );
    }
  }, [config, edits, showToast, fetchConfig]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const renderConfigTable = (rows: ConfigRow[], tabKey: keyof ConfigListResponse['data']) => {
    if (rows.length === 0) {
      return (
        <InlineNotification
          kind="info"
          title="No configuration"
          subtitle="No configuration entries found for this category."
          lowContrast
        />
      );
    }

    return (
      <div>
        <InlineNotification
          kind="warning"
          title="Warning"
          subtitle="Changes take effect immediately across the platform."
          lowContrast
          hideCloseButton
          style={{ marginBottom: '1rem' }}
        />

        {rows.map((row) => {
          const key = getKey(row);
          const currentValue = getValue(row);
          const editedValue = edits[row.id];
          const displayValue = editedValue !== undefined ? editedValue : currentValue;
          const isModified = editedValue !== undefined && editedValue !== currentValue;

          return (
            <Tile key={row.id} style={{ padding: '1rem', marginBottom: '0.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                    <span style={{ fontWeight: 600, fontSize: '0.875rem', fontFamily: 'monospace' }}>{key}</span>
                    {isModified && <Tag size="sm" type="blue">Modified</Tag>}
                  </div>
                  {row.description && (
                    <p style={{ fontSize: '0.75rem', color: '#6f6f6f', marginBottom: '0.5rem' }}>
                      {row.description}
                    </p>
                  )}
                </div>
                <div style={{ minWidth: '300px' }}>
                  <TextInput
                    id={`config-${row.id}`}
                    labelText=""
                    hideLabel
                    value={displayValue}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleEdit(row.id, e.target.value)}
                    size="sm"
                    style={{ fontFamily: 'monospace' }}
                  />
                </div>
              </div>
              {row.updated_at && (
                <span style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>
                  Last updated: {new Date(row.updated_at).toLocaleDateString('en-GB', {
                    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
                  })}
                </span>
              )}
            </Tile>
          );
        })}

        <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end' }}>
          <Button
            kind="primary"
            size="md"
            renderIcon={Save}
            onClick={() => handleSaveTab(tabKey)}
            disabled={saving === tabKey}
          >
            {saving === tabKey ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </div>
    );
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
          <BreadcrumbItem isCurrentPage>System Configuration</BreadcrumbItem>
        </Breadcrumb>

        <div className="page-header" style={{ marginBottom: '1.5rem' }}>
          <h2>System Configuration</h2>
          {user.role !== 'platform_admin' && (
            <Tag size="sm" type="red">Read-only (platform_admin required to edit)</Tag>
          )}
        </div>

        {loading && <InlineLoading description="Loading configuration..." />}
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
          <Tabs>
            <TabList aria-label="Configuration categories">
              <Tab>General</Tab>
              <Tab>Counterparty Portal</Tab>
              <Tab>Email</Tab>
              <Tab>Security</Tab>
            </TabList>
            <TabPanels>
              <TabPanel style={{ paddingTop: '1rem' }}>
                <p style={{ fontSize: '0.875rem', color: '#525252', marginBottom: '1rem' }}>
                  General platform settings including currency, timezone, default language, and tenant-level configuration.
                </p>
                {renderConfigTable(config.general, 'general')}
              </TabPanel>
              <TabPanel style={{ paddingTop: '1rem' }}>
                <p style={{ fontSize: '0.875rem', color: '#525252', marginBottom: '1rem' }}>
                  Counterparty portal settings including APA weights, scoring thresholds, deadline policies, and portal behavior.
                </p>
                {renderConfigTable(config.counterparty_portal, 'counterparty_portal')}
              </TabPanel>
              <TabPanel style={{ paddingTop: '1rem' }}>
                <p style={{ fontSize: '0.875rem', color: '#525252', marginBottom: '1rem' }}>
                  Email delivery settings including default sender, retry configuration, and provider settings.
                </p>
                {renderConfigTable(config.email, 'email')}
              </TabPanel>
              <TabPanel style={{ paddingTop: '1rem' }}>
                <p style={{ fontSize: '0.875rem', color: '#525252', marginBottom: '1rem' }}>
                  Security and authentication settings including session limits, password policy, bcrypt cost, and MFA configuration.
                </p>
                {renderConfigTable(config.security, 'security')}
              </TabPanel>
            </TabPanels>
          </Tabs>
        )}

        <div style={{ marginTop: '1.5rem' }}>
          <Link to="/dashboard" style={{ color: '#0f62fe', fontSize: '0.875rem' }}>
            Back to Dashboard
          </Link>
        </div>
      </div>
    </Theme>
  );
}
