import { useState, useEffect } from 'react';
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
  TableToolbar,
  TableToolbarContent,
  TableToolbarSearch,
  TableContainer,
  Button,
  Tag,
  Modal,
  TextInput,
  TextArea,
  Select,
  SelectItem,
  InlineNotification,
  InlineLoading,
  Tabs,
  Tab,
  TabList,
  TabPanels,
  TabPanel,
  StructuredListWrapper,
  StructuredListHead,
  StructuredListRow,
  StructuredListCell,
  StructuredListBody,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  Pen,
  WarningAlt,
  View,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { esignSDK } from '../lib/sdk';
import type { SigningEvent, SigningEventDetail } from '../sdk/index';

const STATUS_KIND: Record<string, 'green' | 'red' | 'blue' | 'gray' | 'warm-gray' | 'cyan' | 'magenta' | 'purple'> = {
  pending: 'warm-gray',
  frozen: 'blue',
  cscml_signed: 'cyan',
  director_signing: 'blue',
  identity_pending: 'warm-gray',
  identity_verified: 'cyan',
  fraud_review: 'magenta',
  signed: 'green',
  contractual_authority_executed: 'purple',
  failed: 'red',
  expired: 'red',
};

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  frozen: 'Document Frozen',
  cscml_signed: 'CSCML Signed',
  director_signing: 'Awaiting Director',
  identity_pending: 'Identity Pending',
  identity_verified: 'Identity Verified',
  fraud_review: 'Fraud Review',
  signed: 'Signed',
  contractual_authority_executed: 'Deemed Executed',
  failed: 'Failed',
  expired: 'Expired',
};

const HEADERS = [
  { key: 'document_type', header: 'Document Type' },
  { key: 'signing_class', header: 'Signing Class' },
  { key: 'status', header: 'Status' },
  { key: 'director_signing_deadline', header: 'Deadline' },
  { key: 'cscml_signed_at', header: 'CSCML Signed' },
  { key: 'director_signed_at', header: 'Director Signed' },
  { key: 'created_at', header: 'Created' },
  { key: 'actions', header: '' },
];

