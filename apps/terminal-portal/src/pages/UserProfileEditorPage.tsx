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
  TextInput,
  Select,
  SelectItem,
  Toggle,
  Tag,
  Button,
  InlineLoading,
  InlineNotification,
  ToastNotification,
} from '@carbon/react';
import { Logout, Save, Password } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { usersSDK, mfaSDK, authSDK } from '../lib/sdk';

/* ------------------------------------------------------------------ */
/*  Timezone list (subset — full list loaded from Intl API)           */
/* ------------------------------------------------------------------ */

function getTimezones(): string[] {
  try {
    return (Intl as any).supportedValuesOf('timeZone');
  } catch {
    return [
      'UTC',
      'Europe/London',
      'Europe/Berlin',
      'Europe/Paris',
      'America/New_York',
      'America/Chicago',
      'America/Los_Angeles',
      'Asia/Tokyo',
      'Asia/Hong_Kong',
      'Asia/Singapore',
      'Australia/Sydney',
      'Pacific/Auckland',
    ];
  }
}

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'de', label: 'German' },
  { value: 'fr', label: 'French' },
  { value: 'es', label: 'Spanish' },
  { value: 'it', label: 'Italian' },
  { value: 'pt', label: 'Portuguese' },
  { value: 'nl', label: 'Dutch' },
  { value: 'zh', label: 'Chinese' },
  { value: 'ja', label: 'Japanese' },
  { value: 'ko', label: 'Korean' },
];

const ALL_ROLES = [
  'dev', 'platform_admin', 'org_admin', 'lead_counsel', 'case_manager',
  'analyst', 'finance_ops', 'compliance_ops', 'operations_readonly',
  'counterparty_signatory', 'counterparty_uploader', 'counterparty_reviewer',
  'external_counsel_readonly', 'consent_contact_limited',
  'employee', 'portfolio_manager', 'holding_admin', 'customer',
];

