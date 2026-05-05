import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './lib/AuthContext';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import UsersPage from './pages/UsersPage';
import UserDetailPage from './pages/UserDetailPage';
import EmailTemplatesPage from './pages/EmailTemplatesPage';
import EmailTemplateEditPage from './pages/EmailTemplateEditPage';
import SystemConfigPage from './pages/SystemConfigPage';
import ApprovalsPage from './pages/ApprovalsPage';
import AnomalyFindingsPage from './pages/AnomalyFindingsPage';
import CaseConfigPage from './pages/CaseConfigPage';
import PlaybooksPage from './pages/PlaybooksPage';
import PlaybookEditorPage from './pages/PlaybookEditorPage';
import CasePlaybookPage from './pages/CasePlaybookPage';
import CPTemplatesPage from './pages/CPTemplatesPage';
import ChatDraftReviewPage from './pages/ChatDraftReviewPage';
import DocumentTemplatesPage from './pages/DocumentTemplatesPage';
import FormFieldsEditorPage from './pages/FormFieldsEditorPage';
import DocumentAssignmentsPage from './pages/DocumentAssignmentsPage';
import CrossCheckRulesPage from './pages/CrossCheckRulesPage';
import FieldAuditPage from './pages/FieldAuditPage';
import DocumentDependenciesPage from './pages/DocumentDependenciesPage';
import ESignConfigPage from './pages/ESignConfigPage';
import SigningEventsPage from './pages/SigningEventsPage';
import VersionDiffsPage from './pages/VersionDiffsPage';
import DiffConfigPage from './pages/DiffConfigPage';
import SchedulingPage from './pages/SchedulingPage';
import DeadlineManagerPage from './pages/DeadlineManagerPage';
import StateMachineEditorPage from './pages/StateMachineEditorPage';
import StateMachineConfigPage from './pages/StateMachineConfigPage';
import EntityStatePage from './pages/EntityStatePage';
import FeatureFlagsPage from './pages/FeatureFlagsPage';
import FeatureFlagDetailPage from './pages/FeatureFlagDetailPage';
import CronRegistryPage from './pages/CronRegistryPage';
import CronJobDetailPage from './pages/CronJobDetailPage';
import ReadinessConfigsPage from './pages/ReadinessConfigsPage';
import ReadinessConfigEditorPage from './pages/ReadinessConfigEditorPage';
import ReadinessScorePage from './pages/ReadinessScorePage';
import PoliciesPage from './pages/PoliciesPage';
import PolicyDetailPage from './pages/PolicyDetailPage';
import PolicyViolationsPage from './pages/PolicyViolationsPage';
import EventBusPage from './pages/EventBusPage';
import EventLogPage from './pages/EventLogPage';
import SystemHealthPage from './pages/SystemHealthPage';
import ErrorsPage from './pages/ErrorsPage';
import OrgStructurePage from './pages/OrgStructurePage';
import TeamDetailPage from './pages/TeamDetailPage';
import UserInvitePage from './pages/UserInvitePage';
import InvitationsPage from './pages/InvitationsPage';
import UserProfileEditorPage from './pages/UserProfileEditorPage';
import MFAManagementPage from './pages/MFAManagementPage';
import UserActivityPage from './pages/UserActivityPage';
import BulkImportPage from './pages/BulkImportPage';
import RolesPage from './pages/RolesPage';
import RoleEditorPage from './pages/RoleEditorPage';
import PermissionMatrixPage from './pages/PermissionMatrixPage';
import PermissionAuditPage from './pages/PermissionAuditPage';
import ModuleRegistryPage from './pages/ModuleRegistryPage';
import ModuleDetailPage from './pages/ModuleDetailPage';
import CompanyModulesPage from './pages/CompanyModulesPage';
import LockedAccountsPage from './pages/LockedAccountsPage';
import RateLimitConfigPage from './pages/RateLimitConfigPage';
import SecurityHeadersPage from './pages/SecurityHeadersPage';
import FieldPermissionsPage from './pages/FieldPermissionsPage';
import TempAccessPage from './pages/TempAccessPage';
import IPRestrictionsPage from './pages/IPRestrictionsPage';
import RequestTracesPage from './pages/RequestTracesPage';
import TranslationManagerPage from './pages/TranslationManagerPage';
import LocaleManagerPage from './pages/LocaleManagerPage';
import LifecycleDashboardPage from './pages/LifecycleDashboardPage';
import LifecycleConfigPage from './pages/LifecycleConfigPage';
import VerticalConfigPage from './pages/VerticalConfigPage';
import DataImportWizardPage from './pages/DataImportWizardPage';
import SyncDashboardPage from './pages/SyncDashboardPage';
import PortfolioDashboardPage from './pages/PortfolioDashboardPage';
import PortfolioBenchmarkPage from './pages/PortfolioBenchmarkPage';
import PortfolioAnomaliesPage from './pages/PortfolioAnomaliesPage';
import PortfolioSynergiesPage from './pages/PortfolioSynergiesPage';
import PortfolioCompanyReportPage from './pages/PortfolioCompanyReportPage';
import DLQDashboardPage from './pages/DLQDashboardPage';
import DLQConfigPage from './pages/DLQConfigPage';
import GDPRDashboardPage from './pages/GDPRDashboardPage';
import GDPRRequestDetailPage from './pages/GDPRRequestDetailPage';
import GDPRConfigPage from './pages/GDPRConfigPage';
import GDPRConsentPage from './pages/GDPRConsentPage';
import APIKeysPage from './pages/APIKeysPage';
import APIKeyDetailPage from './pages/APIKeyDetailPage';
import AuditChainPage from './pages/AuditChainPage';
import CacheDashboardPage from './pages/CacheDashboardPage';
import PIIEncryptionPage from './pages/PIIEncryptionPage';
import CircuitBreakerPage from './pages/CircuitBreakerPage';
import BatchStatsPage from './pages/BatchStatsPage';
import TrackingDashboardPage from './pages/TrackingDashboardPage';
import TrackingConfigPage from './pages/TrackingConfigPage';
import WarehouseDashboardPage from './pages/WarehouseDashboardPage';
import BehavioralDashboardPage from './pages/BehavioralDashboardPage';
import IntelligenceDashboardPage from './pages/IntelligenceDashboardPage';
import CustomDashboardsPage from './pages/CustomDashboardsPage';
import DashboardViewPage from './pages/DashboardViewPage';
import DataLineagePage from './pages/DataLineagePage';
import DataCatalogPage from './pages/DataCatalogPage';
import EnrichmentPage from './pages/EnrichmentPage';
import CompanyIntegrationsPage from './pages/CompanyIntegrationsPage';
import APIDocsPage from './pages/APIDocsPage';
import AIObservabilityPage from './pages/AIObservabilityPage';
import AIProvidersPage from './pages/AIProvidersPage';
import GatewayHealthPage from './pages/GatewayHealthPage';
import EntityGraphPage from './pages/EntityGraphPage';
import ContractViolationsPage from './pages/ContractViolationsPage';
import KnowledgeBasePage from './pages/KnowledgeBasePage';
import ExplainabilityPage from './pages/ExplainabilityPage';
import PolicyEnforcementPage from './pages/PolicyEnforcementPage';
import CPConfigAdminPage from './pages/CPConfigAdminPage';
import ComponentPreviewPage from './pages/ComponentPreviewPage';

