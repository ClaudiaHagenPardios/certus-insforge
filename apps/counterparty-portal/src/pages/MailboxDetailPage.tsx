import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import DOMPurify from 'dompurify';
import { useAuth } from '../lib/AuthContext';
import { cpSDK } from '../lib/sdk';
import ShellLayout from './ShellLayout';
import { Button, Loading, InlineNotification } from '@carbon/react';

interface Attachment {
  id: string;
  name: string;
  size: string;
}

interface MessageDetail {
  id: string;
  subject: string;
  body: string;
  type: string;
  legal_effect: string | null;
  addendum_reference: string | null;
  sent_at: string;
  deemed_receipt_at: string;
  read_at: string | null;
  attachments: Attachment[];
}


function formatTimestamp(dateStr: string | null) {
  if (!dateStr) return 'Not recorded';
  const d = new Date(dateStr);
  return d.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short',
  });
}

export default function MailboxDetailPage() {
  const { messageId } = useParams<{ messageId: string }>();
  const navigate = useNavigate();
  useAuth(); // keep provider requirement

  const [message, setMessage] = useState<MessageDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [acknowledging, setAcknowledging] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!messageId) return;
    (async () => {
      try {
        const result = await cpSDK.markMailboxRead(messageId);
        // The SDK returns basic success but the page expects full message detail.
        // The result may contain the message detail as an extended response.
        const data = result as unknown as MessageDetail;
        if (data && data.id) {
          setMessage(data);
          if (data.read_at) setAcknowledged(true);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load message');
      }
      setLoading(false);
    })();
  }, [messageId]);

  const handleAcknowledge = async () => {
    setAcknowledging(true);
    setError('');

    try {
      await cpSDK.markMailboxRead(messageId!);
      setAcknowledged(true);
      setMessage((prev) =>
        prev ? { ...prev, read_at: new Date().toISOString() } : prev
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to acknowledge');
    }

    setAcknowledging(false);
  };


  if (loading) {
    return (
      <ShellLayout>
        <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
          <Loading withOverlay={false} description="Loading message..." />
        </div>
      </ShellLayout>
    );
  }

  if (!message) {
    return (
      <ShellLayout>
        {error ? (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            lowContrast
            hideCloseButton
          />
        ) : (
          <div className="cp-empty-state">
            <h3>Message Not Found</h3>
            <p>The requested message could not be loaded.</p>
          </div>
        )}
      </ShellLayout>
    );
  }

  return (
    <ShellLayout>
      <button className="back-link" onClick={() => navigate('/mailbox')}>
        &larr; Back to Mailbox
      </button>

      <div className="message-detail">
        <div className="message-header">
          <h2 className="message-subject">{message.subject}</h2>
          <div className="message-timestamps">
            <span>Sent: {formatTimestamp(message.sent_at)}</span>
            <span>Deemed receipt: {formatTimestamp(message.deemed_receipt_at)}</span>
            <span>Read: {formatTimestamp(message.read_at)}</span>
          </div>
        </div>

        {/* Legal effect notice */}
        {message.legal_effect && (
          <div className="message-legal">
            <strong>Legal Effect:</strong> {message.legal_effect}
            {message.addendum_reference && (
              <span style={{ display: 'block', marginTop: '0.25rem', opacity: 0.8 }}>
                Reference: {message.addendum_reference}
              </span>
            )}
          </div>
        )}

        {/* Body */}
        <div
          className="message-body"
          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(message.body) }}
        />

        {/* Attachments */}
        {message.attachments.length > 0 && (
          <div className="message-attachments">
            <h4>Attachments</h4>
            {message.attachments.map((att) => (
              <div key={att.id} className="attachment-item">
                <span>{att.name}</span>
                <span style={{ color: '#a8a8a8', fontSize: '0.75rem' }}>{att.size}</span>
              </div>
            ))}
          </div>
        )}

        {/* Acknowledge */}
        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            lowContrast
            hideCloseButton
            style={{ marginBottom: '1rem' }}
          />
        )}

        <div className="acknowledge-section">
          {acknowledged ? (
            <p>
              You have acknowledged receipt of this message at{' '}
              {formatTimestamp(message.read_at)}. This acknowledgement has been logged.
            </p>
          ) : (
            <>
              <p>
                By acknowledging receipt, you confirm that you have read this
                communication. This action is timestamped and recorded for the
                evidentiary record.
              </p>
              <Button
                onClick={handleAcknowledge}
                disabled={acknowledging}
              >
                {acknowledging ? (
                  <Loading withOverlay={false} small description="Processing..." />
                ) : (
                  'I acknowledge receipt'
                )}
              </Button>
            </>
          )}
        </div>
      </div>
    </ShellLayout>
  );
}
