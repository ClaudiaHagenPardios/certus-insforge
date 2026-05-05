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
  Tag,
  Button,
  StructuredListWrapper,
  StructuredListHead,
  StructuredListRow,
  StructuredListCell,
  StructuredListBody,
  InlineLoading,
  InlineNotification,
} from '@carbon/react';
import { Logout, Edit, Activity, Security } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { usersSDK } from '../lib/sdk';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface UserDetail {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  role: string;
  is_active: boolean;
  mfa_enabled: boolean;
  created_at: string;
  updated_at: string;
}

interface UserGetResponse {
  data: UserDetail;
}

export default function UserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user: currentUser, signOut } = useAuth();

  const [detail, setDetail] = useState<UserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    usersSDK.getById(id)
      .then((res) => setDetail(res as unknown as UserDetail))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load user'))
      .finally(() => setLoading(false));
  }, [id]);

  if (!currentUser) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const formatDate = (iso: string) => {
    try {
      return new Date(iso).toLocaleString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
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
        <Breadcrumb style={{ marginBottom: '1.5rem' }}>
          <BreadcrumbItem>
            <Link to="/dashboard">Terminal</Link>
          </BreadcrumbItem>
          <BreadcrumbItem>
            <Link to="/users">Users</Link>
          </BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>
            {detail ? [detail.first_name, detail.last_name].filter(Boolean).join(' ') || detail.email : id}
          </BreadcrumbItem>
        </Breadcrumb>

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

        {!loading && detail ? (
          <Tile>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2>
                {[detail.first_name, detail.last_name].filter(Boolean).join(' ') || detail.email}
              </h2>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <Button kind="primary" size="sm" renderIcon={Edit} onClick={() => navigate(`/users/${id}/edit`)}>
                  Edit Profile
                </Button>
                <Button kind="secondary" size="sm" renderIcon={Activity} onClick={() => navigate(`/users/${id}/activity`)}>
                  Activity
                </Button>
                <Button kind="tertiary" size="sm" renderIcon={Security} onClick={() => navigate(`/users/${id}/mfa`)}>
                  MFA
                </Button>
              </div>
            </div>
            <StructuredListWrapper>
              <StructuredListHead>
                <StructuredListRow head>
                  <StructuredListCell head>Field</StructuredListCell>
                  <StructuredListCell head>Value</StructuredListCell>
                </StructuredListRow>
              </StructuredListHead>
              <StructuredListBody>
                <StructuredListRow>
                  <StructuredListCell>ID</StructuredListCell>
                  <StructuredListCell>
                    <code>{detail.id}</code>
                  </StructuredListCell>
                </StructuredListRow>
                <StructuredListRow>
                  <StructuredListCell>Email</StructuredListCell>
                  <StructuredListCell>{detail.email}</StructuredListCell>
                </StructuredListRow>
                <StructuredListRow>
                  <StructuredListCell>Role</StructuredListCell>
                  <StructuredListCell>
                    <span className="role-badge">{detail.role}</span>
                  </StructuredListCell>
                </StructuredListRow>
                <StructuredListRow>
                  <StructuredListCell>MFA Enabled</StructuredListCell>
                  <StructuredListCell>
                    <Tag size="sm" type={detail.mfa_enabled ? 'green' : 'gray'}>
                      {detail.mfa_enabled ? 'Yes' : 'No'}
                    </Tag>
                  </StructuredListCell>
                </StructuredListRow>
                <StructuredListRow>
                  <StructuredListCell>Status</StructuredListCell>
                  <StructuredListCell>
                    <Tag
                      size="sm"
                      type={detail.is_active ? 'green' : 'gray'}
                    >
                      {detail.is_active ? 'active' : 'inactive'}
                    </Tag>
                  </StructuredListCell>
                </StructuredListRow>
                <StructuredListRow>
                  <StructuredListCell>Created</StructuredListCell>
                  <StructuredListCell>
                    {formatDate(detail.created_at)}
                  </StructuredListCell>
                </StructuredListRow>
                <StructuredListRow>
                  <StructuredListCell>Updated</StructuredListCell>
                  <StructuredListCell>
                    {formatDate(detail.updated_at)}
                  </StructuredListCell>
                </StructuredListRow>
              </StructuredListBody>
            </StructuredListWrapper>
          </Tile>
        ) : !loading && !error ? (
          <Tile>
            <p>User not found.</p>
          </Tile>
        ) : null}

        <div style={{ marginTop: '1.5rem' }}>
          <Link to="/users" style={{ color: '#0f62fe', fontSize: '0.875rem' }}>
            Back to Users
          </Link>
        </div>
      </div>
    </Theme>
  );
}
