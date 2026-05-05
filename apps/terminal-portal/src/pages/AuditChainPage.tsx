import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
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
  TableContainer,
  Button,
  Tag,
  Tile,
  Grid,
  Column,
  InlineLoading,
  InlineNotification,
  Modal,
  TextInput,
  CodeSnippet,
} from '@carbon/react';
import {
  Logout,
  Renew,
  Security,
  Checkmark,
  Close,
  Document,
  DataVis_1 as ChainIcon,
  Search,
  Anchor,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { auditChainSDK } from '../lib/sdk';
import type {
  ChainStatus,
  ChainVerification,
  AuditEventWithChainContext,
  ChainVerificationResult,
  ICCReportResult,
} from '../sdk/index';

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function formatTime(iso: string | null | undefined): string {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
  } catch { return String(iso); }
}

function formatDuration(ms: number | null | undefined): string {
  if (!ms && ms !== 0) return '-';
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${(ms / 60000).toFixed(1)}m`;
}

function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined) return '-';
  return n.toLocaleString('en-GB');
}

function truncateHash(hash: string | null | undefined, len = 16): string {
  if (!hash) return '-';
  if (hash.length <= len) return hash;
  return hash.slice(0, len) + '...';
}

const HISTORY_HEADERS = [
  { key: 'completedAt', header: 'Date' },
  { key: 'isValid', header: 'Result' },
  { key: 'eventsChecked', header: 'Events Checked' },
  { key: 'durationMs', header: 'Duration' },
  { key: 'triggeredBy', header: 'Triggered By' },
  { key: 'isAnchor', header: 'Anchor' },
  { key: 'errorMessage', header: 'Error' },
];

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function AuditChainPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  // Status state
  const [status, setStatus] = useState<ChainStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);

  // History state
  const [history, setHistory] = useState<ChainVerification[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(true);

  // Verification action state
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<ChainVerificationResult | null>(null);

  // ICC Report state
  const [generatingReport, setGeneratingReport] = useState(false);
  const [reportResult, setReportResult] = useState<ICCReportResult | null>(null);

  // Event detail modal
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState<AuditEventWithChainContext | null>(null);
  const [searchSequence, setSearchSequence] = useState('');

  const loadStatus = useCallback(async () => {
    setStatusLoading(true);
    setStatusError(null);
    try {
      const s = await auditChainSDK.getStatus();
      setStatus(s);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to load chain status');
    } finally {
      setStatusLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await auditChainSDK.getHistory(50);
      setHistory(res.verifications);
      setHistoryTotal(res.total);
    } catch {
      // History load failure is non-critical
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
    loadHistory();
  }, [loadStatus, loadHistory]);

  if (!user) return null;

  const handleSignOut = async () => { await signOut(); navigate('/'); };

  const handleVerifyNow = async (createAnchor = false) => {
    setVerifying(true);
    setVerifyResult(null);
    try {
      const result = await auditChainSDK.verifyChain({ createAnchor });
      setVerifyResult(result);
      await loadStatus();
      await loadHistory();
    } catch {
      setVerifyResult(null);
    } finally {
      setVerifying(false);
    }
  };

  const handleGenerateReport = async () => {
    setGeneratingReport(true);
    setReportResult(null);
    try {
      const result = await auditChainSDK.generateICCReport();
      setReportResult(result);
      await loadStatus();
      await loadHistory();
    } catch {
      setReportResult(null);
    } finally {
      setGeneratingReport(false);
    }
  };

  const handleSearchEvent = async () => {
    const seq = parseInt(searchSequence, 10);
    if (isNaN(seq)) return;
    setDetailLoading(true);
    setDetailOpen(true);
    setDetailData(null);
    try {
      const result = await auditChainSDK.getEventDetail(undefined, seq);
      setDetailData(result);
    } catch {
      setDetailData(null);
    } finally {
      setDetailLoading(false);
    }
  };

  // Status hero indicator
  const chainValid = status?.isValid;
  const chainStatusColor = chainValid === null ? '#525252' : chainValid ? '#198038' : '#da1e28';
  const chainStatusText = chainValid === null ? 'Not Yet Verified' : chainValid ? 'Chain Valid' : 'Chain Broken';

  const historyRows = history.map((v) => ({
    id: v.id,
    completedAt: v.completedAt,
    isValid: v.isValid,
    eventsChecked: v.eventsChecked,
    durationMs: v.durationMs,
    triggeredBy: v.triggeredBy,
    isAnchor: v.isAnchor,
    errorMessage: v.errorMessage,
  }));

  return (
    <Theme theme="g100">
      <Header aria-label="Certus Terminal">
        <HeaderName prefix="Certus">Terminal</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Sign out" onClick={handleSignOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '3rem 2rem 2rem', maxWidth: 1400, margin: '0 auto' }}>
        <Breadcrumb noTrailingSlash style={{ marginBottom: '1rem' }}>
          <BreadcrumbItem href="/dashboard">Dashboard</BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Audit Chain Verification</BreadcrumbItem>
        </Breadcrumb>

        <h1 style={{ fontSize: '1.75rem', fontWeight: 600, marginBottom: '1.5rem', color: '#f4f4f4' }}>
          Audit Hash Chain Verification
        </h1>
        <p style={{ color: '#c6c6c6', marginBottom: '2rem', maxWidth: 800 }}>
          SHA-256 hash chain integrity verification for ICC London arbitration compliance.
          Each audit event is cryptographically linked to the previous event, forming a tamper-evident chain.
        </p>

        {statusError && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={statusError}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {/* Chain Status Hero */}
        <Grid narrow style={{ marginBottom: '2rem' }}>
          <Column sm={4} md={4} lg={4}>
            <Tile style={{ textAlign: 'center', padding: '2rem 1rem', background: '#262626' }}>
              <div style={{
                width: 80, height: 80, borderRadius: '50%',
                background: chainStatusColor, margin: '0 auto 1rem',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                animation: chainValid === false ? 'pulse 2s infinite' : 'none',
              }}>
                {chainValid === null ? <Security size={36} style={{ fill: '#fff' }} /> :
                  chainValid ? <Checkmark size={36} style={{ fill: '#fff' }} /> :
                    <Close size={36} style={{ fill: '#fff' }} />}
              </div>
              <div style={{ fontSize: '1.25rem', fontWeight: 600, color: chainStatusColor, marginBottom: '0.5rem' }}>
                {chainStatusText}
              </div>
              <div style={{ color: '#c6c6c6', fontSize: '0.875rem' }}>
                {status?.lastVerifiedAt ? `Last verified: ${formatTime(status.lastVerifiedAt)}` : 'No verifications yet'}
              </div>
            </Tile>
          </Column>

          <Column sm={4} md={2} lg={2}>
            <Tile style={{ background: '#262626', padding: '1.5rem 1rem' }}>
              <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Events in Chain</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#f4f4f4' }}>
                {statusLoading ? <InlineLoading /> : formatNumber(status?.totalEvents ?? 0)}
              </div>
            </Tile>
          </Column>

          <Column sm={4} md={2} lg={2}>
            <Tile style={{ background: '#262626', padding: '1.5rem 1rem' }}>
              <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Verifications</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#f4f4f4' }}>
                {statusLoading ? <InlineLoading /> : formatNumber(status?.totalVerifications ?? 0)}
              </div>
            </Tile>
          </Column>

          <Column sm={4} md={2} lg={2}>
            <Tile style={{ background: '#262626', padding: '1.5rem 1rem' }}>
              <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Consecutive Valid</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 600, color: status?.consecutiveValid ? '#198038' : '#f4f4f4' }}>
                {statusLoading ? <InlineLoading /> : formatNumber(status?.consecutiveValid ?? 0)}
              </div>
            </Tile>
          </Column>

          <Column sm={4} md={2} lg={2}>
            <Tile style={{ background: '#262626', padding: '1.5rem 1rem' }}>
              <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Anchor Checkpoints</div>
              <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#f4f4f4' }}>
                {statusLoading ? <InlineLoading /> : formatNumber(status?.anchorsCount ?? 0)}
              </div>
            </Tile>
          </Column>

          <Column sm={4} md={2} lg={2}>
            <Tile style={{ background: '#262626', padding: '1.5rem 1rem' }}>
              <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Chain Age</div>
              <div style={{ fontSize: '0.875rem', color: '#c6c6c6' }}>
                {status?.oldestEvent ? formatTime(status.oldestEvent) : '-'}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#8d8d8d' }}>
                to {status?.newestEvent ? formatTime(status.newestEvent) : '-'}
              </div>
            </Tile>
          </Column>

          <Column sm={4} md={2} lg={2}>
            <Tile style={{ background: '#262626', padding: '1.5rem 1rem' }}>
              <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Last Duration</div>
              <div style={{ fontSize: '1.25rem', fontWeight: 600, color: '#f4f4f4' }}>
                {statusLoading ? <InlineLoading /> : formatDuration(status?.lastVerificationDurationMs)}
              </div>
            </Tile>
          </Column>
        </Grid>

        {/* Verification Actions */}
        <Grid narrow style={{ marginBottom: '2rem' }}>
          <Column sm={4} md={8} lg={16}>
            <Tile style={{ background: '#262626', padding: '1.5rem' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, color: '#f4f4f4', marginBottom: '1rem' }}>
                Verification Actions
              </h3>
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <Button
                  kind="primary"
                  size="md"
                  renderIcon={Renew}
                  onClick={() => handleVerifyNow(false)}
                  disabled={verifying}
                >
                  {verifying ? 'Verifying...' : 'Verify Now'}
                </Button>
                <Button
                  kind="secondary"
                  size="md"
                  renderIcon={Anchor}
                  onClick={() => handleVerifyNow(true)}
                  disabled={verifying}
                >
                  {verifying ? 'Verifying...' : 'Verify + Create Anchor'}
                </Button>
                <Button
                  kind="tertiary"
                  size="md"
                  renderIcon={Document}
                  onClick={handleGenerateReport}
                  disabled={generatingReport}
                >
                  {generatingReport ? 'Generating...' : 'Generate ICC Report'}
                </Button>
              </div>

              {verifying && (
                <div style={{ marginTop: '1rem' }}>
                  <InlineLoading description="Verifying chain integrity..." />
                </div>
              )}

              {verifyResult && (
                <InlineNotification
                  kind={verifyResult.valid ? 'success' : 'error'}
                  title={verifyResult.valid ? 'Chain Verified Successfully' : 'Chain Integrity Broken'}
                  subtitle={`${formatNumber(verifyResult.eventsChecked)} events checked in ${formatDuration(verifyResult.durationMs)}${verifyResult.anchorCreated ? ' | Anchor created' : ''}${verifyResult.firstInvalidSequence ? ` | First invalid at sequence ${verifyResult.firstInvalidSequence}` : ''}`}
                  style={{ marginTop: '1rem' }}
                />
              )}

              {reportResult && (
                <InlineNotification
                  kind={reportResult.valid ? 'success' : 'warning'}
                  title="ICC Report Generated"
                  subtitle={`Report hash: ${truncateHash(reportResult.reportHash, 32)} | ${formatNumber(reportResult.eventsTotal)} events`}
                  style={{ marginTop: '1rem' }}
                  actions={
                    reportResult.reportUrl ? (
                      <Button kind="ghost" size="sm" onClick={() => window.open(reportResult!.reportUrl, '_blank')}>
                        Download Report
                      </Button>
                    ) : undefined
                  }
                />
              )}
            </Tile>
          </Column>
        </Grid>

        {/* Chain Explorer */}
        <Grid narrow style={{ marginBottom: '2rem' }}>
          <Column sm={4} md={8} lg={16}>
            <Tile style={{ background: '#262626', padding: '1.5rem' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, color: '#f4f4f4', marginBottom: '1rem' }}>
                Chain Explorer
              </h3>
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end' }}>
                <TextInput
                  id="search-sequence"
                  labelText="Search by sequence number"
                  placeholder="e.g. 42"
                  value={searchSequence}
                  onChange={(e) => setSearchSequence(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleSearchEvent(); }}
                  style={{ maxWidth: 300 }}
                />
                <Button
                  kind="primary"
                  size="md"
                  renderIcon={Search}
                  onClick={handleSearchEvent}
                  disabled={!searchSequence || detailLoading}
                >
                  Inspect Event
                </Button>
              </div>
            </Tile>
          </Column>
        </Grid>

        {/* Verification History */}
        <Grid narrow>
          <Column sm={4} md={8} lg={16}>
            <DataTable rows={historyRows} headers={HISTORY_HEADERS}>
              {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                <TableContainer
                  title="Verification History"
                  description={`${historyTotal} total verification records`}
                >
                  {historyLoading && <InlineLoading description="Loading history..." />}
                  <Table {...getTableProps()} size="lg">
                    <TableHead>
                      <TableRow>
                        {headers.map((header) => {
                          const hProps = getHeaderProps({ header });
                          return (
                            <TableHeader key={header.key} {...hProps}>
                              {header.header}
                            </TableHeader>
                          );
                        })}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {rows.map((row) => {
                        const rProps = getRowProps({ row });
                        const original = history.find((v) => v.id === row.id);
                        const rowStyle = original && !original.isValid
                          ? { background: 'rgba(218, 30, 40, 0.1)' }
                          : {};

                        return (
                          <TableRow key={row.id} {...rProps} style={rowStyle}>
                            {row.cells.map((cell) => {
                              let content: React.ReactNode = cell.value;

                              if (cell.info.header === 'completedAt') {
                                content = formatTime(cell.value);
                              } else if (cell.info.header === 'isValid') {
                                content = cell.value
                                  ? <Tag type="green" size="sm">Valid</Tag>
                                  : <Tag type="red" size="sm">BROKEN</Tag>;
                              } else if (cell.info.header === 'eventsChecked') {
                                content = formatNumber(cell.value);
                              } else if (cell.info.header === 'durationMs') {
                                content = formatDuration(cell.value);
                              } else if (cell.info.header === 'isAnchor') {
                                content = cell.value
                                  ? <Tag type="blue" size="sm">Anchor</Tag>
                                  : '-';
                              } else if (cell.info.header === 'errorMessage') {
                                content = cell.value
                                  ? <span style={{ color: '#fa4d56', fontSize: '0.875rem' }}>{String(cell.value).slice(0, 80)}</span>
                                  : '-';
                              }

                              return <TableCell key={cell.id}>{content}</TableCell>;
                            })}
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </DataTable>
          </Column>
        </Grid>
      </div>

      {/* Event Detail Modal */}
      <Modal
        open={detailOpen}
        onRequestClose={() => setDetailOpen(false)}
        modalHeading="Audit Event Chain Context"
        passiveModal
        size="lg"
      >
        {detailLoading && <InlineLoading description="Loading event..." />}
        {!detailLoading && !detailData && (
          <p style={{ color: '#c6c6c6' }}>Event not found.</p>
        )}
        {!detailLoading && detailData && (
          <div>
            <h4 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>
              Event #{detailData.event.sequence} - {detailData.event.eventType}
            </h4>

            <Grid narrow>
              <Column sm={4} md={4} lg={8}>
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Event ID</div>
                  <div style={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{detailData.event.id}</div>
                </div>
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Event Type</div>
                  <div>{detailData.event.eventType}</div>
                </div>
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Category</div>
                  <div>{detailData.event.eventCategory}</div>
                </div>
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Severity</div>
                  <Tag type={
                    detailData.event.severity === 'legal' ? 'red' :
                      detailData.event.severity === 'critical' ? 'magenta' :
                        detailData.event.severity === 'high' ? 'red' :
                          detailData.event.severity === 'medium' ? 'blue' : 'gray'
                  } size="sm">{detailData.event.severity}</Tag>
                </div>
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Actor</div>
                  <div>{detailData.event.actorEmail || detailData.event.actorId || detailData.event.actorType}</div>
                </div>
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Created At</div>
                  <div>{formatTime(detailData.event.createdAt)}</div>
                </div>
                <div style={{ marginBottom: '1rem' }}>
                  <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Verified</div>
                  <div>{detailData.event.verified ? 'Yes' : 'No'}</div>
                </div>
              </Column>

              <Column sm={4} md={4} lg={8}>
                <h5 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.5rem' }}>Hash Chain Links</h5>

                <div style={{ marginBottom: '1rem', padding: '1rem', background: '#161616', borderRadius: 4 }}>
                  <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Previous Event Hash</div>
                  <div style={{ fontFamily: 'monospace', fontSize: '0.75rem', wordBreak: 'break-all' }}>
                    {detailData.event.prevHash}
                  </div>
                  <Tag
                    type={detailData.chainContext.prevHashValid ? 'green' : 'red'}
                    size="sm"
                    style={{ marginTop: '0.25rem' }}
                  >
                    {detailData.chainContext.prevHashValid ? 'Link Valid' : 'LINK BROKEN'}
                  </Tag>
                  {detailData.chainContext.isGenesisEvent && (
                    <Tag type="blue" size="sm" style={{ marginTop: '0.25rem', marginLeft: '0.25rem' }}>Genesis</Tag>
                  )}
                </div>

                <div style={{ marginBottom: '1rem', padding: '1rem', background: '#161616', borderRadius: 4 }}>
                  <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginBottom: '0.25rem' }}>This Event Hash</div>
                  <div style={{ fontFamily: 'monospace', fontSize: '0.75rem', wordBreak: 'break-all' }}>
                    {detailData.event.eventHash}
                  </div>
                </div>

                {detailData.chainContext.nextEvent && (
                  <div style={{ marginBottom: '1rem', padding: '1rem', background: '#161616', borderRadius: 4 }}>
                    <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Next Event Prev Hash</div>
                    <div style={{ fontFamily: 'monospace', fontSize: '0.75rem', wordBreak: 'break-all' }}>
                      {detailData.chainContext.nextEvent.prevHash}
                    </div>
                    <Tag
                      type={detailData.chainContext.nextHashValid ? 'green' : 'red'}
                      size="sm"
                      style={{ marginTop: '0.25rem' }}
                    >
                      {detailData.chainContext.nextHashValid ? 'Link Valid' : 'LINK BROKEN'}
                    </Tag>
                  </div>
                )}

                {detailData.chainContext.isLatestEvent && (
                  <Tag type="purple" size="sm">Latest Event in Chain</Tag>
                )}

                {detailData.chainContext.previousEvent && (
                  <div style={{ marginTop: '0.5rem' }}>
                    <Button
                      kind="ghost"
                      size="sm"
                      onClick={() => {
                        setSearchSequence(String(detailData.chainContext.previousEvent!.sequence));
                        handleSearchEvent();
                      }}
                    >
                      View Previous (#{detailData.chainContext.previousEvent.sequence})
                    </Button>
                  </div>
                )}

                {detailData.chainContext.nextEvent && (
                  <div style={{ marginTop: '0.25rem' }}>
                    <Button
                      kind="ghost"
                      size="sm"
                      onClick={() => {
                        setSearchSequence(String(detailData.chainContext.nextEvent!.sequence));
                        handleSearchEvent();
                      }}
                    >
                      View Next (#{detailData.chainContext.nextEvent.sequence})
                    </Button>
                  </div>
                )}
              </Column>
            </Grid>

            {detailData.event.metadata && Object.keys(detailData.event.metadata).length > 0 && (
              <div style={{ marginTop: '1rem' }}>
                <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Metadata</div>
                <CodeSnippet type="multi" feedback="Copied">
                  {JSON.stringify(detailData.event.metadata, null, 2)}
                </CodeSnippet>
              </div>
            )}
          </div>
        )}
      </Modal>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
    </Theme>
  );
}
