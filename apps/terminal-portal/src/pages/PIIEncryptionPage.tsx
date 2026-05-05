import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  Breadcrumb, BreadcrumbItem,
  DataTable, Table, TableHead, TableRow, TableHeader, TableBody, TableCell,
  TableContainer, TableToolbar, TableToolbarContent,
  Button, Tag, Tile, Grid, Column,
  InlineLoading, InlineNotification,
  Modal, TextInput, TextArea, Toggle, Select, SelectItem,
} from '@carbon/react';
import {
  Logout, Renew, Add, Locked, Security, WarningAlt,
  Checkmark, Time, DataEncryption,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { piiSDK } from '../lib/sdk';
import type { PIIStats, PIIEncryptionConfigItem, PIIRotationEntry } from '../sdk/index';

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

const STATUS_TAG: Record<string, 'green' | 'red' | 'blue' | 'gray' | 'magenta' | 'cyan'> = {
  completed: 'green',
  failed: 'red',
  in_progress: 'blue',
};

const CONFIG_HEADERS = [
  { key: 'tableName', header: 'Table' },
  { key: 'columnName', header: 'Column' },
  { key: 'encryptionType', header: 'Encryption' },
  { key: 'isSearchable', header: 'Searchable' },
  { key: 'isActive', header: 'Active' },
  { key: 'migrated', header: 'Encrypted' },
  { key: 'description', header: 'Description' },
  { key: 'actions', header: '' },
];

const ROTATION_HEADERS = [
  { key: 'id', header: 'Log ID' },
  { key: 'type', header: 'Type' },
  { key: 'status', header: 'Status' },
  { key: 'affectedRows', header: 'Rows' },
  { key: 'startedAt', header: 'Started' },
  { key: 'completedAt', header: 'Completed' },
  { key: 'rotatedBy', header: 'By' },
];

function formatDate(iso: string | null): string {
  if (!iso) return '-';
  try { return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  catch { return iso; }
}

function truncate(str: string | null, max = 40): string {
  if (!str) return '-';
  return str.length > max ? str.slice(0, max) + '...' : str;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function PIIEncryptionPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [stats, setStats] = useState<PIIStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Encrypt existing modal
  const [encryptModalOpen, setEncryptModalOpen] = useState(false);
  const [encryptTable, setEncryptTable] = useState('');
  const [encryptColumn, setEncryptColumn] = useState('');
  const [encryptLoading, setEncryptLoading] = useState(false);
  const [encryptResult, setEncryptResult] = useState<string | null>(null);

  // Add field modal
  const [addOpen, setAddOpen] = useState(false);
  const [addLoading, setAddLoading] = useState(false);
  const [addTable, setAddTable] = useState('');
  const [addColumn, setAddColumn] = useState('');
  const [addType, setAddType] = useState('aes_256_gcm');
  const [addSearchable, setAddSearchable] = useState(false);
  const [addDescription, setAddDescription] = useState('');

  // Rotate key modal
  const [rotateOpen, setRotateOpen] = useState(false);
  const [rotateLoading, setRotateLoading] = useState(false);
  const [rotateOldKey, setRotateOldKey] = useState('');
  const [rotateResult, setRotateResult] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await piiSDK.getStats();
      setStats(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load PII stats');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (!user) return null;
  const handleSignOut = async () => { await signOut(); navigate('/'); };

  const isAdmin = ['platform_admin', 'admin', 'super_admin'].includes(user.role);
  const isLeadCounsel = ['platform_admin', 'org_admin', 'lead_counsel', 'admin', 'super_admin'].includes(user.role);

  // ---------------------------------------------------------------
  // Encrypt existing data handler
  // ---------------------------------------------------------------
  const handleEncryptExisting = async () => {
    setEncryptLoading(true);
    setEncryptResult(null);
    try {
      const result = await piiSDK.encryptExisting(encryptTable, encryptColumn);
      setEncryptResult(`Encrypted ${result.rowsEncrypted}/${result.totalRows} rows.${result.errorsCount > 0 ? ` ${result.errorsCount} errors.` : ''}`);
      load();
    } catch (err) {
      setEncryptResult(`Error: ${err instanceof Error ? err.message : 'Encryption failed'}`);
    } finally {
      setEncryptLoading(false);
    }
  };

  // ---------------------------------------------------------------
  // Add field handler
  // ---------------------------------------------------------------
  const handleAddField = async () => {
    if (!addTable || !addColumn) return;
    setAddLoading(true);
    try {
      await piiSDK.saveConfig({
        tableName: addTable,
        columnName: addColumn,
        encryptionType: addType,
        isSearchable: addSearchable,
        description: addDescription || undefined,
      });
      setAddOpen(false);
      setAddTable('');
      setAddColumn('');
      setAddType('aes_256_gcm');
      setAddSearchable(false);
      setAddDescription('');
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add field');
    } finally {
      setAddLoading(false);
    }
  };

  // ---------------------------------------------------------------
  // Toggle field
  // ---------------------------------------------------------------
  const handleToggle = async (id: string, isActive: boolean) => {
    try {
      await piiSDK.toggleConfig(id, !isActive);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to toggle field');
    }
  };

  // ---------------------------------------------------------------
  // Rotate key handler
  // ---------------------------------------------------------------
  const handleRotateKey = async () => {
    if (!rotateOldKey) return;
    setRotateLoading(true);
    setRotateResult(null);
    try {
      const result = await piiSDK.rotateKey(rotateOldKey);
      setRotateResult(`Rotated ${result.rowsRotated} rows across ${result.tablesRotated} tables. New key: ${result.newKey.slice(0, 8)}... CRITICAL: Update PII_ENCRYPTION_KEY InsForge Secret now.`);
      load();
    } catch (err) {
      setRotateResult(`Error: ${err instanceof Error ? err.message : 'Rotation failed'}`);
    } finally {
      setRotateLoading(false);
    }
  };

  // ---------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------
  const configRows = (stats?.configs || []).map((c: PIIEncryptionConfigItem) => ({
    id: c.id,
    tableName: c.tableName,
    columnName: c.columnName,
    encryptionType: c.encryptionType,
    isSearchable: c.isSearchable ? 'Yes' : 'No',
    isActive: c.isActive,
    migrated: c.migrated,
    migratedAt: c.migratedAt,
    description: c.description,
  }));

  const rotationRows = (stats?.rotationHistory || []).map((r: PIIRotationEntry) => ({
    id: r.id,
    type: r.type,
    status: r.status,
    affectedRows: r.affectedRows,
    startedAt: r.startedAt,
    completedAt: r.completedAt,
    rotatedBy: r.rotatedBy,
  }));

  return (
    <Theme theme="g100">
      <Header aria-label="LAO Platform">
        <HeaderName as={Link} to="/dashboard" prefix="Certus">Terminal</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Sign out" onClick={handleSignOut}><Logout size={20} /></HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem' }}>
        <Breadcrumb noTrailingSlash>
          <BreadcrumbItem><Link to="/dashboard">Dashboard</Link></BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>PII Encryption</BreadcrumbItem>
        </Breadcrumb>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '1rem 0' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 600 }}>PII Encryption at Rest</h1>
          <Button kind="ghost" renderIcon={Renew} onClick={load} disabled={loading}>Refresh</Button>
        </div>

        {error && (
          <InlineNotification kind="error" title="Error" subtitle={error} onClose={() => setError(null)} style={{ marginBottom: '1rem' }} />
        )}

        {loading && !stats && <InlineLoading description="Loading PII encryption status..." />}

        {stats && (
          <>
            {/* Status Hero */}
            <Grid condensed style={{ marginBottom: '1.5rem' }}>
              <Column lg={4} md={4} sm={4}>
                <Tile style={{ minHeight: '120px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#c6c6c6', marginBottom: '0.5rem' }}>Encrypted Fields</div>
                  <div style={{ fontSize: '2rem', fontWeight: 700, color: '#42be65' }}>
                    {stats.encryptedFields}/{stats.activeFields}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#a8a8a8', marginTop: '0.25rem' }}>
                    {stats.totalPIIFields} total configured
                  </div>
                </Tile>
              </Column>
              <Column lg={4} md={4} sm={4}>
                <Tile style={{ minHeight: '120px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#c6c6c6', marginBottom: '0.5rem' }}>Encryption Key</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 700, color: stats.keyConfigured ? '#42be65' : '#da1e28' }}>
                    {stats.keyConfigured ? 'Configured' : 'Missing'}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#a8a8a8', marginTop: '0.25rem' }}>
                    AES-256-GCM
                  </div>
                </Tile>
              </Column>
              <Column lg={4} md={4} sm={4}>
                <Tile style={{ minHeight: '120px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#c6c6c6', marginBottom: '0.5rem' }}>Unencrypted Fields</div>
                  <div style={{ fontSize: '2rem', fontWeight: 700, color: stats.unencryptedFields > 0 ? '#f1c21b' : '#42be65' }}>
                    {stats.unencryptedFields}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#a8a8a8', marginTop: '0.25rem' }}>
                    {stats.unencryptedFields > 0 ? 'Action required' : 'All fields encrypted'}
                  </div>
                </Tile>
              </Column>
              <Column lg={4} md={4} sm={4}>
                <Tile style={{ minHeight: '120px' }}>
                  <div style={{ fontSize: '0.75rem', color: '#c6c6c6', marginBottom: '0.5rem' }}>Last Rotation</div>
                  <div style={{ fontSize: '1rem', fontWeight: 700, color: '#f4f4f4' }}>
                    {stats.lastRotation ? formatDate(stats.lastRotation.startedAt) : 'Never'}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#a8a8a8', marginTop: '0.25rem' }}>
                    {stats.lastRotation ? `${stats.lastRotation.type} - ${stats.lastRotation.status}` : 'No rotations recorded'}
                  </div>
                </Tile>
              </Column>
            </Grid>

            {/* PII Config DataTable */}
            <DataTable rows={configRows} headers={CONFIG_HEADERS}>
              {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                <TableContainer title="PII Field Configuration" description="Fields configured for encryption at rest. Manage which database columns contain PII.">
                  <TableToolbar>
                    <TableToolbarContent>
                      {isLeadCounsel && (
                        <Button kind="primary" renderIcon={Add} size="sm" onClick={() => setAddOpen(true)}>
                          Add Field
                        </Button>
                      )}
                      {isAdmin && (
                        <Button kind="danger" renderIcon={Security} size="sm" onClick={() => setRotateOpen(true)} style={{ marginLeft: '0.5rem' }}>
                          Rotate Key
                        </Button>
                      )}
                    </TableToolbarContent>
                  </TableToolbar>
                  <Table {...getTableProps()} size="lg">
                    <TableHead>
                      <TableRow>
                        {headers.map((header: { key: string; header: string }) => (
                          <TableHeader {...getHeaderProps({ header })} key={header.key}>{header.header}</TableHeader>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {rows.map((row: { id: string; cells: { id: string; info: { header: string }; value: unknown }[] }) => (
                        <TableRow {...getRowProps({ row })} key={row.id}>
                          {row.cells.map((cell: { id: string; info: { header: string }; value: unknown }) => {
                            if (cell.info.header === '') {
                              const config = configRows.find((c: { id: string }) => c.id === row.id);
                              return (
                                <TableCell key={cell.id}>
                                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    {isLeadCounsel && config && !config.migrated && config.isActive && (
                                      <Button
                                        kind="primary"
                                        size="sm"
                                        renderIcon={Locked}
                                        onClick={() => {
                                          setEncryptTable(config.tableName);
                                          setEncryptColumn(config.columnName);
                                          setEncryptResult(null);
                                          setEncryptModalOpen(true);
                                        }}
                                      >
                                        Encrypt Now
                                      </Button>
                                    )}
                                    {isLeadCounsel && config && (
                                      <Button
                                        kind="ghost"
                                        size="sm"
                                        onClick={() => handleToggle(config.id, config.isActive)}
                                      >
                                        {config.isActive ? 'Disable' : 'Enable'}
                                      </Button>
                                    )}
                                  </div>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'Active') {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag type={cell.value ? 'green' : 'gray'}>{cell.value ? 'Active' : 'Inactive'}</Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'Encrypted') {
                              const config = configRows.find((c: { id: string }) => c.id === row.id);
                              return (
                                <TableCell key={cell.id}>
                                  <Tag type={cell.value ? 'green' : 'red'}>
                                    {cell.value ? 'Encrypted' : 'Plaintext'}
                                  </Tag>
                                  {config?.migratedAt && (
                                    <span style={{ fontSize: '0.7rem', color: '#a8a8a8', marginLeft: '0.5rem' }}>
                                      {formatDate(config.migratedAt)}
                                    </span>
                                  )}
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'Searchable') {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag type={cell.value === 'Yes' ? 'cyan' : 'gray'}>{String(cell.value)}</Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'Description') {
                              return <TableCell key={cell.id}>{truncate(cell.value as string | null)}</TableCell>;
                            }
                            return <TableCell key={cell.id}>{String(cell.value ?? '-')}</TableCell>;
                          })}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </DataTable>

            {/* Rotation History DataTable */}
            {rotationRows.length > 0 && (
              <div style={{ marginTop: '2rem' }}>
                <DataTable rows={rotationRows} headers={ROTATION_HEADERS}>
                  {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                    <TableContainer title="Key Rotation History" description="Encryption and key rotation operations log.">
                      <Table {...getTableProps()} size="lg">
                        <TableHead>
                          <TableRow>
                            {headers.map((header: { key: string; header: string }) => (
                              <TableHeader {...getHeaderProps({ header })} key={header.key}>{header.header}</TableHeader>
                            ))}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {rows.map((row: { id: string; cells: { id: string; info: { header: string }; value: unknown }[] }) => (
                            <TableRow {...getRowProps({ row })} key={row.id}>
                              {row.cells.map((cell: { id: string; info: { header: string }; value: unknown }) => {
                                if (cell.info.header === 'Status') {
                                  const tagType = STATUS_TAG[cell.value as string] || 'gray';
                                  return <TableCell key={cell.id}><Tag type={tagType}>{String(cell.value)}</Tag></TableCell>;
                                }
                                if (cell.info.header === 'Started' || cell.info.header === 'Completed') {
                                  return <TableCell key={cell.id}>{formatDate(cell.value as string | null)}</TableCell>;
                                }
                                if (cell.info.header === 'Log ID') {
                                  return <TableCell key={cell.id}>{truncate(cell.value as string, 20)}</TableCell>;
                                }
                                return <TableCell key={cell.id}>{String(cell.value ?? '-')}</TableCell>;
                              })}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  )}
                </DataTable>
              </div>
            )}
          </>
        )}

        {/* Encrypt Existing Modal */}
        <Modal
          open={encryptModalOpen}
          onRequestClose={() => setEncryptModalOpen(false)}
          onRequestSubmit={handleEncryptExisting}
          modalHeading={`Encrypt Existing Data: ${encryptTable}.${encryptColumn}`}
          primaryButtonText={encryptLoading ? 'Encrypting...' : 'Encrypt All Rows'}
          primaryButtonDisabled={encryptLoading}
          secondaryButtonText="Cancel"
          danger
        >
          <p style={{ marginBottom: '1rem' }}>
            This will encrypt all existing unencrypted values in <strong>{encryptTable}.{encryptColumn}</strong>.
            This is a one-time migration operation. It cannot be undone without the encryption key.
          </p>
          <p style={{ marginBottom: '1rem', color: '#f1c21b' }}>
            Ensure you have a database backup before proceeding.
          </p>
          {encryptLoading && <InlineLoading description="Encrypting rows..." />}
          {encryptResult && (
            <InlineNotification
              kind={encryptResult.startsWith('Error') ? 'error' : 'success'}
              title={encryptResult.startsWith('Error') ? 'Error' : 'Complete'}
              subtitle={encryptResult}
              lowContrast
            />
          )}
        </Modal>

        {/* Add Field Modal */}
        <Modal
          open={addOpen}
          onRequestClose={() => setAddOpen(false)}
          onRequestSubmit={handleAddField}
          modalHeading="Add PII Field Configuration"
          primaryButtonText={addLoading ? 'Saving...' : 'Add Field'}
          primaryButtonDisabled={addLoading || !addTable || !addColumn}
          secondaryButtonText="Cancel"
        >
          <TextInput
            id="add-table"
            labelText="Table Name"
            placeholder="e.g. users"
            value={addTable}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAddTable(e.target.value)}
            style={{ marginBottom: '1rem' }}
          />
          <TextInput
            id="add-column"
            labelText="Column Name"
            placeholder="e.g. email"
            value={addColumn}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setAddColumn(e.target.value)}
            style={{ marginBottom: '1rem' }}
          />
          <Select
            id="add-type"
            labelText="Encryption Type"
            value={addType}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setAddType(e.target.value)}
            style={{ marginBottom: '1rem' }}
          >
            <SelectItem value="aes_256_gcm" text="AES-256-GCM (recommended)" />
            <SelectItem value="aes_256_cbc" text="AES-256-CBC" />
            <SelectItem value="none" text="None (tracking only)" />
          </Select>
          <Toggle
            id="add-searchable"
            labelText="Searchable (SHA-256 hash for lookups)"
            labelA="No"
            labelB="Yes"
            toggled={addSearchable}
            onToggle={(checked: boolean) => setAddSearchable(checked)}
            style={{ marginBottom: '1rem' }}
          />
          <TextArea
            id="add-description"
            labelText="Description"
            placeholder="Description of the PII field"
            value={addDescription}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setAddDescription(e.target.value)}
          />
        </Modal>

        {/* Rotate Key Modal */}
        <Modal
          open={rotateOpen}
          onRequestClose={() => { setRotateOpen(false); setRotateResult(null); setRotateOldKey(''); }}
          onRequestSubmit={handleRotateKey}
          modalHeading="Rotate PII Encryption Key"
          primaryButtonText={rotateLoading ? 'Rotating...' : 'Rotate Key'}
          primaryButtonDisabled={rotateLoading || !rotateOldKey || rotateOldKey.length !== 64}
          secondaryButtonText="Cancel"
          danger
        >
          <InlineNotification
            kind="warning"
            title="Critical Operation"
            subtitle="This will re-encrypt ALL PII data with a new key. After rotation, you MUST update the PII_ENCRYPTION_KEY InsForge Secret. Failure to do so will make data unreadable."
            lowContrast
            style={{ marginBottom: '1rem' }}
          />
          <TextInput
            id="rotate-old-key"
            labelText="Current Encryption Key (64 hex characters)"
            placeholder="Enter current PII_ENCRYPTION_KEY value"
            value={rotateOldKey}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRotateOldKey(e.target.value)}
            type="password"
            invalid={rotateOldKey.length > 0 && rotateOldKey.length !== 64}
            invalidText="Key must be exactly 64 hex characters (256-bit)"
            style={{ marginBottom: '1rem' }}
          />
          {rotateLoading && <InlineLoading description="Re-encrypting all PII data..." />}
          {rotateResult && (
            <InlineNotification
              kind={rotateResult.startsWith('Error') ? 'error' : 'success'}
              title={rotateResult.startsWith('Error') ? 'Error' : 'Rotation Complete'}
              subtitle={rotateResult}
              lowContrast
            />
          )}
        </Modal>
      </div>
    </Theme>
  );
}
