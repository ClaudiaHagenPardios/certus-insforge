import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme,
  TextInput,
  PasswordInput,
  Button,
  InlineNotification,
  InlineLoading,
  Stack,
  Link,
} from '@carbon/react';
import { useAuth } from '../lib/AuthContext';
import { authSDK } from '../lib/sdk';

type View = 'login' | 'forgot' | 'verify' | 'success';

export default function LoginPage() {
  const navigate = useNavigate();
  const { user, signIn } = useAuth();

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  // Password reset state
  const [view, setView] = useState<View>('login');
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // If already authenticated, redirect
  if (user) {
    navigate('/dashboard', { replace: true });
    return null;
  }

  const handleSubmit = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    setError('');
    setInfo('');

    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }

    setLoading(true);
    const result = await signIn(email.trim(), password);
    setLoading(false);

    if (result.mfaRequired) {
      setInfo('Multi-factor authentication is required. Please contact your administrator.');
      return;
    }

    if (result.error) {
      setError(result.error);
      return;
    }

    navigate('/dashboard');
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' && !loading) {
      handleSubmit();
    }
  };

  const handleRequestReset = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    setError('');

    if (!resetEmail.trim()) {
      setError('Please enter your email address.');
      return;
    }

    setLoading(true);
    try {
      await authSDK.requestPasswordReset({ email: resetEmail.trim(), portal: 'terminal' });
    } catch {
      // Still proceed — EC-011: never reveal if email exists
    }
    setLoading(false);
    setView('verify');
  };

  const handleResetPassword = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    setError('');

    if (!resetCode.trim()) {
      setError('Please enter the 6-digit code.');
      return;
    }
    if (!newPassword || newPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await authSDK.resetPassword({
        email: resetEmail.trim(),
        code: resetCode.trim(),
        newPassword,
        portal: 'terminal',
      });

      setView('success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid or expired code. Please try again.');
    }
    setLoading(false);
  };

  const returnToLogin = () => {
    setView('login');
    setError('');
    setInfo('');
    setResetEmail('');
    setResetCode('');
    setNewPassword('');
    setConfirmPassword('');
  };

  const renderForm = () => {
    if (view === 'success') {
      return (
        <div className="login-page__form-card">
          <h2>Password Reset</h2>
          <Stack gap={6}>
            <InlineNotification
              kind="success"
              title="Password reset successfully"
              subtitle="You can now sign in with your new password."
              lowContrast
              hideCloseButton
            />
            <Button kind="primary" style={{ width: '100%', maxWidth: '100%' }} onClick={returnToLogin}>
              Return to Sign In
            </Button>
          </Stack>
        </div>
      );
    }

    if (view === 'verify') {
      return (
        <div className="login-page__form-card">
          <h2>Enter Reset Code</h2>
          <p style={{ color: '#525252', marginBottom: '1rem', fontSize: '14px' }}>
            If an account exists for {resetEmail}, a 6-digit code has been sent. Please check your inbox.
          </p>
          <form onSubmit={handleResetPassword}>
            <Stack gap={6}>
              {error && (
                <InlineNotification
                  kind="error"
                  title="Error"
                  subtitle={error}
                  onCloseButtonClick={() => setError('')}
                  lowContrast
                />
              )}
              <TextInput
                id="reset-code"
                labelText="6-digit code"
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                disabled={loading}
                maxLength={6}
                autoComplete="one-time-code"
                required
              />
              <PasswordInput
                id="new-password"
                labelText="New password"
                value={newPassword}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewPassword(e.target.value)}
                disabled={loading}
                autoComplete="new-password"
                required
              />
              <PasswordInput
                id="confirm-password"
                labelText="Confirm new password"
                value={confirmPassword}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setConfirmPassword(e.target.value)}
                disabled={loading}
                autoComplete="new-password"
                required
              />
              {loading ? (
                <InlineLoading description="Resetting password..." />
              ) : (
                <Button type="submit" kind="primary" style={{ width: '100%', maxWidth: '100%' }}>
                  Reset Password
                </Button>
              )}
              <Link href="#" onClick={(e: React.MouseEvent) => { e.preventDefault(); returnToLogin(); }} style={{ fontSize: '14px' }}>
                Back to Sign In
              </Link>
            </Stack>
          </form>
        </div>
      );
    }

    if (view === 'forgot') {
      return (
        <div className="login-page__form-card">
          <h2>Reset Password</h2>
          <p style={{ color: '#525252', marginBottom: '1rem', fontSize: '14px' }}>
            Enter the email address associated with your account. If it exists, we will send a reset code.
          </p>
          <form onSubmit={handleRequestReset}>
            <Stack gap={6}>
              {error && (
                <InlineNotification
                  kind="error"
                  title="Error"
                  subtitle={error}
                  onCloseButtonClick={() => setError('')}
                  lowContrast
                />
              )}
              <TextInput
                id="reset-email"
                labelText="Email"
                type="email"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                disabled={loading}
                autoComplete="email"
                required
              />
              {loading ? (
                <InlineLoading description="Sending reset code..." />
              ) : (
                <Button type="submit" kind="primary" style={{ width: '100%', maxWidth: '100%' }}>
                  Send Reset Code
                </Button>
              )}
              <Link href="#" onClick={(e: React.MouseEvent) => { e.preventDefault(); returnToLogin(); }} style={{ fontSize: '14px' }}>
                Back to Sign In
              </Link>
            </Stack>
          </form>
        </div>
      );
    }

    // Default: login view
    return (
      <div className="login-page__form-card">
        <h2>Sign In</h2>
        <form onSubmit={handleSubmit} onKeyDown={handleKeyDown}>
          <Stack gap={6}>
            {error && (
              <InlineNotification
                kind="error"
                title="Authentication failed"
                subtitle={error}
                onCloseButtonClick={() => setError('')}
                lowContrast
              />
            )}
            {info && (
              <InlineNotification
                kind="info"
                title="Notice"
                subtitle={info}
                onCloseButtonClick={() => setInfo('')}
                lowContrast
              />
            )}
            <TextInput
              id="login-email"
              labelText="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              autoComplete="email"
              required
            />
            <PasswordInput
              id="login-password"
              labelText="Password"
              value={password}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setPassword(e.target.value)
              }
              disabled={loading}
              autoComplete="current-password"
              required
            />
            {loading ? (
              <InlineLoading description="Signing in..." />
            ) : (
              <Button
                type="submit"
                kind="primary"
                style={{ width: '100%', maxWidth: '100%' }}
                disabled={loading}
              >
                Sign In
              </Button>
            )}
            <Link
              href="#"
              onClick={(e: React.MouseEvent) => {
                e.preventDefault();
                setError('');
                setInfo('');
                setResetEmail(email);
                setView('forgot');
              }}
              style={{ fontSize: '14px' }}
            >
              Forgot password?
            </Link>
          </Stack>
        </form>
      </div>
    );
  };

  return (
    <div className="login-page">
      <Theme theme="g100" className="login-page__branding">
        <div className="login-page__branding-logo">CERTUS</div>
        <div className="login-page__branding-subtitle">Terminal</div>
        <div className="login-page__branding-tagline">
          Legal Acquisition Operating System
        </div>
        <div className="login-page__branding-footer">
          Confidential &mdash; Internal Use Only
        </div>
      </Theme>

      <Theme theme="white" className="login-page__form-area">
        {renderForm()}
      </Theme>
    </div>
  );
}