const ADMIN_ROLES = new Set(['dev', 'platform_admin', 'org_admin']);

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface UserDetail {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  display_name: string | null;
  phone_number: string | null;
  timezone: string | null;
  language: string | null;
  avatar_url: string | null;
  role: string;
  portal: string | null;
  is_active: boolean;
  mfa_enabled: boolean;
  version: number;
  created_at: string;
  updated_at: string;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function UserProfileEditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user: currentUser, signOut } = useAuth();

  const [detail, setDetail] = useState<UserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ title: string; subtitle: string; kind: 'success' | 'error' } | null>(null);

  // Editable fields
  const [displayName, setDisplayName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [timezone, setTimezone] = useState('');
  const [language, setLanguage] = useState('en');

  // Admin-only fields
  const [role, setRole] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [mfaStatus, setMfaStatus] = useState<{ enrolled: boolean; required: boolean } | null>(null);

  // Password change state
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwChanging, setPwChanging] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState(false);
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  const timezones = getTimezones();
  const isAdmin = currentUser ? ADMIN_ROLES.has(currentUser.role) : false;

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);

    usersSDK.getById(id)
      .then((res: any) => {
        const u = res.data || res;
        setDetail(u);
        setDisplayName(u.display_name || u.first_name || '');
        setPhoneNumber(u.phone_number || '');
        setTimezone(u.timezone || 'UTC');
        setLanguage(u.language || 'en');
        setRole(u.role || '');
        setIsActive(u.is_active !== false);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load user'))
      .finally(() => setLoading(false));

    mfaSDK.getMFAStatus(id)
      .then(setMfaStatus)
      .catch(() => setMfaStatus(null));
  }, [id]);

  if (!currentUser) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const handleSave = async () => {
    if (!id || !detail) return;
    setSaving(true);
    try {
      // Update profile fields via users-update
      await usersSDK.update(id, {
        displayName: displayName || undefined,
        phoneNumber: phoneNumber || undefined,
        timezone: timezone || undefined,
        language: language || undefined,
      });

      // Admin: role change if changed
      if (isAdmin && role !== detail.role) {
        await usersSDK.changeRole({
          userId: id,
          newRole: role,
          expectedVersion: detail.version,
        });
      }

      // Admin: deactivate if changed
      if (isAdmin && !isActive && detail.is_active) {
        await usersSDK.deactivate(id);
      }

      setToast({ title: 'Saved', subtitle: 'User profile updated successfully.', kind: 'success' });
      setTimeout(() => setToast(null), 4000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Save failed';
      setToast({ title: 'Error', subtitle: msg, kind: 'error' });
      setTimeout(() => setToast(null), 5000);
    } finally {
      setSaving(false);
    }
  };

  const isOwnProfile = currentUser?.id === id;

  // Password requirements checklist
  const pwMinLength = newPw.length >= 12;
  const pwHasUpper = /[A-Z]/.test(newPw);
  const pwHasLower = /[a-z]/.test(newPw);
  const pwHasNumber = /[0-9]/.test(newPw);
  const pwHasSpecial = /[^A-Za-z0-9]/.test(newPw);
  const pwCategoryCount = [pwHasUpper, pwHasLower, pwHasNumber, pwHasSpecial].filter(Boolean).length;
  const pwComplexityMet = pwCategoryCount >= 3;
  const pwsMatch = newPw.length > 0 && newPw === confirmPw;
  const pwFormValid = pwMinLength && pwComplexityMet && pwsMatch && currentPw.length > 0;

  const handlePasswordChange = async () => {
    if (!pwFormValid) return;
    setPwChanging(true);
    setPwError(null);
    setPwSuccess(false);
    try {
      await authSDK.changePassword(currentPw, newPw);
      setPwSuccess(true);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      setTimeout(() => setPwSuccess(false), 5000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Password change failed';
      setPwError(msg);
    } finally {
      setPwChanging(false);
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
            <Link to={`/users/${id}`}>{detail?.email || id}</Link>
          </BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Edit</BreadcrumbItem>
        </Breadcrumb>

        <h2>Edit User Profile</h2>

        {loading && <InlineLoading description="Loading user..." />}
        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            lowContrast
            style={{ marginBottom: '1rem' }}
          />
        )}

        {!loading && detail && (
          <>
            <Tile style={{ marginTop: '1rem' }}>
              <h4 style={{ marginBottom: '1rem' }}>Profile Information</h4>
              <div style={{ display: 'grid', gap: '1rem', maxWidth: '600px' }}>
                <TextInput
                  id="edit-email"
                  labelText="Email"
                  value={detail.email}
                  readOnly
                  disabled
                />
                <TextInput
                  id="edit-displayname"
                  labelText="Display Name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
                <TextInput
                  id="edit-phone"
                  labelText="Phone Number"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                />
                <Select
                  id="edit-timezone"
                  labelText="Timezone"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                >
                  {timezones.map((tz) => (
                    <SelectItem key={tz} value={tz} text={tz} />
                  ))}
                </Select>
                <Select
                  id="edit-language"
                  labelText="Language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  {LANGUAGES.map((l) => (
                    <SelectItem key={l.value} value={l.value} text={l.label} />
                  ))}
                </Select>
              </div>
            </Tile>

            {isAdmin && (
              <Tile style={{ marginTop: '1rem' }}>
                <h4 style={{ marginBottom: '1rem' }}>Admin Controls</h4>
                <div style={{ display: 'grid', gap: '1rem', maxWidth: '600px' }}>
                  <Select
                    id="edit-role"
                    labelText="Role"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                  >
                    {ALL_ROLES.map((r) => (
                      <SelectItem key={r} value={r} text={r} />
                    ))}
                  </Select>
                  <Toggle
                    id="edit-active"
                    labelText="Active"
                    labelA="Inactive"
                    labelB="Active"
                    toggled={isActive}
                    onToggle={(val) => setIsActive(val)}
                  />
                </div>
              </Tile>
            )}

            {/* MFA Section */}
            <Tile style={{ marginTop: '1rem' }}>
              <h4 style={{ marginBottom: '1rem' }}>Multi-Factor Authentication</h4>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div>
                  <strong>MFA Status:</strong>{' '}
                  <Tag size="sm" type={mfaStatus?.enrolled ? 'green' : 'gray'}>
                    {mfaStatus?.enrolled ? 'Enrolled' : 'Not Enrolled'}
                  </Tag>
                </div>
                {mfaStatus?.required && (
                  <Tag size="sm" type="red">Required for this role</Tag>
                )}
              </div>
              <div style={{ marginTop: '0.75rem' }}>
                <Button
                  kind="ghost"
                  size="sm"
                  onClick={() => navigate(`/users/${id}/mfa`)}
                >
                  Manage MFA
                </Button>
              </div>
            </Tile>

            {/* Password Change Section — only for own profile */}
            {isOwnProfile && (
              <Tile style={{ marginTop: '1rem' }}>
                <h4 style={{ marginBottom: '1rem' }}>Change Password</h4>

                {pwSuccess && (
                  <InlineNotification
                    kind="success"
                    title="Password changed"
                    subtitle="Your password has been updated. All other sessions have been terminated."
                    lowContrast
                    hideCloseButton
                    style={{ marginBottom: '1rem' }}
                  />
                )}

                {pwError && (
                  <InlineNotification
                    kind="error"
                    title="Error"
                    subtitle={pwError}
                    lowContrast
                    onCloseButtonClick={() => setPwError(null)}
                    style={{ marginBottom: '1rem' }}
                  />
                )}

                <div style={{ display: 'grid', gap: '1rem', maxWidth: '600px' }}>
                  <TextInput
                    id="current-password"
                    labelText="Current Password"
                    type={showCurrentPw ? 'text' : 'password'}
                    value={currentPw}
                    onChange={(e) => setCurrentPw(e.target.value)}
                    autoComplete="current-password"
                  />
                  <TextInput
                    id="new-password"
                    labelText="New Password"
                    type={showNewPw ? 'text' : 'password'}
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    autoComplete="new-password"
                  />
                  <TextInput
                    id="confirm-password"
                    labelText="Confirm New Password"
                    type={showNewPw ? 'text' : 'password'}
                    value={confirmPw}
                    onChange={(e) => setConfirmPw(e.target.value)}
                    invalid={confirmPw.length > 0 && !pwsMatch}
                    invalidText="Passwords do not match"
                    autoComplete="new-password"
                  />

                  {/* Password requirements checklist */}
                  <div style={{ fontSize: '0.8125rem', lineHeight: '1.5' }}>
                    <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>Password requirements:</div>
                    <div style={{ color: pwMinLength ? '#198038' : '#da1e28' }}>
                      {pwMinLength ? '\u2713' : '\u2717'} At least 12 characters
                    </div>
                    <div style={{ color: pwHasUpper ? '#198038' : '#8d8d8d' }}>
                      {pwHasUpper ? '\u2713' : '\u2717'} Uppercase letter
                    </div>
                    <div style={{ color: pwHasLower ? '#198038' : '#8d8d8d' }}>
                      {pwHasLower ? '\u2713' : '\u2717'} Lowercase letter
                    </div>
                    <div style={{ color: pwHasNumber ? '#198038' : '#8d8d8d' }}>
                      {pwHasNumber ? '\u2713' : '\u2717'} Number
                    </div>
                    <div style={{ color: pwHasSpecial ? '#198038' : '#8d8d8d' }}>
                      {pwHasSpecial ? '\u2713' : '\u2717'} Special character
                    </div>
                    <div style={{ color: pwComplexityMet ? '#198038' : '#da1e28', marginTop: '0.25rem' }}>
                      {pwComplexityMet ? '\u2713' : '\u2717'} At least 3 of 4 categories met ({pwCategoryCount}/4)
                    </div>
                  </div>

                  <Button
                    kind="danger"
                    renderIcon={Password}
                    onClick={handlePasswordChange}
                    disabled={!pwFormValid || pwChanging}
                    size="md"
                  >
                    {pwChanging ? 'Changing...' : 'Change Password'}
                  </Button>
                </div>
              </Tile>
            )}

            {/* Save button */}
            <div style={{ marginTop: '1.5rem', display: 'flex', gap: '0.5rem' }}>
              <Button
                kind="primary"
                renderIcon={Save}
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
              <Button kind="secondary" onClick={() => navigate(`/users/${id}`)}>
                Cancel
              </Button>
            </div>
          </>
        )}

        <div style={{ marginTop: '1.5rem' }}>
          <Link to="/users" style={{ color: '#0f62fe', fontSize: '0.875rem' }}>
            Back to Users
          </Link>
        </div>
      </div>
    </Theme>
  );
}
