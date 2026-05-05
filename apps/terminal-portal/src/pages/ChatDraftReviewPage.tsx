import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Breadcrumb,
  BreadcrumbItem,
  Tag,
  Button,
  Modal,
  TextArea,
  InlineNotification,
  Loading,
  Tile,
  Dropdown,
} from '@carbon/react';
import { Logout, ArrowLeft, Close, Edit, View } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { chatDraftSDK } from '../lib/sdk';
import type { ChatDraft } from '../sdk/index';

function formatTimestamp(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function confidenceTagType(score: number | null): 'green' | 'warm-gray' | 'red' | 'gray' {
  if (score === null) return 'gray';
  if (score > 80) return 'green';
  if (score > 50) return 'warm-gray';
  return 'red';
}

export default function ChatDraftReviewPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [drafts, setDrafts] = useState<ChatDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string; subtitle: string } | null>(null);

  // Review modal state
  const [reviewDraft, setReviewDraft] = useState<ChatDraft | null>(null);
  const [reviewMode, setReviewMode] = useState<'view' | 'modify' | 'dismiss'>('view');
  const [modifiedText, setModifiedText] = useState('');
  const [dismissReason, setDismissReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  // Dismiss reasons (dropdown, no free text)
  const dismissReasons = [
    { id: 'irrelevant', text: 'Question is irrelevant to the case' },
    { id: 'duplicate', text: 'Duplicate question already addressed' },
    { id: 'outside_scope', text: 'Outside scope of Q&A channel' },
    { id: 'insufficient_context', text: 'Insufficient context to respond' },
    { id: 'escalated', text: 'Escalated to legal counsel' },
  ];

  useEffect(() => {
    loadDrafts();
  }, []);

  async function loadDrafts() {
    setLoading(true);
    setError('');
    try {
      const result = await chatDraftSDK.listPendingDrafts();
      setDrafts(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load pending drafts');
    } finally {
      setLoading(false);
    }
  }

  function openReview(draft: ChatDraft) {
    setReviewDraft(draft);
    setReviewMode('view');
    setModifiedText(draft.kimiDraft);
    setDismissReason('');
  }

  function closeReview() {
    setReviewDraft(null);
    setReviewMode('view');
    setModifiedText('');
    setDismissReason('');
    setActionLoading(false);
  }

  async function handleApprove() {
    if (!reviewDraft) return;
    setActionLoading(true);
    try {
      await chatDraftSDK.approveDraft(reviewDraft.id);
      setDrafts((prev) => prev.filter((d) => d.id !== reviewDraft.id));
      closeReview();
      showToast('success', 'Draft Approved', 'The response has been published to the director.');
    } catch (err) {
      showToast('error', 'Approval Failed', err instanceof Error ? err.message : 'Unknown error');
      setActionLoading(false);
    }
  }

  async function handleModifyApprove() {
    if (!reviewDraft || !modifiedText.trim()) return;
    setActionLoading(true);
    try {
      await chatDraftSDK.approveDraft(reviewDraft.id, modifiedText.trim());
      setDrafts((prev) => prev.filter((d) => d.id !== reviewDraft.id));
      closeReview();
      showToast('success', 'Draft Modified & Approved', 'The modified response has been published.');
    } catch (err) {
      showToast('error', 'Action Failed', err instanceof Error ? err.message : 'Unknown error');
      setActionLoading(false);
    }
  }

  async function handleDismiss() {
    if (!reviewDraft || !dismissReason) return;
    setActionLoading(true);
    try {
      await chatDraftSDK.dismissDraft(reviewDraft.id, dismissReason);
      setDrafts((prev) => prev.filter((d) => d.id !== reviewDraft.id));
      closeReview();
      showToast('success', 'Draft Dismissed', 'The draft has been dismissed.');
    } catch (err) {
      showToast('error', 'Dismiss Failed', err instanceof Error ? err.message : 'Unknown error');
      setActionLoading(false);
    }
  }

  function showToast(kind: 'success' | 'error', title: string, subtitle: string) {
    setToast({ kind, title, subtitle });
    setTimeout(() => setToast(null), 5000);
  }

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

      <div className="shell-content" style={{ paddingTop: '4rem' }}>
        {toast && (
          <InlineNotification
            kind={toast.kind}
            title={toast.title}
            subtitle={toast.subtitle}
            lowContrast
            onCloseButtonClick={() => setToast(null)}
            style={{ position: 'fixed', top: '1rem', right: '1rem', zIndex: 9999, maxWidth: '400px' }}
          />
        )}

        {/* Breadcrumb */}
        <Breadcrumb noTrailingSlash style={{ marginBottom: '1rem' }}>
          <BreadcrumbItem href="/dashboard" onClick={(e: React.MouseEvent) => { e.preventDefault(); navigate('/dashboard'); }}>
            Terminal
          </BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Chat Drafts</BreadcrumbItem>
        </Breadcrumb>

        {/* Page Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
          <Button
            kind="ghost"
            size="sm"
            hasIconOnly
            renderIcon={ArrowLeft}
            iconDescription="Back to Dashboard"
            onClick={() => navigate('/dashboard')}
          />
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 600, margin: 0 }}>Chat Draft Review</h2>
            <p style={{ fontSize: '0.875rem', color: '#525252', margin: '0.25rem 0 0 0' }}>
              {loading ? 'Loading...' : `${drafts.length} draft${drafts.length !== 1 ? 's' : ''} pending review`}
            </p>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}>
            <Loading withOverlay={false} description="Loading drafts..." />
          </div>
        ) : error ? (
          <InlineNotification
            kind="error"
            lowContrast
            hideCloseButton
            title="Error"
            subtitle={error}
          />
        ) : drafts.length === 0 ? (
          <Tile style={{ textAlign: 'center', padding: '3rem' }}>
            <p style={{ fontSize: '1rem', color: '#525252' }}>
              All clear — no pending chat drafts.
            </p>
          </Tile>
        ) : (
          <div className="chat-draft-list">
            {drafts.map((draft) => (
              <Tile key={draft.id} className="chat-draft-card" style={{ marginBottom: '0.75rem', padding: '1rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: '200px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <span style={{ fontWeight: 600, fontSize: '0.9375rem' }}>
                        {draft.companyName}
                      </span>
                      {draft.directorName && (
                        <span style={{ fontSize: '0.8125rem', color: '#525252' }}>
                          — {draft.directorName}
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                      {draft.category && (
                        <Tag size="sm" type="blue">{draft.category}</Tag>
                      )}
                      {draft.subCategory && (
                        <Tag size="sm" type="teal">{draft.subCategory}</Tag>
                      )}
                      {draft.hasTemplate && (
                        <Tag size="sm" type="purple">Template Used</Tag>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '1rem', fontSize: '0.8125rem', color: '#525252' }}>
                      <span>Case: {draft.caseId.substring(0, 8)}...</span>
                      <span>{formatTimestamp(draft.createdAt)}</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <Tag size="sm" type={confidenceTagType(draft.kimiConfidence)}>
                      {draft.kimiConfidence !== null ? `${draft.kimiConfidence}%` : 'N/A'}
                    </Tag>

                    <Button
                      kind="primary"
                      size="sm"
                      renderIcon={View}
                      onClick={() => openReview(draft)}
                    >
                      Review
                    </Button>
                    <Button
                      kind="ghost"
                      size="sm"
                      renderIcon={Close}
                      onClick={() => {
                        setReviewDraft(draft);
                        setReviewMode('dismiss');
                        setDismissReason('');
                      }}
                    >
                      Dismiss
                    </Button>
                  </div>
                </div>
              </Tile>
            ))}
          </div>
        )}

        {/* Review Modal */}
        <Modal
          open={reviewDraft !== null && reviewMode !== 'dismiss'}
          modalHeading="Review Chat Draft"
          primaryButtonText={reviewMode === 'modify' ? 'Approve Modified Response' : 'Approve as-is'}
          secondaryButtonText="Cancel"
          onRequestSubmit={reviewMode === 'modify' ? handleModifyApprove : handleApprove}
          onRequestClose={closeReview}
          primaryButtonDisabled={actionLoading || (reviewMode === 'modify' && !modifiedText.trim())}
          size="lg"
        >
          {reviewDraft && (
            <div>
              {/* Warning */}
              <InlineNotification
                kind="warning"
                lowContrast
                hideCloseButton
                title=""
                subtitle="Approving will publish this response to the director. This action is timestamped and immutable."
                style={{ marginBottom: '1rem', maxWidth: 'none' }}
              />

              {/* Two column layout */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                {/* LEFT: Director's question */}
                <div>
                  <h4 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.75rem', color: '#161616' }}>
                    Director's Question
                  </h4>
                  <div style={{ display: 'flex', gap: '0.25rem', marginBottom: '0.5rem' }}>
                    {reviewDraft.category && (
                      <Tag size="sm" type="blue">{reviewDraft.category}</Tag>
                    )}
                    {reviewDraft.subCategory && (
                      <Tag size="sm" type="teal">{reviewDraft.subCategory}</Tag>
                    )}
                  </div>
                  <div style={{ padding: '0.75rem', background: '#f4f4f4', borderRadius: '4px', fontSize: '0.875rem', lineHeight: 1.5 }}>
                    {reviewDraft.question || `${reviewDraft.category} — ${reviewDraft.subCategory}`}
                  </div>
                  <div style={{ marginTop: '0.75rem', fontSize: '0.8125rem', color: '#525252' }}>
                    <div>Company: {reviewDraft.companyName}</div>
                    <div>Director: {reviewDraft.directorName}</div>
                    <div>Jurisdiction: {reviewDraft.jurisdiction}</div>
                    {reviewDraft.questionAt && <div>Submitted: {formatTimestamp(reviewDraft.questionAt)}</div>}
                  </div>
                </div>

                {/* RIGHT: Kimi's draft */}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                    <h4 style={{ fontSize: '0.875rem', fontWeight: 600, margin: 0, color: '#161616' }}>
                      Draft Response
                    </h4>
                    <Tag size="sm" type={confidenceTagType(reviewDraft.kimiConfidence)}>
                      Confidence: {reviewDraft.kimiConfidence !== null ? `${reviewDraft.kimiConfidence}%` : 'N/A'}
                    </Tag>
                  </div>

                  {reviewDraft.hasTemplate && (
                    <div style={{ display: 'flex', gap: '0.25rem', marginBottom: '0.5rem' }}>
                      <Tag size="sm" type="purple">Template Used</Tag>
                      {reviewDraft.templateKey && (
                        <Tag size="sm" type="gray">{reviewDraft.templateKey}</Tag>
                      )}
                      <Tag size="sm" type="cyan">AI improved</Tag>
                    </div>
                  )}

                  {reviewMode === 'modify' ? (
                    <TextArea
                      id="modified-text"
                      labelText="Edit response"
                      value={modifiedText}
                      onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setModifiedText(e.target.value)}
                      rows={8}
                      style={{ marginBottom: '0.75rem' }}
                    />
                  ) : (
                    <div style={{ padding: '0.75rem', background: '#f4f4f4', borderRadius: '4px', fontSize: '0.875rem', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                      {reviewDraft.kimiDraft}
                    </div>
                  )}

                  {/* Legal disclaimer preview */}
                  <div style={{ marginTop: '0.75rem', padding: '0.5rem', background: '#e0e0e0', borderRadius: '4px', fontSize: '0.75rem', color: '#525252', fontStyle: 'italic' }}>
                    Legal disclaimer: This response is provided for informational purposes only and does not constitute legal advice. All information is subject to the terms of the applicable agreements.
                  </div>
                </div>
              </div>

              {/* Action buttons at bottom */}
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.5rem', justifyContent: 'flex-end' }}>
                {reviewMode === 'view' && (
                  <Button
                    kind="tertiary"
                    size="sm"
                    renderIcon={Edit}
                    onClick={() => setReviewMode('modify')}
                  >
                    Modify &amp; Approve
                  </Button>
                )}
                {reviewMode === 'modify' && (
                  <Button
                    kind="ghost"
                    size="sm"
                    onClick={() => setReviewMode('view')}
                  >
                    Cancel Edit
                  </Button>
                )}
                <Button
                  kind="danger--ghost"
                  size="sm"
                  renderIcon={Close}
                  onClick={() => {
                    setReviewMode('dismiss');
                  }}
                >
                  Dismiss
                </Button>
              </div>
            </div>
          )}
        </Modal>

        {/* Dismiss Modal */}
        <Modal
          open={reviewDraft !== null && reviewMode === 'dismiss'}
          modalHeading="Dismiss Draft"
          primaryButtonText="Dismiss Draft"
          secondaryButtonText="Cancel"
          danger
          onRequestSubmit={handleDismiss}
          onRequestClose={closeReview}
          primaryButtonDisabled={actionLoading || !dismissReason}
          size="sm"
        >
          {reviewDraft && (
            <div>
              <p style={{ fontSize: '0.875rem', marginBottom: '1rem' }}>
                Dismiss the draft response for <strong>{reviewDraft.companyName}</strong>?
                The director will not receive a response for this question.
              </p>
              <Dropdown
                id="dismiss-reason"
                titleText="Reason for dismissal"
                label="Select a reason"
                items={dismissReasons}
                itemToString={(item: { id: string; text: string } | null) => item?.text ?? ''}
                onChange={({ selectedItem }: { selectedItem: { id: string; text: string } | null }) => {
                  setDismissReason(selectedItem?.text ?? '');
                }}
              />
            </div>
          )}
        </Modal>
      </div>
    </Theme>
  );
}
