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
  Tile,
  ClickableTile,
  DataTable,
  Table,
  TableHead,
  TableRow,
  TableHeader,
  TableBody,
  TableCell,
  Button,
  TextInput,
  Select,
  SelectItem,
  FileUploader,
  ProgressBar,
  ProgressIndicator,
  ProgressStep,
  Tag,
  InlineNotification,
  InlineLoading,
  Dropdown,
  Grid,
  Column,
  Modal,
  Toggle,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  ArrowRight,
  Upload,
  DataBase,
  WatsonHealthAiResults,
  Renew,
  CheckmarkFilled,
  ErrorFilled,
  WarningAlt,
  Currency,
  Calculator,
  Email,
  Folder,
  UserMultiple,
  Code,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { syncSDK } from '../lib/sdk';
import type {
  SyncConnector,
  CSVUploadResult,
  FieldMappingInput,
  MappingSuggestion,
  SyncJobStatus,
} from '../sdk/index';

/* ------------------------------------------------------------------ */
/*  Icon map for connectors                                            */
/* ------------------------------------------------------------------ */

const ICON_MAP: Record<string, React.ComponentType<{ size?: number }>> = {
  Upload,
  Code,
  Calculator,
  Currency,
  People: UserMultiple,
  Mail: Email,
  Folder,
};

/* ------------------------------------------------------------------ */
/*  Target entity options                                              */
/* ------------------------------------------------------------------ */

const ENTITY_OPTIONS = [
  { id: 'customers', label: 'Customers' },
  { id: 'employees', label: 'Employees' },
  { id: 'invoices', label: 'Invoices' },
  { id: 'contacts', label: 'Contacts' },
  { id: 'products', label: 'Products' },
  { id: 'transactions', label: 'Transactions' },
  { id: 'projects', label: 'Projects' },
];

const CONFLICT_OPTIONS = [
  { id: 'skip', label: 'Skip duplicates' },
  { id: 'overwrite', label: 'Overwrite existing' },
  { id: 'merge', label: 'Merge fields' },
  { id: 'create_duplicate', label: 'Create duplicate' },
];

