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
  Tabs,
  Tab,
  TabList,
  TabPanels,
  TabPanel,
  InlineNotification,
  Loading,
} from '@carbon/react';
import { Logout, ArrowLeft, Warning, Checkmark, View } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { versionDiffSDK } from '../lib/sdk';
import type { DiffListItem, DiffDetail } from '../sdk/index';

// ---------------------------------------------------------------------------
// Risk tag color mapping
// ---------------------------------------------------------------------------

const riskTagType: Record<string, 'red' | 'magenta' | 'teal' | 'gray' | 'warm-gray'> = {
  critical: 'red',
  high: 'magenta',
  medium: 'warm-gray',
  low: 'gray',
  unknown: 'teal',
};

// ---------------------------------------------------------------------------
// Table headers for form diffs
// ---------------------------------------------------------------------------

const formHeaders = [
  { key: 'id', header: 'Diff ID' },
  { key: 'total_changes', header: 'Changes' },
  { key: 'material_changes', header: 'Material' },
  { key: 'ai_risk_assessment', header: 'AI Risk' },
  { key: 'reviewed', header: 'Status' },
  { key: 'created_at', header: 'Date' },
  { key: 'actions', header: 'Actions' },
];

// ---------------------------------------------------------------------------
// Table headers for annex diffs
// ---------------------------------------------------------------------------

