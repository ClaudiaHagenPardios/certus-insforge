import { useState, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Breadcrumb,
  BreadcrumbItem,
  Tile,
  DataTable,
  Table,
  TableHead,
  TableRow,
  TableHeader,
  TableBody,
  TableCell,
  Button,
  TextArea,
  Tag,
  InlineLoading,
  InlineNotification,
  ToastNotification,
  FileUploader,
} from '@carbon/react';
import { Logout, Upload } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { usersSDK } from '../lib/sdk';
import type { BulkImportRow, BulkImportResult } from '../sdk/index';

/* ------------------------------------------------------------------ */
/*  Preview table headers                                              */
/* ------------------------------------------------------------------ */

const PREVIEW_HEADERS = [
  { key: 'row', header: '#' },
  { key: 'email', header: 'Email' },
  { key: 'role', header: 'Role' },
  { key: 'portal', header: 'Portal' },
  { key: 'displayName', header: 'Display Name' },
  { key: 'teamId', header: 'Team ID' },
  { key: 'valid', header: 'Valid' },
];

/* ------------------------------------------------------------------ */
/*  CSV Parser                                                         */
/* ------------------------------------------------------------------ */

function parseCSV(text: string): BulkImportRow[] {
  const lines = text.trim().split('\n');
  if (lines.length < 2) return [];

  const headerLine = lines[0].toLowerCase();
  const headers = headerLine.split(',').map((h) => h.trim());

  const emailIdx = headers.findIndex((h) => h === 'email');
  const roleIdx = headers.findIndex((h) => h === 'role');
  const portalIdx = headers.findIndex((h) => h === 'portal');
  const nameIdx = headers.findIndex((h) => h === 'displayname' || h === 'display_name' || h === 'name');
  const teamIdx = headers.findIndex((h) => h === 'teamid' || h === 'team_id' || h === 'team');

  if (emailIdx === -1 || roleIdx === -1 || portalIdx === -1) return [];

  const rows: BulkImportRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^["']|["']$/g, ''));
    if (!cols[emailIdx]) continue;
    rows.push({
      email: cols[emailIdx] || '',
      role: cols[roleIdx] || '',
      portal: cols[portalIdx] || '',
      displayName: nameIdx !== -1 ? cols[nameIdx] || undefined : undefined,
      teamId: teamIdx !== -1 ? cols[teamIdx] || undefined : undefined,
    });
  }
  return rows;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_PORTALS = new Set(['terminal', 'counterparty', 'company', 'customer']);

function validateRow(row: BulkImportRow): string | null {
  if (!row.email || !EMAIL_REGEX.test(row.email)) return 'Invalid email';
  if (!row.role) return 'Missing role';
  if (!row.portal || !VALID_PORTALS.has(row.portal)) return 'Invalid portal';
  return null;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function BulkImportPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [csvText, setCsvText] = useState('');
  const [parsedRows, setParsedRows] = useState<BulkImportRow[]>([]);
  const [validationErrors, setValidationErrors] = useState<Map<number, string>>(new Map());
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<BulkImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; subtitle: string; kind: 'success' | 'error' } | null>(null);

  const showToast = useCallback((title: string, subtitle: string, kind: 'success' | 'error') => {
    setToast({ title, subtitle, kind });
    setTimeout(() => setToast(null), 5000);
  }, []);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const handleParse = () => {
    const rows = parseCSV(csvText);
    if (rows.length === 0) {
      setError('No valid rows found. Ensure CSV has headers: email, role, portal');
      return;
    }
    if (rows.length > 100) {
      setError('Maximum 100 users per batch');
      return;
    }
    setError(null);

    const errors = new Map<number, string>();
    rows.forEach((row, i) => {
      const err = validateRow(row);
      if (err) errors.set(i, err);
    });

    setParsedRows(rows);
    setValidationErrors(errors);
    setResult(null);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      setCsvText(text);
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (parsedRows.length === 0) return;
    setImporting(true);
    setError(null);
    try {
      const res = await usersSDK.bulkImport(parsedRows);
      setResult(res);
      if (res.created > 0) {
        showToast('Import Complete', `${res.created} user(s) imported, ${res.failed} failed.`, 'success');
      } else {
        showToast('Import Failed', `All ${res.failed} rows failed validation.`, 'error');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Import failed';
      setError(msg);
      showToast('Error', msg, 'error');
    } finally {
      setImporting(false);
    }
  };

  const previewRows = parsedRows.map((row, i) => {
    const validErr = validationErrors.get(i);
    return {
      id: `row-${i}`,
      row: String(i + 1),
      email: row.email,
      role: row.role,
      portal: row.portal,
      displayName: row.displayName || '',
      teamId: row.teamId || '',
      valid: validErr || 'OK',
    };
  });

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
            <Link to="/users">Users</Link>
          </BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Bulk Import</BreadcrumbItem>
        </Breadcrumb>

        <h2>Bulk Import Users</h2>

        {/* Upload / paste section */}
        <Tile style={{ marginTop: '1rem' }}>
          <h4 style={{ marginBottom: '0.75rem' }}>CSV Data</h4>
          <p style={{ fontSize: '0.875rem', color: '#525252', marginBottom: '0.75rem' }}>
            Upload a CSV file or paste CSV data. Required columns: <code>email</code>, <code>role</code>, <code>portal</code>.
            Optional: <code>displayName</code>, <code>teamId</code>. Maximum 100 rows per batch.
          </p>

          <div style={{ marginBottom: '1rem' }}>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileUpload}
              style={{ marginBottom: '0.5rem' }}
            />
          </div>

          <TextArea
            id="csv-paste"
            labelText="Or paste CSV data"
            placeholder={'email,role,portal,displayName\njohn@example.com,analyst,terminal,John Doe'}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            rows={8}
          />

          <Button
            kind="secondary"
            style={{ marginTop: '0.75rem' }}
            onClick={handleParse}
            disabled={!csvText.trim()}
          >
            Parse and Preview
          </Button>
        </Tile>

        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            lowContrast
            style={{ marginTop: '1rem' }}
          />
        )}

        {/* Preview table */}
        {parsedRows.length > 0 && !result && (
          <Tile style={{ marginTop: '1rem' }}>
            <h4 style={{ marginBottom: '0.75rem' }}>
              Preview ({parsedRows.length} rows, {validationErrors.size} errors)
            </h4>
            <DataTable rows={previewRows} headers={PREVIEW_HEADERS}>
              {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                <Table {...getTableProps()}>
                  <TableHead>
                    <TableRow>
                      {headers.map((h) => (
                        <TableHeader {...getHeaderProps({ header: h })} key={h.key}>
                          {h.header}
                        </TableHeader>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow {...getRowProps({ row })} key={row.id}>
                        {row.cells.map((cell) => {
                          let content: React.ReactNode = cell.value;
                          if (cell.info.header === 'valid') {
                            content = cell.value === 'OK'
                              ? <Tag size="sm" type="green">OK</Tag>
                              : <Tag size="sm" type="red">{cell.value}</Tag>;
                          }
                          return <TableCell key={cell.id}>{content}</TableCell>;
                        })}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </DataTable>

            <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem' }}>
              <Button
                kind="primary"
                renderIcon={Upload}
                onClick={handleImport}
                disabled={importing || parsedRows.length === 0}
              >
                {importing ? 'Importing...' : `Import ${parsedRows.length - validationErrors.size} Users`}
              </Button>
              <Button kind="secondary" onClick={() => { setParsedRows([]); setValidationErrors(new Map()); }}>
                Clear
              </Button>
            </div>
            {importing && <InlineLoading description="Importing users..." style={{ marginTop: '0.5rem' }} />}
          </Tile>
        )}

        {/* Results */}
        {result && (
          <Tile style={{ marginTop: '1rem' }}>
            <h4 style={{ marginBottom: '0.75rem' }}>Import Results</h4>
            <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
              <Tag size="md" type="green">{result.created} Created</Tag>
              <Tag size="md" type="red">{result.failed} Failed</Tag>
            </div>

            {result.errors.length > 0 && (
              <div style={{ marginTop: '0.5rem' }}>
                <h5 style={{ marginBottom: '0.5rem' }}>Errors:</h5>
                <div style={{ maxHeight: '200px', overflowY: 'auto', background: '#f4f4f4', padding: '0.5rem', borderRadius: '4px' }}>
                  {result.errors.map((err, i) => (
                    <div key={i} style={{ fontSize: '0.875rem', padding: '0.25rem 0' }}>
                      Row {err.row + 1} ({err.email}): <span style={{ color: '#da1e28' }}>{err.error}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem' }}>
              <Button kind="primary" onClick={() => navigate('/users/invitations')}>
                View Invitations
              </Button>
              <Button kind="secondary" onClick={() => {
                setResult(null);
                setParsedRows([]);
                setCsvText('');
                setValidationErrors(new Map());
              }}>
                Import More
              </Button>
            </div>
          </Tile>
        )}

        <div style={{ marginTop: '1.5rem' }}>
          <Link to="/users" style={{ color: '#0f62fe', fontSize: '0.875rem' }}>
            Back to Users
          </Link>
        </div>
      </div>
    </Theme>
  );
}