function formatDate(d: string | null): string {
  if (!d) return '-';
  return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function SigningEventsPage() {
  const navigate = useNavigate();
  const { caseId } = useParams<{ caseId: string }>();
  const { signOut } = useAuth();

  const [events, setEvents] = useState<SigningEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string } | null>(null);

  // Detail modal
  const [showDetail, setShowDetail] = useState(false);
  const [detailData, setDetailData] = useState<SigningEventDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // CSCML Sign modal
  const [showCscmlSign, setShowCscmlSign] = useState(false);
  const [cscmlSignId, setCscmlSignId] = useState('');
  const [cscmlSigning, setCscmlSigning] = useState(false);

  // Deemed execution modal
  const [showDeemed, setShowDeemed] = useState(false);
  const [deemedId, setDeemedId] = useState('');
  const [deemedReason, setDeemedReason] = useState('');
  const [deemedExecuting, setDeemedExecuting] = useState(false);

  // Request signing modal
  const [showRequest, setShowRequest] = useState(false);
  const [reqDocType, setReqDocType] = useState('');
  const [reqDocId, setReqDocId] = useState('');
  const [reqStorageKey, setReqStorageKey] = useState('');
  const [reqJurisdiction, setReqJurisdiction] = useState('UK');
  const [requesting, setRequesting] = useState(false);

  const loadEvents = async () => {
    try {
      setLoading(true);
      const filters: Record<string, string> = {};
      if (caseId) filters.caseId = caseId;
      const result = await esignSDK.listSigningEvents(filters);
      setEvents(result.events || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load signing events');
    }
    setLoading(false);
  };

  useEffect(() => { loadEvents(); }, [caseId]);

  const handleViewDetail = async (eventId: string) => {
    setDetailLoading(true);
    setShowDetail(true);
    try {
      const result = await esignSDK.getSigningEvent(eventId);
      setDetailData(result);
    } catch {
      setToast({ kind: 'error', title: 'Failed to load signing event details' });
      setShowDetail(false);
    }
    setDetailLoading(false);
  };

  const handleCscmlSign = async () => {
    setCscmlSigning(true);
    try {
      await esignSDK.cscmlSign(cscmlSignId);
      setToast({ kind: 'success', title: 'CSCML signature recorded successfully' });
      setShowCscmlSign(false);
      loadEvents();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Failed to record CSCML signature' });
    }
    setCscmlSigning(false);
  };

  const handleDeemedExecution = async () => {
    if (!deemedReason.trim()) return;
    setDeemedExecuting(true);
    try {
      await esignSDK.deemedExecution(deemedId, deemedReason);
      setToast({ kind: 'success', title: 'Deemed execution activated successfully' });
      setShowDeemed(false);
      loadEvents();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Failed to activate deemed execution' });
    }
    setDeemedExecuting(false);
  };

  const handleRequestSigning = async () => {
    if (!reqDocType || !reqStorageKey) return;
    setRequesting(true);
    try {
      const result = await esignSDK.requestSigning({
        caseId: caseId || '',
        documentType: reqDocType,
        documentId: reqDocId || undefined,
        documentStorageKey: reqStorageKey,
        jurisdiction: reqJurisdiction,
      });
      setToast({ kind: 'success', title: `Signing request created: ${result.signingEventId}` });
      setShowRequest(false);
      loadEvents();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Failed to create signing request' });
    }
    setRequesting(false);
  };

  const rows = events.map((e) => ({
    id: e.id,
    document_type: e.document_type,
    signing_class: e.signing_class,
    status: e.status,
    director_signing_deadline: e.director_signing_deadline,
    cscml_signed_at: e.cscml_signed_at,
    director_signed_at: e.director_signed_at,
    created_at: e.created_at,
    actions: e,
  }));

  return (
    <Theme theme="white">
      <Header aria-label="Certus Terminal">
        <HeaderName prefix="">
          <span style={{ cursor: 'pointer' }} onClick={() => navigate('/dashboard')}>
            <ArrowLeft size={16} style={{ marginRight: 8 }} />
            Signing Events {caseId ? `— Case ${caseId}` : ''}
          </span>
        </HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Sign out" onClick={async () => { await signOut(); navigate('/'); }}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '64px 32px 32px' }}>
        {toast && (
          <InlineNotification
            kind={toast.kind}
            title={toast.title}
            onClose={() => setToast(null)}
            style={{ marginBottom: 16 }}
          />
        )}

        {error && (
          <InlineNotification kind="error" title={error} style={{ marginBottom: 16 }} />
        )}

        {loading ? (
          <InlineLoading description="Loading signing events..." />
        ) : (
          <DataTable rows={rows} headers={HEADERS}>
            {({ rows: tableRows, headers: tableHeaders, getTableProps, getHeaderProps, getRowProps }) => (
              <TableContainer>
                <TableToolbar>
                  <TableToolbarContent>
                    <TableToolbarSearch onChange={() => {}} />
                    {caseId && (
                      <Button renderIcon={Add} onClick={() => setShowRequest(true)}>
                        Request Signing
                      </Button>
                    )}
                  </TableToolbarContent>
                </TableToolbar>
                <Table {...getTableProps()}>
                  <TableHead>
                    <TableRow>
                      {tableHeaders.map((header) => (
                        <TableHeader {...getHeaderProps({ header })}>
                          {header.header}
                        </TableHeader>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {tableRows.map((row) => {
                      const evt = events.find(e => e.id === row.id);
                      return (
                        <TableRow {...getRowProps({ row })}>
                          {row.cells.map((cell) => (
                            <TableCell key={cell.id}>
                              {cell.info.header === 'status' ? (
                                <Tag type={STATUS_KIND[cell.value as string] || 'gray'} size="sm">
                                  {STATUS_LABEL[cell.value as string] || cell.value}
                                </Tag>
                              ) : cell.info.header === 'signing_class' ? (
                                <Tag type={cell.value === 'BIOMETRIC' ? 'blue' : cell.value === 'SIMPLE' ? 'green' : 'magenta'} size="sm">
                                  {cell.value}
                                </Tag>
                              ) : cell.info.header === 'director_signing_deadline' || cell.info.header === 'cscml_signed_at' || cell.info.header === 'director_signed_at' || cell.info.header === 'created_at' ? (
                                formatDate(cell.value as string | null)
                              ) : cell.info.header === 'actions' && evt ? (
                                <div style={{ display: 'flex', gap: 4 }}>
                                  <Button kind="ghost" size="sm" renderIcon={View} onClick={() => handleViewDetail(evt.id)} hasIconOnly iconDescription="View" />
                                  {evt.status === 'frozen' && (
                                    <Button kind="primary" size="sm" renderIcon={Pen} onClick={() => { setCscmlSignId(evt.id); setShowCscmlSign(true); }}>
                                      CSCML Sign
                                    </Button>
                                  )}
                                  {(evt.status === 'cscml_signed' || evt.status === 'director_signing' || evt.status === 'identity_pending' || evt.status === 'identity_verified') && evt.director_signing_deadline && new Date() > new Date(evt.director_signing_deadline) && (
                                    <Button kind="danger" size="sm" renderIcon={WarningAlt} onClick={() => { setDeemedId(evt.id); setDeemedReason(''); setShowDeemed(true); }}>
                                      Deemed Execution
                                    </Button>
                                  )}
                                </div>
                              ) : (
                                String(cell.value ?? '-')
                              )}
                            </TableCell>
                          ))}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </DataTable>
        )}
      </div>

      {/* CSCML Sign Modal */}
      <Modal
        open={showCscmlSign}
        onRequestClose={() => setShowCscmlSign(false)}
        onRequestSubmit={handleCscmlSign}
        modalHeading="CSCML Countersignature"
        primaryButtonText={cscmlSigning ? 'Signing...' : 'Sign as CSCML'}
        secondaryButtonText="Cancel"
        primaryButtonDisabled={cscmlSigning}
        danger
      >
        <p style={{ marginBottom: 16 }}>
          You are about to record the CSCML countersignature for this document. This action is legally binding and will be logged in the immutable audit trail.
        </p>
        <p>After signing, the document will be sent to the director for their signature.</p>
      </Modal>

      {/* Deemed Execution Modal */}
      <Modal
        open={showDeemed}
        onRequestClose={() => setShowDeemed(false)}
        onRequestSubmit={handleDeemedExecution}
        modalHeading="Deemed Execution — Contractual Authority"
        primaryButtonText={deemedExecuting ? 'Executing...' : 'Activate Deemed Execution'}
        secondaryButtonText="Cancel"
        primaryButtonDisabled={deemedExecuting || !deemedReason.trim()}
        danger
      >
        <p style={{ marginBottom: 16 }}>
          The director has failed to sign within the contractually stipulated timeframe. Activating deemed execution will execute the document under contractual authority provisions.
        </p>
        <TextArea
          id="deemed-reason"
          labelText="Reason for Deemed Execution"
          value={deemedReason}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setDeemedReason(e.target.value)}
          rows={3}
          placeholder="Director failed to execute within 5 business days as per APA clause..."
        />
      </Modal>

      {/* Request Signing Modal */}
      <Modal
        open={showRequest}
        onRequestClose={() => setShowRequest(false)}
        onRequestSubmit={handleRequestSigning}
        modalHeading="Request Document Signing"
        primaryButtonText={requesting ? 'Creating...' : 'Create Signing Request'}
        secondaryButtonText="Cancel"
        primaryButtonDisabled={requesting || !reqDocType || !reqStorageKey}
      >
        <div style={{ display: 'grid', gap: 16, padding: '16px 0' }}>
          <Select
            id="req-doc-type"
            labelText="Document Type"
            value={reqDocType}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setReqDocType(e.target.value)}
          >
            <SelectItem value="" text="Select document type..." />
            <SelectItem value="APA" text="Asset Purchase Agreement" />
            <SelectItem value="DEFAULT_DEBENTURE" text="Default Debenture" />
            <SelectItem value="DIRECTOR_AGREEMENT_PBIS" text="Director Agreement (PBIS)" />
            <SelectItem value="NOVATION_AGREEMENT" text="Novation Agreement" />
            <SelectItem value="OFFICER_CERTIFICATE" text="Officer Certificate" />
            <SelectItem value="BOARD_RESOLUTION" text="Board Resolution" />
            <SelectItem value="TUPE_INFORMATION" text="TUPE Information" />
            <SelectItem value="DLA_WAIVER" text="DLA Waiver" />
          </Select>
          <TextInput
            id="req-doc-id"
            labelText="Document ID (optional)"
            value={reqDocId}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setReqDocId(e.target.value)}
          />
          <TextInput
            id="req-storage-key"
            labelText="Document Storage Key"
            value={reqStorageKey}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setReqStorageKey(e.target.value)}
            placeholder="e.g. documents/apa_draft_v1.html"
          />
          <Select
            id="req-jurisdiction"
            labelText="Jurisdiction"
            value={reqJurisdiction}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setReqJurisdiction(e.target.value)}
          >
            <SelectItem value="UK" text="United Kingdom" />
            <SelectItem value="DE" text="Germany" />
            <SelectItem value="AU" text="Australia" />
            <SelectItem value="CA" text="Canada" />
            <SelectItem value="HK" text="Hong Kong" />
          </Select>
        </div>
      </Modal>

      {/* Detail Modal */}
      <Modal
        open={showDetail}
        onRequestClose={() => { setShowDetail(false); setDetailData(null); }}
        modalHeading="Signing Event Details"
        passiveModal
        size="lg"
      >
        {detailLoading ? (
          <InlineLoading description="Loading details..." />
        ) : detailData ? (
          <Tabs>
            <TabList aria-label="Signing event tabs">
              <Tab>Overview</Tab>
              <Tab>Identity Verification</Tab>
              <Tab>Audit Trail</Tab>
            </TabList>
            <TabPanels>
              <TabPanel>
                <StructuredListWrapper>
                  <StructuredListHead>
                    <StructuredListRow head>
                      <StructuredListCell head>Field</StructuredListCell>
                      <StructuredListCell head>Value</StructuredListCell>
                    </StructuredListRow>
                  </StructuredListHead>
                  <StructuredListBody>
                    {[
                      ['Document Type', detailData.event.document_type],
                      ['Signing Class', detailData.event.signing_class],
                      ['Status', STATUS_LABEL[detailData.event.status] || detailData.event.status],
                      ['Document Hash (Frozen)', detailData.event.document_hash_frozen || '-'],
                      ['CSCML Signed', formatDate(detailData.event.cscml_signed_at)],
                      ['CSCML Signer', detailData.event.cscml_signer_id || '-'],
                      ['Director Deadline', formatDate(detailData.event.director_signing_deadline)],
                      ['Director Signed', formatDate(detailData.event.director_signed_at)],
                      ['Director Reading Time', detailData.event.director_reading_time_seconds ? `${detailData.event.director_reading_time_seconds}s` : '-'],
                      ['Executed At', formatDate(detailData.event.executed_at)],
                      ['Legal Effect', detailData.event.legal_effect || '-'],
                      ['Legal Standard', detailData.event.legal_standard || '-'],
                    ].map(([label, value]) => (
                      <StructuredListRow key={label}>
                        <StructuredListCell style={{ fontWeight: 600 }}>{label}</StructuredListCell>
                        <StructuredListCell style={{ wordBreak: 'break-all' }}>{value}</StructuredListCell>
                      </StructuredListRow>
                    ))}
                  </StructuredListBody>
                </StructuredListWrapper>
              </TabPanel>
              <TabPanel>
                {detailData.identityVerification ? (
                  <StructuredListWrapper>
                    <StructuredListHead>
                      <StructuredListRow head>
                        <StructuredListCell head>Check</StructuredListCell>
                        <StructuredListCell head>Result</StructuredListCell>
                        <StructuredListCell head>Confidence</StructuredListCell>
                      </StructuredListRow>
                    </StructuredListHead>
                    <StructuredListBody>
                      <StructuredListRow>
                        <StructuredListCell>Passport Name</StructuredListCell>
                        <StructuredListCell>{detailData.identityVerification.passport_name || '-'}</StructuredListCell>
                        <StructuredListCell>{detailData.identityVerification.passport_confidence ?? '-'}</StructuredListCell>
                      </StructuredListRow>
                      <StructuredListRow>
                        <StructuredListCell>Passport Genuine</StructuredListCell>
                        <StructuredListCell>
                          <Tag type={detailData.identityVerification.passport_appears_genuine ? 'green' : 'red'} size="sm">
                            {detailData.identityVerification.passport_appears_genuine ? 'Yes' : 'No'}
                          </Tag>
                        </StructuredListCell>
                        <StructuredListCell>{detailData.identityVerification.passport_confidence ?? '-'}</StructuredListCell>
                      </StructuredListRow>
                      <StructuredListRow>
                        <StructuredListCell>Face Match</StructuredListCell>
                        <StructuredListCell>
                          <Tag type={detailData.identityVerification.face_match_result ? 'green' : 'red'} size="sm">
                            {detailData.identityVerification.face_match_result ? 'Match' : 'No Match'}
                          </Tag>
                        </StructuredListCell>
                        <StructuredListCell>{detailData.identityVerification.face_match_confidence ?? '-'}</StructuredListCell>
                      </StructuredListRow>
                      <StructuredListRow>
                        <StructuredListCell>Liveness</StructuredListCell>
                        <StructuredListCell>
                          <Tag type={detailData.identityVerification.liveness_result ? 'green' : 'red'} size="sm">
                            {detailData.identityVerification.liveness_result ? 'Live' : 'Failed'}
                          </Tag>
                        </StructuredListCell>
                        <StructuredListCell>{detailData.identityVerification.liveness_confidence ?? '-'}</StructuredListCell>
                      </StructuredListRow>
                      <StructuredListRow>
                        <StructuredListCell>Overall</StructuredListCell>
                        <StructuredListCell>
                          <Tag type={detailData.identityVerification.approved ? 'green' : 'red'} size="sm">
                            {detailData.identityVerification.approved ? 'Approved' : 'Rejected'}
                          </Tag>
                        </StructuredListCell>
                        <StructuredListCell>{formatDate(detailData.identityVerification.verified_at)}</StructuredListCell>
                      </StructuredListRow>
                    </StructuredListBody>
                  </StructuredListWrapper>
                ) : (
                  <p style={{ padding: 16, color: '#525252' }}>No identity verification performed for this signing event.</p>
                )}
              </TabPanel>
              <TabPanel>
                {detailData.auditTrail.length > 0 ? (
                  <StructuredListWrapper>
                    <StructuredListHead>
                      <StructuredListRow head>
                        <StructuredListCell head>Action</StructuredListCell>
                        <StructuredListCell head>Actor</StructuredListCell>
                        <StructuredListCell head>Legal Effect</StructuredListCell>
                        <StructuredListCell head>Timestamp</StructuredListCell>
                      </StructuredListRow>
                    </StructuredListHead>
                    <StructuredListBody>
                      {detailData.auditTrail.map((a, i) => (
                        <StructuredListRow key={i}>
                          <StructuredListCell>
                            <Tag type="blue" size="sm">{a.action}</Tag>
                          </StructuredListCell>
                          <StructuredListCell>{a.actor_id || '-'} ({a.actor_role || '-'})</StructuredListCell>
                          <StructuredListCell style={{ maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {a.legal_effect || '-'}
                          </StructuredListCell>
                          <StructuredListCell>{formatDate(a.created_at)}</StructuredListCell>
                        </StructuredListRow>
                      ))}
                    </StructuredListBody>
                  </StructuredListWrapper>
                ) : (
                  <p style={{ padding: 16, color: '#525252' }}>No audit events recorded yet.</p>
                )}
              </TabPanel>
            </TabPanels>
          </Tabs>
        ) : null}
      </Modal>
    </Theme>
  );
}