const TRANSFORM_OPTIONS = [
  { id: 'direct', label: 'Direct (no transform)' },
  { id: 'format_date', label: 'Format Date' },
  { id: 'format_number', label: 'Format Number' },
  { id: 'format_currency', label: 'Format Currency' },
  { id: 'lookup', label: 'Lookup Table' },
  { id: 'concatenate', label: 'Concatenate' },
  { id: 'split', label: 'Split' },
];

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function DataImportWizardPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  // Wizard state
  const [step, setStep] = useState(0);

  // Step 1: source
  const [connectors, setConnectors] = useState<SyncConnector[]>([]);
  const [selectedConnector, setSelectedConnector] = useState<SyncConnector | null>(null);
  const [csvUpload, setCsvUpload] = useState<CSVUploadResult | null>(null);
  const [uploading, setUploading] = useState(false);

  // Step 2: company + entity
  const [companyId, setCompanyId] = useState('');
  const [targetEntity, setTargetEntity] = useState('');

  // Step 3: mappings
  const [mappings, setMappings] = useState<FieldMappingInput[]>([]);
  const [aiSuggesting, setAiSuggesting] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<MappingSuggestion[]>([]);

  // Step 4: import
  const [conflictStrategy, setConflictStrategy] = useState('skip');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<SyncJobStatus | null>(null);
  const [pollingId, setPollingId] = useState<ReturnType<typeof setInterval> | null>(null);

  // General
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Load connectors
  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const result = await syncSDK.listConnectors();
        setConnectors(result.connectors || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load connectors');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingId) clearInterval(pollingId);
    };
  }, [pollingId]);

  const handleFileUpload = useCallback(async (files: FileList | File[]) => {
    const file = files[0];
    if (!file) return;

    try {
      setUploading(true);
      setError('');
      const text = await file.text();
      const result = await syncSDK.uploadCSV(text, file.name);
      setCsvUpload(result);

      // Auto-create mapping entries from headers
      if (result.headers?.length) {
        setMappings(
          result.headers.map((h, i) => ({
            connectorKey: selectedConnector?.connector_key || 'csv_universal',
            sourceEntity: targetEntity || 'customer',
            targetEntity: targetEntity || 'customers',
            sourceField: h,
            targetField: '',
            transformType: 'direct',
            sortOrder: i,
          })),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  }, [selectedConnector, targetEntity]);

  const handleAiSuggest = useCallback(async () => {
    if (!csvUpload?.headers || !targetEntity) return;
    try {
      setAiSuggesting(true);
      setError('');
      const result = await syncSDK.aiSuggestMappings(
        csvUpload.headers,
        targetEntity,
        csvUpload.preview,
      );
      setAiSuggestions(result.suggestions || []);

      // Apply suggestions to mappings
      setMappings((prev) =>
        prev.map((m) => {
          const suggestion = result.suggestions.find(
            (s: MappingSuggestion) => s.sourceField === m.sourceField,
          );
          if (suggestion?.targetField) {
            return {
              ...m,
              targetField: suggestion.targetField,
              transformType: suggestion.transformType || 'direct',
            };
          }
          return m;
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI mapping suggestion failed');
    } finally {
      setAiSuggesting(false);
    }
  }, [csvUpload, targetEntity]);

  const handleStartImport = useCallback(async () => {
    if (!companyId || !targetEntity || !csvUpload?.fileKey) return;

    try {
      setImporting(true);
      setError('');

      const validMappings = mappings.filter((m) => m.sourceField && m.targetField);

      const result = await syncSDK.startImport({
        companyId,
        connectorKey: selectedConnector?.connector_key || 'csv_universal',
        sourceType: 'csv',
        targetEntity,
        fileKey: csvUpload.fileKey,
        conflictStrategy,
        mappingOverrides: validMappings,
        delimiter: csvUpload.delimiter,
      });

      setImportResult(result);

      // Poll for progress if still importing
      if (result.status === 'importing' || result.status === 'validating' || result.status === 'pending') {
        const id = setInterval(async () => {
          try {
            const status = await syncSDK.getJobStatus(result.jobId);
            setImportResult(status);
            if (status.status === 'completed' || status.status === 'failed' || status.status === 'cancelled') {
              clearInterval(id);
              setPollingId(null);
              setImporting(false);
            }
          } catch {
            clearInterval(id);
            setPollingId(null);
            setImporting(false);
          }
        }, 2000);
        setPollingId(id);
      } else {
        setImporting(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
      setImporting(false);
    }
  }, [companyId, targetEntity, csvUpload, selectedConnector, conflictStrategy, mappings]);

  const handleRollback = useCallback(async () => {
    if (!importResult?.jobId) return;
    try {
      setError('');
      await syncSDK.rollback(importResult.jobId);
      const status = await syncSDK.getJobStatus(importResult.jobId);
      setImportResult(status);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rollback failed');
    }
  }, [importResult]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const canAdvance = () => {
    switch (step) {
      case 0: return !!selectedConnector && (selectedConnector.connector_type !== 'csv' || !!csvUpload);
      case 1: return !!companyId && !!targetEntity;
      case 2: return mappings.some((m) => m.sourceField && m.targetField);
      case 3: return true;
      default: return false;
    }
  };

  return (
    <Theme theme="g100">
      <Header aria-label="Terminal">
        <HeaderName prefix="Certus">Terminal</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Logout" onClick={handleSignOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ paddingTop: '3rem' }}>
        <div style={{ padding: '1rem 2rem' }}>
          <Breadcrumb>
            <BreadcrumbItem>
              <Link to="/dashboard" style={{ color: '#78a9ff' }}>Dashboard</Link>
            </BreadcrumbItem>
            <BreadcrumbItem>
              <Link to="/admin/sync" style={{ color: '#78a9ff' }}>Data Sync</Link>
            </BreadcrumbItem>
            <BreadcrumbItem isCurrentPage>Import Wizard</BreadcrumbItem>
          </Breadcrumb>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', margin: '1rem 0' }}>
            <h2 style={{ margin: 0 }}>Data Import Wizard</h2>
          </div>

          {error && (
            <InlineNotification
              kind="error"
              title="Error"
              subtitle={error}
              onClose={() => setError('')}
              style={{ marginBottom: '1rem' }}
            />
          )}

          {/* Progress Steps */}
          <ProgressIndicator currentIndex={step} style={{ marginBottom: '2rem' }}>
            <ProgressStep label="Choose Source" />
            <ProgressStep label="Company + Entity" />
            <ProgressStep label="Map Fields" />
            <ProgressStep label="Import" />
          </ProgressIndicator>

          {/* ============ Step 1: Choose Source ============ */}
          {step === 0 && (
            <div>
              <h4 style={{ marginBottom: '1rem' }}>Select Data Source</h4>
              {loading ? (
                <InlineLoading description="Loading connectors..." />
              ) : (
                <Grid>
                  {connectors.map((c) => {
                    const IconComponent = ICON_MAP[c.icon || ''] || Upload;
                    const isSelected = selectedConnector?.id === c.id;
                    return (
                      <Column key={c.id} lg={4} md={4} sm={4}>
                        <ClickableTile
                          onClick={() => {
                            setSelectedConnector(c);
                            setCsvUpload(null);
                          }}
                          style={{
                            marginBottom: '1rem',
                            border: isSelected ? '2px solid #0f62fe' : '1px solid #525252',
                            background: isSelected ? '#161616' : undefined,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <IconComponent size={24} />
                            <div>
                              <p style={{ fontWeight: 600 }}>{c.name}</p>
                              <p style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>{c.description}</p>
                            </div>
                          </div>
                          <Tag type={c.connector_type === 'csv' ? 'green' : c.connector_type === 'api' ? 'blue' : 'purple'} size="sm" style={{ marginTop: '0.5rem' }}>
                            {c.connector_type.toUpperCase()}
                          </Tag>
                        </ClickableTile>
                      </Column>
                    );
                  })}
                </Grid>
              )}

              {selectedConnector?.connector_type === 'csv' && (
                <Tile style={{ marginTop: '1rem' }}>
                  <h5 style={{ marginBottom: '0.5rem' }}>Upload CSV File</h5>
                  {uploading ? (
                    <InlineLoading description="Uploading and parsing..." />
                  ) : csvUpload ? (
                    <div>
                      <Tag type="green" style={{ marginBottom: '0.5rem' }}>
                        {csvUpload.fileName} - {csvUpload.rowCount} rows, {csvUpload.headers.length} columns
                      </Tag>
                      <p style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>
                        Delimiter: "{csvUpload.delimiter}" | Headers: {csvUpload.headers.join(', ')}
                      </p>
                      {csvUpload.preview.length > 0 && (
                        <div style={{ marginTop: '0.5rem', overflowX: 'auto' }}>
                          <table style={{ fontSize: '0.75rem', borderCollapse: 'collapse', width: '100%' }}>
                            <thead>
                              <tr>
                                {csvUpload.headers.map((h) => (
                                  <th key={h} style={{ padding: '0.25rem 0.5rem', borderBottom: '1px solid #525252', textAlign: 'left' }}>{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {csvUpload.preview.slice(0, 3).map((row, i) => (
                                <tr key={i}>
                                  {csvUpload.headers.map((h) => (
                                    <td key={h} style={{ padding: '0.25rem 0.5rem', borderBottom: '1px solid #393939' }}>{row[h]}</td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  ) : (
                    <FileUploader
                      accept={['.csv', '.tsv', '.txt']}
                      buttonLabel="Select CSV file"
                      filenameStatus="edit"
                      labelDescription="Max file size: 50MB. Supports CSV, TSV."
                      labelTitle=""
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                        if (e.target.files) handleFileUpload(e.target.files);
                      }}
                    />
                  )}
                </Tile>
              )}

              {selectedConnector?.connector_type === 'api' && (
                <Tile style={{ marginTop: '1rem' }}>
                  <h5 style={{ marginBottom: '0.5rem' }}>API Connection</h5>
                  <p style={{ fontSize: '0.875rem', color: '#a8a8a8' }}>
                    Configure the {selectedConnector.name} connection in the Sync Dashboard first, then start the import.
                  </p>
                  <Button
                    kind="tertiary"
                    size="sm"
                    onClick={() => navigate('/admin/sync')}
                    style={{ marginTop: '0.5rem' }}
                  >
                    Go to Sync Dashboard
                  </Button>
                </Tile>
              )}
            </div>
          )}

          {/* ============ Step 2: Company + Entity ============ */}
          {step === 1 && (
            <div>
              <h4 style={{ marginBottom: '1rem' }}>Select Company and Target Entity</h4>
              <Grid>
                <Column lg={8} md={8} sm={4}>
                  <TextInput
                    id="company-id"
                    labelText="Company ID"
                    placeholder="Enter company ID"
                    value={companyId}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCompanyId(e.target.value)}
                    style={{ marginBottom: '1rem' }}
                  />
                </Column>
                <Column lg={8} md={8} sm={4}>
                  <Dropdown
                    id="target-entity"
                    titleText="Target Entity"
                    label="Select where to import data"
                    items={ENTITY_OPTIONS}
                    itemToString={(item: { label: string } | null) => item?.label || ''}
                    onChange={({ selectedItem }: { selectedItem: { id: string } | null }) => {
                      setTargetEntity(selectedItem?.id || '');
                      // Update mappings target entity
                      setMappings((prev) => prev.map((m) => ({
                        ...m,
                        sourceEntity: selectedItem?.id || m.sourceEntity,
                        targetEntity: selectedItem?.id || m.targetEntity,
                      })));
                    }}
                    selectedItem={ENTITY_OPTIONS.find((e) => e.id === targetEntity)}
                  />
                </Column>
              </Grid>

              {csvUpload && targetEntity && (
                <Tile style={{ marginTop: '1rem' }}>
                  <h5>Import Summary</h5>
                  <p style={{ fontSize: '0.875rem' }}>
                    {csvUpload.rowCount} rows from "{csvUpload.fileName}" will be imported into "{targetEntity}"
                  </p>
                </Tile>
              )}
            </div>
          )}

          {/* ============ Step 3: Map Fields ============ */}
          {step === 2 && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                <h4 style={{ margin: 0 }}>Map Fields</h4>
                <Button
                  kind="tertiary"
                  size="sm"
                  renderIcon={WatsonHealthAiResults}
                  onClick={handleAiSuggest}
                  disabled={aiSuggesting || !csvUpload?.headers || !targetEntity}
                >
                  {aiSuggesting ? 'AI Suggesting...' : 'AI Suggest Mappings'}
                </Button>
              </div>

              {aiSuggestions.length > 0 && (
                <InlineNotification
                  kind="info"
                  title="AI Suggestions Applied"
                  subtitle={`${aiSuggestions.filter((s) => s.targetField).length} of ${aiSuggestions.length} fields mapped automatically. Review and adjust.`}
                  lowContrast
                  style={{ marginBottom: '1rem' }}
                />
              )}

              <div style={{ display: 'grid', gap: '0.5rem' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 180px 80px', gap: '0.5rem', padding: '0.5rem', borderBottom: '2px solid #525252' }}>
                  <span style={{ fontWeight: 600, fontSize: '0.75rem' }}>Source Field (CSV)</span>
                  <span style={{ fontWeight: 600, fontSize: '0.75rem' }}>Target Field (DB)</span>
                  <span style={{ fontWeight: 600, fontSize: '0.75rem' }}>Transform</span>
                  <span style={{ fontWeight: 600, fontSize: '0.75rem' }}>Required</span>
                </div>
                {mappings.map((m, i) => (
                  <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 180px 80px', gap: '0.5rem', alignItems: 'center', padding: '0.25rem' }}>
                    <TextInput
                      id={`src-${i}`}
                      value={m.sourceField}
                      labelText=""
                      size="sm"
                      readOnly
                      style={{ background: '#262626' }}
                    />
                    <TextInput
                      id={`tgt-${i}`}
                      value={m.targetField}
                      labelText=""
                      size="sm"
                      placeholder="target_field"
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                        setMappings((prev) => {
                          const updated = [...prev];
                          updated[i] = { ...updated[i], targetField: e.target.value };
                          return updated;
                        });
                      }}
                    />
                    <Select
                      id={`transform-${i}`}
                      value={m.transformType || 'direct'}
                      labelText=""
                      size="sm"
                      onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                        setMappings((prev) => {
                          const updated = [...prev];
                          updated[i] = { ...updated[i], transformType: e.target.value };
                          return updated;
                        });
                      }}
                    >
                      {TRANSFORM_OPTIONS.map((t) => (
                        <SelectItem key={t.id} value={t.id} text={t.label} />
                      ))}
                    </Select>
                    <Toggle
                      id={`req-${i}`}
                      size="sm"
                      labelText=""
                      labelA=""
                      labelB=""
                      toggled={m.isRequired || false}
                      onToggle={(checked: boolean) => {
                        setMappings((prev) => {
                          const updated = [...prev];
                          updated[i] = { ...updated[i], isRequired: checked };
                          return updated;
                        });
                      }}
                    />
                  </div>
                ))}
              </div>

              {/* Preview mapped data */}
              {csvUpload?.preview && csvUpload.preview.length > 0 && mappings.some((m) => m.targetField) && (
                <Tile style={{ marginTop: '1rem' }}>
                  <h5 style={{ marginBottom: '0.5rem' }}>Mapped Preview (first 3 rows)</h5>
                  <div style={{ overflowX: 'auto' }}>
                    <table style={{ fontSize: '0.75rem', borderCollapse: 'collapse', width: '100%' }}>
                      <thead>
                        <tr>
                          {mappings.filter((m) => m.targetField).map((m) => (
                            <th key={m.targetField} style={{ padding: '0.25rem 0.5rem', borderBottom: '1px solid #525252', textAlign: 'left' }}>
                              {m.targetField}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {csvUpload.preview.slice(0, 3).map((row, ri) => (
                          <tr key={ri}>
                            {mappings.filter((m) => m.targetField).map((m) => (
                              <td key={m.targetField} style={{ padding: '0.25rem 0.5rem', borderBottom: '1px solid #393939' }}>
                                {row[m.sourceField] || '-'}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Tile>
              )}
            </div>
          )}

          {/* ============ Step 4: Validate + Import ============ */}
          {step === 3 && (
            <div>
              <h4 style={{ marginBottom: '1rem' }}>Validate and Import</h4>

              {!importResult && (
                <>
                  <Tile style={{ marginBottom: '1rem' }}>
                    <h5>Import Summary</h5>
                    <p style={{ fontSize: '0.875rem', marginTop: '0.5rem' }}>
                      Source: {csvUpload?.fileName || 'N/A'} ({csvUpload?.rowCount || 0} rows)
                    </p>
                    <p style={{ fontSize: '0.875rem' }}>
                      Target: {targetEntity} | Company: {companyId}
                    </p>
                    <p style={{ fontSize: '0.875rem' }}>
                      Mapped fields: {mappings.filter((m) => m.targetField).length} of {mappings.length}
                    </p>
                    <p style={{ fontSize: '0.875rem' }}>
                      Required fields: {mappings.filter((m) => m.isRequired && m.targetField).length}
                    </p>
                  </Tile>

                  <div style={{ marginBottom: '1rem' }}>
                    <Dropdown
                      id="conflict-strategy"
                      titleText="Conflict Strategy"
                      label="How to handle duplicates"
                      items={CONFLICT_OPTIONS}
                      itemToString={(item: { label: string } | null) => item?.label || ''}
                      onChange={({ selectedItem }: { selectedItem: { id: string } | null }) => {
                        setConflictStrategy(selectedItem?.id || 'skip');
                      }}
                      selectedItem={CONFLICT_OPTIONS.find((c) => c.id === conflictStrategy)}
                    />
                  </div>

                  <Button
                    kind="primary"
                    renderIcon={DataBase}
                    onClick={handleStartImport}
                    disabled={importing}
                  >
                    {importing ? 'Starting Import...' : 'Start Import'}
                  </Button>
                </>
              )}

              {importResult && (
                <div>
                  <Tile style={{ marginBottom: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      {importResult.status === 'completed' && <CheckmarkFilled size={20} style={{ color: '#42be65' }} />}
                      {importResult.status === 'failed' && <ErrorFilled size={20} style={{ color: '#da1e28' }} />}
                      {importResult.status === 'rolled_back' && <WarningAlt size={20} style={{ color: '#f1c21b' }} />}
                      {(importResult.status === 'importing' || importResult.status === 'validating') && <InlineLoading />}
                      <h5 style={{ margin: 0 }}>
                        {importResult.status === 'completed' ? 'Import Complete' :
                         importResult.status === 'failed' ? 'Import Failed' :
                         importResult.status === 'rolled_back' ? 'Import Rolled Back' :
                         'Importing...'}
                      </h5>
                    </div>

                    <ProgressBar
                      label={`${importResult.progressPct || 0}% complete`}
                      value={importResult.progressPct || 0}
                      status={importResult.status === 'failed' ? 'error' : importResult.status === 'completed' ? 'finished' : 'active'}
                      style={{ marginBottom: '1rem' }}
                    />

                    <Grid>
                      <Column lg={3} md={2} sm={2}>
                        <p style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>Total Rows</p>
                        <p style={{ fontSize: '1.5rem', fontWeight: 600 }}>{importResult.totalRows}</p>
                      </Column>
                      <Column lg={3} md={2} sm={2}>
                        <p style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>Success</p>
                        <p style={{ fontSize: '1.5rem', fontWeight: 600, color: '#42be65' }}>{importResult.successRows}</p>
                      </Column>
                      <Column lg={3} md={2} sm={2}>
                        <p style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>Errors</p>
                        <p style={{ fontSize: '1.5rem', fontWeight: 600, color: '#da1e28' }}>{importResult.errorRows}</p>
                      </Column>
                      <Column lg={3} md={2} sm={2}>
                        <p style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>Skipped</p>
                        <p style={{ fontSize: '1.5rem', fontWeight: 600, color: '#f1c21b' }}>{importResult.skippedRows}</p>
                      </Column>
                    </Grid>

                    {importResult.durationMs && (
                      <p style={{ fontSize: '0.75rem', color: '#a8a8a8', marginTop: '0.5rem' }}>
                        Duration: {(importResult.durationMs / 1000).toFixed(1)}s
                      </p>
                    )}

                    {importResult.conflictsFound > 0 && (
                      <p style={{ fontSize: '0.75rem', color: '#f1c21b', marginTop: '0.25rem' }}>
                        Conflicts: {importResult.conflictsFound} found, {importResult.conflictsResolved} resolved
                      </p>
                    )}
                  </Tile>

                  {/* Error details */}
                  {importResult.errors && importResult.errors.length > 0 && (
                    <Tile style={{ marginBottom: '1rem' }}>
                      <h5 style={{ marginBottom: '0.5rem' }}>Error Details (first 20)</h5>
                      <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                        {importResult.errors.slice(0, 20).map((err, i) => (
                          <div key={i} style={{ padding: '0.25rem 0', borderBottom: '1px solid #393939', fontSize: '0.75rem' }}>
                            <span style={{ color: '#da1e28' }}>Row {(err as Record<string, unknown>).row}:</span>{' '}
                            {(err as Record<string, unknown>).message as string}
                            {(err as Record<string, unknown>).field && (
                              <span style={{ color: '#a8a8a8' }}> (field: {(err as Record<string, unknown>).field as string})</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </Tile>
                  )}

                  {/* Actions */}
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    {importResult.canRollback && importResult.status === 'completed' && !importResult.rolledBackAt && (
                      <Button kind="danger--tertiary" size="sm" onClick={handleRollback} renderIcon={Renew}>
                        Rollback Import
                      </Button>
                    )}
                    <Button kind="tertiary" size="sm" onClick={() => navigate('/admin/sync')}>
                      View All Jobs
                    </Button>
                    <Button kind="primary" size="sm" onClick={() => { setStep(0); setImportResult(null); setCsvUpload(null); setMappings([]); }}>
                      New Import
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Navigation */}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2rem', paddingTop: '1rem', borderTop: '1px solid #525252' }}>
            <Button
              kind="secondary"
              renderIcon={ArrowLeft}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
            >
              Back
            </Button>
            {step < 3 && (
              <Button
                kind="primary"
                renderIcon={ArrowRight}
                onClick={() => setStep((s) => Math.min(3, s + 1))}
                disabled={!canAdvance()}
              >
                Next
              </Button>
            )}
          </div>
        </div>
      </div>
    </Theme>
  );
}
