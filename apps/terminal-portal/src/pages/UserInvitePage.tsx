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
  TextInput,
  Select,
  SelectItem,
  TextArea,
  Button,
  ProgressIndicator,
  ProgressStep,
  Tag,
  InlineNotification,
  InlineLoading,
  ToastNotification,
  CodeSnippet,
} from '@carbon/react';
import { Logout } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { usersSDK, orgSDK } from '../lib/sdk';

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const PORTALS = [
  { value: 'terminal', label: 'Terminal' },
  { value: 'counterparty', label: 'Counterparty Portal' },
  { value: 'company', label: 'Company Portal' },
  { value: 'customer', label: 'Customer Portal' },
];

const ROLES = [
  { value: 'dev', label: 'Developer' },
  { value: 'platform_admin', label: 'Platform Admin' },
  { value: 'org_admin', label: 'Org Admin' },
  { value: 'lead_counsel', label: 'Lead Counsel' },
  { value: 'case_manager', label: 'Case Manager' },
  { value: 'analyst', label: 'Analyst' },
  { value: 'finance_ops', label: 'Finance Ops' },
  { value: 'compliance_ops', label: 'Compliance Ops' },
  { value: 'operations_readonly', label: 'Operations (Read-Only)' },
  { value: 'counterparty_signatory', label: 'CP Signatory' },
  { value: 'counterparty_uploader', label: 'CP Uploader' },
  { value: 'counterparty_reviewer', label: 'CP Reviewer' },
  { value: 'external_counsel_readonly', label: 'External Counsel (RO)' },
  { value: 'consent_contact_limited', label: 'Consent Contact' },
  { value: 'employee', label: 'Employee' },
  { value: 'portfolio_manager', label: 'Portfolio Manager' },
  { value: 'holding_admin', label: 'Holding Admin' },
  { value: 'customer', label: 'Customer' },
];

const JURISDICTIONS = [
  { value: 'UK', label: 'United Kingdom' },
  { value: 'DE', label: 'Germany' },
  { value: 'AU', label: 'Australia' },
  { value: 'CA', label: 'Canada' },
  { value: 'HK', label: 'Hong Kong' },
  { value: 'EU', label: 'European Union' },
  { value: 'US', label: 'United States' },
];

const LANGUAGES = [
  { value: 'en', label: 'English' },
  { value: 'de', label: 'German' },
  { value: 'fr', label: 'French' },
  { value: 'es', label: 'Spanish' },
];

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface OrgOption {
  id: string;
  name: string;
}

interface DeptOption {
  id: string;
  name: string;
}

interface TeamOption {
  id: string;
  name: string;
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export default function UserInvitePage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  // Step management
  const [currentStep, setCurrentStep] = useState(0);

  // Form state
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('');
  const [portal, setPortal] = useState('terminal');
  const [displayName, setDisplayName] = useState('');
  const [message, setMessage] = useState('');
  const [jurisdiction, setJurisdiction] = useState('UK');
  const [language, setLanguage] = useState('en');

  // Team assignment
  const [orgs, setOrgs] = useState<OrgOption[]>([]);
  const [depts, setDepts] = useState<DeptOption[]>([]);
  const [teams, setTeams] = useState<TeamOption[]>([]);
  const [selectedOrg, setSelectedOrg] = useState('');
  const [selectedDept, setSelectedDept] = useState('');
  const [selectedTeam, setSelectedTeam] = useState('');

