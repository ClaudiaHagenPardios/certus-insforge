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
  TextArea,
  Select,
  SelectItem,
  InlineNotification,
  Loading,
} from '@carbon/react';
import { Logout, ArrowLeft, Warning, Close } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { anomalyFindingsSDK } from '../lib/sdk';
import type { AnomalyFinding } from '../sdk/index';

// ---------------------------------------------------------------------------
// Severity tag color mapping
// ---------------------------------------------------------------------------

const severityTagType: Record<string, 'red' | 'magenta' | 'warm-gray' | 'gray'> = {
  critical: 'red',
  high: 'magenta',
  medium: 'warm-gray',
  low: 'gray',
};

// ---------------------------------------------------------------------------
// Status tag color mapping
// ---------------------------------------------------------------------------

const statusTagType: Record<string, 'green' | 'blue' | 'gray' | 'magenta' | 'teal'> = {
  detected: 'blue',
  confirmed: 'teal',
  dismissed: 'gray',
  notice_generated: 'magenta',
  resolved: 'green',
};

// ---------------------------------------------------------------------------
// Table headers
// ---------------------------------------------------------------------------

const headers = [
  { key: 'anomaly_type', header: 'Type' },
  { key: 'severity', header: 'Severity' },
  { key: 'title', header: 'Title' },
  { key: 'source', header: 'Source' },
  { key: 'confidence_score', header: 'Confidence' },
  { key: 'status', header: 'Status' },
  { key: 'actions', header: 'Actions' },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function AnomalyFindingsPage() {
  const navigate = useNavigate();
  const { caseId } = useParams<{ caseId: string }>();
  const { signOut } = useAuth();

  const [findings, setFindings] = useState<AnomalyFinding[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [severityFilter, setSeverityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Dismiss modal
  const [dismissItem, setDismissItem] = useState<AnomalyFinding | null>(null);
  const [dismissOpen, setDismissOpen] = useState(false);
  const [dismissReason, setDismissReason] = useState('');

  // Detail modal
  const [detailItem, setDetailItem] = useState<AnomalyFinding | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // Action state
  const [actionLoading, setActionLoading] = useState(false);
  const [actionResult, setActionResult] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // ---------------------------------------------------------------------------
  // Fetch findings
  // ---------------------------------------------------------------------------

  const fetchFindings = useCallback(async () => {
    if (!caseId) return;
    setLoading(true);
    setError(null);
    try {
      const filters: Record<string, string> = {};
      if (severityFilter) filters.severity = severityFilter;
      if (statusFilter) filters.status = statusFilter;
      const result = await anomalyFindingsSDK.listAnomalyFindings(caseId, filters);
      setFindings(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load anomaly findings');
    } finally {
      setLoading(false);
    }
  }, [caseId, severityFilter, statusFilter]);

  useEffect(() => {
    fetchFindings();
  }, [fetchFindings]);

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------

  const handleGenerateNotice = async (finding: AnomalyFinding) => {
    setActionLoading(true);
    setActionResult(null);
    try {
      const result = await anomalyFindingsSDK.generateNoticeFromFinding(finding.id);
      setActionResult({
        kind: 'success',
        text: `Notice generated (ID: ${result.noticeId}) and queued for approval`,
      });
      fetchFindings();
    } catch (err) {
      setActionResult({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to generate notice',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDismiss = async () => {
    if (!dismissItem || !dismissReason.trim()) return;
    setActionLoading(true);
    setActionResult(null);
    try {
      await anomalyFindingsSDK.dismissFinding(dismissItem.id, dismissReason.trim());
      setActionResult({ kind: 'success', text: 'Finding dismissed successfully' });
      setDismissOpen(false);
      setDismissItem(null);
      setDismissReason('');
      fetchFindings();
    } catch (err) {
      setActionResult({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to dismiss finding',
      });
    } finally {
      setActionLoading(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Format helpers
  // ---------------------------------------------------------------------------

  const formatConfidence = (score: number | null): string => {
    if (score === null || score === undefined) return 'N/A';
    return `${(score * 100).toFixed(0)}%`;
  };

  const formatType = (type: string): string => {
    return type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  };

  const isCrossDocDiscrepancy = (f: AnomalyFinding): boolean => {
    return f.anomaly_type === 'cross_document_discrepancy' ||
      f.anomaly_type === 'version_material_change' ||
      f.anomaly_type === 'confirmation_reversal';
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  const rows = findings.map((f) => ({
    id: f.id,
    anomaly_type: formatType(f.anomaly_type),
    severity: f.severity,
    title: f.title,
    source: f.source === 'ai_extraction' ? 'AI Analysis' : f.source === 'cross_check' ? 'Cross-Check' : f.source === 'version_diff' ? 'Version Diff' : f.source,
    confidence_score: formatConfidence(f.confidence_score),
    status: f.status,
    actions: f.id,
    _raw: f,
  }));

  return (
    <Theme theme="g100">
      <Header aria-label="Certus Terminal">
        <HeaderName prefix="Certus">Terminal Portal</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Logout" onClick={signOut}>
            <Logout />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
          <Button
            kind="ghost"
            size="sm"
            renderIcon={ArrowLeft}
            onClick={() => navigate(-1)}
          >
            Back
          </Button>
          <h2 style={{ margin: 0 }}>
            AI Anomaly Findings {caseId ? `- Case ${caseId.substring(0, 12)}...` : ''}
          </h2>
        </div>

        {actionResult && (
          <InlineNotification
            kind={actionResult.kind === 'success' ? 'success' : 'error'}
            title={actionResult.kind === 'success' ? 'Success' : 'Error'}
            subtitle={actionResult.text}
            lowContrast
            onCloseButtonClick={() => setActionResult(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {/* Filters */}
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
          <Select
            id="severity-filter"
            labelText="Severity"
            value={severityFilter}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setSeverityFilter(e.target.value)}
            size="sm"
          >
            <SelectItem value="" text="All severities" />
            <SelectItem value="critical" text="Critical" />
            <SelectItem value="high" text="High" />
            <SelectItem value="medium" text="Medium" />
            <SelectItem value="low" text="Low" />
          </Select>

          <Select
            id="status-filter"
            labelText="Status"
            value={statusFilter}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setStatusFilter(e.target.value)}
            size="sm"
          >
            <SelectItem value="" text="All statuses" />
            <SelectItem value="detected" text="Detected" />
            <SelectItem value="confirmed" text="Confirmed" />
            <SelectItem value="notice_generated" text="Notice Generated" />
            <SelectItem value="dismissed" text="Dismissed" />
            <SelectItem value="resolved" text="Resolved" />
          </Select>
        </div>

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
          <Loading withOverlay={false} description="Loading findings..." />
        ) : (
          <DataTable rows={rows} headers={headers}>
            {({ rows: tableRows, headers: tableHeaders, getTableProps, getHeaderProps, getRowProps }) => (
              <Table {...getTableProps()}>
                <TableHead>
                  <TableRow>
                    {tableHeaders.map((header) => (
                      <TableHeader {...getHeaderProps({ header })} key={header.key}>
                        {header.header}
                      </TableHeader>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {tableRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={headers.length} style={{ textAlign: 'center', padding: '2rem' }}>
                        No anomaly findings found
                      </TableCell>
                    </TableRow>
                  ) : (
                    tableRows.map((row) => {
                      const rawFinding = findings.find((f) => f.id === row.id);
                      return (
                        <TableRow {...getRowProps({ row })} key={row.id}>
                          {row.cells.map((cell) => {
                            if (cell.info.header === 'severity') {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag type={severityTagType[cell.value] || 'gray'} size="sm">
                                    {cell.value.toUpperCase()}
                                  </Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'status') {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag type={statusTagType[cell.value] || 'gray'} size="sm">
                                    {cell.value.replace(/_/g, ' ')}
                                  </Tag>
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
                                      onClick={() => {
                                        setDetailItem(rawFinding || null);
                                        setDetailOpen(true);
                                      }}
                                    >
                                      View
                                    </Button>
                                    {rawFinding && rawFinding.status === 'detected' && !rawFinding.notice_id && (
                                      <Button
                                        kind="tertiary"
                                        size="sm"
                                        renderIcon={Warning}
                                        disabled={actionLoading}
                                        onClick={() => handleGenerateNotice(rawFinding)}
                                      >
                                        Generate Notice
                                      </Button>
                                    )}
                                    {rawFinding && rawFinding.status === 'detected' && (
                                      <Button
                                        kind="ghost"
                                        size="sm"
                                        renderIcon={Close}
                                        disabled={actionLoading}
                                        onClick={() => {
                                          setDismissItem(rawFinding);
                                          setDismissOpen(true);
                                        }}
                                      >
                                        Dismiss
                                      </Button>
                                    )}
                                  </div>
                                </TableCell>
                              );
                            }
                            return <TableCell key={cell.id}>{cell.value}</TableCell>;
                          })}
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            )}
          </DataTable>
        )}

        {/* Summary stats */}
        {!loading && findings.length > 0 && (
          <div style={{ marginTop: '1rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
            <Tag type="red" size="sm">
              Critical: {findings.filter((f) => f.severity === 'critical').length}
            </Tag>
            <Tag type="magenta" size="sm">
              High: {findings.filter((f) => f.severity === 'high').length}
            </Tag>
            <Tag type="warm-gray" size="sm">
              Medium: {findings.filter((f) => f.severity === 'medium').length}
            </Tag>
            <Tag type="gray" size="sm">
              Low: {findings.filter((f) => f.severity === 'low').length}
            </Tag>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      <Modal
        open={detailOpen}
        onRequestClose={() => {
          setDetailOpen(false);
          setDetailItem(null);
        }}
        modalHeading={detailItem?.title || 'Finding Detail'}
        passiveModal
        size="lg"
      >
        {detailItem && (
          <div style={{ padding: '1rem 0' }}>
            <p><strong>Type:</strong> {formatType(detailItem.anomaly_type)}</p>
            <p><strong>Category:</strong> {detailItem.anomaly_category}</p>
            <p>
              <strong>Severity:</strong>{' '}
              <Tag type={severityTagType[detailItem.severity] || 'gray'} size="sm">
                {detailItem.severity.toUpperCase()}
              </Tag>
            </p>
            <p>
              <strong>Status:</strong>{' '}
              <Tag type={statusTagType[detailItem.status] || 'gray'} size="sm">
                {detailItem.status.replace(/_/g, ' ')}
              </Tag>
            </p>
            <p><strong>Confidence:</strong> {formatConfidence(detailItem.confidence_score)}</p>
            <p><strong>Source:</strong> {detailItem.source === 'ai_extraction' ? 'AI Analysis' : detailItem.source}</p>
            <p><strong>Annex:</strong> {detailItem.annex_name || detailItem.annex_id || 'N/A'}</p>
            <p><strong>Detected:</strong> {new Date(detailItem.created_at).toLocaleString()}</p>
            {detailItem.reviewed_by && (
              <p><strong>Reviewed by:</strong> {detailItem.reviewed_by} at {detailItem.reviewed_at ? new Date(detailItem.reviewed_at).toLocaleString() : 'N/A'}</p>
            )}
            {detailItem.notice_id && (
              <p><strong>Notice ID:</strong> {detailItem.notice_id}</p>
            )}

            <h4 style={{ marginTop: '1.5rem' }}>Description</h4>
            <p style={{ whiteSpace: 'pre-wrap' }}>{detailItem.description}</p>

            {/* Cross-document discrepancy: side-by-side values */}
            {isCrossDocDiscrepancy(detailItem) && detailItem.evidence && (
              <>
                <h4 style={{ marginTop: '1.5rem' }}>Discrepancy Details</h4>
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '1rem',
                  padding: '1rem',
                  background: '#262626',
                  borderRadius: '4px',
                  marginBottom: '1rem',
                }}>
                  <div>
                    <p style={{ color: '#c6c6c6', fontSize: '0.75rem', marginBottom: '0.25rem' }}>
                      {detailItem.evidence.previous_template ? `Previous (${detailItem.evidence.previous_template})` : 'Previous Value'}
                    </p>
                    <p style={{ color: '#fa4d56', fontWeight: 600, wordBreak: 'break-all' }}>
                      {String(detailItem.evidence.previous_value || detailItem.evidence.old_value || 'N/A')}
                    </p>
                  </div>
                  <div>
                    <p style={{ color: '#c6c6c6', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Current Value</p>
                    <p style={{ color: '#42be65', fontWeight: 600, wordBreak: 'break-all' }}>
                      {String(detailItem.evidence.current_value || detailItem.evidence.new_value || 'N/A')}
                    </p>
                  </div>
                </div>
                {detailItem.evidence.field_key && (
                  <p><strong>Field:</strong> {String(detailItem.evidence.field_key)}</p>
                )}
                {detailItem.evidence.comparison_details && (
                  <p><strong>Details:</strong> {String(detailItem.evidence.comparison_details)}</p>
                )}
                {detailItem.evidence.aiAnalysis && (
                  <p><strong>AI Analysis:</strong> {String(detailItem.evidence.aiAnalysis)}</p>
                )}
                {caseId && detailItem.evidence.field_key && (
                  <Button
                    kind="tertiary"
                    size="sm"
                    style={{ marginTop: '0.5rem' }}
                    onClick={() => {
                      setDetailOpen(false);
                      navigate(`/cases/${caseId}/field-audit`);
                    }}
                  >
                    View Field History
                  </Button>
                )}
              </>
            )}

            {detailItem.evidence && Object.keys(detailItem.evidence).length > 0 && (
              <>
                <h4 style={{ marginTop: '1.5rem' }}>Raw Evidence</h4>
                <pre style={{
                  background: '#262626',
                  padding: '1rem',
                  borderRadius: '4px',
                  overflow: 'auto',
                  maxHeight: '300px',
                  fontSize: '0.85rem',
                }}>
                  {JSON.stringify(detailItem.evidence, null, 2)}
                </pre>
              </>
            )}
          </div>
        )}
      </Modal>

      {/* Dismiss Modal */}
      <Modal
        open={dismissOpen}
        onRequestClose={() => {
          setDismissOpen(false);
          setDismissItem(null);
          setDismissReason('');
        }}
        modalHeading="Dismiss Finding"
        primaryButtonText="Dismiss"
        secondaryButtonText="Cancel"
        onRequestSubmit={handleDismiss}
        primaryButtonDisabled={!dismissReason.trim() || actionLoading}
        size="sm"
      >
        {dismissItem && (
          <div style={{ padding: '1rem 0' }}>
            <p style={{ marginBottom: '1rem' }}>
              Dismissing: <strong>{dismissItem.title}</strong>
            </p>
            <TextArea
              id="dismiss-reason"
              labelText="Reason for dismissal"
              placeholder="Provide a reason for dismissing this finding..."
              value={dismissReason}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setDismissReason(e.target.value)}
              rows={4}
            />
          </div>
        )}
      </Modal>
    </Theme>
  );
}
