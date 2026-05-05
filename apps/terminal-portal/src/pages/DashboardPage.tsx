import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Tile,
  ClickableTile,
  Grid,
  Column,
  Tag,
  ToastNotification,
} from '@carbon/react';
import {
  Logout,
  UserMultiple,
  DocumentMultiple_01,
  TaskComplete,
  ReportData,
  Email,
  SettingsAdjust,
  CheckmarkOutline,
  FlowModeler,
  Template,
  Chat,
  DataCheck,
  TreeViewAlt,
  PenFountain,
  Security,
  Compare,
  SettingsServices,
  Time,
  Alarm,
  FlagFilled,
  SendAlt,
  GroupAccess,
  Upload,
} from '@carbon/icons-react';
import {
  Analytics,
  Policy,
  Catalog,
  Locked,
  SettingsCheck,
  WarningAlt,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { useRealtime } from '../lib/useRealtime';
import {
  Activity,
  Dashboard as DashboardIcon,
} from '@carbon/icons-react';
import { usersSDK, approvalQueueSDK, chatDraftSDK, featureFlagSDK, cronRegistrySDK, readinessSDK, policySDK, eventBusSDK, observabilitySDK, orgSDK, moduleSDK, rateLimitSDK, portfolioSDK, dlqSDK, gdprSDK, apiKeySDK } from '../lib/sdk';

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [userCount, setUserCount] = useState<number | null>(null);
  const [approvalCount, setApprovalCount] = useState<number | null>(null);
  const [chatDraftCount, setChatDraftCount] = useState<number | null>(null);
  const [activityFeed, setActivityFeed] = useState<Array<{ id: string; text: string; time: string }>>([]);
  const [flagSummary, setFlagSummary] = useState<{ enabled: number; killed: number; total: number } | null>(null);
  const [cronSummary, setCronSummary] = useState<{ healthy: number; warning: number; critical: number; total: number } | null>(null);
  const [readinessCount, setReadinessCount] = useState<number | null>(null);
  const [policySummary, setPolicySummary] = useState<{ total: number; violations24h: number } | null>(null);
  const [eventBusSummary, setEventBusSummary] = useState<{ totalEvents24h: number; channels: number } | null>(null);
  const [healthStatus, setHealthStatus] = useState<{ overallStatus: string; errorsUnresolved: number } | null>(null);
  const [orgSummary, setOrgSummary] = useState<{ orgName: string; depts: number; teams: number; members: number } | null>(null);
  const [moduleSummary, setModuleSummary] = useState<{ total: number; active: number; system: number } | null>(null);
  const [lockedAccountCount, setLockedAccountCount] = useState<number | null>(null);
  const [dlqSummary, setDlqSummary] = useState<{ pending: number; poisonPills: number } | null>(null);
  const [gdprSummary, setGdprSummary] = useState<{ pending: number; overdue: number } | null>(null);
  const [apiKeySummary, setApiKeySummary] = useState<{ total: number; active: number } | null>(null);
  const [toast, setToast] = useState<{ title: string; subtitle: string } | null>(null);

  useEffect(() => {
    usersSDK.list()
      .then((res) => setUserCount(res.pagination?.total ?? 0))
      .catch(() => setUserCount(null));
    approvalQueueSDK.getApprovalCount()
      .then((res) => setApprovalCount(res.count ?? 0))
      .catch(() => setApprovalCount(null));
    chatDraftSDK.listPendingDrafts()
      .then((res) => setChatDraftCount(res.length))
      .catch(() => setChatDraftCount(null));
    featureFlagSDK.list()
      .then((res) => setFlagSummary({ enabled: res.summary.enabled, killed: res.summary.killed, total: res.total }))
      .catch(() => setFlagSummary(null));
    cronRegistrySDK.list()
      .then((res) => setCronSummary({ healthy: res.summary.healthy, warning: res.summary.warning, critical: res.summary.critical, total: res.summary.total }))
      .catch(() => setCronSummary(null));
    readinessSDK.listConfigs()
      .then((res) => setReadinessCount(res.total))
      .catch(() => setReadinessCount(null));
    policySDK.list()
      .then((res) => setPolicySummary({ total: res.total, violations24h: res.totalViolations24h }))
      .catch(() => setPolicySummary(null));
    eventBusSDK.listChannels()
      .then((res) => setEventBusSummary({ totalEvents24h: res.summary.totalEvents24h, channels: res.summary.total }))
      .catch(() => setEventBusSummary(null));
    observabilitySDK.getDashboardStats()
      .then((res) => setHealthStatus({ overallStatus: res.overallStatus, errorsUnresolved: res.errors.totalUnresolved }))
      .catch(() => setHealthStatus(null));
    orgSDK.listOrgs()
      .then((res) => {
        const firstOrg = res.organizations[0];
        if (firstOrg) {
          setOrgSummary({
            orgName: firstOrg.display_name || firstOrg.name,
            depts: firstOrg.department_count || 0,
            teams: firstOrg.team_count || 0,
            members: firstOrg.member_count || 0,
          });
        }
      })
      .catch(() => setOrgSummary(null));
    moduleSDK.listModules()
      .then((res) => setModuleSummary({ total: res.total, active: res.summary.active, system: res.summary.system }))
      .catch(() => setModuleSummary(null));
    rateLimitSDK.listLockedAccounts()
      .then((res) => setLockedAccountCount(res.total))
      .catch(() => setLockedAccountCount(null));
    dlqSDK.getStats()
      .then((res) => setDlqSummary({ pending: res.pending + res.retrying, poisonPills: res.poisonPills }))
      .catch(() => setDlqSummary(null));
    gdprSDK.listRequests({ limit: 1 })
      .then((res) => setGdprSummary({ pending: res.stats.pending, overdue: res.stats.overdue }))
      .catch(() => setGdprSummary(null));
    apiKeySDK.list()
      .then((res) => setApiKeySummary({ total: res.total, active: res.activeCount }))
      .catch(() => setApiKeySummary(null));
  }, []);

  const showToast = useCallback((title: string, subtitle: string) => {
    setToast({ title, subtitle });
    setTimeout(() => setToast(null), 5000);
  }, []);

  // Realtime: activity feed
  useRealtime('terminal:activity', 'user_login', useCallback((payload: any) => {
    const name = payload.user_name ?? payload.email ?? 'A user';
    const entry = { id: `login-${Date.now()}`, text: `${name} logged in`, time: new Date().toISOString() };
    setActivityFeed((prev) => [entry, ...prev].slice(0, 20));
    showToast('User Login', `${name} logged in`);
  }, [showToast]));

  useRealtime('terminal:activity', 'case_updated', useCallback((payload: any) => {
    const entry = { id: `case-${Date.now()}`, text: payload.message ?? 'A case was updated', time: new Date().toISOString() };
    setActivityFeed((prev) => [entry, ...prev].slice(0, 20));
    showToast('Case Updated', payload.message ?? 'A case was updated');
  }, [showToast]));

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const displayName = user.displayName || user.email;

  const tiles = [
    {
      title: 'Users',
      description: userCount !== null ? `${userCount} registered user${userCount !== 1 ? 's' : ''}` : 'Manage platform users and roles',
      icon: <UserMultiple size={24} />,
      href: '/users',
      enabled: true,
    },
    {
      title: 'Invite User',
      description: 'Send an invitation to a new user with role and portal assignment',
      icon: <SendAlt size={24} />,
      href: '/users/invite',
      enabled: true,
    },
    {
      title: 'Invitations',
      description: 'Manage pending, accepted, expired, and revoked invitations',
      icon: <GroupAccess size={24} />,
      href: '/users/invitations',
      enabled: true,
    },
    {
      title: 'Bulk Import',
      description: 'Import multiple users from CSV with automatic invitation sending',
      icon: <Upload size={24} />,
      href: '/users/bulk-import',
      enabled: true,
    },
    {
      title: 'Organization',
      description: orgSummary
        ? `${orgSummary.orgName}: ${orgSummary.depts} dept${orgSummary.depts !== 1 ? 's' : ''}, ${orgSummary.teams} team${orgSummary.teams !== 1 ? 's' : ''}, ${orgSummary.members} member${orgSummary.members !== 1 ? 's' : ''}`
        : 'Manage organizational hierarchy: departments, teams, and members',
      icon: <UserMultiple size={24} />,
      href: '/admin/org-structure',
      enabled: true,
    },
    {
      title: 'Roles & Permissions',
      description: 'Manage roles, permission assignments, and access control',
      icon: <Security size={24} />,
      href: '/admin/roles',
      enabled: true,
    },
    {
      title: 'Permission Audit',
      description: 'Track permission changes and role modifications',
      icon: <Activity size={24} />,
      href: '/admin/permission-audit',
      enabled: true,
    },
    {
      title: 'Approval Queue',
      description: approvalCount !== null && approvalCount > 0
        ? `${approvalCount} item${approvalCount !== 1 ? 's' : ''} pending review`
        : 'Review and approve queued actions',
      icon: <CheckmarkOutline size={24} />,
      href: '/approvals',
      enabled: true,
      badge: approvalCount !== null && approvalCount > 0 ? approvalCount : undefined,
    },
    {
      title: 'Cases',
      description: 'Track acquisition cases and deal flow',
      icon: <TaskComplete size={24} />,
      href: '#',
      enabled: false,
    },
    {
      title: 'Document Templates',
      description: 'Create and manage document generation templates',
      icon: <DocumentMultiple_01 size={24} />,
      href: '/admin/document-templates',
      enabled: true,
    },
    {
      title: 'Audit Log',
      description: 'Review system activity and compliance events',
      icon: <ReportData size={24} />,
      href: '#',
      enabled: false,
    },
    {
      title: 'Email Templates',
      description: 'Manage email templates per language and jurisdiction',
      icon: <Email size={24} />,
      href: '/admin/templates',
      enabled: true,
    },
    {
      title: 'System Configuration',
      description: 'Platform settings and configuration',
      icon: <SettingsAdjust size={24} />,
      href: '/admin/config',
      enabled: true,
    },
    {
      title: 'Playbooks',
      description: 'Create and manage enforcement, escalation, and communication playbooks',
      icon: <FlowModeler size={24} />,
      href: '/playbooks',
      enabled: true,
    },
    {
      title: 'CP Templates',
      description: 'Manage notices, mailbox messages, legal effects, and score messages',
      icon: <Template size={24} />,
      href: '/templates/cp',
      enabled: true,
    },
    {
      title: 'Chat Drafts',
      description: chatDraftCount !== null && chatDraftCount > 0
        ? `${chatDraftCount} draft${chatDraftCount !== 1 ? 's' : ''} pending review`
        : 'Review and approve Q&A chat responses',
      icon: <Chat size={24} />,
      href: '/chat-drafts',
      enabled: true,
      badge: chatDraftCount !== null && chatDraftCount > 0 ? chatDraftCount : undefined,
    },
    {
      title: 'Cross-Check Rules',
      description: 'Configure field-level anomaly detection rules across documents',
      icon: <DataCheck size={24} />,
      href: '/admin/cross-check-rules',
      enabled: true,
    },
    {
      title: 'Document Dependencies',
      description: 'Manage template dependency chains per jurisdiction',
      icon: <TreeViewAlt size={24} />,
      href: '/admin/document-dependencies',
      enabled: true,
    },
    {
      title: 'E-Sign Configuration',
      description: 'Manage signing classes, deadlines, thresholds per document type and jurisdiction',
      icon: <PenFountain size={24} />,
      href: '/admin/esign-config',
      enabled: true,
    },
    {
      title: 'Signing Events',
      description: 'View and manage document signing events across all cases',
      icon: <Security size={24} />,
      href: '/signing',
      enabled: true,
    },
    {
      title: 'Version Diffs',
      description: 'View form submission and annex version diffs across all cases',
      icon: <Compare size={24} />,
      href: '/diffs',
      enabled: true,
    },
    {
      title: 'Diff Configuration',
      description: 'Manage material field patterns, severity levels, and detection rules',
      icon: <SettingsServices size={24} />,
      href: '/admin/diff-config',
      enabled: true,
    },
    {
      title: 'Scheduling Engine',
      description: 'Schedule and manage timed delivery of notices, messages, and documents to counterparties',
      icon: <Time size={24} />,
      href: '/scheduling',
      enabled: true,
    },
    {
      title: 'Deadline Manager',
      description: 'Configure and manage individual deadlines, extensions, and expiry actions per case',
      icon: <Alarm size={24} />,
      href: '/deadlines',
      enabled: true,
    },
    {
      title: 'State Machines',
      description: 'Configure and manage state machine lifecycles for cases, notices, annexes, APA, and signing events',
      icon: <FlowModeler size={24} />,
      href: '/admin/state-machines',
      enabled: true,
    },
    {
      title: 'Feature Flags',
      description: flagSummary
        ? `${flagSummary.enabled} active, ${flagSummary.killed} killed of ${flagSummary.total} flags`
        : 'Manage feature flags, kill switches, and rollout percentages',
      icon: <FlagFilled size={24} />,
      href: '/admin/feature-flags',
      enabled: true,
      badge: flagSummary !== null && flagSummary.killed > 0 ? flagSummary.killed : undefined,
    },
    {
      title: 'Cron Jobs',
      description: cronSummary
        ? `${cronSummary.healthy} healthy, ${cronSummary.warning} warning, ${cronSummary.critical} critical of ${cronSummary.total} jobs`
        : 'Monitor and manage scheduled cron jobs, execution history, and alerts',
      icon: <Alarm size={24} />,
      href: '/admin/cron-jobs',
      enabled: true,
      badge: cronSummary !== null && cronSummary.critical > 0 ? cronSummary.critical : undefined,
    },
    {
      title: 'Readiness Scores',
      description: readinessCount !== null
        ? `${readinessCount} score configuration${readinessCount !== 1 ? 's' : ''} defined`
        : 'Generic scoring engine for APA readiness, case health, company health, and custom scores',
      icon: <Analytics size={24} />,
      href: '/admin/readiness-scores',
      enabled: true,
    },
    {
      title: 'Policies',
      description: policySummary
        ? `${policySummary.total} policies, ${policySummary.violations24h} violations (24h)`
        : 'Business rule engine — database-driven policy enforcement for all portals',
      icon: <Policy size={24} />,
      href: '/admin/policies',
      enabled: true,
      badge: policySummary !== null && policySummary.violations24h > 0 ? policySummary.violations24h : undefined,
    },
    {
      title: 'Event Bus',
      description: eventBusSummary
        ? `${eventBusSummary.channels} channels, ${eventBusSummary.totalEvents24h} events (24h)`
        : 'Central event registry — channels, event types, subscriptions, and live event log',
      icon: <Activity size={24} />,
      href: '/admin/event-bus',
      enabled: true,
      badge: eventBusSummary !== null && eventBusSummary.totalEvents24h > 0 ? eventBusSummary.totalEvents24h : undefined,
    },
    {
      title: 'Module Registry',
      description: moduleSummary
        ? `${moduleSummary.total} modules registered, ${moduleSummary.active} active, ${moduleSummary.system} system`
        : 'Central registry of all platform modules, dependencies, and configurations',
      icon: <Catalog size={24} />,
      href: '/admin/modules',
      enabled: true,
    },
    {
      title: 'Locked Accounts',
      description: lockedAccountCount !== null && lockedAccountCount > 0
        ? `${lockedAccountCount} account${lockedAccountCount !== 1 ? 's' : ''} currently locked`
        : 'No accounts currently locked',
      icon: <Locked size={24} />,
      href: '/admin/locked-accounts',
      enabled: true,
      badge: lockedAccountCount !== null && lockedAccountCount > 0 ? lockedAccountCount : undefined,
    },
    {
      title: 'Rate Limits',
      description: 'Configure brute force protection: max attempts, lockout durations, and scopes',
      icon: <SettingsCheck size={24} />,
      href: '/admin/rate-limits',
      enabled: true,
    },
    {
      title: 'Security Headers',
      description: 'CORS origins, CSP, X-Frame-Options, HSTS, and other security response headers',
      icon: <Policy size={24} />,
      href: '/admin/security-headers',
      enabled: true,
    },
    {
      title: 'System Health',
      description: healthStatus
        ? `${healthStatus.overallStatus === 'healthy' ? 'All systems operational' : healthStatus.overallStatus === 'degraded' ? 'Some services degraded' : 'System issues detected'}${healthStatus.errorsUnresolved > 0 ? `, ${healthStatus.errorsUnresolved} error(s)` : ''}`
        : 'Observability dashboard — health checks, metrics, errors, and system status',
      icon: <DashboardIcon size={24} />,
      href: '/admin/system-health',
      enabled: true,
      badge: healthStatus !== null && healthStatus.errorsUnresolved > 0 ? healthStatus.errorsUnresolved : undefined,
    },
    {
      title: 'Company Lifecycle',
      description: 'Phase pipeline, checklist progression, auto-advance, escalation tracking',
      icon: <Activity size={24} />,
      href: '/admin/lifecycle',
      enabled: true,
    },
    {
      title: 'Industry Verticals',
      description: 'Configure 15+ industry verticals with terminology, KPIs, compliance rules, and module bundles',
      icon: <Catalog size={24} />,
      href: '/admin/verticals',
      enabled: true,
    },
    {
      title: 'Portfolio Intelligence',
      description: 'K-PI engine: benchmarking, KPI aggregation, anomaly detection, synergy tracking across 6000+ companies',
      icon: <Analytics size={24} />,
      href: '/admin/portfolio',
      enabled: true,
    },
    {
      title: 'Dead Letter Queue',
      description: dlqSummary
        ? `${dlqSummary.pending} pending${dlqSummary.poisonPills > 0 ? `, ${dlqSummary.poisonPills} poison pill${dlqSummary.poisonPills !== 1 ? 's' : ''}` : ''}`
        : 'Central error recovery: auto-retry, poison pill detection, manual replay',
      icon: <WarningAlt size={24} />,
      href: '/admin/dlq',
      enabled: true,
      badge: dlqSummary !== null && dlqSummary.pending > 0 ? dlqSummary.pending : undefined,
    },
    {
      title: 'GDPR Compliance',
      description: gdprSummary
        ? `${gdprSummary.pending} pending${gdprSummary.overdue > 0 ? `, ${gdprSummary.overdue} overdue` : ''}`
        : 'Subject Access Requests, data export, erasure, consent management',
      icon: <Locked size={24} />,
      href: '/admin/gdpr',
      enabled: true,
      badge: gdprSummary !== null && (gdprSummary.pending + gdprSummary.overdue) > 0 ? gdprSummary.pending + gdprSummary.overdue : undefined,
    },
    {
      title: 'API Keys',
      description: apiKeySummary
        ? `${apiKeySummary.active} active keys of ${apiKeySummary.total} total`
        : 'Machine-to-machine authentication, scoped permissions, rate limits',
      icon: <Security size={24} />,
      href: '/admin/api-keys',
      enabled: true,
      badge: apiKeySummary !== null && apiKeySummary.active > 0 ? apiKeySummary.active : undefined,
    },
    {
      title: 'Audit Chain',
      description: 'SHA-256 hash chain integrity verification, ICC compliance reports',
      icon: <DataCheck size={24} />,
      href: '/admin/audit-chain',
      enabled: true,
    },
    {
      title: 'Cache',
      description: 'Redis cache statistics, TTL configuration, invalidation',
      icon: <DataCheck size={24} />,
      href: '/admin/cache',
      enabled: true,
    },
    {
      title: 'Batch API',
      description: 'Batch execution statistics, configuration, rate limits',
      icon: <DataCheck size={24} />,
      href: '/admin/batch-api',
      enabled: true,
    },
    {
      title: 'Event Tracking',
      description: 'Universal event tracking analytics, sessions, funnel analysis',
      icon: <DataCheck size={24} />,
      href: '/admin/tracking',
      enabled: true,
    },
    {
      title: 'Data Warehouse',
      description: 'Daily/weekly/monthly rollups, ML feature store, export, aggregation crons',
      icon: <DataCheck size={24} />,
      href: '/admin/warehouse',
      enabled: true,
    },
    {
      title: 'Behavioral Analytics',
      description: 'BRS scores, cooperation/pressure analysis, director archetypes, enforcement intelligence',
      icon: <DataCheck size={24} />,
      href: '/admin/behavioral',
      enabled: true,
    },
    {
      title: 'Portfolio Intelligence',
      description: 'Cross-portfolio benchmarks, predictions, recommendations, peer groups, best practices',
      icon: <DataCheck size={24} />,
      href: '/admin/intelligence',
      enabled: true,
    },
    {
      title: 'Custom Dashboards',
      description: 'Build custom dashboards with 24 widget types, templates, drag & drop layout',
      icon: <DataCheck size={24} />,
      href: '/admin/dashboards',
      enabled: true,
    },
    {
      title: 'Data Lineage & Quality',
      description: 'Data source registry, lineage graph, isolation policies, quality scores, table lookup',
      icon: <DataCheck size={24} />,
      href: '/admin/data-lineage',
      enabled: true,
    },
    {
      title: 'Data Catalog',
      description: 'Full metadata catalog: tables, columns, glossary, 37 integrations, search across everything',
      icon: <DataCheck size={24} />,
      href: '/admin/data-catalog',
      enabled: true,
    },
    {
      title: 'External Enrichment',
      description: 'Companies House, Bloomberg, Creditsafe, D&B — unified API, cache, cost tracking',
      icon: <DataCheck size={24} />,
      href: '/admin/enrichment',
      enabled: true,
    },
    {
      title: 'Company Integrations',
      description: '25 providers: Shopify, Google Analytics, Meta Ads, etc. — per company, strict isolation',
      icon: <DataCheck size={24} />,
      href: '/admin/company-integrations',
      enabled: true,
    },
    {
      title: 'API Documentation',
      description: 'OpenAPI 3.1 specs for all endpoints, coverage report, Swagger UI',
      icon: <DataCheck size={24} />,
      href: '/admin/api-docs',
      enabled: true,
    },
    {
      title: 'AI Observability',
      description: 'Kimi K2.5 AI: error patterns, anomaly alerts, performance bottlenecks, security, debug assistant',
      icon: <DataCheck size={24} />,
      href: '/admin/ai-observability',
      enabled: true,
    },
    {
      title: 'CP Portal Config',
      description: '56 file types, correction requests, delivery rules, annex schedules, jurisdiction calendar',
      icon: <DataCheck size={24} />,
      href: '/admin/cp-config',
      enabled: true,
    },
  ];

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
            kind="info"
            title={toast.title}
            subtitle={toast.subtitle}
            lowContrast
            onCloseButtonClick={() => setToast(null)}
            style={{ position: 'fixed', top: '1rem', right: '1rem', zIndex: 9999 }}
          />
        )}

        <Tile className="dashboard-welcome">
          <h3>Welcome back, {displayName}</h3>
          <span className="role-badge">{user.role}</span>
        </Tile>

        <Grid className="dashboard-grid" narrow>
          {tiles.map((tile) => (
            <Column key={tile.title} sm={4} md={4} lg={4}>
              {tile.enabled ? (
                <ClickableTile
                  className="dashboard-tile"
                  onClick={() => navigate(tile.href)}
                >
                  <div className="dashboard-tile__icon">
                    {tile.icon}
                    {'badge' in tile && tile.badge ? (
                      <Tag type="red" size="sm" style={{ marginLeft: '0.5rem' }}>
                        {tile.badge}
                      </Tag>
                    ) : null}
                  </div>
                  <div className="dashboard-tile__title">{tile.title}</div>
                  <div className="dashboard-tile__desc">{tile.description}</div>
                </ClickableTile>
              ) : (
                <Tile className="dashboard-tile" style={{ opacity: 0.5 }}>
                  <div className="dashboard-tile__icon">{tile.icon}</div>
                  <div className="dashboard-tile__title">{tile.title}</div>
                  <div className="dashboard-tile__desc">
                    {tile.description} &mdash; Coming soon
                  </div>
                </Tile>
              )}
            </Column>
          ))}
        </Grid>

        {activityFeed.length > 0 && (
          <Tile style={{ marginTop: '1.5rem' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.75rem' }}>
              Live Activity
            </h3>
            <div>
              {activityFeed.map((entry) => (
                <div key={entry.id} style={{ padding: '0.5rem 0', borderBottom: '1px solid #e0e0e0', fontSize: '0.875rem' }}>
                  <span>{entry.text}</span>
                  <span style={{ float: 'right', color: '#6f6f6f' }}>
                    {new Date(entry.time).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </Tile>
        )}
      </div>
    </Theme>
  );
}
