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
  Modal,
  TextInput,
  Toggle,
  Dropdown,
  InlineLoading,
  InlineNotification,
  Tag,
} from '@carbon/react';
import { Logout, Add, Edit } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { useTranslation } from '../lib/LocaleContext';
import { i18nSDK } from '../lib/sdk';
import type { I18nLocale } from '../sdk/index';

const DIRECTION_OPTIONS = [
  { id: 'ltr', text: 'Left-to-Right (LTR)' },
  { id: 'rtl', text: 'Right-to-Left (RTL)' },
];

const TABLE_HEADERS = [
  { key: 'locale_code', header: 'Locale Code' },
  { key: 'name', header: 'Name' },
  { key: 'native_name', header: 'Native Name' },
  { key: 'date_format', header: 'Date Format' },
  { key: 'number_format', header: 'Number Format' },
  { key: 'is_default', header: 'Default' },
  { key: 'is_active', header: 'Active' },
  { key: 'actions', header: 'Actions' },
];

export default function LocaleManagerPage() {
  const { user, signOut } = useAuth();
  const { t } = useTranslation();

  const [locales, setLocales] = useState<I18nLocale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  // Edit/Add modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editLocale, setEditLocale] = useState<Partial<I18nLocale> | null>(null);
  const [form, setForm] = useState({
    localeCode: '',
    languageCode: '',
    countryCode: '',
    name: '',
    nativeName: '',
    dateFormat: 'DD/MM/YYYY',
    timeFormat: 'HH:mm',
    numberDecimal: '.',
    numberThousands: ',',
    currencyPosition: 'before',
    textDirection: 'ltr',
    isDefault: false,
    isActive: true,
  });

  const loadLocales = useCallback(async () => {
    setLoading(true);
    try {
      const data = await i18nSDK.getLocales(false);
      setLocales(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load locales');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadLocales();
  }, [loadLocales]);

  const handleOpenAdd = () => {
    setEditLocale(null);
    setForm({
      localeCode: '',
      languageCode: '',
      countryCode: '',
      name: '',
      nativeName: '',
      dateFormat: 'DD/MM/YYYY',
      timeFormat: 'HH:mm',
      numberDecimal: '.',
      numberThousands: ',',
      currencyPosition: 'before',
      textDirection: 'ltr',
      isDefault: false,
      isActive: true,
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (locale: I18nLocale) => {
    setEditLocale(locale);
    setForm({
      localeCode: locale.locale_code,
      languageCode: locale.language_code,
      countryCode: locale.country_code || '',
      name: locale.name,
      nativeName: locale.native_name,
      dateFormat: locale.date_format,
      timeFormat: locale.time_format,
      numberDecimal: locale.number_decimal,
      numberThousands: locale.number_thousands,
      currencyPosition: locale.currency_position,
      textDirection: locale.text_direction,
      isDefault: locale.is_default,
      isActive: locale.is_active,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.localeCode || !form.languageCode || !form.name || !form.nativeName) return;
    setSaving(true);
    try {
      await i18nSDK.saveLocale({
        localeCode: form.localeCode,
        languageCode: form.languageCode,
        countryCode: form.countryCode || undefined,
        name: form.name,
        nativeName: form.nativeName,
        dateFormat: form.dateFormat,
        timeFormat: form.timeFormat,
        numberDecimal: form.numberDecimal,
        numberThousands: form.numberThousands,
        currencyPosition: form.currencyPosition,
        textDirection: form.textDirection,
        isDefault: form.isDefault,
        isActive: form.isActive,
      } as I18nLocale & { localeCode: string; languageCode: string; name: string; nativeName: string });
      setModalOpen(false);
      setSuccess(t('notifications.success.saved'));
      setTimeout(() => setSuccess(''), 3000);
      await loadLocales();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save locale');
    }
    setSaving(false);
  };

  const rows = locales.map((loc) => ({
    id: loc.id,
    locale_code: loc.locale_code,
    name: loc.name,
    native_name: loc.native_name,
    date_format: loc.date_format,
    number_format: `${loc.number_decimal} / ${loc.number_thousands}`,
    is_default: loc.is_default ? 'Yes' : 'No',
    is_active: loc.is_active ? 'Active' : 'Inactive',
    actions: loc,
  }));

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
          <BreadcrumbItem isCurrentPage>{t('admin.locales.title')}</BreadcrumbItem>
        </Breadcrumb>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '1.5rem 0 1rem' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 400 }}>{t('admin.locales.title')}</h1>
          <Button kind="primary" size="sm" renderIcon={Add} onClick={handleOpenAdd}>
            {t('admin.locales.addLocale')}
          </Button>
        </div>

        {error && (
          <InlineNotification kind="error" title="Error" subtitle={error}
            onCloseButtonClick={() => setError('')} style={{ marginBottom: '1rem' }} />
        )}
        {success && (
          <InlineNotification kind="success" title="Success" subtitle={success}
            onCloseButtonClick={() => setSuccess('')} style={{ marginBottom: '1rem' }} />
        )}

        {loading ? (
          <InlineLoading description={t('common.label.loading')} />
        ) : (
          <DataTable rows={rows} headers={TABLE_HEADERS}>
            {({ rows: tableRows, headers: tableHeaders, getHeaderProps, getRowProps, getTableProps }: {
              rows: Array<{ id: string; cells: Array<{ id: string; value: unknown; info: { header: string } }> }>;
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
                  {tableRows.map((row) => {
                    const localeData = locales.find((l) => l.id === row.id);
                    return (
                      <TableRow key={row.id} {...getRowProps({ row })}>
                        {row.cells.map((cell) => (
                          <TableCell key={cell.id}>
                            {cell.info.header === 'Actions' && localeData ? (
                              <Button kind="ghost" size="sm" hasIconOnly iconDescription={t('common.button.edit')}
                                renderIcon={Edit} onClick={() => handleOpenEdit(localeData)} />
                            ) : cell.info.header === 'Default' ? (
                              cell.value === 'Yes' ? <Tag type="blue" size="sm">Default</Tag> : null
                            ) : cell.info.header === 'Active' ? (
                              <Tag type={cell.value === 'Active' ? 'green' : 'gray'} size="sm">
                                {String(cell.value)}
                              </Tag>
                            ) : (
                              String(cell.value)
                            )}
                          </TableCell>
                        ))}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </DataTable>
        )}

        <Modal
          open={modalOpen}
          modalHeading={editLocale ? `Edit ${editLocale.locale_code}` : t('admin.locales.addLocale')}
          primaryButtonText={t('common.button.save')}
          secondaryButtonText={t('common.button.cancel')}
          onRequestSubmit={handleSave}
          onRequestClose={() => setModalOpen(false)}
          primaryButtonDisabled={!form.localeCode || !form.languageCode || !form.name || !form.nativeName || saving}
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <TextInput id="loc-code" labelText="Locale Code (e.g. de-DE)" value={form.localeCode}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, localeCode: e.target.value })}
              disabled={!!editLocale} />
            <TextInput id="loc-lang" labelText="Language Code (e.g. de)" value={form.languageCode}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, languageCode: e.target.value })} />
            <TextInput id="loc-country" labelText="Country Code (e.g. DE)" value={form.countryCode}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, countryCode: e.target.value })} />
            <TextInput id="loc-name" labelText="Name (e.g. German)" value={form.name}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, name: e.target.value })} />
            <TextInput id="loc-native" labelText="Native Name (e.g. Deutsch)" value={form.nativeName}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, nativeName: e.target.value })} />
            <TextInput id="loc-date" labelText="Date Format" value={form.dateFormat}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, dateFormat: e.target.value })} />
            <TextInput id="loc-time" labelText="Time Format" value={form.timeFormat}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, timeFormat: e.target.value })} />
            <TextInput id="loc-decimal" labelText="Decimal Separator" value={form.numberDecimal}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, numberDecimal: e.target.value })} />
            <TextInput id="loc-thousands" labelText="Thousands Separator" value={form.numberThousands}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, numberThousands: e.target.value })} />
            <Dropdown id="loc-dir" titleText="Text Direction" label="Select"
              items={DIRECTION_OPTIONS}
              selectedItem={DIRECTION_OPTIONS.find((d) => d.id === form.textDirection) || null}
              onChange={({ selectedItem }: { selectedItem: { id: string } | null }) =>
                setForm({ ...form, textDirection: selectedItem?.id || 'ltr' })}
              itemToString={(item: { text: string } | null) => item?.text || ''} />
          </div>
          <div style={{ display: 'flex', gap: '2rem', marginTop: '1.5rem' }}>
            <Toggle id="loc-default" labelText="Default Locale" labelA="No" labelB="Yes"
              toggled={form.isDefault}
              onToggle={(checked: boolean) => setForm({ ...form, isDefault: checked })} />
            <Toggle id="loc-active" labelText="Active" labelA="Inactive" labelB="Active"
              toggled={form.isActive}
              onToggle={(checked: boolean) => setForm({ ...form, isActive: checked })} />
          </div>
        </Modal>
      </div>
    </Theme>
  );
}
