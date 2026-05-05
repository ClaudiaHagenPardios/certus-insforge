import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Breadcrumb,
  BreadcrumbItem,
  Tile,
  Button,
  TextInput,
  Tag,
  InlineLoading,
  InlineNotification,
  ToastNotification,
  Modal,
  CodeSnippet,
} from '@carbon/react';
import { Logout } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { mfaSDK } from '../lib/sdk';

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function MFAManagementPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user: currentUser, signOut } = useAuth();

  const [mfaStatus, setMfaStatus] = useState<{ enrolled: boolean; required: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; subtitle: string; kind: 'success' | 'error' } | null>(null);

  // Setup flow
  const [setupData, setSetupData] = useState<{ secret: string; qrUrl: string; backupCodes: string[] } | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [showBackupCodes, setShowBackupCodes] = useState(false);

  // Disable flow
  const [showDisableModal, setShowDisableModal] = useState(false);
  const [disableReason, setDisableReason] = useState('');
  const [disabling, setDisabling] = useState(false);

  const isAdmin = currentUser ? new Set(['dev', 'platform_admin', 'org_admin']).has(currentUser.role) : false;
  const isOwnProfile = currentUser?.id === id;

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    mfaSDK.getMFAStatus(id)
      .then(setMfaStatus)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load MFA status'))
      .finally(() => setLoading(false));
  }, [id]);

  if (!currentUser) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const handleSetup = async () => {
    setError(null);
    try {
      const data = await mfaSDK.setupMFA();
      setSetupData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initiate MFA setup');
    }
  };

  const handleVerify = async () => {
    if (!verifyCode || verifyCode.length !== 6) return;
    setVerifying(true);
    setError(null);
    try {
      await mfaSDK.verifyMFA(verifyCode);
      setToast({ title: 'MFA Enrolled', subtitle: 'Multi-factor authentication is now active.', kind: 'success' });
      setMfaStatus({ enrolled: true, required: mfaStatus?.required ?? false });
      setSetupData(null);
      setVerifyCode('');
      setTimeout(() => setToast(null), 5000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setVerifying(false);
    }
  };

  const handleDisable = async () => {
    if (!id || disableReason.trim().length < 5) return;
    setDisabling(true);
    try {
      const result = await mfaSDK.disableMFA(id, disableReason.trim());
      if (result.approvalRequired) {
        setToast({
          title: 'Approval Required',
          subtitle: result.message || 'MFA disable request submitted for approval.',
          kind: 'success',
        });
      } else {
        setToast({ title: 'MFA Disabled', subtitle: 'Multi-factor authentication has been disabled.', kind: 'success' });
        setMfaStatus({ enrolled: false, required: mfaStatus?.required ?? false });
      }
      setShowDisableModal(false);
      setDisableReason('');
      setTimeout(() => setToast(null), 5000);
    } catch (err) {
      setToast({
        title: 'Error',
        subtitle: err instanceof Error ? err.message : 'Failed to disable MFA',
        kind: 'error',
      });
      setTimeout(() => setToast(null), 5000);
    } finally {
      setDisabling(false);
    }
  };

  return (
    <Theme theme="white">
      <Header aria-label="Certus Terminal">
        <HeaderName href="/dashboard" prefix="Certus">
          Terminal
        </HeaderName>
        <HeaderGlobalBar>
          <span className="shell-header-user">
            <Tag size="sm" type="gray">{currentUser.role}</Tag>
            {currentUser.email}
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
          <BreadcrumbItem>
            <Link to={`/users/${id}`}>User</Link>
          </BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>MFA</BreadcrumbItem>
        </Breadcrumb>

        <h2>Multi-Factor Authentication</h2>

        {loading && <InlineLoading description="Loading MFA status..." />}
        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            lowContrast
            style={{ marginTop: '1rem', marginBottom: '1rem' }}
          />
        )}

        {!loading && mfaStatus && (
          <>
            <Tile style={{ marginTop: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
                <h4>Status</h4>
                <Tag size="sm" type={mfaStatus.enrolled ? 'green' : 'gray'}>
                  {mfaStatus.enrolled ? 'Enrolled' : 'Not Enrolled'}
                </Tag>
                {mfaStatus.required && <Tag size="sm" type="red">Required</Tag>}
              </div>

              {/* Not enrolled: show setup */}
              {!mfaStatus.enrolled && !setupData && isOwnProfile && (
                <Button kind="primary" onClick={handleSetup}>
                  Set Up MFA
                </Button>
              )}

              {/* Enrolled: show disable (admin only) */}
              {mfaStatus.enrolled && isAdmin && (
                <Button kind="danger" onClick={() => setShowDisableModal(true)}>
                  Disable MFA
                </Button>
              )}
            </Tile>

            {/* Setup flow */}
            {setupData && (
              <Tile style={{ marginTop: '1rem' }}>
                <h4 style={{ marginBottom: '1rem' }}>Set Up Authenticator App</h4>

                <div style={{ marginBottom: '1rem' }}>
                  <p style={{ marginBottom: '0.5rem' }}>
                    Scan this QR code with your authenticator app (Google Authenticator, Authy, etc.):
                  </p>
                  <div style={{
                    background: '#fff',
                    padding: '1rem',
                    border: '1px solid #e0e0e0',
                    display: 'inline-block',
                    borderRadius: '4px',
                  }}>
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(setupData.qrUrl)}`}
                      alt="MFA QR Code"
                      width={200}
                      height={200}
                    />
                  </div>
                </div>

                <div style={{ marginBottom: '1rem' }}>
                  <p style={{ fontSize: '0.875rem', color: '#525252', marginBottom: '0.25rem' }}>
                    Or enter this secret manually:
                  </p>
                  <CodeSnippet type="single" feedback="Copied">
                    {setupData.secret}
                  </CodeSnippet>
                </div>

                <div style={{ maxWidth: '300px', marginBottom: '1rem' }}>
                  <TextInput
                    id="mfa-verify-code"
                    labelText="Enter 6-digit code from your app"
                    placeholder="000000"
                    value={verifyCode}
                    onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    maxLength={6}
                  />
                </div>

                <Button
                  kind="primary"
                  onClick={handleVerify}
                  disabled={verifyCode.length !== 6 || verifying}
                >
                  {verifying ? 'Verifying...' : 'Verify and Enable'}
                </Button>

                {/* Backup codes */}
                <div style={{ marginTop: '1.5rem' }}>
                  <h5 style={{ marginBottom: '0.5rem' }}>Backup Codes</h5>
                  <p style={{ fontSize: '0.875rem', color: '#525252', marginBottom: '0.5rem' }}>
                    Save these backup codes in a secure location. Each code can only be used once.
                  </p>
                  <Button
                    kind="ghost"
                    size="sm"
                    onClick={() => setShowBackupCodes(!showBackupCodes)}
                  >
                    {showBackupCodes ? 'Hide Codes' : 'Show Codes'}
                  </Button>
                  {showBackupCodes && (
                    <div style={{
                      marginTop: '0.5rem',
                      background: '#f4f4f4',
                      padding: '1rem',
                      borderRadius: '4px',
                      fontFamily: 'monospace',
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '0.25rem',
                    }}>
                      {setupData.backupCodes.map((code, i) => (
                        <div key={i}>{code}</div>
                      ))}
                    </div>
                  )}
                </div>
              </Tile>
            )}
          </>
        )}

        {/* Disable MFA Modal */}
        <Modal
          open={showDisableModal}
          modalHeading="Disable MFA"
          primaryButtonText={disabling ? 'Disabling...' : 'Disable MFA'}
          secondaryButtonText="Cancel"
          onRequestSubmit={handleDisable}
          onRequestClose={() => { setShowDisableModal(false); setDisableReason(''); }}
          danger
          primaryButtonDisabled={disabling || disableReason.trim().length < 5}
        >
          <p style={{ marginBottom: '1rem' }}>
            Disabling MFA reduces account security. For admin-role users, this action requires approval.
          </p>
          <TextInput
            id="disable-reason"
            labelText="Reason (required, min 5 characters)"
            placeholder="e.g., User lost their authenticator device"
            value={disableReason}
            onChange={(e) => setDisableReason(e.target.value)}
          />
        </Modal>

        <div style={{ marginTop: '1.5rem' }}>
          <Link to={`/users/${id}`} style={{ color: '#0f62fe', fontSize: '0.875rem' }}>
            Back to User Detail
          </Link>
        </div>
      </div>
    </Theme>
  );
}
