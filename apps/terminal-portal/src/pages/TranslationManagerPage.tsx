import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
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
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  TextInput,
  Modal,
  InlineLoading,
  InlineNotification,
  Tag,
  Dropdown,
  Checkbox,
  TextArea,
} from '@carbon/react';
import { Logout, Add, Translate, Download, Upload, Checkmark } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { useTranslation } from '../lib/LocaleContext';
import { i18nSDK } from '../lib/sdk';
import type { I18nNamespace, I18nLocale, I18nMissingKeyEntry } from '../sdk/index';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface TranslationRow {
  id: string;
  translationKey: string;
  [localeCode: string]: string;
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function TranslationManagerPage() {
  const { user, signOut } = useAuth();
  const { t } = useTranslation();

  const [namespaces, setNamespaces] = useState<I18nNamespace[]>([]);
  const [locales, setLocales] = useState<I18nLocale[]>([]);
  const [activeTab, setActiveTab] = useState(0);
  const [translations, setTranslations] = useState<Record<string, Record<string, Record<string, string>>>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [editCell, setEditCell] = useState<{ ns: string; key: string; locale: string } | null>(null);
  const [editValue, setEditValue] = useState('');
  const [saving, setSaving] = useState(false);

  // Filters
  const [showOnlyMissing, setShowOnlyMissing] = useState(false);
  const [showOnlyUnreviewed, setShowOnlyUnreviewed] = useState(false);

  // Add key modal
  const [addKeyOpen, setAddKeyOpen] = useState(false);
  const [newKeyNs, setNewKeyNs] = useState('');
  const [newKeyName, setNewKeyName] = useState('');
  const [newKeyValues, setNewKeyValues] = useState<Record<string, string>>({});

  // Auto-translate modal
  const [autoTransOpen, setAutoTransOpen] = useState(false);
  const [autoTransNs, setAutoTransNs] = useState('');
  const [autoTransSource, setAutoTransSource] = useState('en-GB');
  const [autoTransTarget, setAutoTransTarget] = useState('');
  const [autoTranslating, setAutoTranslating] = useState(false);

  // Missing keys tracking
  const [missingKeys, setMissingKeys] = useState<Record<string, Set<string>>>({}); // locale -> Set<ns.key>

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [nsList, locList] = await Promise.all([
        i18nSDK.getNamespaces(),
        i18nSDK.getLocales(false),
      ]);
      setNamespaces(nsList);
      setLocales(locList.filter((l) => l.is_active));

      // Load all translations for each locale and namespace
      const allTranslations: Record<string, Record<string, Record<string, string>>> = {};

      for (const ns of nsList) {
        allTranslations[ns.namespace_key] = {};
        for (const loc of locList.filter((l) => l.is_active)) {
          try {
            const data = await i18nSDK.loadNamespace(ns.namespace_key);
            // We need per-locale data, so we load per locale
          } catch {
            // graceful
          }
        }
      }

      // Load translations per locale by calling get-translations for each ns+locale
      const missing: Record<string, Set<string>> = {};
      const defaultLocale = locList.find((l) => l.is_default)?.locale_code || 'en-GB';

      for (const ns of nsList) {
        allTranslations[ns.namespace_key] = {};
      }

      // Batch load: for each active locale, load all translations
      for (const loc of locList.filter((l) => l.is_active)) {
        i18nSDK.setLocale(loc.locale_code);
        i18nSDK.clearCache();

        for (const ns of nsList) {
          try {
            // Direct SDK call to get translations for this specific locale (no fallback)
            const result = await i18nSDK.loadNamespace(ns.namespace_key);
            for (const [key, value] of Object.entries(result)) {
              if (!allTranslations[ns.namespace_key][key]) {
                allTranslations[ns.namespace_key][key] = {};
              }
              allTranslations[ns.namespace_key][key][loc.locale_code] = value;
            }
          } catch {
            // graceful
          }
        }

        // Check for missing keys vs default locale
        if (loc.locale_code !== defaultLocale) {
          try {
            const missingResult = await i18nSDK.getMissingKeys(loc.locale_code);
            missing[loc.locale_code] = new Set(
              missingResult.missingKeys.map((m: I18nMissingKeyEntry) => `${m.namespace_key}.${m.translation_key}`)
            );
          } catch {
            // graceful
          }
        }
      }

      // Restore original locale
      const storedLocale = localStorage.getItem('certus_locale') || 'en-GB';
      i18nSDK.setLocale(storedLocale);
      i18nSDK.clearCache();

      setTranslations(allTranslations);
      setMissingKeys(missing);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleEditStart = (ns: string, key: string, locale: string, currentValue: string) => {
    setEditCell({ ns, key, locale });
    setEditValue(currentValue || '');
  };

  const handleEditSave = async () => {
    if (!editCell) return;
    setSaving(true);
    try {
      await i18nSDK.saveTranslation({
        namespaceKey: editCell.ns,
        translationKey: editCell.key,
        localeCode: editCell.locale,
        value: editValue,
      });
      // Update local state
      setTranslations((prev) => {
        const next = { ...prev };
        if (!next[editCell.ns]) next[editCell.ns] = {};
        if (!next[editCell.ns][editCell.key]) next[editCell.ns][editCell.key] = {};
        next[editCell.ns][editCell.key][editCell.locale] = editValue;
        return next;
      });
      setSuccess(t('notifications.success.saved'));
      setTimeout(() => setSuccess(''), 3000);
      setEditCell(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    }
    setSaving(false);
  };

  const handleAddKey = async () => {
    if (!newKeyNs || !newKeyName) return;
    setSaving(true);
    try {
      for (const [localeCode, value] of Object.entries(newKeyValues)) {
        if (value.trim()) {
          await i18nSDK.saveTranslation({
            namespaceKey: newKeyNs,
            translationKey: newKeyName,
            localeCode,
            value: value.trim(),
          });
        }
      }
      setAddKeyOpen(false);
      setNewKeyNs('');
      setNewKeyName('');
      setNewKeyValues({});
      setSuccess(t('notifications.success.created'));
      setTimeout(() => setSuccess(''), 3000);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add key');
    }
    setSaving(false);
  };

  const handleAutoTranslate = async () => {
    if (!autoTransNs || !autoTransTarget) return;
    setAutoTranslating(true);
    try {
      const result = await i18nSDK.autoTranslate({
        namespaceKey: autoTransNs,
        sourceLocale: autoTransSource,
        targetLocale: autoTransTarget,
      });
      setAutoTransOpen(false);
      setSuccess(
        `Auto-translated ${result.translated} keys. ${result.failed} failed. ${result.skipped} skipped.`
      );
      setTimeout(() => setSuccess(''), 5000);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Auto-translation failed');
    }
    setAutoTranslating(false);
  };

  const handleExport = () => {
    const exportData: Record<string, Record<string, Record<string, string>>> = {};
    for (const [ns, keys] of Object.entries(translations)) {
      exportData[ns] = {};
      for (const [key, localeMap] of Object.entries(keys)) {
        exportData[ns][key] = localeMap;
      }
    }
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `translations-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getRowsForNamespace = (nsKey: string): TranslationRow[] => {
    const nsTranslations = translations[nsKey] || {};
    const rows: TranslationRow[] = [];

    for (const [key, localeMap] of Object.entries(nsTranslations)) {
      const row: TranslationRow = { id: `${nsKey}.${key}`, translationKey: key };
      for (const loc of locales) {
        row[loc.locale_code] = localeMap[loc.locale_code] || '';
      }

      // Apply filters
      if (showOnlyMissing) {
        const hasMissing = locales.some((loc) => {
          const fullKey = `${nsKey}.${key}`;
          return missingKeys[loc.locale_code]?.has(fullKey) || !localeMap[loc.locale_code];
        });
        if (!hasMissing) continue;
      }

      rows.push(row);
    }

    return rows.sort((a, b) => a.translationKey.localeCompare(b.translationKey));
  };

  const headers = [
    { key: 'translationKey', header: 'Key' },
    ...locales.map((l) => ({ key: l.locale_code, header: `${l.native_name} (${l.locale_code})` })),
  ];

  return (
    <Theme theme="g100">
      <Header aria-label="LAO Platform">
        <HeaderName as={Link} to="/dashboard" prefix="LAO">
          Terminal
        </HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label={t('auth.logout.button')} onClick={signOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem' }}>
        <Breadcrumb>
          <BreadcrumbItem>
            <Link to="/dashboard">{t('dashboard.title')}</Link>
          </BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>{t('admin.translations.title')}</BreadcrumbItem>
        </Breadcrumb>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '1.5rem 0 1rem' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 400 }}>{t('admin.translations.title')}</h1>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button
              kind="ghost"
              size="sm"
              renderIcon={Download}
              onClick={handleExport}
            >
              {t('common.button.export')}
            </Button>
            <Button
              kind="tertiary"
              size="sm"
              renderIcon={Translate}
              onClick={() => setAutoTransOpen(true)}
            >
              {t('admin.translations.autoTranslate')}
            </Button>
            <Button
              kind="primary"
              size="sm"
              renderIcon={Add}
              onClick={() => {
                setNewKeyNs(namespaces[activeTab]?.namespace_key || '');
                setAddKeyOpen(true);
              }}
            >
              {t('admin.translations.addKey')}
            </Button>
          </div>
        </div>

        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            onCloseButtonClick={() => setError('')}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {success && (
          <InlineNotification
            kind="success"
            title="Success"
            subtitle={success}
            onCloseButtonClick={() => setSuccess('')}
            style={{ marginBottom: '1rem' }}
          />
        )}

        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
          <Checkbox
            id="filter-missing"
            labelText={t('admin.translations.missing')}
            checked={showOnlyMissing}
            onChange={(_: unknown, { checked }: { checked: boolean }) => setShowOnlyMissing(checked)}
          />
          <Checkbox
            id="filter-unreviewed"
            labelText={t('admin.translations.unreviewed')}
            checked={showOnlyUnreviewed}
            onChange={(_: unknown, { checked }: { checked: boolean }) => setShowOnlyUnreviewed(checked)}
          />
        </div>

        {loading ? (
          <InlineLoading description={t('common.label.loading')} />
        ) : (
          <Tabs selectedIndex={activeTab} onChange={(e: { selectedIndex: number }) => setActiveTab(e.selectedIndex)}>
            <TabList aria-label="Namespaces" contained>
              {namespaces.map((ns) => (
                <Tab key={ns.namespace_key}>
                  {ns.name}
                  <Tag type="gray" size="sm" style={{ marginLeft: '0.5rem' }}>
                    {Object.keys(translations[ns.namespace_key] || {}).length}
                  </Tag>
                </Tab>
              ))}
            </TabList>
            <TabPanels>
              {namespaces.map((ns) => {
                const rows = getRowsForNamespace(ns.namespace_key);
                return (
                  <TabPanel key={ns.namespace_key}>
                    <DataTable rows={rows} headers={headers}>
                      {({ rows: tableRows, headers: tableHeaders, getHeaderProps, getRowProps, getTableProps }: {
                        rows: Array<{ id: string; cells: Array<{ id: string; value: string; info: { header: string } }> }>;
                        headers: Array<{ key: string; header: string }>;
                        getHeaderProps: (args: { header: { key: string; header: string } }) => Record<string, unknown>;
                        getRowProps: (args: { row: { id: string } }) => Record<string, unknown>;
                        getTableProps: () => Record<string, unknown>;
                      }) => (
                        <Table {...getTableProps()} size="md">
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
                                {row.cells.map((cell) => {
                                  const isKeyCol = cell.info.header === 'Key';
                                  const localeCode = cell.info.header.includes('(')
                                    ? cell.info.header.split('(')[1]?.replace(')', '')
                                    : '';
                                  const translationKey = row.cells[0]?.value || '';
                                  const isMissing = !isKeyCol && !cell.value;
                                  const isEditing =
                                    editCell?.ns === ns.namespace_key &&
                                    editCell?.key === translationKey &&
                                    editCell?.locale === localeCode;

                                  return (
                                    <TableCell
                                      key={cell.id}
                                      style={{
                                        backgroundColor: isMissing ? 'rgba(218, 30, 40, 0.15)' : undefined,
                                        cursor: isKeyCol ? 'default' : 'pointer',
                                        minWidth: isKeyCol ? '200px' : '150px',
                                        maxWidth: '300px',
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                      }}
                                      onClick={() => {
                                        if (!isKeyCol && localeCode) {
                                          handleEditStart(ns.namespace_key, translationKey, localeCode, cell.value || '');
                                        }
                                      }}
                                    >
                                      {isEditing ? (
                                        <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center' }}>
                                          <TextInput
                                            id="edit-cell"
                                            size="sm"
                                            value={editValue}
                                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditValue(e.target.value)}
                                            onKeyDown={(e: React.KeyboardEvent) => {
                                              if (e.key === 'Enter') handleEditSave();
                                              if (e.key === 'Escape') setEditCell(null);
                                            }}
                                            autoFocus
                                            labelText=""
                                            hideLabel
                                          />
                                          <Button
                                            kind="ghost"
                                            size="sm"
                                            hasIconOnly
                                            iconDescription="Save"
                                            renderIcon={Checkmark}
                                            onClick={handleEditSave}
                                            disabled={saving}
                                          />
                                        </div>
                                      ) : isKeyCol ? (
                                        <code style={{ fontSize: '0.8rem' }}>{cell.value}</code>
                                      ) : isMissing ? (
                                        <Tag type="red" size="sm">{t('admin.translations.missing')}</Tag>
                                      ) : (
                                        cell.value
                                      )}
                                    </TableCell>
                                  );
                                })}
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </DataTable>
                    {rows.length === 0 && (
                      <p style={{ padding: '2rem', textAlign: 'center', color: '#c6c6c6' }}>
                        {t('common.label.noData')}
                      </p>
                    )}
                  </TabPanel>
                );
              })}
            </TabPanels>
          </Tabs>
        )}

        {/* Add Key Modal */}
        <Modal
          open={addKeyOpen}
          modalHeading={t('admin.translations.addKey')}
          primaryButtonText={t('common.button.save')}
          secondaryButtonText={t('common.button.cancel')}
          onRequestSubmit={handleAddKey}
          onRequestClose={() => setAddKeyOpen(false)}
          primaryButtonDisabled={!newKeyNs || !newKeyName || saving}
        >
          <Dropdown
            id="add-key-ns"
            titleText="Namespace"
            label="Select namespace"
            items={namespaces.map((ns) => ({ id: ns.namespace_key, text: ns.name }))}
            selectedItem={namespaces.find((ns) => ns.namespace_key === newKeyNs) ? { id: newKeyNs, text: namespaces.find((ns) => ns.namespace_key === newKeyNs)!.name } : null}
            onChange={({ selectedItem }: { selectedItem: { id: string } | null }) => setNewKeyNs(selectedItem?.id || '')}
            itemToString={(item: { text: string } | null) => item?.text || ''}
          />
          <TextInput
            id="add-key-name"
            labelText="Translation Key"
            placeholder="e.g. button.submit"
            value={newKeyName}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewKeyName(e.target.value)}
            style={{ marginTop: '1rem' }}
          />
          {locales.map((loc) => (
            <TextArea
              key={loc.locale_code}
              id={`add-key-${loc.locale_code}`}
              labelText={`${loc.native_name} (${loc.locale_code})`}
              value={newKeyValues[loc.locale_code] || ''}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                setNewKeyValues((prev) => ({ ...prev, [loc.locale_code]: e.target.value }))
              }
              rows={2}
              style={{ marginTop: '0.5rem' }}
            />
          ))}
        </Modal>

        {/* Auto-Translate Modal */}
        <Modal
          open={autoTransOpen}
          modalHeading={t('admin.translations.autoTranslate')}
          primaryButtonText={autoTranslating ? 'Translating...' : t('common.button.confirm')}
          secondaryButtonText={t('common.button.cancel')}
          onRequestSubmit={handleAutoTranslate}
          onRequestClose={() => setAutoTransOpen(false)}
          primaryButtonDisabled={!autoTransNs || !autoTransTarget || autoTranslating}
        >
          <Dropdown
            id="auto-trans-ns"
            titleText="Namespace"
            label="Select namespace"
            items={namespaces.map((ns) => ({ id: ns.namespace_key, text: ns.name }))}
            selectedItem={namespaces.find((ns) => ns.namespace_key === autoTransNs) ? { id: autoTransNs, text: namespaces.find((ns) => ns.namespace_key === autoTransNs)!.name } : null}
            onChange={({ selectedItem }: { selectedItem: { id: string } | null }) => setAutoTransNs(selectedItem?.id || '')}
            itemToString={(item: { text: string } | null) => item?.text || ''}
          />
          <Dropdown
            id="auto-trans-source"
            titleText="Source Locale"
            label="Select source"
            items={locales.map((l) => ({ id: l.locale_code, text: `${l.native_name} (${l.locale_code})` }))}
            selectedItem={locales.find((l) => l.locale_code === autoTransSource) ? { id: autoTransSource, text: `${locales.find((l) => l.locale_code === autoTransSource)!.native_name} (${autoTransSource})` } : null}
            onChange={({ selectedItem }: { selectedItem: { id: string } | null }) => setAutoTransSource(selectedItem?.id || 'en-GB')}
            itemToString={(item: { text: string } | null) => item?.text || ''}
            style={{ marginTop: '1rem' }}
          />
          <Dropdown
            id="auto-trans-target"
            titleText="Target Locale"
            label="Select target"
            items={locales.filter((l) => l.locale_code !== autoTransSource).map((l) => ({ id: l.locale_code, text: `${l.native_name} (${l.locale_code})` }))}
            selectedItem={locales.find((l) => l.locale_code === autoTransTarget) ? { id: autoTransTarget, text: `${locales.find((l) => l.locale_code === autoTransTarget)!.native_name} (${autoTransTarget})` } : null}
            onChange={({ selectedItem }: { selectedItem: { id: string } | null }) => setAutoTransTarget(selectedItem?.id || '')}
            itemToString={(item: { text: string } | null) => item?.text || ''}
            style={{ marginTop: '1rem' }}
          />
          {autoTranslating && (
            <InlineLoading description="Translating via Kimi K2.5..." style={{ marginTop: '1rem' }} />
          )}
        </Modal>
      </div>
    </Theme>
  );
}