// Terminal Window System
import { TerminalShell } from './shell/TerminalShell';
import { ModulePicker } from './panels/ModulePicker';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LoginPage />} />

      {/* Terminal Workspace — new panel system */}
      {/* In Electron: no auth gate (safeStorage handles auth). In web: ProtectedRoute. */}
      <Route
        path="/workspace"
        element={
          window.electronAPI ? (
            <><TerminalShell /><ModulePicker /></>
          ) : (
            <ProtectedRoute>
              <TerminalShell />
              <ModulePicker />
            </ProtectedRoute>
          )
        }
      />

      {/* Existing routes — all preserved */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/users"
        element={
          <ProtectedRoute>
            <UsersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/users/invite"
        element={
          <ProtectedRoute>
            <UserInvitePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/users/invitations"
        element={
          <ProtectedRoute>
            <InvitationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/users/bulk-import"
        element={
          <ProtectedRoute>
            <BulkImportPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/users/:id"
        element={
          <ProtectedRoute>
            <UserDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/users/:id/edit"
        element={
          <ProtectedRoute>
            <UserProfileEditorPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/users/:id/mfa"
        element={
          <ProtectedRoute>
            <MFAManagementPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/users/:id/activity"
        element={
          <ProtectedRoute>
            <UserActivityPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/email-templates"
        element={
          <ProtectedRoute>
            <EmailTemplatesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/email-templates/:id"
        element={
          <ProtectedRoute>
            <EmailTemplateEditPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/config"
        element={
          <ProtectedRoute>
            <SystemConfigPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/approvals"
        element={
          <ProtectedRoute>
            <ApprovalsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/cases/:caseId/anomalies"
        element={
          <ProtectedRoute>
            <AnomalyFindingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/cases/:caseId/config"
        element={
          <ProtectedRoute>
            <CaseConfigPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/playbooks"
        element={
          <ProtectedRoute>
            <PlaybooksPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/playbooks/:id"
        element={
          <ProtectedRoute>
            <PlaybookEditorPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/cases/:caseId/playbook"
        element={
          <ProtectedRoute>
            <CasePlaybookPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/templates/cp"
        element={
          <ProtectedRoute>
            <CPTemplatesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/chat-drafts"
        element={
          <ProtectedRoute>
            <ChatDraftReviewPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/document-templates"
        element={
          <ProtectedRoute>
            <DocumentTemplatesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/document-templates/:templateId/fields"
        element={
          <ProtectedRoute>
            <FormFieldsEditorPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/document-assignments"
        element={
          <ProtectedRoute>
            <DocumentAssignmentsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/cross-check-rules"
        element={
          <ProtectedRoute>
            <CrossCheckRulesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/cases/:caseId/field-audit"
        element={
          <ProtectedRoute>
            <FieldAuditPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/document-dependencies"
        element={
          <ProtectedRoute>
            <DocumentDependenciesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/esign-config"
        element={
          <ProtectedRoute>
            <ESignConfigPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/cases/:caseId/signing"
        element={
          <ProtectedRoute>
            <SigningEventsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/cases/:caseId/diffs"
        element={
          <ProtectedRoute>
            <VersionDiffsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/diff-config"
        element={
          <ProtectedRoute>
            <DiffConfigPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/scheduling"
        element={
          <ProtectedRoute>
            <SchedulingPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/cases/:caseId/scheduling"
        element={
          <ProtectedRoute>
            <SchedulingPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/deadlines"
        element={
          <ProtectedRoute>
            <DeadlineManagerPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/cases/:caseId/deadlines"
        element={
          <ProtectedRoute>
            <DeadlineManagerPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/state-machines"
        element={
          <ProtectedRoute>
            <StateMachineEditorPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/state-machines/:id"
        element={
          <ProtectedRoute>
            <StateMachineConfigPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/entity-state/:entityType/:entityId"
        element={
          <ProtectedRoute>
            <EntityStatePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/feature-flags"
        element={
          <ProtectedRoute>
            <FeatureFlagsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/feature-flags/:id"
        element={
          <ProtectedRoute>
            <FeatureFlagDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/cron-jobs"
        element={
          <ProtectedRoute>
            <CronRegistryPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/cron-jobs/:jobKey"
        element={
          <ProtectedRoute>
            <CronJobDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/readiness-scores"
        element={
          <ProtectedRoute>
            <ReadinessConfigsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/readiness-scores/:id"
        element={
          <ProtectedRoute>
            <ReadinessConfigEditorPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/scores/:scoreKey"
        element={
          <ProtectedRoute>
            <ReadinessScorePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/scores/:scoreKey/:entityId"
        element={
          <ProtectedRoute>
            <ReadinessScorePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/policies"
        element={
          <ProtectedRoute>
            <PoliciesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/policies/:id"
        element={
          <ProtectedRoute>
            <PolicyDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/policy-violations"
        element={
          <ProtectedRoute>
            <PolicyViolationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/policy-enforcement"
        element={
          <ProtectedRoute>
            <PolicyEnforcementPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/event-bus"
        element={
          <ProtectedRoute>
            <EventBusPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/event-log"
        element={
          <ProtectedRoute>
            <EventLogPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/system-health"
        element={
          <ProtectedRoute>
            <SystemHealthPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/errors"
        element={
          <ProtectedRoute>
            <ErrorsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/org-structure"
        element={
          <ProtectedRoute>
            <OrgStructurePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/teams/:teamId"
        element={
          <ProtectedRoute>
            <TeamDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/roles"
        element={
          <ProtectedRoute>
            <RolesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/roles/:roleKey"
        element={
          <ProtectedRoute>
            <RoleEditorPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/permission-matrix"
        element={
          <ProtectedRoute>
            <PermissionMatrixPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/permission-audit"
        element={
          <ProtectedRoute>
            <PermissionAuditPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/modules"
        element={
          <ProtectedRoute>
            <ModuleRegistryPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/modules/:moduleKey"
        element={
          <ProtectedRoute>
            <ModuleDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/companies/:companyId/modules"
        element={
          <ProtectedRoute>
            <CompanyModulesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/locked-accounts"
        element={
          <ProtectedRoute>
            <LockedAccountsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/rate-limits"
        element={
          <ProtectedRoute>
            <RateLimitConfigPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/security-headers"
        element={
          <ProtectedRoute>
            <SecurityHeadersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/field-permissions"
        element={
          <ProtectedRoute>
            <FieldPermissionsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/temp-access"
        element={
          <ProtectedRoute>
            <TempAccessPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/ip-restrictions"
        element={
          <ProtectedRoute>
            <IPRestrictionsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/traces"
        element={
          <ProtectedRoute>
            <RequestTracesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/translations"
        element={
          <ProtectedRoute>
            <TranslationManagerPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/locales"
        element={
          <ProtectedRoute>
            <LocaleManagerPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/lifecycle"
        element={
          <ProtectedRoute>
            <LifecycleDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/lifecycle/config"
        element={
          <ProtectedRoute>
            <LifecycleConfigPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/verticals"
        element={
          <ProtectedRoute>
            <VerticalConfigPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/data-import"
        element={
          <ProtectedRoute>
            <DataImportWizardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/sync"
        element={
          <ProtectedRoute>
            <SyncDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/portfolio"
        element={
          <ProtectedRoute>
            <PortfolioDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/portfolio/benchmarks"
        element={
          <ProtectedRoute>
            <PortfolioBenchmarkPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/portfolio/anomalies"
        element={
          <ProtectedRoute>
            <PortfolioAnomaliesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/portfolio/synergies"
        element={
          <ProtectedRoute>
            <PortfolioSynergiesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/portfolio/company/:companyId"
        element={
          <ProtectedRoute>
            <PortfolioCompanyReportPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/dlq"
        element={
          <ProtectedRoute>
            <DLQDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/dlq/config"
        element={
          <ProtectedRoute>
            <DLQConfigPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/gdpr"
        element={
          <ProtectedRoute>
            <GDPRDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/gdpr/:requestId"
        element={
          <ProtectedRoute>
            <GDPRRequestDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/gdpr/config"
        element={
          <ProtectedRoute>
            <GDPRConfigPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/gdpr/consent"
        element={
          <ProtectedRoute>
            <GDPRConsentPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/api-keys"
        element={
          <ProtectedRoute>
            <APIKeysPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/api-keys/:id"
        element={
          <ProtectedRoute>
            <APIKeyDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/audit-chain"
        element={
          <ProtectedRoute>
            <AuditChainPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/cache"
        element={
          <ProtectedRoute>
            <CacheDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/pii-encryption"
        element={
          <ProtectedRoute>
            <PIIEncryptionPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/circuit-breakers"
        element={
          <ProtectedRoute>
            <CircuitBreakerPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/batch-api"
        element={
          <ProtectedRoute>
            <BatchStatsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/tracking"
        element={
          <ProtectedRoute>
            <TrackingDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/tracking/config"
        element={
          <ProtectedRoute>
            <TrackingConfigPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/warehouse"
        element={
          <ProtectedRoute>
            <WarehouseDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/behavioral"
        element={
          <ProtectedRoute>
            <BehavioralDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/intelligence"
        element={
          <ProtectedRoute>
            <IntelligenceDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/dashboards"
        element={
          <ProtectedRoute>
            <CustomDashboardsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/dashboards/:id"
        element={
          <ProtectedRoute>
            <DashboardViewPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/data-lineage"
        element={
          <ProtectedRoute>
            <DataLineagePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/data-catalog"
        element={
          <ProtectedRoute>
            <DataCatalogPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/enrichment"
        element={
          <ProtectedRoute>
            <EnrichmentPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/company-integrations"
        element={
          <ProtectedRoute>
            <CompanyIntegrationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/api-docs"
        element={
          <ProtectedRoute>
            <APIDocsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/ai-observability"
        element={
          <ProtectedRoute>
            <AIObservabilityPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/ai-providers"
        element={
          <ProtectedRoute>
            <AIProvidersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/gateway-health"
        element={
          <ProtectedRoute>
            <GatewayHealthPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/entity-graph"
        element={
          <ProtectedRoute>
            <EntityGraphPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/contract-violations"
        element={
          <ProtectedRoute>
            <ContractViolationsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/knowledge-base"
        element={
          <ProtectedRoute>
            <KnowledgeBasePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/explainability"
        element={
          <ProtectedRoute>
            <ExplainabilityPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/cp-config"
        element={
          <ProtectedRoute>
            <CPConfigAdminPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/component-preview"
        element={
          <ProtectedRoute>
            <ComponentPreviewPage />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}
