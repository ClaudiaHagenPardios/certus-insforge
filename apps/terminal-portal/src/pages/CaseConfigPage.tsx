import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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
  InlineNotification,
  Loading,
  Tile,
} from '@carbon/react';
import { Logout, ArrowLeft, Edit, TrashCan, Add } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { configSDK } from '../lib/sdk';
import type { CaseConfigEntry, CaseConfigListResponse } from '../sdk/index';

// ---------------------------------------------------------------------------
// Source tag mapping
// ---------------------------------------------------------------------------

const sourceTagType: Record<string, 'blue' | 'gray' | 'green'> = {
  case: 'blue',
  tenant: 'gray',
  default: 'green',
};

const sourceLabel: Record<string, string> = {
  case: 'Case Override',
  tenant: 'Tenant Default',
  default: 'System Default',
};

// ---------------------------------------------------------------------------
// Config category detection
// ---------------------------------------------------------------------------

function getConfigCategory(key: string): string {
  if (key.startsWith('apa_weight')) return 'APA Weights';
  if (key.startsWith('score_threshold')) return 'Thresholds';
  if (key.startsWith('apa_')) return 'APA Settings';
  if (key.startsWith('annex_')) return 'Annex / Deadlines';
  if (key.startsWith('daily_report_')) return 'Daily Reports';
  if (key.startsWith('notice_') || key.startsWith('novation_')) return 'Notices / Legal';
  if (key === 'tone' || key.startsWith('forensic_')) return 'Communication / AI';
  return 'Other';
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function CaseConfigPage() {
  const navigate = useNavigate();
  const { caseId } = useParams<{ caseId: string }>();
  const { user, signOut } = useAuth();

  const [configData, setConfigData] = useState<CaseConfigListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [editKey, setEditKey] = useState('');
  const [editValue, setEditValue] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editIsNew, setEditIsNew] = useState(false);

  // Action state
  const [actionLoading, setActionLoading] = useState(false);
  const [actionResult, setActionResult] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // ---------------------------------------------------------------------------
  // Fetch
  // ---------------------------------------------------------------------------

  const fetchConfig = useCallback(async () => {
    if (!caseId) return;
    setLoading(true);
    setError(null);
    try {
      const result = await configSDK.listCaseConfig(caseId);
      setConfigData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load config');
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------

  const handleSave = async () => {
    if (!caseId || !editKey.trim()) return;
    setActionLoading(true);
    setActionResult(null);
    try {
      // Try to parse as JSON, fall back to string
      let parsedValue: unknown;
      try {
        parsedValue = JSON.parse(editValue);
      } catch {
        parsedValue = editValue;
      }

      await configSDK.setCaseConfig(caseId, editKey, parsedValue, editDescription || undefined);
      setActionResult({ kind: 'success', text: `Saved override for "${editKey}"` });
      setEditOpen(false);
      fetchConfig();
    } catch (err) {
      setActionResult({ kind: 'error', text: err instanceof Error ? err.message : 'Save failed' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleResetToDefault = async (configKey: string) => {
    if (!caseId) return;
    setActionLoading(true);
    setActionResult(null);
    try {
      await configSDK.deleteCaseConfig(caseId, configKey);
      setActionResult({ kind: 'success', text: `Reset "${configKey}" to tenant default` });
      fetchConfig();
    } catch (err) {
      setActionResult({ kind: 'error', text: err instanceof Error ? err.message : 'Reset failed' });
    } finally {
      setActionLoading(false);
    }
  };

  const openEditModal = (entry: CaseConfigEntry, isNew = false) => {
    setEditKey(entry.configKey);
    setEditValue(typeof entry.effectiveValue === 'string' ? entry.effectiveValue : JSON.stringify(entry.effectiveValue));
    setEditDescription(entry.description || '');
    setEditIsNew(isNew);
    setEditOpen(true);
  };

  // ---------------------------------------------------------------------------
  // Table
  // ---------------------------------------------------------------------------

  const headers = [
    { key: 'configKey', header: 'Config Key' },
    { key: 'effectiveValue', header: 'Effective Value' },
    { key: 'source', header: 'Source' },
    { key: 'category', header: 'Category' },
    { key: 'actions', header: 'Actions' },
  ];

  const entries = configData?.entries || [];

  // Group by category
  const categories = new Map<string, CaseConfigEntry[]>();
  for (const entry of entries) {
    const cat = getConfigCategory(entry.configKey);
    if (!categories.has(cat)) categories.set(cat, []);
    categories.get(cat)!.push(entry);
  }

  const rows = entries.map((entry) => ({
    id: entry.configKey,
    configKey: entry.configKey,
    effectiveValue: typeof entry.effectiveValue === 'string'
      ? entry.effectiveValue
      : JSON.stringify(entry.effectiveValue),
    source: entry.source,
    category: getConfigCategory(entry.configKey),
    actions: entry,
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
          <h2 style={{ margin: 0 }}>
            Case Configuration
            {caseId && (
              <Tag type="blue" size="sm" style={{ marginLeft: '0.5rem' }}>
                {caseId}
              </Tag>
            )}
          </h2>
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

        {/* Summary tiles */}
        {configData && (
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
            <Tile style={{ flex: 1 }}>
              <p style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>Total Config Keys</p>
              <p style={{ fontSize: '1.5rem', fontWeight: 600 }}>{configData.totalKeys}</p>
            </Tile>
            <Tile style={{ flex: 1 }}>
              <p style={{ fontSize: '0.75rem', color: '#6f6f6f' }}>Case Overrides</p>
              <p style={{ fontSize: '1.5rem', fontWeight: 600, color: '#0043ce' }}>{configData.totalOverrides}</p>
            </Tile>
          </div>
        )}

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
          <Loading withOverlay={false} description="Loading configuration..." />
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
                    const entry = entries.find((e) => e.configKey === row.id)!;
                    const { key: _rk, ...rowProps } = getRowProps({ row });
                    return (
                      <TableRow key={row.id} {...rowProps}>
                        {row.cells.map((cell) => {
                          if (cell.info.header === 'source') {
                            return (
                              <TableCell key={cell.id}>
                                <Tag type={sourceTagType[cell.value] || 'gray'} size="sm">
                                  {sourceLabel[cell.value] || cell.value}
                                </Tag>
                              </TableCell>
                            );
                          }
                          if (cell.info.header === 'effectiveValue') {
                            const val = String(cell.value);
                            return (
                              <TableCell key={cell.id}>
                                <code style={{ fontSize: '0.8125rem' }}>
                                  {val.length > 80 ? val.slice(0, 77) + '...' : val}
                                </code>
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
                                    renderIcon={Edit}
                                    iconDescription="Override for this case"
                                    hasIconOnly
                                    onClick={() => openEditModal(entry, entry.source !== 'case')}
                                  />
                                  {entry.source === 'case' && (
                                    <Button
                                      kind="danger--ghost"
                                      size="sm"
                                      renderIcon={TrashCan}
                                      iconDescription="Reset to default"
                                      hasIconOnly
                                      disabled={actionLoading}
                                      onClick={() => handleResetToDefault(entry.configKey)}
                                    />
                                  )}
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

        {!loading && entries.length === 0 && (
          <p style={{ textAlign: 'center', color: '#6f6f6f', marginTop: '2rem' }}>
            No configuration entries found.
          </p>
        )}
      </div>

      {/* Edit Modal */}
      <Modal
        open={editOpen}
        onRequestClose={() => setEditOpen(false)}
        modalHeading={editIsNew ? `Create Case Override: ${editKey}` : `Edit Override: ${editKey}`}
        primaryButtonText="Save Override"
        primaryButtonDisabled={actionLoading || !editValue.trim()}
        onRequestSubmit={handleSave}
        size="sm"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <TextInput
            id="edit-key"
            labelText="Config Key"
            value={editKey}
            readOnly
          />
          <TextArea
            id="edit-value"
            labelText="Value"
            value={editValue}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditValue(e.target.value)}
            rows={3}
            helperText="Enter a JSON value or plain string"
          />
          <TextInput
            id="edit-description"
            labelText="Description (optional)"
            value={editDescription}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditDescription(e.target.value)}
            placeholder="Why is this override needed?"
          />
        </div>
      </Modal>
    </Theme>
  );
}
