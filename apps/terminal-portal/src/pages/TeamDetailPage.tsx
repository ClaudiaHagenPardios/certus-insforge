import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Tile,
  Button,
  Tag,
  Modal,
  TextInput,
  Select,
  SelectItem,
  InlineLoading,
  ToastNotification,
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
  TableToolbar,
  TableToolbarContent,
  TableToolbarSearch,
  OverflowMenu,
  OverflowMenuItem,
} from '@carbon/react';
import {
  Logout,
  Add,
  UserMultiple,
  ArrowLeft,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { orgSDK, usersSDK } from '../lib/sdk';
import type { Team, TeamMember, User } from '../sdk/index';

interface TeamInfo {
  team: Team;
  department_name?: string;
  org_name?: string;
}

export default function TeamDetailPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { teamId } = useParams<{ teamId: string }>();

  const [loading, setLoading] = useState(true);
  const [teamInfo, setTeamInfo] = useState<TeamInfo | null>(null);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [changeRoleOpen, setChangeRoleOpen] = useState(false);
  const [selectedMember, setSelectedMember] = useState<TeamMember | null>(null);
  const [newRole, setNewRole] = useState('member');
  const [searchUserId, setSearchUserId] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [addRole, setAddRole] = useState('member');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string; subtitle: string } | null>(null);

  const showToast = useCallback((kind: 'success' | 'error', title: string, subtitle: string) => {
    setToast({ kind, title, subtitle });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const loadTeamData = useCallback(async () => {
    if (!teamId) return;
    setLoading(true);
    try {
      // Load members
      const membersRes = await orgSDK.listTeamMembers(teamId);
      setMembers(membersRes.members);

      // Load team info from teams list (find the team)
      // We need to find the team details - load all orgs and find it
      const orgsRes = await orgSDK.listOrgs();
      for (const org of orgsRes.organizations) {
        const detail = await orgSDK.getOrg(org.id);
        for (const dept of detail.departments) {
          for (const t of dept.teams) {
            if (t.id === teamId) {
              setTeamInfo({
                team: t as unknown as Team,
                department_name: dept.name,
                org_name: detail.organization.display_name || detail.organization.name,
              });
              setLoading(false);
              return;
            }
          }
        }
        for (const t of detail.unassigned_teams) {
          if (t.id === teamId) {
            setTeamInfo({
              team: t as unknown as Team,
              org_name: detail.organization.display_name || detail.organization.name,
            });
            setLoading(false);
            return;
          }
        }
      }

      setLoading(false);
    } catch (err) {
      showToast('error', 'Load Error', err instanceof Error ? err.message : 'Failed to load team');
      setLoading(false);
    }
  }, [teamId, showToast]);

  useEffect(() => {
    loadTeamData();
  }, [loadTeamData]);

  const searchUsers = async () => {
    if (!searchUserId.trim()) return;
    setSearchLoading(true);
    try {
      const res = await usersSDK.list({ search: searchUserId.trim(), limit: 20 });
      // Filter out users already in team
      const existingUserIds = new Set(members.map(m => m.user_id));
      setSearchResults(res.users.filter(u => !existingUserIds.has(u.id)));
    } catch (err) {
      showToast('error', 'Search Error', err instanceof Error ? err.message : 'Failed to search users');
    } finally {
      setSearchLoading(false);
    }
  };

  const addMember = async (userId: string) => {
    if (!teamId) return;
    setSaving(true);
    try {
      await orgSDK.addTeamMember(teamId, userId, addRole);
      showToast('success', 'Member Added', 'Team member added successfully');
      setAddMemberOpen(false);
      setSearchResults([]);
      setSearchUserId('');
      await loadTeamData();
    } catch (err) {
      showToast('error', 'Add Error', err instanceof Error ? err.message : 'Failed to add member');
    } finally {
      setSaving(false);
    }
  };

  const removeMember = async (userId: string) => {
    if (!teamId) return;
    setSaving(true);
    try {
      await orgSDK.removeTeamMember(teamId, userId);
      showToast('success', 'Member Removed', 'Team member removed successfully');
      await loadTeamData();
    } catch (err) {
      showToast('error', 'Remove Error', err instanceof Error ? err.message : 'Failed to remove member');
    } finally {
      setSaving(false);
    }
  };

  const changeRole = async () => {
    if (!teamId || !selectedMember) return;
    setSaving(true);
    try {
      await orgSDK.changeTeamMemberRole(teamId, selectedMember.user_id, newRole);
      showToast('success', 'Role Changed', `Role changed to ${newRole}`);
      setChangeRoleOpen(false);
      setSelectedMember(null);
      await loadTeamData();
    } catch (err) {
      showToast('error', 'Role Error', err instanceof Error ? err.message : 'Failed to change role');
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const TEAM_ROLES = ['lead', 'senior', 'member', 'observer'];

  const roleTagType = (role: string): 'red' | 'blue' | 'green' | 'gray' => {
    switch (role) {
      case 'lead': return 'red';
      case 'senior': return 'blue';
      case 'member': return 'green';
      case 'observer': return 'gray';
      default: return 'gray';
    }
  };

  const headers = [
    { key: 'display_name', header: 'Name' },
    { key: 'email', header: 'Email' },
    { key: 'platform_role', header: 'Platform Role' },
    { key: 'role_in_team', header: 'Team Role' },
    { key: 'joined_at', header: 'Joined' },
    { key: 'actions', header: '' },
  ];

  const rows = members.map(m => ({
    id: m.id,
    display_name: m.user?.display_name || '(unknown)',
    email: m.user?.email || m.user_id,
    platform_role: m.user?.role || '-',
    role_in_team: m.role_in_team,
    joined_at: m.joined_at ? new Date(m.joined_at).toLocaleDateString() : '-',
    _member: m,
  }));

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

      <div className="shell-content" style={{ paddingTop: '4rem', padding: '4rem 2rem 2rem' }}>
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

        <Breadcrumb noTrailingSlash style={{ marginBottom: '1rem' }}>
          <BreadcrumbItem href="/dashboard">Dashboard</BreadcrumbItem>
          <BreadcrumbItem href="/admin/org-structure">Organization Structure</BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Team Detail</BreadcrumbItem>
        </Breadcrumb>

        <Button
          kind="ghost"
          size="sm"
          renderIcon={ArrowLeft}
          onClick={() => navigate('/admin/org-structure')}
          style={{ marginBottom: '1rem' }}
        >
          Back to Org Structure
        </Button>

        {loading ? (
          <InlineLoading description="Loading team..." />
        ) : teamInfo ? (
          <>
            <Tile style={{ marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <h2 style={{ margin: '0 0 0.5rem 0' }}>
                    <UserMultiple size={24} style={{ marginRight: '0.5rem', verticalAlign: 'middle' }} />
                    {teamInfo.team.name}
                  </h2>
                  <p style={{ color: '#a8a8a8', margin: '0 0 0.5rem 0' }}>
                    {teamInfo.team.description || 'No description'}
                  </p>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    {teamInfo.org_name && <Tag type="blue">{teamInfo.org_name}</Tag>}
                    {teamInfo.department_name && <Tag type="teal">{teamInfo.department_name}</Tag>}
                    <Tag type="outline">{teamInfo.team.team_type}</Tag>
                    {teamInfo.team.max_members && <Tag type="gray">Max: {teamInfo.team.max_members}</Tag>}
                  </div>
                </div>
                <div>
                  <Tag type="purple" size="md">{members.length} member{members.length !== 1 ? 's' : ''}</Tag>
                </div>
              </div>
            </Tile>

            <DataTable rows={rows} headers={headers}>
              {({ rows: tableRows, headers: tableHeaders, getHeaderProps, getRowProps, getTableProps, onInputChange }: any) => (
                <TableContainer title="Team Members">
                  <TableToolbar>
                    <TableToolbarContent>
                      <TableToolbarSearch onChange={onInputChange} placeholder="Search members..." />
                      <Button kind="primary" renderIcon={Add} onClick={() => setAddMemberOpen(true)}>
                        Add Member
                      </Button>
                    </TableToolbarContent>
                  </TableToolbar>
                  <Table {...getTableProps()}>
                    <TableHead>
                      <TableRow>
                        {tableHeaders.map((header) => (
                          <TableHeader key={header.key} {...getHeaderProps({ header })}>
                            {header.header}
                          </TableHeader>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {tableRows.map((row) => {
                        const memberData = members.find(m => m.id === row.id);
                        return (
                          <TableRow key={row.id} {...getRowProps({ row })}>
                            {row.cells.map((cell) => {
                              if (cell.info.header === 'role_in_team') {
                                return (
                                  <TableCell key={cell.id}>
                                    <Tag type={roleTagType(cell.value as string)} size="sm">
                                      {cell.value as string}
                                    </Tag>
                                  </TableCell>
                                );
                              }
                              if (cell.info.header === 'actions' && memberData) {
                                return (
                                  <TableCell key={cell.id}>
                                    <OverflowMenu flipped>
                                      <OverflowMenuItem
                                        itemText="Change Role"
                                        onClick={() => {
                                          setSelectedMember(memberData);
                                          setNewRole(memberData.role_in_team);
                                          setChangeRoleOpen(true);
                                        }}
                                      />
                                      <OverflowMenuItem
                                        itemText="Remove from Team"
                                        isDelete
                                        onClick={() => removeMember(memberData.user_id)}
                                      />
                                    </OverflowMenu>
                                  </TableCell>
                                );
                              }
                              return <TableCell key={cell.id}>{cell.value as string}</TableCell>;
                            })}
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </DataTable>
          </>
        ) : (
          <Tile>
            <p>Team not found.</p>
          </Tile>
        )}

        {/* Add Member Modal */}
        <Modal
          open={addMemberOpen}
          onRequestClose={() => { setAddMemberOpen(false); setSearchResults([]); setSearchUserId(''); }}
          modalHeading="Add Team Member"
          primaryButtonText="Close"
          onRequestSubmit={() => { setAddMemberOpen(false); setSearchResults([]); setSearchUserId(''); }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end' }}>
              <TextInput
                id="search-user"
                labelText="Search Users (by name or email)"
                value={searchUserId}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchUserId(e.target.value)}
                onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter') searchUsers(); }}
                style={{ flex: 1 }}
              />
              <Button kind="secondary" onClick={searchUsers} disabled={searchLoading}>
                {searchLoading ? 'Searching...' : 'Search'}
              </Button>
            </div>

            <Select
              id="add-role"
              labelText="Role in Team"
              value={addRole}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setAddRole(e.target.value)}
            >
              {TEAM_ROLES.map(r => (
                <SelectItem key={r} value={r} text={r} />
              ))}
            </Select>

            {searchResults.length > 0 && (
              <div>
                <h5>Results</h5>
                {searchResults.map(u => (
                  <Tile key={u.id} style={{ marginBottom: '0.25rem', padding: '0.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontWeight: 500 }}>{u.displayName || u.email}</div>
                        <div style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>{u.email} | {u.role}</div>
                      </div>
                      <Button
                        kind="primary"
                        size="sm"
                        onClick={() => addMember(u.id)}
                        disabled={saving}
                      >
                        Add
                      </Button>
                    </div>
                  </Tile>
                ))}
              </div>
            )}
          </div>
        </Modal>

        {/* Change Role Modal */}
        <Modal
          open={changeRoleOpen}
          onRequestClose={() => { setChangeRoleOpen(false); setSelectedMember(null); }}
          onRequestSubmit={changeRole}
          modalHeading="Change Team Role"
          primaryButtonText={saving ? 'Saving...' : 'Change Role'}
          secondaryButtonText="Cancel"
          primaryButtonDisabled={saving}
        >
          {selectedMember && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <p>
                Changing role for: <strong>{selectedMember.user?.display_name || selectedMember.user?.email || selectedMember.user_id}</strong>
              </p>
              <p>Current role: <Tag type={roleTagType(selectedMember.role_in_team)} size="sm">{selectedMember.role_in_team}</Tag></p>
              <Select
                id="new-role"
                labelText="New Role"
                value={newRole}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setNewRole(e.target.value)}
              >
                {TEAM_ROLES.map(r => (
                  <SelectItem key={r} value={r} text={r} />
                ))}
              </Select>
            </div>
          )}
        </Modal>
      </div>
    </Theme>
  );
}