const annexHeaders = [
  { key: 'annex_name', header: 'Annex' },
  { key: 'versions', header: 'Version' },
  { key: 'material_changes_detected', header: 'Material' },
  { key: 'ai_risk_assessment', header: 'AI Risk' },
  { key: 'auto_notice_generated', header: 'Notice' },
  { key: 'reviewed', header: 'Status' },
  { key: 'created_at', header: 'Date' },
  { key: 'actions', header: 'Actions' },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function VersionDiffsPage() {
  const navigate = useNavigate();
  const { caseId } = useParams<{ caseId: string }>();
  const { signOut } = useAuth();

  const [diffs, setDiffs] = useState<DiffListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Detail modal
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<DiffDetail | null>(null);

  // Review modal
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewDiffId, setReviewDiffId] = useState('');
  const [reviewType, setReviewType] = useState<'form' | 'annex'>('form');
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const loadDiffs = useCallback(async () => {
    if (!caseId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await versionDiffSDK.listDiffs(caseId);
      setDiffs(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load diffs');
    } finally {
      setLoading(false);
    }
  }, [caseId]);

  useEffect(() => {
    loadDiffs();
  }, [loadDiffs]);

  const openDetail = async (diffId: string, type: 'form' | 'annex') => {
    setDetailOpen(true);
    setDetailLoading(true);
    try {
      const data = await versionDiffSDK.getDiffDetail(diffId, type);
      setDetail(data);
    } catch {
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const openReview = (diffId: string, type: 'form' | 'annex') => {
    setReviewDiffId(diffId);
    setReviewType(type);
    setReviewNotes('');
    setReviewOpen(true);
  };

  const submitReview = async () => {
    setReviewSubmitting(true);
    try {
      await versionDiffSDK.markReviewed(reviewDiffId, reviewType, reviewNotes || undefined);
      setReviewOpen(false);
      loadDiffs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark as reviewed');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const formDiffs = diffs.filter((d) => d.type === 'form');
  const annexDiffs = diffs.filter((d) => d.type === 'annex');

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' });
    } catch {
      return iso;
    }
  };

  return (
    <Theme theme="g100">
      <Header aria-label="Certus Terminal">
        <HeaderName href="/dashboard" prefix="Certus">
          Terminal
        </HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Sign Out" onClick={() => signOut().then(() => navigate('/'))}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div className="shell-content" style={{ paddingTop: '4rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
          <Button
            kind="ghost"
            size="sm"
            renderIcon={ArrowLeft}
            onClick={() => navigate(-1)}
          >
            Back
          </Button>
          <h2>Version Diffs {caseId ? `- Case ${caseId.slice(0, 12)}...` : ''}</h2>
        </div>

        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            lowContrast
            onCloseButtonClick={() => setError(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {loading ? (
          <Loading description="Loading diffs..." withOverlay={false} />
        ) : (
          <Tabs>
            <TabList aria-label="Diff types">
              <Tab>Form Submission Diffs ({formDiffs.length})</Tab>
              <Tab>Annex Version Diffs ({annexDiffs.length})</Tab>
            </TabList>
            <TabPanels>
              {/* Form Diffs Tab */}
              <TabPanel>
                {formDiffs.length === 0 ? (
                  <p style={{ color: '#c6c6c6', marginTop: '1rem' }}>No form submission diffs found.</p>
                ) : (
                  <DataTable rows={formDiffs.map((d) => ({ ...d, id: d.id }))} headers={formHeaders}>
                    {({ rows, headers, getHeaderProps, getRowProps }) => (
                      <Table>
                        <TableHead>
                          <TableRow>
                            {headers.map((h) => (
                              <TableHeader key={h.key} {...getHeaderProps({ header: h })}>
                                {h.header}
                              </TableHeader>
                            ))}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {rows.map((row) => {
                            const diff = formDiffs.find((d) => d.id === row.id)!;
                            return (
                              <TableRow key={row.id} {...getRowProps({ row })}>
                                <TableCell>{diff.id.slice(0, 16)}...</TableCell>
                                <TableCell>{diff.total_changes}</TableCell>
                                <TableCell>
                                  {diff.material_changes > 0 ? (
                                    <Tag type="red" size="sm">{diff.material_changes}</Tag>
                                  ) : (
                                    <Tag type="gray" size="sm">0</Tag>
                                  )}
                                </TableCell>
                                <TableCell>
                                  <Tag type={riskTagType[diff.ai_risk_assessment] || 'teal'} size="sm">
                                    {diff.ai_risk_assessment || 'unknown'}
                                  </Tag>
                                </TableCell>
                                <TableCell>
                                  {diff.reviewed ? (
                                    <Tag type="green" size="sm">Reviewed</Tag>
                                  ) : (
                                    <Tag type="blue" size="sm">Pending</Tag>
                                  )}
                                </TableCell>
                                <TableCell>{formatDate(diff.created_at)}</TableCell>
                                <TableCell>
                                  <Button
                                    kind="ghost"
                                    size="sm"
                                    renderIcon={View}
                                    onClick={() => openDetail(diff.id, 'form')}
                                  >
                                    View
                                  </Button>
                                  {!diff.reviewed && (
                                    <Button
                                      kind="ghost"
                                      size="sm"
                                      renderIcon={Checkmark}
                                      onClick={() => openReview(diff.id, 'form')}
                                    >
                                      Review
                                    </Button>
                                  )}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    )}
                  </DataTable>
                )}
              </TabPanel>

              {/* Annex Diffs Tab */}
              <TabPanel>
                {annexDiffs.length === 0 ? (
                  <p style={{ color: '#c6c6c6', marginTop: '1rem' }}>No annex version diffs found.</p>
                ) : (
                  <DataTable rows={annexDiffs.map((d) => ({ ...d, id: d.id }))} headers={annexHeaders}>
                    {({ rows, headers, getHeaderProps, getRowProps }) => (
                      <Table>
                        <TableHead>
                          <TableRow>
                            {headers.map((h) => (
                              <TableHeader key={h.key} {...getHeaderProps({ header: h })}>
                                {h.header}
                              </TableHeader>
                            ))}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {rows.map((row) => {
                            const diff = annexDiffs.find((d) => d.id === row.id)!;
                            return (
                              <TableRow key={row.id} {...getRowProps({ row })}>
                                <TableCell>{diff.annex_name || 'Unknown'}</TableCell>
                                <TableCell>v{diff.old_version_number} → v{diff.new_version_number}</TableCell>
                                <TableCell>
                                  {diff.material_changes_detected ? (
                                    <Tag type="red" size="sm"><Warning size={12} /> Yes</Tag>
                                  ) : (
                                    <Tag type="gray" size="sm">No</Tag>
                                  )}
                                </TableCell>
                                <TableCell>
                                  <Tag type={riskTagType[diff.ai_risk_assessment || 'unknown'] || 'teal'} size="sm">
                                    {diff.ai_risk_assessment || 'unknown'}
                                  </Tag>
                                </TableCell>
                                <TableCell>
                                  {diff.auto_notice_generated ? (
                                    <Tag type="magenta" size="sm">Generated</Tag>
                                  ) : (
                                    <Tag type="gray" size="sm">No</Tag>
                                  )}
                                </TableCell>
                                <TableCell>
                                  {diff.reviewed ? (
                                    <Tag type="green" size="sm">Reviewed</Tag>
                                  ) : (
                                    <Tag type="blue" size="sm">Pending</Tag>
                                  )}
                                </TableCell>
                                <TableCell>{formatDate(diff.created_at)}</TableCell>
                                <TableCell>
                                  <Button
                                    kind="ghost"
                                    size="sm"
                                    renderIcon={View}
                                    onClick={() => openDetail(diff.id, 'annex')}
                                  >
                                    View
                                  </Button>
                                  {!diff.reviewed && (
                                    <Button
                                      kind="ghost"
                                      size="sm"
                                      renderIcon={Checkmark}
                                      onClick={() => openReview(diff.id, 'annex')}
                                    >
                                      Review
                                    </Button>
                                  )}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    )}
                  </DataTable>
                )}
              </TabPanel>
            </TabPanels>
          </Tabs>
        )}

        {/* Detail Modal */}
        <Modal
          open={detailOpen}
          onRequestClose={() => setDetailOpen(false)}
          modalHeading="Diff Detail"
          size="lg"
          passiveModal
        >
          {detailLoading ? (
            <Loading description="Loading detail..." withOverlay={false} />
          ) : detail ? (
            <div>
              <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                <Tag type={riskTagType[detail.ai_risk_assessment] || 'teal'}>
                  Risk: {detail.ai_risk_assessment}
                </Tag>
                <Tag type={detail.reviewed ? 'green' : 'blue'}>
                  {detail.reviewed ? 'Reviewed' : 'Pending Review'}
                </Tag>
                {detail.ai_confidence > 0 && (
                  <Tag type="cool-gray">Confidence: {(detail.ai_confidence * 100).toFixed(0)}%</Tag>
                )}
              </div>

              {/* AI Analysis */}
              <h4 style={{ marginBottom: '0.5rem' }}>AI Analysis</h4>
              <p style={{ color: '#c6c6c6', marginBottom: '1rem', whiteSpace: 'pre-wrap' }}>
                {detail.ai_analysis || 'No analysis available'}
              </p>

              {/* Form diff: side-by-side field comparison */}
              {detail.type === 'form' && detail.changed_fields && (
                <>
                  <h4 style={{ marginBottom: '0.5rem' }}>Changed Fields ({detail.total_changes})</h4>
                  <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ borderBottom: '1px solid #525252' }}>
                          <th style={{ padding: '0.5rem', textAlign: 'left', color: '#c6c6c6' }}>Field</th>
                          <th style={{ padding: '0.5rem', textAlign: 'left', color: '#c6c6c6' }}>Previous</th>
                          <th style={{ padding: '0.5rem', textAlign: 'left', color: '#c6c6c6' }}>Current</th>
                          <th style={{ padding: '0.5rem', textAlign: 'left', color: '#c6c6c6' }}>Severity</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.changed_fields.map((f, i) => {
                          const isConfirmReversal = f.field_type === 'confirmation' && f.old_value === 'true' && f.new_value === 'false';
                          const bgColor = isConfirmReversal
                            ? 'rgba(218, 30, 40, 0.25)'
                            : f.is_material
                              ? 'rgba(218, 30, 40, 0.12)'
                              : 'rgba(244, 244, 0, 0.06)';
                          return (
                            <tr key={i} style={{ background: bgColor, borderBottom: '1px solid #393939' }}>
                              <td style={{ padding: '0.5rem', color: '#f4f4f4', fontWeight: f.is_material ? 600 : 400 }}>
                                {isConfirmReversal && <Warning size={14} style={{ color: '#da1e28', marginRight: '4px' }} />}
                                {f.field_key}
                                {f.is_material && <Tag type="red" size="sm" style={{ marginLeft: '4px' }}>material</Tag>}
                              </td>
                              <td style={{ padding: '0.5rem', color: '#a8a8a8' }}>{f.old_value || '(empty)'}</td>
                              <td style={{ padding: '0.5rem', color: '#f4f4f4' }}>{f.new_value || '(empty)'}</td>
                              <td style={{ padding: '0.5rem' }}>
                                <Tag type={riskTagType[f.change_severity] || 'gray'} size="sm">
                                  {f.change_severity}
                                </Tag>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {/* Annex diff: summary + numerical changes */}
              {detail.type === 'annex' && (
                <>
                  <h4 style={{ marginBottom: '0.5rem' }}>Changes Summary</h4>
                  <p style={{ color: '#c6c6c6', marginBottom: '1rem' }}>
                    {detail.changes_summary || 'No summary'}
                  </p>

                  {detail.numerical_changes && detail.numerical_changes.length > 0 && (
                    <>
                      <h4 style={{ marginBottom: '0.5rem' }}>Numerical Changes</h4>
                      <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                          <thead>
                            <tr style={{ borderBottom: '1px solid #525252' }}>
                              <th style={{ padding: '0.5rem', textAlign: 'left', color: '#c6c6c6' }}>Field</th>
                              <th style={{ padding: '0.5rem', textAlign: 'left', color: '#c6c6c6' }}>Old</th>
                              <th style={{ padding: '0.5rem', textAlign: 'left', color: '#c6c6c6' }}>New</th>
                              <th style={{ padding: '0.5rem', textAlign: 'left', color: '#c6c6c6' }}>Direction</th>
                              <th style={{ padding: '0.5rem', textAlign: 'left', color: '#c6c6c6' }}>Significance</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detail.numerical_changes.map((nc, i) => (
                              <tr key={i} style={{ borderBottom: '1px solid #393939', background: nc.significance === 'critical' || nc.significance === 'high' ? 'rgba(218, 30, 40, 0.12)' : 'transparent' }}>
                                <td style={{ padding: '0.5rem', color: '#f4f4f4' }}>{String(nc.field || '')}</td>
                                <td style={{ padding: '0.5rem', color: '#a8a8a8' }}>{String(nc.old_value || '')}</td>
                                <td style={{ padding: '0.5rem', color: '#f4f4f4' }}>{String(nc.new_value || '')}</td>
                                <td style={{ padding: '0.5rem' }}>
                                  <Tag type={nc.direction === 'decrease' ? 'red' : nc.direction === 'increase' ? 'green' : 'gray'} size="sm">
                                    {String(nc.direction || 'change')}
                                  </Tag>
                                </td>
                                <td style={{ padding: '0.5rem' }}>
                                  <Tag type={riskTagType[String(nc.significance || 'low')] || 'gray'} size="sm">
                                    {String(nc.significance || 'low')}
                                  </Tag>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}

                  {detail.material_change_details && detail.material_change_details.length > 0 && (
                    <>
                      <h4 style={{ marginTop: '1rem', marginBottom: '0.5rem' }}>Material Change Details</h4>
                      <ul style={{ color: '#c6c6c6', paddingLeft: '1.5rem' }}>
                        {detail.material_change_details.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </>
              )}

              {detail.reviewed_by && (
                <div style={{ marginTop: '1rem', color: '#a8a8a8', fontSize: '0.875rem' }}>
                  Reviewed by {detail.reviewed_by} at {detail.reviewed_at ? formatDate(detail.reviewed_at) : 'unknown'}
                  {detail.review_notes && <p>Notes: {detail.review_notes}</p>}
                </div>
              )}
            </div>
          ) : (
            <p style={{ color: '#c6c6c6' }}>Failed to load diff detail.</p>
          )}
        </Modal>

        {/* Review Modal */}
        <Modal
          open={reviewOpen}
          onRequestClose={() => setReviewOpen(false)}
          modalHeading="Mark as Reviewed"
          primaryButtonText={reviewSubmitting ? 'Submitting...' : 'Mark Reviewed'}
          secondaryButtonText="Cancel"
          onRequestSubmit={submitReview}
          primaryButtonDisabled={reviewSubmitting}
        >
          <p style={{ marginBottom: '1rem', color: '#c6c6c6' }}>
            Mark this {reviewType} diff as reviewed. Add optional notes below.
          </p>
          <TextArea
            id="review-notes"
            labelText="Review Notes (optional)"
            placeholder="Add review notes..."
            value={reviewNotes}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setReviewNotes(e.target.value)}
          />
        </Modal>
      </div>
    </Theme>
  );
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' });
  } catch {
    return iso;
  }
}
