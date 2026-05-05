import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  Breadcrumb, BreadcrumbItem,
  DataTable, Table, TableHead, TableRow, TableHeader, TableBody, TableCell,
  TableContainer, TableToolbar, TableToolbarContent, TableToolbarSearch,
  Button, Tag, Dropdown,
  InlineLoading, InlineNotification,
  TextInput,
} from '@carbon/react';
import { Logout, Renew, Search } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { gdprSDK } from '../lib/sdk';
import type { GDPRConsentRecord } from '../sdk/index';

const TYPE_LABEL: Record<string, string> = {
  terms_of_service: 'Terms of Service',
  privacy_policy: 'Privacy Policy',
  data_processing: 'Data Processing',
  marketing_email: 'Marketing Email',
  analytics: 'Analytics',
  third_party_sharing: 'Third Party Sharing',
  cookie: 'Cookie',
  custom: 'Custom',
};

const METHOD_LABEL: Record<string, string> = {
  explicit_click: 'Explicit Click',
  checkbox: 'Checkbox',
  double_opt_in: 'Double Opt-In',
  verbal: 'Verbal',
  written: 'Written',
  implied: 'Implied',
  custom: 'Custom',
};

const TABLE_HEADERS = [
  { key: 'user_id', header: 'User ID' },
  { key: 'consent_type', header: 'Consent Type' },
  { key: 'consent_purpose', header: 'Purpose' },
  { key: 'consented', header: 'Consented' },
  { key: 'consented_at', header: 'Consented At' },
  { key: 'consent_method', header: 'Method' },
  { key: 'withdrawn_at', header: 'Withdrawn' },
];

function formatDateTime(iso: string | null): string {
  if (!iso) return '-';
  try { return new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  catch { return iso; }
}

function truncate(str: string, max = 25): string {
  if (!str) return '-';
  return str.length > max ? str.slice(0, max) + '...' : str;
}

export default function GDPRConsentPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [consents, setConsents] = useState<GDPRConsentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [userIdSearch, setUserIdSearch] = useState('');
  const [searchUserId, setSearchUserId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await gdprSDK.listConsent(
        searchUserId || undefined,
        typeFilter || undefined,
      );
      setConsents(res.consents);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load consent records');
    } finally {
      setLoading(false);
    }
  }, [searchUserId, typeFilter]);

  useEffect(() => { load(); }, [load]);

  if (!user) return null;
  const handleSignOut = async () => { await signOut(); navigate('/'); };

  const rows = consents.map(c => ({ ...c, id: c.id }));

  return (
    <Theme theme="white">
      <Header aria-label="Certus Terminal">
        <HeaderName href="/dashboard" prefix="Certus">Terminal</HeaderName>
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
        <Breadcrumb noTrailingSlash style={{ marginBottom: '1rem' }}>
          <BreadcrumbItem><Link to="/dashboard">Dashboard</Link></BreadcrumbItem>
          <BreadcrumbItem><Link to="/admin/gdpr">GDPR Compliance</Link></BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Consent Records</BreadcrumbItem>
        </Breadcrumb>

        <h2 style={{ marginBottom: '1.5rem' }}>GDPR Consent Records</h2>

        {error && (
          <InlineNotification kind="error" title="Error" subtitle={error} lowContrast
            onCloseButtonClick={() => setError(null)} style={{ marginBottom: '1rem' }} />
        )}

        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', alignItems: 'flex-end' }}>
          <TextInput id="user-search" labelText="User ID" placeholder="Search by User ID"
            size="sm" value={userIdSearch}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setUserIdSearch(e.target.value)} />
          <Button kind="primary" size="sm" renderIcon={Search}
            onClick={() => setSearchUserId(userIdSearch)}>Search</Button>
          <Dropdown
            id="type-filter"
            titleText=""
            label="All Types"
            size="sm"
            items={[
              { id: '', text: 'All Types' },
              ...Object.entries(TYPE_LABEL).map(([id, text]) => ({ id, text })),
            ]}
            itemToString={(item: { id: string; text: string } | null) => item?.text || ''}
            onChange={({ selectedItem }: { selectedItem: { id: string } | null }) => setTypeFilter(selectedItem?.id || '')}
          />
          <Button kind="ghost" size="sm" renderIcon={Renew} onClick={load} disabled={loading}>Refresh</Button>
        </div>

        {loading ? (
          <InlineLoading description="Loading consent records..." />
        ) : (
          <DataTable rows={rows} headers={TABLE_HEADERS} isSortable>
            {({ rows: tableRows, headers, getHeaderProps, getRowProps, getTableProps, onInputChange }) => (
              <TableContainer>
                <TableToolbar>
                  <TableToolbarContent>
                    <TableToolbarSearch onChange={onInputChange} />
                  </TableToolbarContent>
                </TableToolbar>
                <Table {...getTableProps()} size="lg">
                  <TableHead>
                    <TableRow>
                      {headers.map(header => (
                        <TableHeader key={header.key} {...getHeaderProps({ header })}>{header.header}</TableHeader>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {tableRows.map(row => (
                      <TableRow key={row.id} {...getRowProps({ row })}>
                        {row.cells.map(cell => {
                          if (cell.info.header === 'user_id') {
                            return <TableCell key={cell.id}>{truncate(cell.value)}</TableCell>;
                          }
                          if (cell.info.header === 'consent_type') {
                            return (
                              <TableCell key={cell.id}>
                                <Tag size="sm" type="blue">{TYPE_LABEL[cell.value] || cell.value}</Tag>
                              </TableCell>
                            );
                          }
                          if (cell.info.header === 'consented') {
                            return (
                              <TableCell key={cell.id}>
                                <Tag size="sm" type={cell.value ? 'green' : 'red'}>
                                  {cell.value ? 'Yes' : 'No'}
                                </Tag>
                              </TableCell>
                            );
                          }
                          if (cell.info.header === 'consent_method') {
                            return <TableCell key={cell.id}>{METHOD_LABEL[cell.value] || cell.value || '-'}</TableCell>;
                          }
                          if (cell.info.header === 'consented_at' || cell.info.header === 'withdrawn_at') {
                            return <TableCell key={cell.id}>{formatDateTime(cell.value)}</TableCell>;
                          }
                          return <TableCell key={cell.id}>{cell.value || '-'}</TableCell>;
                        })}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </DataTable>
        )}
      </div>
    </Theme>
  );
}
