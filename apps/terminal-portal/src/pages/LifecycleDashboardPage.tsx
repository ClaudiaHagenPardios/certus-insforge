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
  Tag,
  Button,
  InlineLoading,
  ToastNotification,
  DataTable,
  Table,
  TableHead,
  TableRow,
  TableHeader,
  TableBody,
  TableCell,
  Modal,
  TextArea,
  ProgressBar,
  Breadcrumb,
  BreadcrumbItem,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
} from '@carbon/react';
import {
  Logout,
  ArrowRight,
  ArrowLeft,
  Checkmark,
  Close,
  Warning,
  WarningAlt,
  InProgress,
  Time,
  ChevronRight,
  Settings,
  Renew,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { lifecycleSDK } from '../lib/sdk';
import type {
  LifecycleOverview,
  LifecycleProgress,
  LifecycleChecklistItem,
  LifecycleTransition,
} from '../sdk/index';

const STATUS_COLORS: Record<string, string> = {
  on_track: 'green',
  warning: 'warm-gray',
  overdue: 'red',
  escalated: 'red',
  blocked: 'purple',
  completed: 'blue',
};

const STATUS_LABELS: Record<string, string> = {
  on_track: 'On Track',
  warning: 'Warning',
  overdue: 'Overdue',
  escalated: 'Escalated',
  blocked: 'Blocked',
  completed: 'Completed',
};

export default function LifecycleDashboardPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<LifecycleOverview | null>(null);
  const [selectedCompany, setSelectedCompany] = useState<string | null>(null);
  const [companyProgress, setCompanyProgress] = useState<LifecycleProgress | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [evaluating, setEvaluating] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'success' | 'error' | 'warning'; title: string; subtitle: string } | null>(null);

  // Modals
  const [advanceModal, setAdvanceModal] = useState(false);
  const [revertModal, setRevertModal] = useState(false);
  const [revertReason, setRevertReason] = useState('');
  const [advanceReason, setAdvanceReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const showToast = useCallback((kind: 'success' | 'error' | 'warning', title: string, subtitle: string) => {
    setToast({ kind, title, subtitle });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const loadOverview = useCallback(async () => {
    try {
      setLoading(true);
      const data = await lifecycleSDK.listOverview();
      setOverview(data);
    } catch (err) {
      showToast('error', 'Load Error', err instanceof Error ? err.message : 'Failed to load lifecycle overview');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadCompanyDetail = useCallback(async (companyId: string) => {
    try {
      setDetailLoading(true);
      setSelectedCompany(companyId);
      const data = await lifecycleSDK.getProgress(companyId);
      setCompanyProgress(data);
    } catch (err) {
      showToast('error', 'Load Error', err instanceof Error ? err.message : 'Failed to load company detail');
    } finally {
      setDetailLoading(false);
    }
  }, [showToast]);

  const handleEvaluate = useCallback(async (companyId: string) => {
    try {
      setEvaluating(companyId);
      await lifecycleSDK.evaluate(companyId);
      showToast('success', 'Evaluated', 'Lifecycle evaluation completed');
      await loadOverview();
      if (selectedCompany === companyId) {
        await loadCompanyDetail(companyId);
      }
    } catch (err) {
      showToast('error', 'Evaluate Error', err instanceof Error ? err.message : 'Evaluation failed');
    } finally {
      setEvaluating(null);
    }
  }, [showToast, loadOverview, loadCompanyDetail, selectedCompany]);

  const handleAdvance = useCallback(async () => {
    if (!selectedCompany) return;
    try {
      setActionLoading(true);
      await lifecycleSDK.advance(selectedCompany, advanceReason || undefined);
      showToast('success', 'Phase Advanced', 'Company moved to next phase');
      setAdvanceModal(false);
      setAdvanceReason('');
      await loadOverview();
      await loadCompanyDetail(selectedCompany);
    } catch (err) {
      showToast('error', 'Advance Error', err instanceof Error ? err.message : 'Failed to advance phase');
    } finally {
      setActionLoading(false);
    }
  }, [selectedCompany, advanceReason, showToast, loadOverview, loadCompanyDetail]);

  const handleRevert = useCallback(async () => {
    if (!selectedCompany || !revertReason.trim()) return;
    try {
      setActionLoading(true);
      await lifecycleSDK.revert(selectedCompany, revertReason);
      showToast('success', 'Phase Reverted', 'Company moved to previous phase');
      setRevertModal(false);
      setRevertReason('');
      await loadOverview();
      await loadCompanyDetail(selectedCompany);
    } catch (err) {
      showToast('error', 'Revert Error', err instanceof Error ? err.message : 'Failed to revert phase');
    } finally {
      setActionLoading(false);
    }
  }, [selectedCompany, revertReason, showToast, loadOverview, loadCompanyDetail]);

  const handleCompleteItem = useCallback(async (itemId: string, completed: boolean) => {
    if (!selectedCompany) return;
    try {
      await lifecycleSDK.completeItem(selectedCompany, itemId, undefined, completed);
      showToast('success', completed ? 'Item Completed' : 'Item Uncompleted', 'Checklist item updated');
      await loadCompanyDetail(selectedCompany);
      await loadOverview();
    } catch (err) {
      showToast('error', 'Update Error', err instanceof Error ? err.message : 'Failed to update item');
    }
  }, [selectedCompany, showToast, loadCompanyDetail, loadOverview]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div>
      <Theme theme="g100">
        <Header aria-label="Terminal Portal">
          <HeaderName href="/dashboard" prefix="Certus">
            Terminal Portal
          </HeaderName>
          <HeaderGlobalBar>
            <span style={{ display: 'flex', alignItems: 'center', color: '#c6c6c6', fontSize: '0.875rem', paddingRight: '0.5rem' }}>
              {user.email}
            </span>
            <HeaderGlobalAction aria-label="Sign Out" onClick={handleSignOut}>
              <Logout size={20} />
            </HeaderGlobalAction>
          </HeaderGlobalBar>
        </Header>
      </Theme>

      <main style={{ padding: '4rem 2rem 2rem' }}>
        {toast && (
          <div style={{ position: 'fixed', top: '3.5rem', right: '1rem', zIndex: 9999 }}>
            <ToastNotification
              kind={toast.kind}
              title={toast.title}
              subtitle={toast.subtitle}
              timeout={5000}
              onClose={() => setToast(null)}
            />
          </div>
        )}

        <Breadcrumb style={{ marginBottom: '1rem' }}>
          <BreadcrumbItem href="/dashboard">Dashboard</BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Lifecycle</BreadcrumbItem>
        </Breadcrumb>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 600 }}>Company Lifecycle</h1>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button
              kind="ghost"
              size="sm"
              renderIcon={Settings}
              onClick={() => navigate('/admin/lifecycle/config')}
            >
              Configure Phases
            </Button>
            <Button
              kind="ghost"
              size="sm"
              renderIcon={Renew}
              onClick={loadOverview}
            >
              Refresh
            </Button>
          </div>
        </div>

        {loading ? (
          <InlineLoading description="Loading lifecycle overview..." />
        ) : overview ? (
          <Grid>
            {/* Phase Pipeline */}
            <Column lg={16} md={8} sm={4} style={{ marginBottom: '1.5rem' }}>
              <Tile style={{ padding: '1.5rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>Phase Pipeline</h3>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {overview.phases.map((phase) => {
                    const pct = overview.summary.totalCompanies > 0
                      ? Math.round((phase.companyCount / overview.summary.totalCompanies) * 100)
                      : 0;
                    return (
                      <div
                        key={phase.key}
                        style={{
                          flex: '1 1 180px',
                          minWidth: '180px',
                          padding: '1rem',
                          borderRadius: '4px',
                          border: `2px solid ${phase.color}`,
                          backgroundColor: `${phase.color}10`,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                          <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>{phase.name}</span>
                          <span style={{ fontSize: '1.25rem', fontWeight: 700, color: phase.color }}>{phase.companyCount}</span>
                        </div>
                        <ProgressBar
                          value={pct}
                          max={100}
                          size="small"
                          status={phase.overdueCount > 0 ? 'error' : 'active'}
                        />
                        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                          {phase.overdueCount > 0 && (
                            <Tag type="red" size="sm">{phase.overdueCount} overdue</Tag>
                          )}
                          {phase.warningCount > 0 && (
                            <Tag type="warm-gray" size="sm">{phase.warningCount} warning</Tag>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Tile>
            </Column>

            {/* Summary Stats */}
            <Column lg={4} md={2} sm={4} style={{ marginBottom: '1rem' }}>
              <Tile style={{ padding: '1rem', textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', fontWeight: 700 }}>{overview.summary.totalCompanies}</div>
                <div style={{ fontSize: '0.75rem', color: '#525252' }}>Total Companies</div>
              </Tile>
            </Column>
            <Column lg={4} md={2} sm={4} style={{ marginBottom: '1rem' }}>
              <Tile style={{ padding: '1rem', textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', fontWeight: 700, color: '#198038' }}>{overview.summary.totalOnTrack}</div>
                <div style={{ fontSize: '0.75rem', color: '#525252' }}>On Track</div>
              </Tile>
            </Column>
            <Column lg={4} md={2} sm={4} style={{ marginBottom: '1rem' }}>
              <Tile style={{ padding: '1rem', textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', fontWeight: 700, color: '#f1c21b' }}>{overview.summary.totalWarning}</div>
                <div style={{ fontSize: '0.75rem', color: '#525252' }}>Warning</div>
              </Tile>
            </Column>
            <Column lg={4} md={2} sm={4} style={{ marginBottom: '1rem' }}>
              <Tile style={{ padding: '1rem', textAlign: 'center' }}>
                <div style={{ fontSize: '2rem', fontWeight: 700, color: '#da1e28' }}>{overview.summary.totalOverdue + overview.summary.totalEscalated}</div>
                <div style={{ fontSize: '0.75rem', color: '#525252' }}>Overdue / Escalated</div>
              </Tile>
            </Column>

            {/* Company List and Detail */}
            <Column lg={selectedCompany ? 8 : 16} md={selectedCompany ? 4 : 8} sm={4} style={{ marginBottom: '1rem' }}>
              <Tile style={{ padding: '1rem' }}>
                <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>Companies</h3>
                <div style={{ maxHeight: '500px', overflowY: 'auto' }}>
                  {overview.companies.map((company) => (
                    <ClickableTile
                      key={company.companyId}
                      onClick={() => loadCompanyDetail(company.companyId)}
                      style={{
                        marginBottom: '0.5rem',
                        border: selectedCompany === company.companyId ? '2px solid #0f62fe' : '1px solid #e0e0e0',
                        padding: '0.75rem',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{company.companyName}</div>
                          <div style={{ fontSize: '0.75rem', color: '#525252' }}>
                            {company.industry} | {company.daysInPhase}d in phase
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <Tag type={STATUS_COLORS[company.status] || 'gray'} size="sm">
                            {STATUS_LABELS[company.status] || company.status}
                          </Tag>
                          <div
                            style={{
                              width: '8px',
                              height: '8px',
                              borderRadius: '50%',
                              backgroundColor: company.phaseColor,
                            }}
                          />
                          <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                            {company.phaseName}
                          </span>
                          <span style={{ fontSize: '0.75rem', color: '#525252' }}>
                            {company.completionPct}%
                          </span>
                          <Button
                            kind="ghost"
                            size="sm"
                            hasIconOnly
                            renderIcon={Renew}
                            iconDescription="Evaluate"
                            disabled={evaluating === company.companyId}
                            onClick={(e: React.MouseEvent) => {
                              e.stopPropagation();
                              handleEvaluate(company.companyId);
                            }}
                          />
                          <ChevronRight size={16} />
                        </div>
                      </div>
                    </ClickableTile>
                  ))}
                  {overview.companies.length === 0 && (
                    <p style={{ color: '#525252', textAlign: 'center', padding: '2rem' }}>
                      No companies with lifecycle tracking
                    </p>
                  )}
                </div>
              </Tile>
            </Column>

            {/* Company Detail Panel */}
            {selectedCompany && (
              <Column lg={8} md={4} sm={4} style={{ marginBottom: '1rem' }}>
                {detailLoading ? (
                  <Tile style={{ padding: '2rem', textAlign: 'center' }}>
                    <InlineLoading description="Loading company detail..." />
                  </Tile>
                ) : companyProgress ? (
                  <Tile style={{ padding: '1rem' }}>
                    {/* Phase Progress Bar */}
                    <div style={{ marginBottom: '1rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                        <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>{companyProgress.phaseName}</h3>
                        <Button
                          kind="ghost"
                          size="sm"
                          hasIconOnly
                          renderIcon={Close}
                          iconDescription="Close"
                          onClick={() => { setSelectedCompany(null); setCompanyProgress(null); }}
                        />
                      </div>
                      <Tag type={STATUS_COLORS[companyProgress.status] || 'gray'} size="sm">
                        {STATUS_LABELS[companyProgress.status] || companyProgress.status}
                      </Tag>
                      {companyProgress.daysInPhase !== undefined && (
                        <span style={{ marginLeft: '0.5rem', fontSize: '0.75rem', color: '#525252' }}>
                          {companyProgress.daysInPhase} days in phase
                          {companyProgress.targetDays ? ` (target: ${companyProgress.targetDays}d)` : ''}
                        </span>
                      )}
                    </div>

                    {/* Phase Timeline */}
                    <div style={{ display: 'flex', gap: '2px', marginBottom: '1rem' }}>
                      {companyProgress.phaseTimeline.map((pt) => (
                        <div
                          key={pt.key}
                          style={{
                            flex: 1,
                            height: '6px',
                            borderRadius: '3px',
                            backgroundColor: pt.isCompleted ? pt.color : pt.isCurrent ? pt.color : '#e0e0e0',
                            opacity: pt.isCompleted || pt.isCurrent ? 1 : 0.3,
                          }}
                          title={pt.name}
                        />
                      ))}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                      {companyProgress.phaseTimeline.map((pt) => (
                        <span
                          key={pt.key}
                          style={{
                            fontSize: '0.625rem',
                            color: pt.isCurrent ? pt.color : '#525252',
                            fontWeight: pt.isCurrent ? 700 : 400,
                            flex: 1,
                            textAlign: 'center',
                          }}
                        >
                          {pt.name}
                        </span>
                      ))}
                    </div>

                    {/* Completion */}
                    <div style={{ marginBottom: '1rem' }}>
                      <ProgressBar
                        value={companyProgress.completionPct}
                        max={100}
                        label={`Checklist: ${companyProgress.completedCount}/${companyProgress.totalItems} (${companyProgress.completionPct}%)`}
                        size="small"
                      />
                    </div>

                    {/* Checklist */}
                    <Tabs>
                      <TabList aria-label="Company detail tabs">
                        <Tab>Checklist</Tab>
                        <Tab>History</Tab>
                      </TabList>
                      <TabPanels>
                        <TabPanel>
                          <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                            {companyProgress.checklist.map((item: LifecycleChecklistItem) => (
                              <div
                                key={item.id}
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  padding: '0.5rem 0',
                                  borderBottom: '1px solid #e0e0e0',
                                }}
                              >
                                <div style={{ flex: 1 }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    {item.completed ? (
                                      <Checkmark size={16} style={{ color: '#198038' }} />
                                    ) : item.isBlocking ? (
                                      <Warning size={16} style={{ color: '#da1e28' }} />
                                    ) : (
                                      <InProgress size={16} style={{ color: '#525252' }} />
                                    )}
                                    <span style={{
                                      fontSize: '0.875rem',
                                      fontWeight: item.isRequired ? 600 : 400,
                                      textDecoration: item.completed ? 'line-through' : 'none',
                                      color: item.completed ? '#525252' : 'inherit',
                                    }}>
                                      {item.title}
                                    </span>
                                  </div>
                                  <div style={{ fontSize: '0.625rem', color: '#525252', marginLeft: '1.5rem' }}>
                                    <Tag type={item.isRequired ? 'red' : 'gray'} size="sm" style={{ marginRight: '0.25rem' }}>
                                      {item.isRequired ? 'Required' : 'Optional'}
                                    </Tag>
                                    {item.isBlocking && <Tag type="red" size="sm" style={{ marginRight: '0.25rem' }}>Blocking</Tag>}
                                    <Tag type="cool-gray" size="sm">{item.verificationType}</Tag>
                                    {item.autoVerified && <Tag type="teal" size="sm" style={{ marginLeft: '0.25rem' }}>Auto</Tag>}
                                  </div>
                                </div>
                                <Button
                                  kind={item.completed ? 'ghost' : 'primary'}
                                  size="sm"
                                  onClick={() => handleCompleteItem(item.id, !item.completed)}
                                >
                                  {item.completed ? 'Undo' : 'Complete'}
                                </Button>
                              </div>
                            ))}
                          </div>
                        </TabPanel>
                        <TabPanel>
                          <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                            {(companyProgress.transitions || []).map((t: LifecycleTransition) => (
                              <div
                                key={t.id}
                                style={{
                                  padding: '0.5rem 0',
                                  borderBottom: '1px solid #e0e0e0',
                                }}
                              >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                  {t.transitionType === 'advance' ? (
                                    <ArrowRight size={16} style={{ color: '#198038' }} />
                                  ) : t.transitionType === 'revert' ? (
                                    <ArrowLeft size={16} style={{ color: '#da1e28' }} />
                                  ) : (
                                    <Time size={16} />
                                  )}
                                  <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>
                                    {t.fromPhase} {t.transitionType === 'revert' ? '<-' : '->'} {t.toPhase}
                                  </span>
                                  <Tag type={t.transitionType === 'advance' ? 'green' : 'red'} size="sm">
                                    {t.transitionType}
                                  </Tag>
                                </div>
                                <div style={{ fontSize: '0.75rem', color: '#525252', marginLeft: '1.5rem' }}>
                                  {t.triggeredByType === 'system' ? 'Auto' : t.triggeredBy} |{' '}
                                  {new Date(t.createdAt).toLocaleDateString()} |{' '}
                                  {t.daysInPreviousPhase}d in previous | {t.completionPct}% complete
                                </div>
                                {t.reason && (
                                  <div style={{ fontSize: '0.75rem', color: '#525252', marginLeft: '1.5rem', fontStyle: 'italic' }}>
                                    {t.reason}
                                  </div>
                                )}
                              </div>
                            ))}
                            {(!companyProgress.transitions || companyProgress.transitions.length === 0) && (
                              <p style={{ color: '#525252', textAlign: 'center', padding: '1rem' }}>No transitions recorded</p>
                            )}
                          </div>
                        </TabPanel>
                      </TabPanels>
                    </Tabs>

                    {/* Action Buttons */}
                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem', justifyContent: 'flex-end' }}>
                      <Button
                        kind="danger--tertiary"
                        size="sm"
                        renderIcon={ArrowLeft}
                        onClick={() => setRevertModal(true)}
                      >
                        Revert Phase
                      </Button>
                      <Button
                        kind="primary"
                        size="sm"
                        renderIcon={ArrowRight}
                        onClick={() => setAdvanceModal(true)}
                      >
                        Advance Phase
                      </Button>
                    </div>
                  </Tile>
                ) : null}
              </Column>
            )}
          </Grid>
        ) : (
          <p>No lifecycle data available.</p>
        )}

        {/* Advance Modal */}
        <Modal
          open={advanceModal}
          modalHeading="Advance Phase"
          primaryButtonText={actionLoading ? 'Advancing...' : 'Advance'}
          secondaryButtonText="Cancel"
          onRequestSubmit={handleAdvance}
          onRequestClose={() => setAdvanceModal(false)}
          primaryButtonDisabled={actionLoading}
        >
          <p style={{ marginBottom: '1rem' }}>
            Are you sure you want to advance this company to the next lifecycle phase?
          </p>
          <TextArea
            id="advance-reason"
            labelText="Reason (optional)"
            value={advanceReason}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setAdvanceReason(e.target.value)}
            placeholder="Why are you advancing this company?"
          />
        </Modal>

        {/* Revert Modal */}
        <Modal
          open={revertModal}
          modalHeading="Revert Phase"
          primaryButtonText={actionLoading ? 'Reverting...' : 'Revert'}
          secondaryButtonText="Cancel"
          onRequestSubmit={handleRevert}
          onRequestClose={() => setRevertModal(false)}
          primaryButtonDisabled={actionLoading || !revertReason.trim()}
          danger
        >
          <p style={{ marginBottom: '1rem' }}>
            Are you sure you want to revert this company to the previous lifecycle phase? A reason is required.
          </p>
          <TextArea
            id="revert-reason"
            labelText="Reason (required)"
            value={revertReason}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setRevertReason(e.target.value)}
            placeholder="Why are you reverting this company?"
            invalid={revertModal && !revertReason.trim()}
            invalidText="Reason is required for phase revert"
          />
        </Modal>
      </main>
    </div>
  );
}