  // Status
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ invitationId: string; token: string } | null>(null);
  const [toast, setToast] = useState<{ title: string; subtitle: string; kind: 'success' | 'error' } | null>(null);

  // Load orgs
  useEffect(() => {
    orgSDK.listOrgs()
      .then((res) => setOrgs(res.organizations.map((o) => ({ id: o.id, name: o.display_name || o.name }))))
      .catch(() => setOrgs([]));
  }, []);

  // Load depts when org changes
  useEffect(() => {
    if (!selectedOrg) { setDepts([]); setSelectedDept(''); return; }
    orgSDK.listDepartments(selectedOrg)
      .then((res) => setDepts(res.departments.map((d) => ({ id: d.id, name: d.name }))))
      .catch(() => setDepts([]));
  }, [selectedOrg]);

  // Load teams when dept changes
  useEffect(() => {
    if (!selectedDept) { setTeams([]); setSelectedTeam(''); return; }
    orgSDK.listTeams({ departmentId: selectedDept })
      .then((res) => setTeams(res.teams.map((t) => ({ id: t.id, name: t.name }))))
      .catch(() => setTeams([]));
  }, [selectedDept]);

  const showToast = useCallback((title: string, subtitle: string, kind: 'success' | 'error') => {
    setToast({ title, subtitle, kind });
    setTimeout(() => setToast(null), 5000);
  }, []);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const canProceedStep0 = email.trim().length > 0 && role.length > 0 && portal.length > 0;

  const handleSend = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await usersSDK.inviteUser({
        email: email.trim(),
        role,
        portal,
        displayName: displayName.trim() || undefined,
        teamId: selectedTeam || undefined,
        departmentId: selectedDept || undefined,
        message: message.trim() || undefined,
        jurisdiction,
        language,
      });
      setSuccess({ invitationId: result.invitation.id, token: result.token });
      setCurrentStep(3);
      showToast('Invitation Sent', `Invitation sent to ${email}`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to send invitation';
      setError(msg);
      showToast('Error', msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const renderStep0 = () => (
    <Tile style={{ marginTop: '1.5rem' }}>
      <h3 style={{ marginBottom: '1.5rem' }}>Compose Invitation</h3>
      <div style={{ display: 'grid', gap: '1rem', maxWidth: '600px' }}>
        <TextInput
          id="invite-email"
          labelText="Email Address"
          placeholder="user@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Select
          id="invite-role"
          labelText="Role"
          value={role}
          onChange={(e) => setRole(e.target.value)}
        >
          <SelectItem value="" text="Select a role" />
          {ROLES.map((r) => (
            <SelectItem key={r.value} value={r.value} text={r.label} />
          ))}
        </Select>
        <Select
          id="invite-portal"
          labelText="Portal"
          value={portal}
          onChange={(e) => setPortal(e.target.value)}
        >
          {PORTALS.map((p) => (
            <SelectItem key={p.value} value={p.value} text={p.label} />
          ))}
        </Select>
        <TextInput
          id="invite-displayname"
          labelText="Display Name (optional)"
          placeholder="John Doe"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
        />
        <TextArea
          id="invite-message"
          labelText="Personal Message (optional)"
          placeholder="Welcome to the team..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={3}
        />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <Select
            id="invite-jurisdiction"
            labelText="Jurisdiction"
            value={jurisdiction}
            onChange={(e) => setJurisdiction(e.target.value)}
          >
            {JURISDICTIONS.map((j) => (
              <SelectItem key={j.value} value={j.value} text={j.label} />
            ))}
          </Select>
          <Select
            id="invite-language"
            labelText="Language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {LANGUAGES.map((l) => (
              <SelectItem key={l.value} value={l.value} text={l.label} />
            ))}
          </Select>
        </div>
      </div>
      <div style={{ marginTop: '1.5rem' }}>
        <Button
          kind="primary"
          disabled={!canProceedStep0}
          onClick={() => setCurrentStep(1)}
        >
          Next: Team Assignment
        </Button>
      </div>
    </Tile>
  );

  const renderStep1 = () => (
    <Tile style={{ marginTop: '1.5rem' }}>
      <h3 style={{ marginBottom: '1.5rem' }}>Team Assignment (Optional)</h3>
      <div style={{ display: 'grid', gap: '1rem', maxWidth: '600px' }}>
        <Select
          id="invite-org"
          labelText="Organization"
          value={selectedOrg}
          onChange={(e) => setSelectedOrg(e.target.value)}
        >
          <SelectItem value="" text="No organization" />
          {orgs.map((o) => (
            <SelectItem key={o.id} value={o.id} text={o.name} />
          ))}
        </Select>
        {selectedOrg && (
          <Select
            id="invite-dept"
            labelText="Department"
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
          >
            <SelectItem value="" text="No department" />
            {depts.map((d) => (
              <SelectItem key={d.id} value={d.id} text={d.name} />
            ))}
          </Select>
        )}
        {selectedDept && (
          <Select
            id="invite-team"
            labelText="Team"
            value={selectedTeam}
            onChange={(e) => setSelectedTeam(e.target.value)}
          >
            <SelectItem value="" text="No team" />
            {teams.map((t) => (
              <SelectItem key={t.id} value={t.id} text={t.name} />
            ))}
          </Select>
        )}
      </div>
      <div style={{ marginTop: '1.5rem', display: 'flex', gap: '0.5rem' }}>
        <Button kind="secondary" onClick={() => setCurrentStep(0)}>
          Back
        </Button>
        <Button kind="primary" onClick={() => setCurrentStep(2)}>
          Next: Preview
        </Button>
      </div>
    </Tile>
  );

  const renderStep2 = () => (
    <Tile style={{ marginTop: '1.5rem' }}>
      <h3 style={{ marginBottom: '1.5rem' }}>Preview Invitation</h3>
      <div style={{ display: 'grid', gap: '0.75rem', maxWidth: '600px' }}>
        <div><strong>Email:</strong> {email}</div>
        <div><strong>Role:</strong> <Tag size="sm" type="blue">{role}</Tag></div>
        <div><strong>Portal:</strong> {PORTALS.find((p) => p.value === portal)?.label || portal}</div>
        {displayName && <div><strong>Display Name:</strong> {displayName}</div>}
        {message && <div><strong>Message:</strong> {message}</div>}
        <div><strong>Jurisdiction:</strong> {JURISDICTIONS.find((j) => j.value === jurisdiction)?.label || jurisdiction}</div>
        <div><strong>Language:</strong> {LANGUAGES.find((l) => l.value === language)?.label || language}</div>
        {selectedTeam && <div><strong>Pre-assigned Team:</strong> {teams.find((t) => t.id === selectedTeam)?.name || selectedTeam}</div>}
      </div>

      {error && (
        <InlineNotification
          kind="error"
          title="Error"
          subtitle={error}
          lowContrast
          style={{ marginTop: '1rem' }}
        />
      )}

      <div style={{ marginTop: '1.5rem', display: 'flex', gap: '0.5rem' }}>
        <Button kind="secondary" onClick={() => setCurrentStep(1)}>
          Back
        </Button>
        <Button kind="primary" onClick={handleSend} disabled={loading}>
          {loading ? 'Sending...' : 'Send Invitation'}
        </Button>
      </div>
      {loading && <InlineLoading description="Sending invitation..." style={{ marginTop: '0.5rem' }} />}
    </Tile>
  );

  const renderStep3 = () => (
    <Tile style={{ marginTop: '1.5rem' }}>
      <h3 style={{ marginBottom: '1.5rem', color: '#198038' }}>Invitation Sent Successfully</h3>
      {success && (
        <div style={{ display: 'grid', gap: '0.75rem' }}>
          <div><strong>Invitation ID:</strong> <code>{success.invitationId}</code></div>
          <div><strong>Email:</strong> {email}</div>
          <div><strong>Role:</strong> <Tag size="sm" type="blue">{role}</Tag></div>
          <div><strong>Status:</strong> <Tag size="sm" type="blue">pending</Tag></div>
          <div style={{ marginTop: '0.5rem' }}>
            <strong>Invitation Link (for preview):</strong>
            <CodeSnippet type="single" feedback="Copied">
              {success.token.slice(0, 60)}...
            </CodeSnippet>
          </div>
        </div>
      )}
      <div style={{ marginTop: '1.5rem', display: 'flex', gap: '0.5rem' }}>
        <Button kind="primary" onClick={() => navigate('/users/invitations')}>
          View All Invitations
        </Button>
        <Button kind="secondary" onClick={() => {
          setCurrentStep(0);
          setEmail('');
          setRole('');
          setDisplayName('');
          setMessage('');
          setSelectedOrg('');
          setSelectedDept('');
          setSelectedTeam('');
          setSuccess(null);
          setError(null);
        }}>
          Invite Another
        </Button>
      </div>
    </Tile>
  );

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
          <BreadcrumbItem isCurrentPage>Invite User</BreadcrumbItem>
        </Breadcrumb>

        <h2>Invite User</h2>

        <ProgressIndicator currentIndex={currentStep} style={{ marginTop: '1rem' }}>
          <ProgressStep label="Compose" />
          <ProgressStep label="Team Assignment" />
          <ProgressStep label="Preview" />
          <ProgressStep label="Done" />
        </ProgressIndicator>

        {currentStep === 0 && renderStep0()}
        {currentStep === 1 && renderStep1()}
        {currentStep === 2 && renderStep2()}
        {currentStep === 3 && renderStep3()}

        <div style={{ marginTop: '1.5rem' }}>
          <Link to="/users" style={{ color: '#0f62fe', fontSize: '0.875rem' }}>
            Back to Users
          </Link>
        </div>
      </div>
    </Theme>
  );
}
