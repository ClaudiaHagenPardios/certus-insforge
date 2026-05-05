import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Grid,
  Column,
  Tile,
  ClickableTile,
  Button,
  Tag,
  Modal,
  TextInput,
  TextArea,
  Select,
  SelectItem,
  NumberInput,
  InlineLoading,
  ToastNotification,
  Breadcrumb,
  BreadcrumbItem,
} from '@carbon/react';
import {
  Logout,
  Add,
  ChevronDown,
  ChevronRight,
  Enterprise,
  GroupPresentation,
  UserMultiple,
  Edit,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { orgSDK } from '../lib/sdk';
import type { Organization, Department, Team, OrgDetail, DeptInput, TeamInput } from '../sdk/index';

export default function OrgStructurePage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [loading, setLoading] = useState(true);
  const [orgs, setOrgs] = useState<Organization[]>([]);
  const [selectedOrg, setSelectedOrg] = useState<OrgDetail | null>(null);
  const [expandedDepts, setExpandedDepts] = useState<Set<string>>(new Set());

  // Modals
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [orgModalOpen, setOrgModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<DeptInput | null>(null);
  const [editingTeam, setEditingTeam] = useState<TeamInput | null>(null);
  const [editingOrg, setEditingOrg] = useState<Partial<Organization> | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string; subtitle: string } | null>(null);

  const showToast = useCallback((kind: 'success' | 'error', title: string, subtitle: string) => {
    setToast({ kind, title, subtitle });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const loadOrgs = useCallback(async () => {
    try {
      const res = await orgSDK.listOrgs();
      setOrgs(res.organizations);
      const firstOrg = res.organizations[0];
      if (firstOrg && !selectedOrg) {
        await loadOrgDetail(firstOrg.id);
      }
    } catch (err) {
      showToast('error', 'Load Error', err instanceof Error ? err.message : 'Failed to load organizations');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadOrgDetail = async (orgId: string) => {
    try {
      const detail = await orgSDK.getOrg(orgId);
      setSelectedOrg(detail);
      // Expand all departments by default
      const deptIds = new Set(detail.departments.map(d => d.id));
      setExpandedDepts(deptIds);
    } catch (err) {
      showToast('error', 'Load Error', err instanceof Error ? err.message : 'Failed to load organization detail');
    }
  };

  useEffect(() => {
    loadOrgs();
  }, [loadOrgs]);

  const toggleDept = (deptId: string) => {
    setExpandedDepts(prev => {
      const next = new Set(prev);
      if (next.has(deptId)) {
        next.delete(deptId);
      } else {
        next.add(deptId);
      }
      return next;
    });
  };

  // Department CRUD
  const openDeptModal = (dept?: Department) => {
    if (dept) {
      setEditingDept({
        id: dept.id,
        org_id: dept.org_id,
        name: dept.name,
        description: dept.description || '',
        head_user_id: dept.head_user_id,
        parent_department_id: dept.parent_department_id,
        sort_order: dept.sort_order,
      });
    } else if (selectedOrg) {
      setEditingDept({
        org_id: selectedOrg.organization.id,
        name: '',
        description: '',
        sort_order: (selectedOrg.departments.length + 1) * 10,
      });
    }
    setDeptModalOpen(true);
  };

  const saveDept = async () => {
    if (!editingDept) return;
    setSaving(true);
    try {
      const res = await orgSDK.saveDepartment(editingDept);
      showToast('success', 'Department Saved', `Department "${res.department.name}" ${res.action}`);
      setDeptModalOpen(false);
      setEditingDept(null);
      if (selectedOrg) await loadOrgDetail(selectedOrg.organization.id);
    } catch (err) {
      showToast('error', 'Save Error', err instanceof Error ? err.message : 'Failed to save department');
    } finally {
      setSaving(false);
    }
  };

  // Team CRUD
  const openTeamModal = (deptId?: string, team?: Team) => {
    if (team) {
      setEditingTeam({
        id: team.id,
        org_id: team.org_id,
        department_id: team.department_id,
        name: team.name,
        description: team.description || '',
        team_type: team.team_type,
        max_members: team.max_members,
        sort_order: team.sort_order,
      });
    } else if (selectedOrg) {
      setEditingTeam({
        org_id: selectedOrg.organization.id,
        department_id: deptId || null,
        name: '',
        description: '',
        team_type: 'standard',
        sort_order: 0,
      });
    }
    setTeamModalOpen(true);
  };

  const saveTeam = async () => {
    if (!editingTeam) return;
    setSaving(true);
    try {
      const res = await orgSDK.saveTeam(editingTeam);
      showToast('success', 'Team Saved', `Team "${res.team.name}" ${res.action}`);
      setTeamModalOpen(false);
      setEditingTeam(null);
      if (selectedOrg) await loadOrgDetail(selectedOrg.organization.id);
    } catch (err) {
      showToast('error', 'Save Error', err instanceof Error ? err.message : 'Failed to save team');
    } finally {
      setSaving(false);
    }
  };

  // Org CRUD
  const openOrgModal = (org?: Organization) => {
    if (org) {
      setEditingOrg({ ...org });
    } else {
      setEditingOrg({
        name: '',
        display_name: '',
        description: '',
        org_type: 'internal' as const,
        default_timezone: 'Europe/London',
        default_language: 'en',
        default_jurisdiction: 'UK',
        default_currency_code: 'GBP',
      });
    }
    setOrgModalOpen(true);
  };

  const saveOrg = async () => {
    if (!editingOrg) return;
    setSaving(true);
    try {
      const res = await orgSDK.saveOrg({
        id: editingOrg.id,
        name: editingOrg.name || '',
        display_name: editingOrg.display_name || undefined,
        description: editingOrg.description || undefined,
        org_type: editingOrg.org_type,
        default_timezone: editingOrg.default_timezone,
        default_language: editingOrg.default_language,
        default_jurisdiction: editingOrg.default_jurisdiction,
        default_currency_code: editingOrg.default_currency_code,
      });
      showToast('success', 'Organization Saved', `Organization "${res.organization.name}" ${res.action}`);
      setOrgModalOpen(false);
      setEditingOrg(null);
      await loadOrgs();
      if (res.organization.id) await loadOrgDetail(res.organization.id);
    } catch (err) {
      showToast('error', 'Save Error', err instanceof Error ? err.message : 'Failed to save organization');
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const TEAM_TYPES = ['standard', 'project', 'case', 'temporary', 'cross_functional'];
  const ORG_TYPES = ['internal', 'portfolio', 'holding', 'external'];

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
          <BreadcrumbItem isCurrentPage>Organization Structure</BreadcrumbItem>
        </Breadcrumb>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h2 style={{ margin: 0 }}>Organization Structure</h2>
          <Button kind="primary" renderIcon={Add} onClick={() => openOrgModal()}>
            Add Organization
          </Button>
        </div>

        {loading ? (
          <InlineLoading description="Loading organizations..." />
        ) : orgs.length === 0 ? (
          <Tile>
            <p>No organizations found. Create your first organization to get started.</p>
          </Tile>
        ) : (
          <Grid narrow>
            {/* Org selector */}
            <Column sm={4} md={8} lg={4}>
              <h4 style={{ marginBottom: '0.5rem' }}>Organizations</h4>
              {orgs.map(org => (
                <ClickableTile
                  key={org.id}
                  className="dashboard-tile"
                  onClick={() => loadOrgDetail(org.id)}
                  style={{
                    marginBottom: '0.5rem',
                    border: selectedOrg?.organization.id === org.id ? '2px solid #0f62fe' : '1px solid #393939',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Enterprise size={20} />
                    <div>
                      <div style={{ fontWeight: 600 }}>{org.display_name || org.name}</div>
                      <div style={{ fontSize: '0.75rem', color: '#a8a8a8' }}>
                        <Tag size="sm" type="outline">{org.org_type}</Tag>
                        {org.department_count} dept{org.department_count !== 1 ? 's' : ''} / {org.team_count} team{org.team_count !== 1 ? 's' : ''} / {org.member_count} member{org.member_count !== 1 ? 's' : ''}
                      </div>
                    </div>
                  </div>
                </ClickableTile>
              ))}
            </Column>

            {/* Org tree */}
            <Column sm={4} md={8} lg={12}>
              {selectedOrg ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                    <div>
                      <h3 style={{ margin: 0 }}>
                        {selectedOrg.organization.display_name || selectedOrg.organization.name}
                        <Button
                          kind="ghost"
                          size="sm"
                          hasIconOnly
                          renderIcon={Edit}
                          iconDescription="Edit Organization"
                          onClick={() => openOrgModal(selectedOrg.organization)}
                          style={{ marginLeft: '0.5rem' }}
                        />
                      </h3>
                      <p style={{ color: '#a8a8a8', margin: 0 }}>
                        {selectedOrg.organization.description || 'No description'}
                        {' '} | {selectedOrg.summary.department_count} departments, {selectedOrg.summary.team_count} teams, {selectedOrg.summary.member_count} members
                      </p>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <Button kind="tertiary" size="sm" renderIcon={Add} onClick={() => openDeptModal()}>
                        Add Department
                      </Button>
                      <Button kind="tertiary" size="sm" renderIcon={Add} onClick={() => openTeamModal()}>
                        Add Team
                      </Button>
                    </div>
                  </div>

                  {/* Departments tree */}
                  {selectedOrg.departments.map(dept => (
                    <div key={dept.id} style={{ marginBottom: '0.75rem' }}>
                      <Tile style={{ padding: '0.75rem 1rem' }}>
                        <div
                          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}
                          onClick={() => toggleDept(dept.id)}
                        >
                          {expandedDepts.has(dept.id) ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                          <GroupPresentation size={20} />
                          <span style={{ fontWeight: 600, flex: 1 }}>{dept.name}</span>
                          <Tag size="sm" type="gray">{dept.team_count} team{dept.team_count !== 1 ? 's' : ''}</Tag>
                          <Button
                            kind="ghost"
                            size="sm"
                            hasIconOnly
                            renderIcon={Edit}
                            iconDescription="Edit Department"
                            onClick={(e: React.MouseEvent) => { e.stopPropagation(); openDeptModal(dept as unknown as Department); }}
                          />
                          <Button
                            kind="ghost"
                            size="sm"
                            hasIconOnly
                            renderIcon={Add}
                            iconDescription="Add Team"
                            onClick={(e: React.MouseEvent) => { e.stopPropagation(); openTeamModal(dept.id); }}
                          />
                        </div>
                        {dept.description && (
                          <p style={{ color: '#a8a8a8', fontSize: '0.8rem', margin: '0.25rem 0 0 2.25rem' }}>{dept.description}</p>
                        )}

                        {expandedDepts.has(dept.id) && dept.teams.length > 0 && (
                          <div style={{ marginLeft: '2.25rem', marginTop: '0.5rem' }}>
                            {dept.teams.map(team => (
                              <ClickableTile
                                key={team.id}
                                style={{ marginBottom: '0.25rem', padding: '0.5rem 0.75rem' }}
                                onClick={() => navigate(`/admin/teams/${team.id}`)}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  <UserMultiple size={16} />
                                  <span style={{ fontWeight: 500, flex: 1 }}>{team.name}</span>
                                  <Tag size="sm" type="outline">{team.team_type}</Tag>
                                  <Tag size="sm" type="blue">{team.member_count} member{team.member_count !== 1 ? 's' : ''}</Tag>
                                  <Button
                                    kind="ghost"
                                    size="sm"
                                    hasIconOnly
                                    renderIcon={Edit}
                                    iconDescription="Edit Team"
                                    onClick={(e: React.MouseEvent) => { e.stopPropagation(); openTeamModal(dept.id, team as unknown as Team); }}
                                  />
                                </div>
                              </ClickableTile>
                            ))}
                          </div>
                        )}
                      </Tile>
                    </div>
                  ))}

                  {/* Unassigned teams */}
                  {selectedOrg.unassigned_teams.length > 0 && (
                    <div style={{ marginTop: '1rem' }}>
                      <h4 style={{ marginBottom: '0.5rem' }}>Unassigned Teams</h4>
                      {selectedOrg.unassigned_teams.map(team => (
                        <ClickableTile
                          key={team.id}
                          style={{ marginBottom: '0.25rem', padding: '0.5rem 0.75rem' }}
                          onClick={() => navigate(`/admin/teams/${team.id}`)}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <UserMultiple size={16} />
                            <span style={{ fontWeight: 500, flex: 1 }}>{team.name}</span>
                            <Tag size="sm" type="outline">{team.team_type}</Tag>
                            <Tag size="sm" type="blue">{team.member_count} member{team.member_count !== 1 ? 's' : ''}</Tag>
                          </div>
                        </ClickableTile>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <Tile>
                  <p>Select an organization from the left panel.</p>
                </Tile>
              )}
            </Column>
          </Grid>
        )}

        {/* Department Modal */}
        <Modal
          open={deptModalOpen}
          onRequestClose={() => { setDeptModalOpen(false); setEditingDept(null); }}
          onRequestSubmit={saveDept}
          modalHeading={editingDept?.id ? 'Edit Department' : 'Add Department'}
          primaryButtonText={saving ? 'Saving...' : 'Save'}
          secondaryButtonText="Cancel"
          primaryButtonDisabled={saving || !editingDept?.name}
        >
          {editingDept && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <TextInput
                id="dept-name"
                labelText="Name"
                value={editingDept.name}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditingDept({ ...editingDept, name: e.target.value })}
              />
              <TextArea
                id="dept-desc"
                labelText="Description"
                value={editingDept.description || ''}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditingDept({ ...editingDept, description: e.target.value })}
              />
              <NumberInput
                id="dept-sort"
                label="Sort Order"
                value={editingDept.sort_order || 0}
                onChange={(_e: unknown, state: { value: string | number }) => setEditingDept({ ...editingDept, sort_order: Number(state.value) || 0 })}
                min={0}
                max={999}
              />
            </div>
          )}
        </Modal>

        {/* Team Modal */}
        <Modal
          open={teamModalOpen}
          onRequestClose={() => { setTeamModalOpen(false); setEditingTeam(null); }}
          onRequestSubmit={saveTeam}
          modalHeading={editingTeam?.id ? 'Edit Team' : 'Add Team'}
          primaryButtonText={saving ? 'Saving...' : 'Save'}
          secondaryButtonText="Cancel"
          primaryButtonDisabled={saving || !editingTeam?.name}
        >
          {editingTeam && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <TextInput
                id="team-name"
                labelText="Name"
                value={editingTeam.name}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditingTeam({ ...editingTeam, name: e.target.value })}
              />
              <TextArea
                id="team-desc"
                labelText="Description"
                value={editingTeam.description || ''}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditingTeam({ ...editingTeam, description: e.target.value })}
              />
              <Select
                id="team-type"
                labelText="Team Type"
                value={editingTeam.team_type || 'standard'}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setEditingTeam({ ...editingTeam, team_type: e.target.value })}
              >
                {TEAM_TYPES.map(t => (
                  <SelectItem key={t} value={t} text={t.replace('_', ' ')} />
                ))}
              </Select>
              {selectedOrg && (
                <Select
                  id="team-dept"
                  labelText="Department"
                  value={editingTeam.department_id || ''}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setEditingTeam({ ...editingTeam, department_id: e.target.value || null })}
                >
                  <SelectItem value="" text="(No department)" />
                  {selectedOrg.departments.map(d => (
                    <SelectItem key={d.id} value={d.id} text={d.name} />
                  ))}
                </Select>
              )}
              <NumberInput
                id="team-max"
                label="Max Members (0 = unlimited)"
                value={editingTeam.max_members || 0}
                onChange={(_e: unknown, state: { value: string | number }) => setEditingTeam({ ...editingTeam, max_members: Number(state.value) || null })}
                min={0}
                max={999}
              />
            </div>
          )}
        </Modal>

        {/* Organization Modal */}
        <Modal
          open={orgModalOpen}
          onRequestClose={() => { setOrgModalOpen(false); setEditingOrg(null); }}
          onRequestSubmit={saveOrg}
          modalHeading={editingOrg?.id ? 'Edit Organization' : 'Add Organization'}
          primaryButtonText={saving ? 'Saving...' : 'Save'}
          secondaryButtonText="Cancel"
          primaryButtonDisabled={saving || !editingOrg?.name}
        >
          {editingOrg && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <TextInput
                id="org-name"
                labelText="Name"
                value={editingOrg.name || ''}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditingOrg({ ...editingOrg, name: e.target.value })}
              />
              <TextInput
                id="org-display"
                labelText="Display Name"
                value={editingOrg.display_name || ''}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditingOrg({ ...editingOrg, display_name: e.target.value })}
              />
              <TextArea
                id="org-desc"
                labelText="Description"
                value={editingOrg.description || ''}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditingOrg({ ...editingOrg, description: e.target.value })}
              />
              <Select
                id="org-type"
                labelText="Organization Type"
                value={editingOrg.org_type || 'internal'}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setEditingOrg({ ...editingOrg, org_type: e.target.value as Organization['org_type'] })}
              >
                {ORG_TYPES.map(t => (
                  <SelectItem key={t} value={t} text={t} />
                ))}
              </Select>
              <TextInput
                id="org-tz"
                labelText="Default Timezone"
                value={editingOrg.default_timezone || 'Europe/London'}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditingOrg({ ...editingOrg, default_timezone: e.target.value })}
              />
              <TextInput
                id="org-lang"
                labelText="Default Language"
                value={editingOrg.default_language || 'en'}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditingOrg({ ...editingOrg, default_language: e.target.value })}
              />
              <TextInput
                id="org-juris"
                labelText="Default Jurisdiction"
                value={editingOrg.default_jurisdiction || 'UK'}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditingOrg({ ...editingOrg, default_jurisdiction: e.target.value })}
              />
              <TextInput
                id="org-currency"
                labelText="Default Currency Code"
                value={editingOrg.default_currency_code || 'GBP'}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditingOrg({ ...editingOrg, default_currency_code: e.target.value })}
              />
            </div>
          )}
        </Modal>
      </div>
    </Theme>
  );
}
