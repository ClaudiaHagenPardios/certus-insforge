import { createClient } from '@supabase/supabase-js';

// ============ Base Client ============

export interface SDKConfig {
  baseUrl: string;
  anonKey: string;
  getToken: () => string | null;
}

export interface SDKError {
  code: string;
  message: string;
  status: number;
  details?: unknown;
}

export class SDKClientError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'SDKClientError';
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  retries?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
}

export class BaseSDKClient {
  private supabase: any;

  constructor(private config: SDKConfig) {
    this.supabase = createClient(config.baseUrl, config.anonKey);
  }

  async invoke<T>(slug: string, options: RequestOptions = {}): Promise<T> {
    const {
      method = 'POST',
      body,
      retries = 3,
      retryDelayMs = 1000,
    } = options;

    const headers: Record<string, string> = { ...options.headers };
    const token = this.config.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        const { data, error } = await this.supabase.functions.invoke(slug, {
          method,
          body,
          headers,
        });

        if (error) {
          const errorBody =
            typeof data === 'object' && data !== null
              ? (data as Record<string, unknown>)
              : {};
          const status =
            typeof errorBody.status === 'number' ? errorBody.status : 500;
          const message =
            typeof errorBody.error === 'string'
              ? errorBody.error
              : error.message || 'Unknown error';

          if (status >= 400 && status < 500 && status !== 429) {
            throw new SDKClientError(
              `HTTP_${status}`,
              message,
              status,
              errorBody,
            );
          }

          lastError = new SDKClientError('SERVER_ERROR', message, status);
          if (attempt < retries) {
            const delay = retryDelayMs * Math.pow(2, attempt - 1);
            await new Promise((r) => setTimeout(r, delay));
            continue;
          }
          throw lastError;
        }

        if (
          typeof data === 'object' &&
          data !== null &&
          'body' in (data as Record<string, unknown>)
        ) {
          return (data as Record<string, unknown>).body as T;
        }
        return data as T;
      } catch (err) {
        if (err instanceof SDKClientError) throw err;
        lastError = err instanceof Error ? err : new Error(String(err));
        if (attempt < retries) {
          const delay = retryDelayMs * Math.pow(2, attempt - 1);
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
      }
    }

    throw lastError ?? new SDKClientError('UNKNOWN', 'Request failed', 500);
  }
}

// ============ Auth Types ============

export interface LoginRequest {
  email: string;
  password: string;
  portal: string;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

export interface AuthUser {
  id: string;
  tenantId: string;
  email: string;
  role: string;
  portal: string;
  displayName: string | null;
  mfaEnrolled: boolean;
}

export interface MFARequiredResponse {
  mfaRequired: true;
  userId: string;
  tenantId: string;
}

export interface RequestPasswordResetRequest {
  email: string;
  portal: string;
}

export interface ResetPasswordRequest {
  email: string;
  code: string;
  newPassword: string;
  portal: string;
}

export interface SendInvitationRequest {
  email: string;
  role: string;
  portal: string;
  displayName?: string;
  jurisdiction?: string;
  language?: string;
}

export interface InvitationResponse {
  id: string;
  email: string;
  role: string;
  status: string;
  expiresAt: string;
}

// ============ Auth SDK ============

export class AuthSDK {
  constructor(private client: BaseSDKClient) {}

  async login(
    req: LoginRequest,
  ): Promise<LoginResponse | MFARequiredResponse> {
    return this.client.invoke<LoginResponse | MFARequiredResponse>(
      'auth',
      { body: { action: 'login', ...req } },
    );
  }

  async logout(): Promise<void> {
    await this.client.invoke<void>('auth', { body: { action: 'logout' } });
  }

  async requestPasswordReset(
    req: RequestPasswordResetRequest,
  ): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>(
      'auth',
      { body: { action: 'request_password_reset', ...req } },
    );
  }

  async resetPassword(
    req: ResetPasswordRequest,
  ): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('auth', {
      body: { action: 'reset_password', ...req },
    });
  }

  async sendInvitation(
    req: SendInvitationRequest,
  ): Promise<InvitationResponse> {
    return this.client.invoke<InvitationResponse>('auth', {
      body: { action: 'send_invitation', ...req },
    });
  }

  async changePassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<{ success: boolean; message: string }> {
    return this.client.invoke<{ success: boolean; message: string }>(
      'auth-password-change',
      { body: { currentPassword, newPassword } },
    );
  }

  async refreshSession(): Promise<{ token: string; expiresAt: string } | null> {
    try {
      return await this.client.invoke<{ token: string; expiresAt: string }>(
        'auth',
        { body: { action: 'refresh_session' }, retries: 1 },
      );
    } catch {
      return null;
    }
  }
}

// ============ Users Types ============

export interface User {
  id: string;
  tenantId: string;
  email: string;
  role: string;
  portal: string;
  displayName: string | null;
  active: boolean;
  mfaEnrolled: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  version: number;
}

export interface CreateUserRequest {
  email: string;
  password: string;
  role: string;
  portal: string;
  displayName?: string;
}

export interface UpdateUserRequest {
  displayName?: string;
  phoneNumber?: string;
  timezone?: string;
  language?: string;
}

export interface ChangeRoleRequest {
  userId: string;
  newRole: string;
  expectedVersion: number;
}

export interface UsersListResponse {
  users: User[];
  pagination: {
    total: number;
    page: number;
    limit: number;
  };
}

export interface UserSearchResponse {
  users: Array<{
    id: string;
    email: string;
    first_name: string | null;
    last_name: string | null;
    role: string;
    portal: string;
    is_active: boolean;
    mfa_enabled: boolean;
    last_login_at: string | null;
    created_at: string;
    updated_at: string;
  }>;
  total: number;
  limit: number;
  offset: number;
}

export interface UserExportResponse {
  url: string;
  count: number;
  filePath: string;
}

// ============ Users SDK ============

export class UsersSDK {
  constructor(private client: BaseSDKClient) {}

  async list(params?: {
    page?: number;
    limit?: number;
    search?: string;
  }): Promise<UsersListResponse> {
    return this.client.invoke<UsersListResponse>('users', {
      body: { action: 'list', ...params },
    });
  }

  async getById(userId: string): Promise<User> {
    return this.client.invoke<User>('users', {
      body: { action: 'get', userId },
    });
  }

  async create(req: CreateUserRequest): Promise<User> {
    return this.client.invoke<User>('users', { body: { action: 'create', ...req } });
  }

  async update(userId: string, req: UpdateUserRequest): Promise<User> {
    return this.client.invoke<User>('users', {
      body: { action: 'update', userId, ...req },
    });
  }

  async deactivate(userId: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('users', {
      body: { action: 'deactivate', userId },
    });
  }

  async changeRole(req: ChangeRoleRequest): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('users', {
      body: { action: 'change_role', ...req },
    });
  }

  async inviteUser(req: InviteUserRequest): Promise<InvitationResult> {
    return this.client.invoke<InvitationResult>('users', {
      body: { action: 'invite', ...req },
    });
  }

  async listInvitations(filters?: InvitationFilters): Promise<InvitationsListResponse> {
    return this.client.invoke<InvitationsListResponse>('users', {
      body: { action: 'list_invitations', ...(filters || {}) },
    });
  }

  async revokeInvitation(invitationId: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('users', {
      body: { action: 'revoke_invitation', invitationId },
    });
  }

  async listSessions(userId: string): Promise<SessionsListResponse> {
    return this.client.invoke<SessionsListResponse>('users', {
      body: { action: 'list_sessions', userId },
    });
  }

  async terminateSession(sessionId: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('users', {
      body: { action: 'terminate_session', sessionId },
    });
  }

  async getUserActivity(userId: string, limit?: number): Promise<UserActivityResponse> {
    return this.client.invoke<UserActivityResponse>('users', {
      body: { action: 'get_activity', userId, limit: limit || 50 },
    });
  }

  async bulkImport(users: BulkImportRow[]): Promise<BulkImportResult> {
    return this.client.invoke<BulkImportResult>('users', {
      body: { action: 'bulk_import', users },
    });
  }

  async searchUsers(
    query: string,
    filters?: { portal?: string; role?: string; active?: boolean },
    limit?: number,
    offset?: number,
  ): Promise<UserSearchResponse> {
    const params = new URLSearchParams();
    if (query) params.set('q', query);
    if (filters?.portal) params.set('portal', filters.portal);
    if (filters?.role) params.set('role', filters.role);
    if (filters?.active !== undefined) params.set('active', String(filters.active));
    if (limit) params.set('limit', String(limit));
    if (offset) params.set('offset', String(offset));

    return this.client.invoke<UserSearchResponse>('users', {
      body: { q: query, ...(filters || {}), limit, offset },
    });
  }

  async exportUsers(
    filters?: { portal?: string; role?: string; active?: boolean },
  ): Promise<UserExportResponse> {
    return this.client.invoke<UserExportResponse>('users', {
      body: { action: 'export', filters: filters || {}, format: 'csv' },
    });
  }
}

// ============ Invitation Types ============

export interface InviteUserRequest {
  email: string;
  role: string;
  portal: string;
  displayName?: string;
  teamId?: string;
  departmentId?: string;
  message?: string;
  jurisdiction?: string;
  language?: string;
}

export interface InvitationRecord {
  id: string;
  email: string;
  role: string;
  portal: string;
  displayName: string | null;
  teamId: string | null;
  departmentId: string | null;
  status: string;
  emailSent: boolean;
  expiresAt: string;
  invitedBy: string;
  createdAt: string;
}

export interface InvitationResult {
  invitation: InvitationRecord;
  token: string;
}

export interface InvitationFilters {
  status?: string;
  portal?: string;
  role?: string;
  page?: string;
  limit?: string;
}

export interface InvitationRow {
  id: string;
  email: string;
  role: string;
  portal: string;
  status: string;
  display_name: string | null;
  team_id: string | null;
  department_id: string | null;
  invited_by: string;
  inviter_email: string | null;
  expires_at: string;
  jurisdiction: string | null;
  language: string | null;
  message: string | null;
  created_at: string;
  updated_at: string;
}

export interface InvitationsListResponse {
  data: InvitationRow[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// ============ Session Types ============

export interface SessionRecord {
  session_id: string;
  ip: string | null;
  user_agent: string | null;
  portal: string | null;
  created_at: string;
  last_active_at: string | null;
  is_active: boolean;
}

export interface SessionsListResponse {
  data: SessionRecord[];
  total: number;
}

// ============ Activity Types ============

export interface ActivityEvent {
  event_type: string;
  event_category: string;
  severity: string;
  resource_type?: string;
  resource_id?: string;
  actor_id?: string;
  actor_email?: string;
  metadata: string;
  created_at: string;
}

export interface LoginHistoryEntry {
  session_id: string;
  ip: string | null;
  user_agent: string | null;
  portal: string | null;
  created_at: string;
  last_active_at: string | null;
  is_active: boolean;
  is_blacklisted: boolean;
}

export interface UserActivityResponse {
  actions: ActivityEvent[];
  changesOnUser: ActivityEvent[];
  loginHistory: LoginHistoryEntry[];
}

// ============ Bulk Import Types ============

export interface BulkImportRow {
  email: string;
  role: string;
  portal: string;
  displayName?: string;
  teamId?: string;
}

export interface BulkImportResult {
  created: number;
  failed: number;
  createdInvitations?: { email: string; invitationId: string }[];
  errors: { row: number; email: string; error: string }[];
}

// ============ MFA SDK ============

export class MFASDK {
  constructor(private client: BaseSDKClient) {}

  async setupMFA(): Promise<{ secret: string; qrUrl: string; backupCodes: string[] }> {
    return this.client.invoke<{ secret: string; qrUrl: string; backupCodes: string[] }>(
      'users',
      { body: { action: 'mfa_setup' } },
    );
  }

  async verifyMFA(code: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('users', {
      body: { action: 'mfa_verify', code },
    });
  }

  async disableMFA(userId: string, reason: string): Promise<{ success: boolean; approvalRequired?: boolean; queueId?: string; message?: string }> {
    return this.client.invoke<{ success: boolean; approvalRequired?: boolean; queueId?: string; message?: string }>(
      'users',
      { body: { action: 'mfa_disable', userId, reason } },
    );
  }

  async getMFAStatus(userId: string): Promise<{ enrolled: boolean; required: boolean }> {
    // MFA status comes from the user record — use users-get
    const user = await this.client.invoke<{ data: { mfa_enabled: boolean; role: string } }>(
      'users',
      { body: { action: 'get', userId } },
    );
    const adminRoles = new Set(['dev', 'platform_admin', 'org_admin', 'lead_counsel']);
    return {
      enrolled: user.data?.mfa_enabled ?? false,
      required: adminRoles.has(user.data?.role ?? ''),
    };
  }
}

// ============ Profile SDK ============

export interface UserProfile {
  id: string;
  email: string;
  display_name: string | null;
  phone_number: string | null;
  timezone: string | null;
  language: string | null;
  avatar_url: string | null;
  role: string;
  is_active: boolean;
  updated_at: string;
}

export interface ProfileUpdate {
  displayName?: string;
  phoneNumber?: string;
  timezone?: string;
  language?: string;
  avatarUrl?: string;
}

export class ProfileSDK {
  constructor(private client: BaseSDKClient) {}

  async getMyProfile(): Promise<UserProfile> {
    // Profile comes from users-get with own user_id (server resolves from JWT)
    const result = await this.client.invoke<{ data: UserProfile }>(
      'users',
      { body: { action: 'get_profile' } },
    );
    return result.data;
  }

  async updateMyProfile(updates: ProfileUpdate): Promise<UserProfile> {
    const result = await this.client.invoke<{ data: UserProfile }>(
      'users',
      { body: { action: 'update_profile', ...updates } },
    );
    return result.data;
  }

  async uploadAvatar(file: File): Promise<{ avatarUrl: string }> {
    // Upload to storage then update profile
    const formData = new FormData();
    formData.append('file', file);
    // For now, we return a placeholder — actual upload requires storage integration
    return { avatarUrl: '' };
  }
}

// ============ Admin Types ============

export interface EmailTemplate {
  id: string;
  templateKey: string;
  jurisdiction: string;
  language: string;
  category: string;
  subject: string;
  htmlBody: string;
  textBody: string | null;
  variables: string[];
  fromName: string;
  fromEmail: string;
  description: string | null;
  version: number;
  updatedAt: string;
}

export interface ConfigEntry {
  id: string;
  configKey: string;
  configValue: string;
  description: string | null;
  updatedAt: string;
  source: 'tenant_config' | 'cp_portal_config';
}

// ============ Admin SDK ============

export class AdminSDK {
  constructor(private client: BaseSDKClient) {}

  async listTemplates(filters?: {
    category?: string;
    jurisdiction?: string;
    language?: string;
  }): Promise<EmailTemplate[]> {
    return this.client.invoke<EmailTemplate[]>('admin', {
      body: { action: 'list_templates', ...(filters || {}) },
    });
  }

  async getTemplate(id: string): Promise<EmailTemplate> {
    return this.client.invoke<EmailTemplate>('admin', {
      body: { action: 'get_template', id },
    });
  }

  async saveTemplate(
    template: Partial<EmailTemplate> & { templateKey: string },
  ): Promise<EmailTemplate> {
    return this.client.invoke<EmailTemplate>('admin', {
      body: { action: 'save_template', ...template },
    });
  }

  async testTemplate(id: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('admin', {
      body: { action: 'test_template', id },
    });
  }

  async listConfig(): Promise<Record<string, ConfigEntry[]>> {
    return this.client.invoke<Record<string, ConfigEntry[]>>(
      'admin',
      { body: { action: 'list_config' } },
    );
  }

  async updateConfig(
    source: string,
    configKey: string,
    configValue: string,
  ): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('admin', {
      body: { action: 'update_config', source, configKey, configValue },
    });
  }
}

// ============ Approval Queue Types ============

export interface ApprovalItem {
  id: string;
  cp_case_id: string;
  tenant_id: string;
  item_type: string;
  item_id: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  status: 'pending_review' | 'approved' | 'modified' | 'rejected' | 'sent';
  generated_by: string;
  generated_content: Record<string, unknown>;
  modified_content: Record<string, unknown> | null;
  reviewed_by: string | null;
  review_notes: string | null;
  reviewed_at: string | null;
  sent_at: string | null;
  created_at: string;
}

// ============ Approval Queue SDK ============

export class ApprovalQueueSDK {
  constructor(private client: BaseSDKClient) {}

  async listApprovals(filters?: {
    status?: string;
    priority?: string;
    cp_case_id?: string;
  }): Promise<ApprovalItem[]> {
    const result = await this.client.invoke<{ items: ApprovalItem[] }>(
      'cp',
      { body: { action: 'list_approvals', ...(filters || {}) } },
    );
    return result.items;
  }

  async approveItem(
    queueId: string,
    modifiedContent?: Record<string, unknown>,
    notes?: string,
  ): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>(
      'cp',
      {
        body: {
          queueId,
          action: 'approve',
          modifiedContent,
          notes,
        },
      },
    );
  }

  async rejectItem(
    queueId: string,
    reason: string,
  ): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>(
      'cp',
      {
        body: {
          queueId,
          action: 'reject',
          notes: reason,
        },
      },
    );
  }

  async modifyItem(
    queueId: string,
    modifiedContent: Record<string, unknown>,
    notes?: string,
  ): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>(
      'cp',
      {
        body: {
          queueId,
          action: 'modify',
          modifiedContent,
          notes,
        },
      },
    );
  }

  async getApprovalCount(): Promise<{ count: number }> {
    return this.client.invoke<{ count: number }>('cp', { body: { action: 'approval_queue_count' } });
  }
}

// ============ Config SDK Types ============

export interface CaseConfigEntry {
  configKey: string;
  effectiveValue: unknown;
  source: 'case' | 'tenant' | 'default';
  description: string | null;
  setBy?: string;
  setAt?: string;
}

export interface CaseConfigOverride {
  id: string;
  configKey: string;
  configValue: unknown;
  description: string | null;
  setBy: string;
  setAt: string;
}

export interface CaseConfigListResponse {
  caseId: string;
  entries: CaseConfigEntry[];
  overrides: CaseConfigOverride[];
  totalKeys: number;
  totalOverrides: number;
}

// ============ Config SDK ============

export class ConfigSDK {
  constructor(private client: BaseSDKClient) {}

  async resolveConfig(
    configKey: string,
    caseId?: string,
  ): Promise<{ value: unknown; source: string; description?: string }> {
    return this.client.invoke<{ value: unknown; source: string; description?: string }>(
      'kernel-config-resolve',
      { body: { configKey, caseId } },
    );
  }

  async listCaseConfig(caseId: string): Promise<CaseConfigListResponse> {
    return this.client.invoke<CaseConfigListResponse>(
      'admin',
      { body: { caseId } },
    );
  }

  async setCaseConfig(
    caseId: string,
    key: string,
    value: unknown,
    description?: string,
  ): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>(
      'admin',
      { body: { caseId, configKey: key, configValue: value, description } },
    );
  }

  async deleteCaseConfig(
    caseId: string,
    key: string,
  ): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>(
      'admin',
      { body: { caseId, configKey: key, action: 'role_save' } },
    );
  }
}

// ============ Playbook SDK Types ============

export interface Playbook {
  id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  category: string;
  jurisdiction: string;
  language: string;
  is_template: boolean;
  is_active: boolean;
  tags: string[];
  created_by: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  version: number;
  stepCount?: number;
}

export interface PlaybookStep {
  id: string;
  tenant_id: string;
  playbook_id: string;
  step_number: number;
  title: string;
  description: string | null;
  action_type: string;
  action_config: Record<string, unknown>;
  delay_days: number;
  delay_hours: number;
  condition_type: string;
  condition_config: Record<string, unknown>;
  is_optional: boolean;
  requires_approval: boolean;
  created_at: string;
}

export interface PlaybookWithSteps extends Playbook {
  steps: PlaybookStep[];
}

export interface PlaybookInput {
  id?: string;
  name: string;
  description?: string;
  category: string;
  jurisdiction?: string;
  language?: string;
  is_template?: boolean;
  is_active?: boolean;
  tags?: string[];
  steps?: Omit<PlaybookStep, 'tenant_id' | 'playbook_id' | 'created_at'>[];
}

export interface CasePlaybookAssignment {
  id: string;
  tenant_id: string;
  cp_case_id: string;
  playbook_id: string;
  status: string;
  current_step: number;
  started_at: string;
  completed_at: string | null;
  assigned_by: string;
}

export interface AdvanceStepResult {
  success: boolean;
  currentStep: number;
  nextStep: number | null;
  completed: boolean;
  requiresApproval: boolean;
  queueId: string | null;
  stepTitle: string;
  actionType: string;
}

// ============ Playbook SDK ============

export class PlaybookSDK {
  constructor(private client: BaseSDKClient) {}

  async list(filters?: {
    category?: string;
    jurisdiction?: string;
    is_template?: boolean;
  }): Promise<Playbook[]> {
    const result = await this.client.invoke<{ playbooks: Playbook[] }>(
      'cp',
      { body: { ...(filters || {}) } },
    );
    return result.playbooks;
  }

  async get(playbookId: string): Promise<PlaybookWithSteps> {
    return this.client.invoke<PlaybookWithSteps>(
      'cp',
      { body: { playbookId } },
    );
  }

  async save(playbook: PlaybookInput): Promise<{ success: boolean; playbookId: string }> {
    return this.client.invoke<{ success: boolean; playbookId: string }>(
      'cp',
      { body: playbook },
    );
  }

  async delete(playbookId: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>(
      'cp',
      { body: { id: playbookId, is_active: false, name: '_deleted', category: 'custom' } },
    );
  }

  async assignToCase(
    caseId: string,
    playbookId: string,
  ): Promise<{ success: boolean; assignmentId: string }> {
    return this.client.invoke<{ success: boolean; assignmentId: string }>(
      'cp',
      { body: { caseId, playbookId } },
    );
  }

  async advanceStep(
    caseId: string,
    playbookId: string,
  ): Promise<AdvanceStepResult> {
    return this.client.invoke<AdvanceStepResult>(
      'playbooks-advance',
      { body: { caseId, playbookId } },
    );
  }

  async getCasePlaybook(caseId: string): Promise<CasePlaybookAssignment | null> {
    // We use the list endpoint logic — assignment data comes from the assign edge fn
    // For now, resolve via the list and filter
    const result = await this.client.invoke<{ playbooks: Playbook[] }>(
      'cp',
      { body: {} },
    );
    // This is a placeholder — the actual case playbook status is fetched separately
    return null;
  }
}

// ============ CP Template SDK Types ============

export interface CPTemplate {
  id: string;
  tenant_id: string;
  template_type: string;
  template_name: string;
  jurisdiction: string;
  language: string;
  content: Record<string, unknown>;
  variables: string[];
  is_active: boolean;
  version: number;
  created_by: string | null;
  created_at: string;
}

export interface CPTemplateInput {
  id?: string;
  template_type: string;
  template_name: string;
  jurisdiction?: string;
  language?: string;
  content?: Record<string, unknown>;
  variables?: string[];
  is_active?: boolean;
}

// ============ CP Template SDK ============

export class CPTemplateSDK {
  constructor(private client: BaseSDKClient) {}

  async list(filters?: {
    templateType?: string;
    jurisdiction?: string;
    language?: string;
  }): Promise<CPTemplate[]> {
    const result = await this.client.invoke<{ templates: CPTemplate[] }>(
      'cp',
      { body: { action: 'list', ...(filters || {}) } },
    );
    return result.templates;
  }

  async get(id: string): Promise<CPTemplate> {
    return this.client.invoke<CPTemplate>(
      'cp',
      { body: { action: 'get', id } },
    );
  }

  async save(template: CPTemplateInput): Promise<{ success: boolean; templateId: string }> {
    return this.client.invoke<{ success: boolean; templateId: string }>(
      'cp',
      { body: template },
    );
  }

  async delete(id: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>(
      'cp',
      { body: { id, action: 'role_save' } },
    );
  }
}

// ============ Chat Draft Types ============

export interface ChatDraft {
  id: string;
  messageId: string;
  caseId: string;
  companyName: string;
  directorName: string;
  jurisdiction: string;
  apaScore: number | null;
  category: string | null;
  subCategory: string | null;
  question: string | null;
  questionAt: string | null;
  kimiDraft: string;
  kimiModel: string;
  kimiConfidence: number | null;
  hasTemplate: boolean;
  templateKey: string | null;
  templateText: string | null;
  createdAt: string;
}

// ============ Chat Draft SDK ============

export class ChatDraftSDK {
  constructor(private client: BaseSDKClient) {}

  async listPendingDrafts(): Promise<ChatDraft[]> {
    const result = await this.client.invoke<{ drafts: ChatDraft[]; totalPending: number }>('chat', { body: { action: 'pending_drafts' } });
    return result.drafts;
  }

  async approveDraft(
    draftId: string,
    modifiedText?: string,
    note?: string,
  ): Promise<{ success: boolean; contentHash: string; publishedAt: string }> {
    const action = modifiedText ? 'modify' : 'approve';
    return this.client.invoke<{ success: boolean; contentHash: string; publishedAt: string }>(
      'chat',
      {
        body: {
          draftId,
          action,
          modifiedText: modifiedText || undefined,
          analystNote: note || undefined,
        },
      },
    );
  }

  async dismissDraft(
    draftId: string,
    reason: string,
  ): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>(
      'chat',
      {
        body: {
          draftId,
          action: 'dismiss',
          analystNote: reason,
        },
      },
    );
  }

  async closeThread(caseId: string): Promise<{ success: boolean; threadId: string; closedAt: string }> {
    return this.client.invoke<{ success: boolean; threadId: string; closedAt: string }>(
      'chat',
      { body: { caseId } },
    );
  }
}

// ============ Anomaly Findings Types ============

export interface AnomalyFinding {
  id: string;
  cp_case_id: string;
  annex_id: string | null;
  annex_version_id: string | null;
  annex_name: string | null;
  anomaly_type: string;
  anomaly_category: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  description: string;
  evidence: Record<string, unknown>;
  source: string;
  confidence_score: number | null;
  status: 'detected' | 'confirmed' | 'dismissed' | 'notice_generated' | 'resolved';
  notice_id: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

// ============ Anomaly Findings SDK ============

export class AnomalyFindingsSDK {
  constructor(private client: BaseSDKClient) {}

  async listAnomalyFindings(
    caseId: string,
    filters?: { severity?: string; status?: string },
  ): Promise<AnomalyFinding[]> {
    const result = await this.client.invoke<{ findings: AnomalyFinding[] }>(
      'cp',
      {
        body: { action: 'list_anomaly_findings', cp_case_id: caseId, ...filters },
      },
    );
    return result.findings;
  }

  async generateNoticeFromFinding(
    findingId: string,
  ): Promise<{ noticeId: string; queueId: string }> {
    return this.client.invoke<{ noticeId: string; queueId: string }>(
      'cp',
      {
        body: {
          action: 'generate_notice',
          finding_id: findingId,
        },
      },
    );
  }

  async dismissFinding(
    findingId: string,
    reason: string,
  ): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>(
      'cp',
      {
        body: {
          action: 'dismiss',
          finding_id: findingId,
          reason,
        },
      },
    );
  }
}

// ============ Document Template Types ============

export interface DocumentTemplate {
  id: string;
  tenant_id: string;
  template_key: string;
  template_name: string;
  template_type: string;
  category: string;
  jurisdiction: string;
  language: string;
  description: string | null;
  page_size: string;
  page_orientation: string;
  variables: string[];
  is_active: boolean;
  version: number;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentTemplateDetail extends DocumentTemplate {
  html_content: string | null;
  css_content: string | null;
  docx_template_path: string | null;
  margin_top: string;
  margin_bottom: string;
  margin_left: string;
  margin_right: string;
  header_html: string | null;
  footer_html: string | null;
}

export interface DocumentTemplateInput {
  id?: string;
  template_key: string;
  template_name: string;
  template_type?: string;
  category?: string;
  jurisdiction?: string;
  language?: string;
  description?: string;
  html_content?: string;
  css_content?: string;
  docx_template_path?: string;
  page_size?: string;
  page_orientation?: string;
  margin_top?: string;
  margin_bottom?: string;
  margin_left?: string;
  margin_right?: string;
  header_html?: string;
  footer_html?: string;
  variables?: string[];
  is_active?: boolean;
}

export interface GenerateDocumentRequest {
  templateKey: string;
  jurisdiction?: string;
  language?: string;
  outputFormat?: 'pdf' | 'docx' | 'html';
  variables: Record<string, unknown>;
  caseId?: string;
  entityType?: string;
  entityId?: string;
}

export interface GeneratedDocument {
  id: string;
  tenant_id: string;
  template_key: string;
  template_id: string;
  document_type: string;
  output_format: string;
  jurisdiction: string | null;
  language: string | null;
  file_path: string | null;
  file_url: string | null;
  file_size_bytes: number | null;
  file_hash: string | null;
  page_count: number | null;
  status: string;
  retry_count: number;
  error_message: string | null;
  case_id: string | null;
  entity_type: string | null;
  entity_id: string | null;
  requested_by: string;
  completed_at: string | null;
  created_at: string;
}

// ============ Document SDK ============

export class DocumentSDK {
  constructor(private client: BaseSDKClient) {}

  async generate(req: GenerateDocumentRequest): Promise<{
    documentId: string;
    url: string;
    fileHash: string;
    format: string;
    fileSizeBytes: number;
    templateId: string;
    templateKey: string;
    jurisdiction: string;
    language: string;
  }> {
    return this.client.invoke('documents', { body: { action: 'generate', ...req } });
  }

  async generateForensicPackage(caseId: string): Promise<{
    documentId: string;
    queueId: string;
    url: string;
    fileHash: string;
    caseId: string;
    status: string;
    message: string;
  }> {
    return this.client.invoke('documents', {
      body: { action: 'generate_forensic_package', caseId },
    });
  }

  async listDocuments(filters?: {
    caseId?: string;
    templateKey?: string;
    status?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ documents: GeneratedDocument[]; total: number }> {
    return this.client.invoke('documents', {
      body: { action: 'list', ...filters },
    });
  }

  async listTemplates(filters?: {
    category?: string;
    jurisdiction?: string;
    language?: string;
  }): Promise<{ templates: DocumentTemplate[]; total: number }> {
    return this.client.invoke('documents', {
      body: { action: 'list_templates', ...filters },
    });
  }

  async getTemplate(id: string): Promise<DocumentTemplateDetail> {
    return this.client.invoke('documents', {
      body: { action: 'get_template', id },
    });
  }

  async saveTemplate(
    template: DocumentTemplateInput,
  ): Promise<{ success: boolean; templateId: string; version: number; isUpdate: boolean }> {
    return this.client.invoke('documents', {
      body: { action: 'save_template', ...template },
    });
  }
}

// ============ Document Form Types (Terminal) ============

export interface DocAssignment {
  id: string;
  tenant_id: string;
  template_id: string;
  cp_case_id: string | null;
  company_id: string | null;
  assigned_to_role: string;
  assigned_to_user_id: string | null;
  status: string;
  deadline: string | null;
  requires_approval: boolean;
  approval_role: string;
  assignment_note: string | null;
  assigned_by: string;
  assigned_at: string;
  templateName: string;
  templateKey: string;
  templateCategory: string;
  templateDescription: string;
}

export interface DocFormField {
  id: string;
  field_key: string;
  field_label: string;
  field_type: string;
  field_group: string;
  filled_by: string;
  is_required: boolean;
  validation_rules: Record<string, unknown>;
  sort_order: number;
  width: string;
  condition_field: string | null;
  condition_value: string | null;
  options: unknown[];
  default_value: string | null;
  placeholder: string | null;
  help_text: string | null;
  description: string | null;
  jurisdiction: string;
  language: string;
  is_active: boolean;
}

export interface DocSubmission {
  id: string;
  assignment_id: string;
  template_id: string;
  cp_case_id: string | null;
  field_values: Record<string, unknown>;
  system_values: Record<string, string>;
  status: string;
  version: number;
  submitted_by: string;
  submitted_at: string | null;
  content_hash: string | null;
  review_status: string | null;
  review_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  generated_file_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateAssignmentRequest {
  templateId: string;
  caseId?: string;
  assignedToRole?: string;
  assignedToUserId?: string;
  deadline?: string;
  requiresApproval?: boolean;
  assignmentNote?: string;
}

// ============ Document Form SDK (Terminal) ============

export class DocumentFormSDK {
  constructor(private client: BaseSDKClient) {}

  async listAssignments(filters?: {
    caseId?: string;
    status?: string;
    templateId?: string;
  }): Promise<{ assignments: DocAssignment[]; total: number }> {
    return this.client.invoke('documents', {
      body: { action: 'list_assignments', ...filters },
    });
  }

  async createAssignment(req: CreateAssignmentRequest): Promise<{
    success: boolean;
    assignmentId: string;
    templateName: string;
    status: string;
  }> {
    return this.client.invoke('documents', {
      body: { action: 'assignment_create', ...req },
    });
  }

  async getSubmissionForReview(assignmentId: string): Promise<{
    assignment: Record<string, unknown>;
    template: Record<string, unknown>;
    fieldGroups: unknown[];
    systemValues: Record<string, string>;
    savedDraft: Record<string, unknown> | null;
  }> {
    return this.client.invoke('documents', {
      body: { action: 'form_get', assignmentId },
    });
  }

  async reviewSubmission(
    submissionId: string,
    action: 'approve' | 'reject' | 'needs_revision',
    notes?: string,
  ): Promise<{ success: boolean; submissionId: string; action: string; newStatus: string }> {
    return this.client.invoke('documents', {
      body: { action: 'form_review', submissionId, reviewAction: action, notes },
    });
  }

  async listFormFields(templateId: string): Promise<{ fields: DocFormField[]; total: number }> {
    return this.client.invoke('documents', {
      body: { action: 'form_fields_manage', sub_action: 'list', templateId },
    });
  }

  async saveFormFields(
    templateId: string,
    fields: Partial<DocFormField>[],
  ): Promise<{ success: boolean; savedCount: number; fieldIds: string[] }> {
    return this.client.invoke('documents', {
      body: { action: 'form_fields_manage', sub_action: 'save', templateId, fields },
    });
  }

  async deleteFormField(
    templateId: string,
    fieldId: string,
  ): Promise<{ success: boolean }> {
    return this.client.invoke('documents', {
      body: { action: 'form_fields_manage', sub_action: 'role_save', templateId, fieldId },
    });
  }
}

// ============ Cross-Check Rule Types ============

export interface CrossCheckRule {
  id: string;
  tenant_id: string;
  field_key: string;
  rule_name: string;
  description: string | null;
  check_type: 'exact_match' | 'numeric_tolerance' | 'date_tolerance' | 'semantic_similarity' | 'always_flag';
  tolerance_config: Record<string, unknown>;
  severity: 'low' | 'medium' | 'high' | 'critical';
  auto_generate_notice: boolean;
  applies_to_templates: string[];
  applies_to_jurisdictions: string[];
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CrossCheckRuleInput {
  id?: string;
  field_key: string;
  rule_name: string;
  description?: string;
  check_type?: string;
  tolerance_config?: Record<string, unknown>;
  severity?: string;
  auto_generate_notice?: boolean;
  applies_to_templates?: string[];
  applies_to_jurisdictions?: string[];
  is_active?: boolean;
  action?: 'delete';
}

export interface CrossCheckResult {
  success: boolean;
  discrepancies_found: number;
  findings_created: number;
  notices_generated: number;
  discrepancies: Array<Record<string, unknown>>;
  finding_ids: string[];
  notice_ids: string[];
}

// ============ Cross-Check SDK ============

export class CrossCheckSDK {
  constructor(private client: BaseSDKClient) {}

  async listRules(filters?: {
    field_key?: string;
    severity?: string;
    is_active?: boolean;
  }): Promise<CrossCheckRule[]> {
    const result = await this.client.invoke<{ rules: CrossCheckRule[] }>(
      'documents-cross-check-rules',
      { body: { ...(filters || {}) } },
    );
    return result.rules;
  }

  async saveRule(rule: CrossCheckRuleInput): Promise<{ success: boolean; ruleId: string }> {
    return this.client.invoke<{ success: boolean; ruleId: string }>(
      'documents-cross-check-rules',
      { body: rule },
    );
  }

  async deleteRule(id: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>(
      'documents-cross-check-rules',
      { body: { id, action: 'role_save' } },
    );
  }

  async runManualCheck(caseId: string): Promise<CrossCheckResult> {
    return this.client.invoke<CrossCheckResult>(
      'documents-cross-check',
      { body: { caseId, manual: true } },
    );
  }
}

// ============ Field Audit Types ============

export interface FieldAuditEntry {
  id: string;
  tenant_id: string;
  submission_id: string;
  cp_case_id: string | null;
  field_key: string;
  action: 'set' | 'changed' | 'cleared';
  before_value: string | null;
  after_value: string | null;
  changed_by: string;
  changed_at: string;
  ip_address: string | null;
  user_agent: string | null;
}

export interface FieldHistoryEntry {
  id: string;
  tenant_id: string;
  cp_case_id: string;
  submission_id: string;
  template_key: string;
  field_key: string;
  field_value: string | null;
  field_type: string;
  submitted_by: string;
  submitted_at: string;
}

// ============ Field Audit SDK ============

export class FieldAuditSDK {
  constructor(private client: BaseSDKClient) {}

  async getFieldAudit(
    caseId: string,
    filters?: {
      submissionId?: string;
      fieldKey?: string;
      dateFrom?: string;
      dateTo?: string;
      limit?: number;
    },
  ): Promise<FieldAuditEntry[]> {
    const result = await this.client.invoke<{ entries: FieldAuditEntry[] }>(
      'documents',
      { body: { caseId, ...filters } },
    );
    return result.entries;
  }

  async getFieldHistory(
    caseId: string,
    fieldKey: string,
  ): Promise<FieldHistoryEntry[]> {
    const result = await this.client.invoke<{ fieldHistory: FieldHistoryEntry[] }>(
      'documents',
      { body: { caseId, fieldKey } },
    );
    return result.fieldHistory;
  }
}

// ============ Document Dependency Types ============

export interface DocumentDependency {
  id: string;
  tenant_id: string;
  template_id: string;
  depends_on_template_id: string;
  dependency_type: 'must_complete' | 'must_approve' | 'must_exist';
  description: string | null;
  jurisdiction: string;
  is_active: boolean;
  created_at: string;
  template_name: string;
  template_key: string;
  depends_on_template_name: string;
  depends_on_template_key: string;
}

export interface DocumentDependencyInput {
  id?: string;
  template_id: string;
  depends_on_template_id: string;
  dependency_type?: string;
  description?: string;
  jurisdiction?: string;
  is_active?: boolean;
  action?: 'delete';
}

// ============ Document Dependency SDK ============

export class DocumentDependencySDK {
  constructor(private client: BaseSDKClient) {}

  async listDependencies(templateId?: string): Promise<DocumentDependency[]> {
    const result = await this.client.invoke<{ dependencies: DocumentDependency[] }>(
      'documents',
      { body: templateId ? { templateId } : {} },
    );
    return result.dependencies;
  }

  async saveDependency(dep: DocumentDependencyInput): Promise<{ success: boolean; dependencyId: string }> {
    return this.client.invoke<{ success: boolean; dependencyId: string }>(
      'documents',
      { body: dep },
    );
  }

  async deleteDependency(id: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>(
      'documents',
      { body: { id, action: 'role_save' } },
    );
  }
}

// ============ Version Diff Types ============

export interface FormDiffChangedField {
  field_key: string;
  old_value: string;
  new_value: string;
  field_type: string;
  is_material: boolean;
  change_severity: string;
  config_id: string | null;
  config_description: string | null;
}

export interface FormDiffResult {
  success: boolean;
  diffId: string;
  totalChanges: number;
  materialChanges: number;
  confirmationFlips: number;
  highestSeverity: string;
  changedFields: FormDiffChangedField[];
  aiAnalysis: string;
  aiRiskAssessment: string;
  aiConfidence: number;
  suspiciousPatterns: string[];
  legitimateCorrections: string[];
  findingIds: string[];
}

export interface AnnexDiffResult {
  success: boolean;
  diffId: string;
  annexId: string;
  annexName: string;
  oldVersionNumber: number;
  newVersionNumber: number;
  fieldChanges: Array<Record<string, unknown>>;
  changesSummary: string;
  numericalChanges: Array<Record<string, unknown>>;
  materialChangesDetected: boolean;
  materialChangeDetails: string[];
  aiRiskAssessment: string;
  aiConfidence: number;
  highestSeverity: string;
  anomalyFindingId: string | null;
  autoNoticeGenerated: boolean;
}

export interface DiffListItem {
  id: string;
  type: 'form' | 'annex';
  cp_case_id: string;
  total_changes: number;
  material_changes: number;
  ai_risk_assessment: string;
  reviewed: boolean;
  created_at: string;
  // Form diff specific
  submission_id?: string;
  previous_submission_id?: string;
  // Annex diff specific
  annex_id?: string;
  annex_name?: string;
  old_version_number?: number;
  new_version_number?: number;
  material_changes_detected?: boolean;
  auto_notice_generated?: boolean;
}

export interface DiffDetail {
  id: string;
  type: 'form' | 'annex';
  cp_case_id: string;
  reviewed: boolean;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  ai_analysis: string;
  ai_risk_assessment: string;
  ai_confidence: number;
  created_at: string;
  // Form diff
  submission_id?: string;
  previous_submission_id?: string;
  changed_fields?: FormDiffChangedField[];
  total_changes?: number;
  material_changes?: number;
  // Annex diff
  annex_id?: string;
  annex_name?: string;
  old_version_number?: number;
  new_version_number?: number;
  changes_summary?: string;
  numerical_changes?: Array<Record<string, unknown>>;
  material_changes_detected?: boolean;
  material_change_details?: string[];
  anomaly_finding_id?: string | null;
  auto_notice_generated?: boolean;
}

export interface DiffConfigEntry {
  id: string;
  tenant_id: string;
  field_key_pattern: string;
  is_material: boolean;
  change_severity: string;
  reversal_severity: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export interface DiffConfigInput {
  id?: string;
  field_key_pattern: string;
  is_material?: boolean;
  change_severity?: string;
  reversal_severity?: string;
  description?: string;
  is_active?: boolean;
  action?: 'delete';
}

// ============ Version Diff SDK ============

export class VersionDiffSDK {
  constructor(private client: BaseSDKClient) {}

  async computeFormDiff(
    submissionId: string,
    previousSubmissionId?: string,
  ): Promise<FormDiffResult> {
    return this.client.invoke<FormDiffResult>(
      'documents',
      { body: { action: 'compute_form_diff', submissionId, previousSubmissionId } },
    );
  }

  async computeAnnexDiff(
    annexId: string,
    newVersionId?: string,
  ): Promise<AnnexDiffResult> {
    return this.client.invoke<AnnexDiffResult>(
      'documents',
      { body: { action: 'compute_annex_diff', annexId, newVersionId } },
    );
  }

  async listDiffs(
    caseId: string,
    type?: 'form' | 'annex',
  ): Promise<DiffListItem[]> {
    return this.client.invoke<DiffListItem[]>(
      'documents',
      { body: { action: 'list_diffs', caseId, type } },
    );
  }

  async getDiffDetail(
    diffId: string,
    type: 'form' | 'annex',
  ): Promise<DiffDetail> {
    return this.client.invoke<DiffDetail>(
      'documents',
      { body: { action: 'get_diff_detail', diffId, type } },
    );
  }

  async markReviewed(
    diffId: string,
    type: 'form' | 'annex',
    notes?: string,
  ): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>(
      'documents',
      { body: { action: 'mark_diff_reviewed', diffId, type, notes } },
    );
  }

  async listDiffConfig(): Promise<DiffConfigEntry[]> {
    const result = await this.client.invoke<{ configs: DiffConfigEntry[]; total: number }>(
      'documents',
      { body: { action: 'list_diff_config' } },
    );
    return result.configs;
  }

  async saveDiffConfig(config: DiffConfigInput): Promise<{ success: boolean; configId: string; action: string }> {
    return this.client.invoke<{ success: boolean; configId: string; action: string }>(
      'documents',
      { body: { action: 'save_diff_config', ...config } },
    );
  }

  async deleteDiffConfig(id: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>(
      'documents',
      { body: { action: 'delete_diff_config', id } },
    );
  }
}

// ============ E-Sign Types ============

export interface SigningEvent {
  id: string;
  tenant_id: string;
  cp_case_id: string;
  document_id: string | null;
  document_type: string;
  signing_class: 'SIMPLE' | 'BIOMETRIC' | 'CONTRACTUAL_AUTHORITY';
  document_frozen_at: string | null;
  document_hash_frozen: string | null;
  document_storage_key: string | null;
  document_signed_storage_key: string | null;
  document_hash_signed: string | null;
  cscml_signed_at: string | null;
  cscml_signer_id: string | null;
  cscml_signature_hash: string | null;
  director_signing_requested_at: string | null;
  director_signing_deadline: string | null;
  director_signed_at: string | null;
  director_signer_id: string | null;
  director_signature_hash: string | null;
  director_ip: string | null;
  director_reading_time_seconds: number | null;
  identity_verification_id: string | null;
  identity_verified_at: string | null;
  identity_approved: boolean | null;
  identity_passport_name: string | null;
  identity_face_confidence: number | null;
  identity_liveness_confidence: number | null;
  fraud_check_risk_level: string | null;
  fraud_check_flags: string[];
  fraud_check_analyst_cleared: boolean;
  status: string;
  executed_at: string | null;
  legal_effect: string | null;
  legal_standard: string | null;
  deemed_execution_deadline: string | null;
  deemed_execution_activated_at: string | null;
  deemed_execution_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface SigningEventDetail {
  event: SigningEvent;
  identityVerification: {
    id: string;
    passport_name: string | null;
    passport_dob: string | null;
    passport_doc_number: string | null;
    passport_appears_genuine: boolean | null;
    passport_confidence: number | null;
    face_match_result: boolean | null;
    face_match_confidence: number | null;
    liveness_result: boolean | null;
    liveness_confidence: number | null;
    approved: boolean;
    verified_at: string;
  } | null;
  auditTrail: Array<{
    id: string;
    action: string;
    actor_id: string;
    actor_role: string;
    legal_effect: string | null;
    metadata: Record<string, unknown>;
    created_at: string;
  }>;
  config: ESignConfig | null;
}

export interface ESignConfig {
  id: string;
  tenant_id: string;
  document_type: string;
  jurisdiction: string;
  signing_class: 'SIMPLE' | 'BIOMETRIC' | 'CONTRACTUAL_AUTHORITY';
  signing_deadline_business_days: number;
  deemed_execution_deadline_business_days: number;
  reminder_before_hours: number;
  passport_confidence_threshold: number;
  face_match_confidence_threshold: number;
  liveness_confidence_threshold: number;
  fraud_review_confidence_threshold: number;
  minimum_reading_time_seconds: number;
  require_scroll_to_end: boolean;
  signing_block_text: string;
  legal_standard: string;
  auto_notify_mailbox: boolean;
  auto_notify_email: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ESignConfigInput {
  id?: string;
  documentType: string;
  jurisdiction: string;
  signingClass: 'SIMPLE' | 'BIOMETRIC' | 'CONTRACTUAL_AUTHORITY';
  signingDeadlineBusinessDays?: number;
  deemedExecutionDeadlineBusinessDays?: number;
  reminderBeforeHours?: number;
  passportConfidenceThreshold?: number;
  faceMatchConfidenceThreshold?: number;
  livenessConfidenceThreshold?: number;
  fraudReviewConfidenceThreshold?: number;
  minimumReadingTimeSeconds?: number;
  requireScrollToEnd?: boolean;
  signingBlockText?: string;
  legalStandard?: string;
  autoNotifyMailbox?: boolean;
  autoNotifyEmail?: boolean;
  isActive?: boolean;
}

export interface RequestSigningInput {
  caseId: string;
  documentId?: string;
  documentType: string;
  documentStorageKey: string;
  jurisdiction?: string;
}

// ============ E-Sign SDK (Terminal) ============

export class ESignSDK {
  constructor(private client: BaseSDKClient) {}

  async requestSigning(req: RequestSigningInput): Promise<{
    signingEventId: string;
    status: string;
    signingClass: string;
    documentHash: string;
    deadline: string;
    deemedExecutionDeadline: string;
  }> {
    return this.client.invoke('esign', { body: { action: 'request_signing', ...req } });
  }

  async cscmlSign(signingEventId: string): Promise<{
    success: boolean;
    signatureHash: string;
    status: string;
  }> {
    return this.client.invoke('esign', { body: { action: 'cscml_sign', signingEventId } });
  }

  async listSigningEvents(filters?: {
    caseId?: string;
    status?: string;
    documentType?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ events: SigningEvent[]; total: number }> {
    return this.client.invoke('esign', { body: { action: 'list', ...filters } });
  }

  async getSigningEvent(signingEventId: string): Promise<SigningEventDetail> {
    return this.client.invoke('esign', { body: { action: 'get', signingEventId } });
  }

  async deemedExecution(signingEventId: string, reason: string): Promise<{
    success: boolean;
    status: string;
    approvalQueueId: string;
    activatedAt: string;
  }> {
    return this.client.invoke('esign', {
      body: { action: 'deemed_execution', signingEventId, reason },
    });
  }

  async listESignConfig(): Promise<{ configs: ESignConfig[] }> {
    return this.client.invoke('esign', { body: { action: 'list_config' } });
  }

  async saveESignConfig(config: ESignConfigInput): Promise<{ success: boolean; config: ESignConfig }> {
    return this.client.invoke('esign', { body: { action: 'config_save', ...config } });
  }
}

// ============ Scheduling Types ============

export interface ScheduledDelivery {
  id: string;
  tenant_id: string;
  cp_case_id: string;
  item_type: string;
  item_id: string;
  scheduled_at: string;
  timezone: string;
  notify_email: boolean;
  notify_mailbox: boolean;
  notify_realtime: boolean;
  playbook_id: string | null;
  playbook_step_id: string | null;
  status: string;
  delivered_at: string | null;
  delivery_error: string | null;
  retry_count: number;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface CreateScheduleInput {
  caseId: string;
  itemType: string;
  itemId: string;
  scheduledAt: string;
  timezone?: string;
  notifyEmail?: boolean;
  notifyMailbox?: boolean;
  notifyRealtime?: boolean;
  playbookId?: string;
  playbookStepId?: string;
}

export interface ScheduleItem {
  itemType: string;
  itemId: string;
  scheduledAt: string;
  timezone?: string;
  notifyEmail?: boolean;
  notifyMailbox?: boolean;
  notifyRealtime?: boolean;
  playbookId?: string;
  playbookStepId?: string;
}

// ============ Scheduling SDK ============

export class SchedulingSDK {
  constructor(private client: BaseSDKClient) {}

  async create(req: CreateScheduleInput): Promise<ScheduledDelivery> {
    return this.client.invoke('scheduling', { body: { action: 'create', ...req } });
  }

  async list(caseId: string, filters?: {
    status?: string;
    itemType?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ deliveries: ScheduledDelivery[]; total: number }> {
    return this.client.invoke('scheduling', {
      body: { action: 'list', caseId, ...filters },
    });
  }

  async update(id: string, updates: {
    scheduledAt?: string;
    status?: string;
    timezone?: string;
  }): Promise<{ success: boolean; id: string; status: string; scheduledAt: string }> {
    return this.client.invoke('scheduling', { body: { action: 'update', id, ...updates } });
  }

  async cancel(id: string): Promise<{ success: boolean }> {
    return this.client.invoke('scheduling', {
      body: { action: 'cancel', id, status: 'cancelled' },
    });
  }

  async bulkSchedule(caseId: string, items: ScheduleItem[]): Promise<{
    created: number;
    deliveryIds: string[];
    caseId: string;
  }> {
    return this.client.invoke('scheduling', {
      body: { action: 'bulk_schedule', caseId, items },
    });
  }
}

// ============ Deadline Types ============

export interface DeadlineConfig {
  id: string;
  tenant_id: string;
  cp_case_id: string | null;
  deadline_type: string;
  reference_id: string | null;
  deadline_at: string;
  business_days_from_start: number | null;
  timezone: string;
  jurisdiction: string;
  extension_allowed: boolean;
  max_extensions: number;
  max_extension_hours: number;
  extensions_used: number;
  extension_granted: boolean;
  extension_deadline: string | null;
  extension_reason: string | null;
  extension_granted_by: string | null;
  extension_granted_at: string | null;
  on_expiry_action: string;
  on_expiry_severity: string;
  on_expiry_template_key: string | null;
  reminder_hours_before: number[];
  last_reminder_sent_at: string | null;
  is_active: boolean;
  configured_by: string;
  configured_at: string;
  updated_at: string;
  // Enriched fields from API
  effective_deadline?: string;
  is_overdue?: boolean;
  is_urgent?: boolean;
  hours_remaining?: number;
}

export interface ConfigureDeadlineInput {
  caseId: string;
  deadlineType: string;
  referenceId?: string;
  deadlineAt: string;
  timezone?: string;
  jurisdiction?: string;
  businessDaysFromStart?: number;
  extensionAllowed?: boolean;
  maxExtensions?: number;
  maxExtensionHours?: number;
  onExpiryAction?: string;
  onExpirySeverity?: string;
  onExpiryTemplateKey?: string;
  reminderHoursBefore?: number[];
}

// ============ Deadline SDK ============

export class DeadlineSDK {
  constructor(private client: BaseSDKClient) {}

  async configure(req: ConfigureDeadlineInput): Promise<{
    id: string;
    deadlineType: string;
    deadlineAt: string;
    caseId: string;
    isUpdate: boolean;
  }> {
    return this.client.invoke('deadlines', { body: { action: 'configure', ...req } });
  }

  async list(caseId: string, filters?: {
    deadlineType?: string;
    isActive?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ deadlines: DeadlineConfig[]; total: number }> {
    return this.client.invoke('deadlines', {
      body: { action: 'list', caseId, ...filters },
    });
  }

  async grantExtension(deadlineId: string, extensionHours: number, reason: string): Promise<{
    success: boolean;
    newDeadline?: string;
    approvalRequired?: boolean;
    approvalQueueId?: string;
    proposedNewDeadline?: string;
    extensionHours?: number;
  }> {
    return this.client.invoke('deadlines', {
      body: { action: 'grant_extension', deadlineId, extensionHours, reason },
    });
  }
}

// ============ Currency Types ============

export interface CurrencyInfo {
  code: string;
  symbol: string;
  locale: string;
  decimalPlaces: number;
}

// ============ Currency SDK ============

export class CurrencySDK {
  constructor(private client: BaseSDKClient) {}

  async resolve(caseId?: string, jurisdiction?: string): Promise<CurrencyInfo> {
    return this.client.invoke('config-resolve-currency', {
      body: { caseId, jurisdiction },
    });
  }

  async format(amount: number, caseId?: string, jurisdiction?: string): Promise<string> {
    const currency = await this.resolve(caseId, jurisdiction);
    try {
      return new Intl.NumberFormat(currency.locale, {
        style: 'currency',
        currency: currency.code,
        minimumFractionDigits: currency.decimalPlaces,
        maximumFractionDigits: currency.decimalPlaces,
      }).format(amount);
    } catch {
      // Fallback formatting if Intl not available
      return `${currency.symbol}${amount.toFixed(currency.decimalPlaces)}`;
    }
  }
}

// ============ State Machine Types ============

export interface StateMachineStateDefinition {
  key: string;
  label: string;
  color: string;
  description?: string;
}

export interface StateMachineGuard {
  type: string;
  field?: string;
  value?: string;
  threshold?: number;
  values?: string[];
  expression?: string;
  [key: string]: unknown;
}

export interface StateMachineSideEffect {
  type: string;
  template?: string;
  priority?: string;
  function?: string;
  params?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface StateMachineTransition {
  id?: string;
  fromState: string;
  toState: string;
  transitionKey: string;
  label: string;
  description?: string;
  guards: StateMachineGuard[];
  sideEffects: StateMachineSideEffect[];
  requiredRole?: string | null;
  requiresApproval: boolean;
  approvalRole?: string | null;
  autoTransitionAfterHours?: number | null;
  autoTransitionCondition?: Record<string, unknown> | null;
  sortOrder?: number;
  isActive?: boolean;
}

export interface StateMachineConfig {
  id: string;
  tenantId: string;
  machineKey: string;
  name: string;
  description?: string;
  entityType: string;
  jurisdiction: string;
  states: StateMachineStateDefinition[];
  initialState: string;
  terminalStates: string[];
  isActive: boolean;
  version: number;
  createdBy?: string;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StateMachineConfigInput {
  id?: string;
  machineKey: string;
  name: string;
  description?: string;
  entityType: string;
  jurisdiction?: string;
  states: StateMachineStateDefinition[];
  initialState: string;
  terminalStates: string[];
  isActive?: boolean;
  transitions: StateMachineTransition[];
}

export interface StateMachineAvailableTransition {
  transitionKey: string;
  label: string;
  toState: string;
  toStateLabel: string;
  toStateColor: string;
  requiredRole?: string | null;
  requiresApproval: boolean;
  guards: StateMachineGuard[];
  sideEffects: StateMachineSideEffect[];
}

export interface StateMachineInstance {
  entityType: string;
  entityId: string;
  instanceId?: string;
  currentState: string;
  currentStateLabel: string;
  currentStateColor: string;
  previousState?: string | null;
  transitionCount: number;
  lastTransitionAt?: string | null;
  lastTransitionBy?: string | null;
  lastTransitionKey?: string | null;
  isTerminal: boolean;
  isInitial?: boolean;
  hasInstance: boolean;
  machineConfigId?: string;
  machineKey?: string;
  machineName?: string;
  context?: Record<string, unknown>;
  availableTransitions: StateMachineAvailableTransition[];
  allStates?: StateMachineStateDefinition[];
  terminalStates?: string[];
  recentHistory?: TransitionHistoryEntry[];
}

export interface TransitionResult {
  success: boolean;
  instanceId?: string;
  previousState?: string;
  newState?: string;
  newStateLabel?: string;
  newStateColor?: string;
  transitionKey?: string;
  transitionLabel?: string;
  transitionCount?: number;
  guardsEvaluated?: number;
  sideEffectsExecuted?: number;
  historyId?: string;
  guardFailure?: boolean;
  failures?: Array<{ guard: string; field?: string; reason: string }>;
  requiresApproval?: boolean;
  queueId?: string;
  fromState?: string;
  toState?: string;
  transitionLabelApproval?: string;
}

export interface TransitionHistoryEntry {
  id: string;
  fromState: string;
  fromStateLabel: string;
  fromStateColor: string;
  toState: string;
  toStateLabel: string;
  toStateColor: string;
  transitionKey: string;
  triggeredBy: string;
  triggeredByType: string;
  guardsEvaluated?: unknown[];
  guardsPassed: boolean;
  guardFailureReason?: string;
  sideEffectsExecuted?: unknown[];
  requiredApproval: boolean;
  approvedBy?: string;
  approvedAt?: string;
  ipAddress?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface StateMachineListInstance {
  id: string;
  entityType: string;
  entityId: string;
  currentState: string;
  currentStateLabel: string;
  currentStateColor: string;
  previousState?: string | null;
  transitionCount: number;
  lastTransitionAt?: string | null;
  lastTransitionBy?: string | null;
  lastTransitionKey?: string | null;
  isTerminal: boolean;
  machineKey?: string | null;
  machineName?: string | null;
  context?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

// ============ State Machine SDK ============

export class StateMachineSDK {
  constructor(private client: BaseSDKClient) {}

  async transition(
    entityType: string,
    entityId: string,
    transitionKey: string,
    context?: Record<string, unknown>,
  ): Promise<TransitionResult> {
    return this.client.invoke<TransitionResult>('state-machine', {
      body: { action: 'transition', entityType, entityId, transitionKey, context },
    });
  }

  async getInstance(
    entityType: string,
    entityId: string,
  ): Promise<StateMachineInstance> {
    return this.client.invoke<StateMachineInstance>('state-machine', {
      body: { action: 'get_instance', entityType, entityId },
    });
  }

  async getConfig(
    machineKey: string,
    jurisdiction?: string,
  ): Promise<{ config: StateMachineConfig; transitions: StateMachineTransition[] }> {
    return this.client.invoke('state-machine', {
      body: { action: 'config_detail', machineKey, jurisdiction },
    });
  }

  async getConfigById(
    configId: string,
  ): Promise<{ config: StateMachineConfig; transitions: StateMachineTransition[] }> {
    return this.client.invoke('state-machine', {
      body: { action: 'get_config_by_id', configId },
    });
  }

  async saveConfig(
    config: StateMachineConfigInput,
  ): Promise<{ success: boolean; configId: string; version: number; isUpdate: boolean; statesCount: number; transitionsCount: number }> {
    return this.client.invoke('state-machine', {
      body: { action: 'config_save', ...config },
    });
  }

  async listInstances(
    filters?: { entityType?: string; currentState?: string; machineKey?: string; limit?: number; offset?: number },
  ): Promise<{ instances: StateMachineListInstance[]; total: number; stateCounts: Record<string, number>; limit: number; offset: number }> {
    return this.client.invoke('state-machine', {
      body: { action: 'list_instances', ...(filters || {}) },
    });
  }

  async getHistory(
    entityType: string,
    entityId: string,
    options?: { limit?: number; offset?: number },
  ): Promise<{ instanceId: string; history: TransitionHistoryEntry[]; total: number }> {
    return this.client.invoke('state-machine', {
      body: { action: 'get_history', entityType, entityId, ...options },
    });
  }
}

// ============ Feature Flag Types ============

export interface FeatureFlag {
  id: string;
  tenant_id: string;
  flag_key: string;
  name: string;
  description: string | null;
  category: 'feature' | 'module' | 'experiment' | 'infrastructure' | 'ui' | 'custom';
  is_enabled: boolean;
  rollout_percentage: number;
  is_killed: boolean;
  killed_at: string | null;
  killed_by: string | null;
  kill_reason: string | null;
  target_portals: string[];
  target_roles: string[];
  created_by: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  override_count?: number;
}

export interface FeatureFlagInput {
  id?: string;
  flagKey: string;
  name: string;
  description?: string;
  category?: string;
  isEnabled?: boolean;
  rolloutPercentage?: number;
  targetPortals?: string[];
  targetRoles?: string[];
}

export interface FeatureFlagOverride {
  id: string;
  tenant_id: string;
  flag_id: string;
  override_type: string;
  target_id: string;
  is_enabled: boolean;
  reason: string | null;
  set_by: string;
  set_at: string;
  expires_at: string | null;
}

export interface OverrideRequest {
  flagKey: string;
  overrideType: 'user' | 'case' | 'company' | 'portal';
  targetId: string;
  enabled: boolean;
  reason?: string;
  expiresAt?: string;
}

export interface FlagAnalytics {
  flagKey: string;
  period: { days: number; since: string };
  totalEvaluations: number;
  enabledCount: number;
  disabledCount: number;
  enableRatio: number;
  uniqueUsers: number;
  overrideCount: number;
  reasonBreakdown: Record<string, number>;
  dailyBreakdown: Record<string, { enabled: number; disabled: number; total: number }>;
  portalBreakdown: Record<string, number>;
}

export interface FlagListResponse {
  flags: FeatureFlag[];
  total: number;
  summary: { enabled: number; disabled: number; killed: number };
}

// ============ Feature Flag SDK ============

export class FeatureFlagSDK {
  private cache: Map<string, { enabled: boolean; evaluatedAt: number }> = new Map();
  private cacheTTL = 60000; // 1 minute cache

  constructor(private client: BaseSDKClient) {}

  async isEnabled(flagKey: string): Promise<boolean> {
    // Check cache first
    const cached = this.cache.get(flagKey);
    if (cached && Date.now() - cached.evaluatedAt < this.cacheTTL) {
      return cached.enabled;
    }

    try {
      const result = await this.client.invoke<{ enabled: boolean; reason: string }>('feature-flags', {
        body: { action: 'evaluate', flagKey },
      });
      this.cache.set(flagKey, { enabled: result.enabled, evaluatedAt: Date.now() });
      return result.enabled;
    } catch {
      // Fail-closed: feature OFF if evaluation fails
      return false;
    }
  }

  async evaluateBatch(flagKeys: string[]): Promise<Record<string, boolean>> {
    // Return cached results for any already-cached keys
    const uncachedKeys: string[] = [];
    const result: Record<string, boolean> = {};

    for (const key of flagKeys) {
      const cached = this.cache.get(key);
      if (cached && Date.now() - cached.evaluatedAt < this.cacheTTL) {
        result[key] = cached.enabled;
      } else {
        uncachedKeys.push(key);
      }
    }

    if (uncachedKeys.length === 0) return result;

    try {
      const response = await this.client.invoke<{ flags: Record<string, boolean> }>('feature-flags', {
        body: { action: 'evaluate_batch', flagKeys: uncachedKeys },
      });

      const now = Date.now();
      for (const [key, enabled] of Object.entries(response.flags)) {
        result[key] = enabled;
        this.cache.set(key, { enabled, evaluatedAt: now });
      }

      // Fail-closed for any missing keys
      for (const key of uncachedKeys) {
        if (!(key in result)) {
          result[key] = false;
        }
      }

      return result;
    } catch {
      // Fail-closed
      for (const key of uncachedKeys) {
        result[key] = false;
      }
      return result;
    }
  }

  // Terminal-only methods:

  async list(filters?: { category?: string; is_enabled?: boolean; is_killed?: boolean }): Promise<FlagListResponse> {
    return this.client.invoke<FlagListResponse>('feature-flags', {
      body: { action: 'list', ...(filters || {}) },
    });
  }

  async save(flag: FeatureFlagInput): Promise<{ success: boolean; flag: FeatureFlag; isUpdate: boolean }> {
    return this.client.invoke('feature-flags', {
      body: { action: 'save', ...flag },
    });
  }

  async toggle(flagKey: string, enabled: boolean): Promise<{ success: boolean; flagKey: string; enabled: boolean; previousValue: boolean }> {
    const result = await this.client.invoke<{ success: boolean; flagKey: string; enabled: boolean; previousValue: boolean }>('feature-flags', {
      body: { action: 'toggle', flagKey, enabled },
    });
    // Invalidate cache
    this.cache.delete(flagKey);
    return result;
  }

  async kill(flagKey: string, reason: string): Promise<{ success: boolean; flagKey: string; killed: boolean; action: string }> {
    const result = await this.client.invoke<{ success: boolean; flagKey: string; killed: boolean; action: string }>('feature-flags', {
      body: { action: 'kill', flagKey, reason },
    });
    // Invalidate cache
    this.cache.delete(flagKey);
    return result;
  }

  async setOverride(req: OverrideRequest): Promise<{ success: boolean; action: string; overrideId: string }> {
    return this.client.invoke('feature-flags', {
      body: { action: 'set_override', ...req },
    });
  }

  async listOverrides(flagKey: string): Promise<{ overrides: FeatureFlagOverride[] }> {
    return this.client.invoke('feature-flags', {
      body: { action: 'list', flagKey },
    });
  }

  async deleteOverride(overrideId: string, flagKey?: string): Promise<{ success: boolean }> {
    return this.client.invoke('feature-flags', {
      body: { action: 'role_save', overrideId, flagKey },
    });
  }

  async getAnalytics(flagKey?: string, days?: number): Promise<FlagAnalytics> {
    return this.client.invoke<FlagAnalytics>('feature-flags', {
      body: { action: 'analytics', flagKey, days },
    });
  }

  clearCache(): void {
    this.cache.clear();
  }
}

// ============ Cron Registry Types ============

export interface CronJob {
  id: string;
  tenant_id: string;
  job_key: string;
  name: string;
  description: string | null;
  category: 'system' | 'cp' | 'company' | 'customer' | 'scheduling' | 'maintenance' | 'analytics' | 'custom';
  cron_expression: string;
  timezone: string;
  edge_function_slug: string;
  http_method: string;
  request_body: Record<string, unknown>;
  insforge_schedule_id: string | null;
  is_active: boolean;
  is_critical: boolean;
  last_execution_at: string | null;
  last_execution_status: string | null;
  last_execution_duration_ms: number | null;
  last_error: string | null;
  consecutive_failures: number;
  max_consecutive_failures: number;
  alert_on_failure: boolean;
  alert_email: string | null;
  alert_after_failures: number;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  health_status?: 'healthy' | 'warning' | 'critical' | 'disabled';
  schedule_human?: string;
  next_estimated_run?: string | null;
}

export interface CronJobInput {
  jobKey: string;
  name: string;
  description?: string;
  category?: string;
  cronExpression: string;
  edgeFunctionSlug: string;
  httpMethod?: string;
  requestBody?: Record<string, unknown>;
  timezone?: string;
  isCritical?: boolean;
  alertOnFailure?: boolean;
  alertEmail?: string;
  alertAfterFailures?: number;
  maxConsecutiveFailures?: number;
  insforgeScheduleId?: string;
}

export interface CronExecutionLog {
  id: string;
  tenant_id: string;
  cron_registry_id: string;
  job_key: string;
  started_at: string;
  completed_at: string | null;
  duration_ms: number | null;
  status: 'running' | 'completed' | 'failed' | 'timeout' | 'skipped';
  result: Record<string, unknown>;
  error_message: string | null;
  error_stack: string | null;
  http_status: number | null;
  response_body: string | null;
  triggered_by: string;
  created_at: string;
}

export interface CronJobDetail {
  job: CronJob;
  execution_logs: CronExecutionLog[];
  stats: {
    total_executions: number;
    completed: number;
    failed: number;
    success_rate: number;
    failure_rate: number;
    avg_duration_ms: number;
    min_duration_ms: number;
    max_duration_ms: number;
  };
}

export interface CronListResponse {
  jobs: CronJob[];
  total: number;
  summary: {
    total: number;
    healthy: number;
    warning: number;
    critical: number;
    disabled: number;
  };
}

export interface CronHealth {
  status: 'ok' | 'degraded' | 'critical';
  checked_at: string;
  total: number;
  healthy: number;
  warning: number;
  critical: number;
  disabled: number;
  jobs: Array<{
    job_key: string;
    name: string;
    category: string;
    is_active: boolean;
    is_critical: boolean;
    health_status: string;
    consecutive_failures: number;
    last_execution_at: string | null;
    last_execution_status: string | null;
    last_execution_duration_ms: number | null;
  }>;
}

export interface CronExecutionResult {
  success: boolean;
  execution_id: string;
  job_key: string;
  status: string;
  duration_ms: number;
  http_status: number;
  result: unknown;
  error: string | null;
  triggered_by: string;
}

// ============ Cron Registry SDK ============

export class CronRegistrySDK {
  constructor(private client: BaseSDKClient) {}

  async list(filters?: { category?: string; active?: boolean; health?: string }): Promise<CronListResponse> {
    return this.client.invoke<CronListResponse>('cron-registry', {
      body: { action: 'list', ...(filters || {}) },
    });
  }

  async get(jobKey: string): Promise<CronJobDetail> {
    return this.client.invoke<CronJobDetail>('cron-registry', {
      body: { action: 'get', jobKey },
    });
  }

  async save(job: CronJobInput): Promise<{ success: boolean; job: CronJob; isUpdate: boolean }> {
    return this.client.invoke('cron-registry', {
      body: { action: 'save', ...job },
    });
  }

  async toggle(jobKey: string, active: boolean): Promise<{ success: boolean; jobKey: string; active: boolean; previousValue: boolean; changed: boolean }> {
    return this.client.invoke('cron-registry', {
      body: { action: 'toggle', jobKey, active },
    });
  }

  async executeManual(jobKey: string): Promise<CronExecutionResult> {
    return this.client.invoke<CronExecutionResult>('cron-registry', {
      body: { action: 'execute_manual', jobKey },
    });
  }

  async getHealth(): Promise<CronHealth> {
    return this.client.invoke<CronHealth>('cron-registry', {
      method: 'POST',
      body: { action: 'health' },
    });
  }
}

// ============ Readiness Engine Types ============

export interface ReadinessComponentScore {
  component_key: string;
  name: string;
  weight: number;
  raw_score: number;
  weighted_score: number;
  calc_type: string;
  details: Record<string, unknown>;
}

export interface ReadinessResult {
  score_key: string;
  entity_id: string;
  entity_type: string;
  total_score: number;
  max_score: number;
  color: string;
  status_label: string;
  components: ReadinessComponentScore[];
  weights_sum: number;
  weights_valid: boolean;
  previous_score: number | null;
  score_change: number;
  score_trend: string;
  calculation_duration_ms: number;
  calculated_at: string;
}

export interface ReadinessScore {
  score_key: string;
  entity_id: string;
  entity_type: string;
  total_score: number;
  max_score: number;
  color: string;
  status_label: string;
  components: ReadinessComponentScore[];
  weights_sum: number;
  weights_valid: boolean;
  previous_score: number | null;
  score_change: number;
  score_trend: string;
  calculated_at: string;
  calculated_by: string;
  calculation_duration_ms: number;
}

export interface ScoreHistoryEntry {
  total_score: number;
  color: string;
  component_scores: ReadinessComponentScore[];
  calculated_at: string;
}

export interface ScoreListEntry {
  score_key: string;
  entity_id: string;
  entity_type: string;
  total_score: number;
  color: string;
  status_label: string;
  score_change: number;
  score_trend: string;
  weights_valid: boolean;
  calculated_at: string;
}

export interface ReadinessConfigSummary {
  id: string;
  score_key: string;
  name: string;
  description: string | null;
  entity_type: string;
  jurisdiction: string;
  thresholds: { green: number; yellow: number; orange: number; red: number };
  recalc_on_events: string[];
  recalc_cron: string | null;
  is_active: boolean;
  version: number;
  component_count: number;
  active_component_count: number;
  weights_sum: number;
  weights_valid: boolean;
  created_at: string;
  updated_at: string;
}

export interface ReadinessComponentConfig {
  id: string;
  component_key: string;
  name: string;
  description: string | null;
  weight: number;
  calc_type: string;
  calc_config: Record<string, unknown>;
  sort_order: number;
  color: string | null;
  icon: string | null;
  is_active: boolean;
}

export interface ReadinessConfigDetail {
  config: {
    id: string;
    score_key: string;
    name: string;
    description: string | null;
    entity_type: string;
    jurisdiction: string;
    thresholds: { green: number; yellow: number; orange: number; red: number };
    recalc_on_events: string[];
    recalc_cron: string | null;
    is_active: boolean;
    version: number;
    created_by: string;
    updated_by: string | null;
    created_at: string;
    updated_at: string;
  };
  components: ReadinessComponentConfig[];
  weights_sum: number;
  weights_valid: boolean;
  component_count: number;
  active_component_count: number;
}

export interface ReadinessConfigInput {
  config: {
    id?: string;
    score_key: string;
    name: string;
    description?: string;
    entity_type: string;
    jurisdiction?: string;
    thresholds?: { green: number; yellow: number; orange: number; red: number };
    recalc_on_events?: string[];
    recalc_cron?: string;
    is_active?: boolean;
    version?: number;
  };
  components: Array<{
    id?: string;
    component_key: string;
    name: string;
    description?: string;
    weight: number;
    calc_type: string;
    calc_config: Record<string, unknown>;
    sort_order?: number;
    color?: string;
    icon?: string;
    is_active?: boolean;
  }>;
}

// ============ Readiness Engine SDK ============

export class ReadinessSDK {
  constructor(private client: BaseSDKClient) {}

  async calculate(scoreKey: string, entityId: string, jurisdiction?: string): Promise<ReadinessResult> {
    return this.client.invoke<ReadinessResult>('readiness', {
      body: { action: 'calculate', scoreKey, entityId, jurisdiction },
    });
  }

  async getScore(scoreKey: string, entityId: string): Promise<ReadinessScore> {
    return this.client.invoke<ReadinessScore>('readiness', {
      body: { action: 'get_score', scoreKey, entityId },
    });
  }

  async getHistory(scoreKey: string, entityId: string, limit?: number): Promise<{ score_key: string; entity_id: string; count: number; history: ScoreHistoryEntry[] }> {
    return this.client.invoke('readiness', {
      body: { action: 'get_history', scoreKey, entityId, limit },
    });
  }

  async listScores(scoreKey?: string, entityType?: string, sortBy?: string, sortDir?: string, limit?: number, offset?: number): Promise<{ scores: ScoreListEntry[]; pagination: { total: number; limit: number; offset: number }; color_summary: Record<string, number> }> {
    return this.client.invoke('readiness', {
      body: { action: 'list_scores', scoreKey, entityType, sortBy, sortDir, limit, offset },
    });
  }

  async listConfigs(): Promise<{ configs: ReadinessConfigSummary[]; total: number }> {
    return this.client.invoke('readiness', {
      body: { action: 'config_list' },
    });
  }

  async getConfig(configId: string): Promise<ReadinessConfigDetail> {
    return this.client.invoke<ReadinessConfigDetail>('readiness', {
      body: { action: 'config_detail', configId },
    });
  }

  async saveConfig(input: ReadinessConfigInput): Promise<{ success: boolean; isUpdate: boolean; config_id: string; score_key: string; component_count: number; weights_sum: number; weights_valid: boolean }> {
    return this.client.invoke('readiness', {
      body: { action: 'config_save', ...input },
    });
  }
}

// ============ Policy Engine Types ============

export interface Policy {
  id: string;
  tenant_id: string;
  policy_key: string;
  name: string;
  description: string | null;
  category: string;
  applies_to_entity: string | null;
  applies_to_action: string | null;
  applies_to_portals: string[];
  applies_to_roles: string[];
  enforcement: string;
  severity: string;
  violation_message: string;
  violation_message_internal: string | null;
  is_active: boolean;
  is_system: boolean;
  jurisdiction: string;
  language: string;
  created_by: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  rules_count?: number;
  violations_24h?: number;
}

export interface PolicyRule {
  id: string;
  tenant_id: string;
  policy_id: string;
  rule_key: string;
  rule_type: string;
  rule_config: Record<string, unknown>;
  logic_operator: string;
  negate: boolean;
  sort_order: number;
  is_active: boolean;
}

export interface PolicyRuleInput {
  id?: string;
  ruleKey: string;
  ruleType: string;
  ruleConfig: Record<string, unknown>;
  logicOperator?: string;
  negate?: boolean;
  sortOrder?: number;
  isActive?: boolean;
}

export interface PolicyInput {
  id?: string;
  policyKey: string;
  name: string;
  description?: string;
  category: string;
  appliesToEntity?: string;
  appliesToAction?: string;
  appliesToPortals?: string[];
  appliesToRoles?: string[];
  enforcement: string;
  severity?: string;
  violationMessage: string;
  violationMessageInternal?: string;
  jurisdiction?: string;
  language?: string;
  rules?: PolicyRuleInput[];
}

export interface PolicyListResponse {
  policies: Policy[];
  total: number;
  categories: Record<string, number>;
  totalViolations24h: number;
}

export interface PolicyDetail {
  policy: Policy;
  rules: PolicyRule[];
  recentEvaluations: PolicyEvaluation[];
  stats: {
    totalEvaluations: number;
    blocked: number;
    warned: number;
    allowed: number;
  };
}

export interface PolicyEvaluation {
  id: string;
  tenant_id: string;
  policy_id: string;
  policy_key: string;
  entity_type: string | null;
  entity_id: string | null;
  action: string | null;
  actor_id: string | null;
  actor_role: string | null;
  actor_portal: string | null;
  result: string;
  violation_message: string | null;
  rules_evaluated: number;
  rules_passed: number;
  rules_failed: number;
  failed_rules: string[];
  ip_address: string | null;
  evaluated_at: string;
  policies?: Record<string, unknown>;
}

export interface PolicyViolation {
  policyKey: string;
  policyName: string;
  category: string;
  severity: string;
  enforcement: string;
  message: string;
  messageInternal?: string;
}

export interface PolicyWarning {
  policyKey: string;
  policyName: string;
  category: string;
  message: string;
}

export interface PolicyEvalRequest {
  entityType?: string;
  entityId?: string;
  action: string;
  actorId?: string;
  actorRole?: string;
  actorPortal?: string;
  context?: Record<string, unknown>;
}

export interface PolicyEvalResult {
  allowed: boolean;
  violations: PolicyViolation[];
  warnings: PolicyWarning[];
  evaluations: number;
}

export interface PolicyTestRequest {
  policyKey?: string;
  entityType?: string;
  entityId?: string;
  action: string;
  actorRole: string;
  actorPortal: string;
  context?: Record<string, unknown>;
}

export interface PolicyTestResult {
  allowed: boolean;
  results: Array<{
    policyKey: string;
    policyName: string;
    wouldBlock: boolean;
    wouldWarn: boolean;
    enforcement: string;
    message: string;
    rulesEvaluated: number;
    ruleResults: Array<{ ruleKey: string; passed: boolean }>;
  }>;
  policiesEvaluated: number;
  wouldBlock: number;
  wouldWarn: number;
}

export interface PolicyViolationListResponse {
  violations: PolicyEvaluation[];
  total: number;
  summary: {
    blocked: number;
    warned: number;
    byPolicy?: Record<string, number>;
    byPortal?: Record<string, number>;
  };
}

// ============ Policy Engine SDK ============

export class PolicySDK {
  constructor(private client: BaseSDKClient) {}

  async evaluate(req: PolicyEvalRequest): Promise<PolicyEvalResult> {
    return this.client.invoke<PolicyEvalResult>('policies', {
      body: { action: 'evaluate', ...req },
    });
  }

  async list(filters?: { category?: string; enforcement?: string; active?: boolean }): Promise<PolicyListResponse> {
    return this.client.invoke<PolicyListResponse>('policies', {
      body: { action: 'list', ...(filters || {}) },
    });
  }

  async get(policyId: string): Promise<PolicyDetail> {
    return this.client.invoke<PolicyDetail>('policies', {
      body: { action: 'get', policyId },
    });
  }

  async save(policy: PolicyInput): Promise<{ success: boolean; isUpdate: boolean; policy: Policy; rules: PolicyRule[] }> {
    return this.client.invoke('policies', {
      body: { action: 'save', ...policy },
    });
  }

  async toggle(policyKey: string, active: boolean): Promise<{ success: boolean; policyKey: string; active: boolean; previousValue: boolean; changed: boolean }> {
    return this.client.invoke('policies', {
      body: { action: 'toggle', policyKey, active },
    });
  }

  async listViolations(filters?: { result?: string; category?: string; since?: string; until?: string; limit?: number }): Promise<PolicyViolationListResponse> {
    return this.client.invoke<PolicyViolationListResponse>('policies', {
      body: { action: 'list_violations', ...(filters || {}) },
    });
  }

  async test(req: PolicyTestRequest): Promise<PolicyTestResult> {
    return this.client.invoke<PolicyTestResult>('policies', {
      body: { action: 'test', ...req },
    });
  }
}

// ============ Event Bus Types ============

export interface EventChannel {
  id: string;
  tenant_id: string;
  channel_pattern: string;
  name: string;
  description: string | null;
  category: string;
  allowed_portals: string[];
  allowed_roles: string[];
  requires_entity_access: boolean;
  is_active: boolean;
  retention_hours: number;
  max_subscribers: number;
  created_at: string;
  active_subscribers: number;
  event_count_24h: number;
  last_event_at: string | null;
}

export interface EventChannelInput {
  id?: string;
  channel_pattern: string;
  name: string;
  description?: string;
  category: string;
  allowed_portals?: string[];
  allowed_roles?: string[];
  requires_entity_access?: boolean;
  is_active?: boolean;
  retention_hours?: number;
  max_subscribers?: number;
}

export interface EventType {
  id: string;
  tenant_id: string;
  event_key: string;
  name: string;
  description: string | null;
  channel_id: string;
  payload_schema: Record<string, unknown>;
  severity: string;
  log_payload: boolean;
  is_active: boolean;
  created_at: string;
  event_channels?: {
    channel_pattern: string;
    name: string;
    category: string;
  };
}

export interface EventTypeInput {
  id?: string;
  event_key: string;
  name: string;
  description?: string;
  channel_id: string;
  payload_schema?: Record<string, unknown>;
  severity?: string;
  log_payload?: boolean;
  is_active?: boolean;
}

export interface EventLogEntry {
  id: string;
  tenant_id: string;
  channel: string;
  event_key: string;
  payload: Record<string, unknown>;
  published_by: string | null;
  published_by_type: string;
  target_entity_type: string | null;
  target_entity_id: string | null;
  subscriber_count: number;
  delivered_count: number;
  published_at: string;
  severity: string;
  event_name: string;
}

export interface EventSubscription {
  id: string;
  tenant_id: string;
  channel: string;
  user_id: string;
  portal: string;
  subscribed_at: string;
  last_event_at: string | null;
  is_active: boolean;
}

export interface EventBusChannelsResponse {
  channels: EventChannel[];
  total: number;
  summary: {
    total: number;
    active: number;
    inactive: number;
    totalSubscribers: number;
    totalEvents24h: number;
  };
}

export interface EventBusEventTypesResponse {
  eventTypes: EventType[];
  total: number;
  summary: {
    total: number;
    active: number;
    bySeverity: Record<string, number>;
  };
}

export interface EventBusEventLogResponse {
  events: EventLogEntry[];
  total: number;
  summary: {
    total: number;
    bySeverity: Record<string, number>;
  };
}

export interface EventBusSubscriptionsResponse {
  subscriptions: EventSubscription[];
  total: number;
  summary: {
    byChannel: Record<string, number>;
    byPortal: Record<string, number>;
  };
}

export interface PublishResponse {
  published: boolean;
  eventLogId: string;
  channel: string;
  eventKey: string;
  subscriberCount: number;
  severity: string;
  warnings?: string[];
}

// ============ Event Bus SDK ============

export class EventBusSDK {
  private channelCache: { data: EventBusChannelsResponse | null; timestamp: number } = { data: null, timestamp: 0 };
  private static CACHE_TTL_MS = 60_000;

  constructor(private client: BaseSDKClient) {}

  async publish(channel: string, eventKey: string, payload: Record<string, unknown>, options?: { entityType?: string; entityId?: string }): Promise<PublishResponse> {
    return this.client.invoke<PublishResponse>('event-bus', {
      body: { action: 'publish', channel, eventKey, payload, entityType: options?.entityType, entityId: options?.entityId },
    });
  }

  async listChannels(filters?: { category?: string; active?: boolean }): Promise<EventBusChannelsResponse> {
    // Use cache if fresh
    const now = Date.now();
    if (!filters && this.channelCache.data && (now - this.channelCache.timestamp) < EventBusSDK.CACHE_TTL_MS) {
      return this.channelCache.data;
    }

    const result = await this.client.invoke<EventBusChannelsResponse>('event-bus', {
      body: { action: 'channels', ...(filters || {}) },
    });

    // Cache unfiltered results
    if (!filters) {
      this.channelCache = { data: result, timestamp: now };
    }

    return result;
  }

  async listEventTypes(filters?: { channelId?: string; severity?: string }): Promise<EventBusEventTypesResponse> {
    return this.client.invoke<EventBusEventTypesResponse>('event-bus', {
      body: { action: 'list', ...filters },
    });
  }

  async saveEventType(eventType: EventTypeInput): Promise<{ success: boolean; isUpdate: boolean; eventType: EventType }> {
    return this.client.invoke('event-bus', {
      body: { action: 'save', eventType },
    });
  }

  async saveChannel(channel: EventChannelInput): Promise<{ success: boolean; isUpdate: boolean; channel: EventChannel }> {
    return this.client.invoke('event-bus', {
      body: { action: 'save_channel', channel },
    });
  }

  async queryEventLog(filters?: { channel?: string; eventKey?: string; severity?: string; since?: string; until?: string; limit?: number }): Promise<EventBusEventLogResponse> {
    return this.client.invoke<EventBusEventLogResponse>('event-bus', {
      body: { action: 'query_event_log', ...(filters || {}) },
    });
  }

  async listSubscriptions(filters?: { channel?: string; userId?: string; portal?: string; activeOnly?: boolean }): Promise<EventBusSubscriptionsResponse> {
    return this.client.invoke<EventBusSubscriptionsResponse>('event-bus', {
      body: { action: 'subscriptions', ...(filters || {}) },
    });
  }

  invalidateCache(): void {
    this.channelCache = { data: null, timestamp: 0 };
  }
}

// ============ Observability Types ============

export interface HealthCheckResult {
  check_key: string;
  name: string;
  category: string;
  status: 'healthy' | 'degraded' | 'unhealthy' | 'timeout' | 'error';
  response_time_ms: number;
  value: unknown;
  error?: string;
}

export interface SystemHealth {
  status: 'healthy' | 'degraded' | 'unhealthy' | 'error';
  checks: HealthCheckResult[];
  summary: {
    total: number;
    healthy: number;
    degraded: number;
    unhealthy: number;
    timeout: number;
    error: number;
  };
  byCategory: Record<string, HealthCheckResult[]>;
  timestamp: string;
}

export interface DetailedCheck {
  check_key: string;
  name: string;
  description: string | null;
  category: string;
  check_type: string;
  interval_seconds: number;
  current_status: string;
  current_value: unknown;
  response_time_ms: number | null;
  last_checked: string | null;
  error_message: string | null;
  trend: 'improving' | 'stable' | 'degrading' | 'unknown';
  history: Array<{
    status: string;
    response_time_ms: number;
    value: unknown;
    error: string | null;
    checked_at: string;
  }>;
}

export interface DetailedHealth {
  status: string;
  checks: DetailedCheck[];
  byCategory: Record<string, DetailedCheck[]>;
  summary: {
    total: number;
    healthy: number;
    degraded: number;
    unhealthy: number;
    unknown: number;
  };
  timestamp: string;
}

export interface DashboardStats {
  overallStatus: 'healthy' | 'degraded' | 'unhealthy' | 'unknown';
  database: {
    tableCount: number;
    activeSessions: number;
  };
  cron: {
    total: number;
    healthy: number;
    warning: number;
    critical: number;
  };
  featureFlags: {
    active: number;
    killed: number;
  };
  errors: {
    totalUnresolved: number;
    bySeverity: Record<string, number>;
    lastHour: number;
  };
  approvals: {
    pending: number;
  };
  events: {
    last24h: number;
  };
  healthChecks: {
    total: number;
    byStatus: Record<string, string>;
  };
  timestamp: string;
}

export interface MetricEntry {
  id: string;
  tenant_id: string;
  metric_key: string;
  metric_value: number;
  unit: string | null;
  tags: Record<string, unknown>;
  recorded_at: string;
}

export interface ErrorEntry {
  id: string;
  tenant_id: string;
  error_type: string;
  error_message: string;
  error_stack: string | null;
  source: string;
  source_function: string | null;
  entity_type: string | null;
  entity_id: string | null;
  user_id: string | null;
  portal: string | null;
  severity: string;
  resolved: boolean;
  resolved_by: string | null;
  resolved_at: string | null;
  resolution_notes: string | null;
  ip_address: string | null;
  occurred_at: string;
}

export interface ErrorListResponse {
  errors: ErrorEntry[];
  total: number;
  summary: {
    bySeverity: Record<string, number>;
    unresolved: number;
    resolved: number;
  };
  filters: Record<string, unknown>;
}

export interface MetricsResponse {
  metrics: MetricEntry[];
  total: number;
  filters: Record<string, unknown>;
}

// ============ Observability SDK ============

export class ObservabilitySDK {
  constructor(private client: BaseSDKClient) {}

  async getHealth(): Promise<SystemHealth> {
    return this.client.invoke<SystemHealth>('observability', {
      body: { action: 'health' },
    });
  }

  async getHealthDetailed(): Promise<DetailedHealth> {
    return this.client.invoke<DetailedHealth>('observability', {
      body: { action: 'health_detailed' },
    });
  }

  async getDashboardStats(): Promise<DashboardStats> {
    return this.client.invoke<DashboardStats>('observability', {
      body: { action: 'dashboard_stats' },
    });
  }

  async queryMetrics(metricKey?: string, since?: string): Promise<MetricsResponse> {
    const params = new URLSearchParams();
    if (metricKey) params.set('metric_key', metricKey);
    if (since) params.set('since', since);
    const qs = params.toString();
    return this.client.invoke<MetricsResponse>(`observability-metrics${qs ? `?${qs}` : ''}`, {
    });
  }

  async recordMetric(metricKey: string, value: number, unit?: string, tags?: Record<string, unknown>): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('observability', {
      body: { action: 'record_metric', metricKey, value, unit, tags },
    });
  }

  async listErrors(filters?: { severity?: string; source?: string; resolved?: boolean; limit?: number }): Promise<ErrorListResponse> {
    return this.client.invoke<ErrorListResponse>('observability', {
      body: { action: 'list_errors', ...(filters || {}) },
    });
  }

  async logError(error: { errorType: string; errorMessage: string; source: string; sourceFunction?: string; severity?: string; entityType?: string; entityId?: string }): Promise<{ success: boolean; errorId: string }> {
    return this.client.invoke<{ success: boolean; errorId: string }>('observability', {
      body: { action: 'log_error', ...error },
    });
  }

  async resolveError(errorId: string, notes: string): Promise<{ success: boolean; resolvedCount: number }> {
    return this.client.invoke<{ success: boolean; resolvedCount: number }>('observability', {
      body: { action: 'resolve_error', errorId, notes },
    });
  }

  async resolveErrors(errorIds: string[], notes: string): Promise<{ success: boolean; resolvedCount: number }> {
    return this.client.invoke<{ success: boolean; resolvedCount: number }>('observability', {
      body: { action: 'resolve_errors', errorIds, notes },
    });
  }
}

// ============ Organization Types ============

export interface Organization {
  id: string;
  tenant_id: string;
  name: string;
  display_name: string | null;
  description: string | null;
  org_type: 'internal' | 'portfolio' | 'holding' | 'external';
  parent_org_id: string | null;
  logo_url: string | null;
  primary_color: string | null;
  default_timezone: string;
  default_language: string;
  default_jurisdiction: string;
  default_currency_code: string;
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
  department_count?: number;
  team_count?: number;
  member_count?: number;
}

export interface OrgInput {
  id?: string;
  name: string;
  display_name?: string;
  description?: string;
  org_type?: string;
  parent_org_id?: string | null;
  logo_url?: string;
  primary_color?: string;
  default_timezone?: string;
  default_language?: string;
  default_jurisdiction?: string;
  default_currency_code?: string;
  is_active?: boolean;
}

export interface Department {
  id: string;
  tenant_id: string;
  org_id: string;
  name: string;
  description: string | null;
  head_user_id: string | null;
  parent_department_id: string | null;
  sort_order: number;
  is_active: boolean;
  created_by: string;
  created_at: string;
  team_count?: number;
}

export interface DeptInput {
  id?: string;
  org_id: string;
  name: string;
  description?: string;
  head_user_id?: string | null;
  parent_department_id?: string | null;
  sort_order?: number;
}

export interface Team {
  id: string;
  tenant_id: string;
  org_id: string;
  department_id: string | null;
  name: string;
  description: string | null;
  team_lead_user_id: string | null;
  max_members: number | null;
  team_type: 'standard' | 'project' | 'case' | 'temporary' | 'cross_functional';
  permissions_override: unknown[];
  sort_order: number;
  is_active: boolean;
  created_by: string;
  created_at: string;
  member_count?: number;
  members?: TeamMember[];
}

export interface TeamInput {
  id?: string;
  org_id: string;
  department_id?: string | null;
  name: string;
  description?: string;
  team_lead_user_id?: string | null;
  max_members?: number | null;
  team_type?: string;
  permissions_override?: unknown[];
  sort_order?: number;
}

export interface TeamMember {
  id: string;
  tenant_id: string;
  team_id: string;
  user_id: string;
  role_in_team: 'lead' | 'senior' | 'member' | 'observer';
  joined_at: string;
  left_at: string | null;
  is_active: boolean;
  user?: {
    id: string;
    email: string;
    display_name: string | null;
    role: string;
    is_active: boolean;
  };
}

export interface OrgDetail {
  organization: Organization;
  departments: (Department & { teams: (Team & { members: TeamMember[]; member_count: number })[] })[];
  unassigned_teams: (Team & { members: TeamMember[]; member_count: number })[];
  summary: {
    department_count: number;
    team_count: number;
    member_count: number;
  };
}

export interface MyTeamsResponse {
  organization: { id: string; name: string; display_name: string | null } | null;
  department: { id: string; name: string; description: string | null } | null;
  teams: {
    id: string;
    name: string;
    description: string | null;
    team_type: string;
    role: string;
    department: Department | null;
    organization: Organization | null;
  }[];
  colleagues: { id: string; email: string; display_name: string | null; role: string }[];
}

// ============ Organization SDK ============

export class OrgSDK {
  constructor(private client: BaseSDKClient) {}

  async listOrgs(): Promise<{ organizations: Organization[]; total: number }> {
    return this.client.invoke<{ organizations: Organization[]; total: number }>('org', {
      body: { action: 'list' },
    });
  }

  async getOrg(orgId: string): Promise<OrgDetail> {
    return this.client.invoke<OrgDetail>('org', {
      body: { action: 'get_org', orgId },
    });
  }

  async saveOrg(org: OrgInput): Promise<{ organization: Organization; action: string }> {
    return this.client.invoke<{ organization: Organization; action: string }>('org', {
      body: { action: 'save_org', ...org },
    });
  }

  async listDepartments(orgId: string): Promise<{ departments: Department[]; total: number }> {
    return this.client.invoke<{ departments: Department[]; total: number }>('org', {
      body: { action: 'list', orgId },
    });
  }

  async saveDepartment(dept: DeptInput): Promise<{ department: Department; action: string }> {
    return this.client.invoke<{ department: Department; action: string }>('org', {
      body: { action: 'save', department: dept },
    });
  }

  async deactivateDepartment(departmentId: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('org', {
      body: { action: 'deactivate', departmentId },
    });
  }

  async listTeams(filters?: { orgId?: string; departmentId?: string }): Promise<{ teams: Team[]; total: number }> {
    return this.client.invoke<{ teams: Team[]; total: number }>('org', {
      body: { action: 'list', ...filters },
    });
  }

  async saveTeam(team: TeamInput): Promise<{ team: Team; action: string }> {
    return this.client.invoke<{ team: Team; action: string }>('org', {
      body: { action: 'save', team },
    });
  }

  async deactivateTeam(teamId: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('org', {
      body: { action: 'deactivate', teamId },
    });
  }

  async listTeamMembers(teamId: string): Promise<{ members: TeamMember[]; total: number }> {
    return this.client.invoke<{ members: TeamMember[]; total: number }>('org', {
      body: { action: 'list', teamId },
    });
  }

  async addTeamMember(teamId: string, userId: string, role?: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('org', {
      body: { action: 'add', teamId, userId, role },
    });
  }

  async removeTeamMember(teamId: string, userId: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('org', {
      body: { action: 'remove', teamId, userId },
    });
  }

  async changeTeamMemberRole(teamId: string, userId: string, role: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('org', {
      body: { action: 'change-role', teamId, userId, role },
    });
  }

  async getMyTeams(): Promise<MyTeamsResponse> {
    return this.client.invoke<MyTeamsResponse>('org', {
      body: { action: 'get_my_teams' },
    });
  }
}

// ============ Permissions Types ============

export interface CustomRole {
  id: string;
  tenant_id: string;
  role_key: string;
  name: string;
  description: string | null;
  portal: string;
  hierarchy_level: number;
  is_system: boolean;
  is_active: boolean;
  mfa_policy: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  permission_count?: number;
}

export interface PermissionDefinition {
  id: string;
  tenant_id: string;
  permission_key: string;
  name: string;
  description: string | null;
  category: string;
  applies_to_portals: string[];
  is_system: boolean;
  sort_order: number;
  granted?: boolean;
}

export interface RoleDetail {
  role: CustomRole;
  permissions: PermissionDefinition[];
}

export interface RoleInput {
  role_key: string;
  name: string;
  description?: string;
  portal?: string;
  hierarchy_level?: number;
  mfa_policy?: string;
  is_active?: boolean;
}

export interface EffectivePermissions {
  user: {
    id: string;
    email: string;
    role: string;
    display_name: string | null;
  };
  role_detail: CustomRole | null;
  permissions: string[];
  permission_details: Array<{
    permission_key: string;
    name: string;
    category: string;
    granted: boolean;
  }>;
  total_granted: number;
  total_available: number;
}

export interface PermissionAuditEntry {
  id: string;
  tenant_id: string;
  action: string;
  target_role: string | null;
  target_user_id: string | null;
  permission_key: string | null;
  before_value: boolean | null;
  after_value: boolean | null;
  changed_by: string;
  changed_at: string;
  reason: string | null;
}

export interface PermissionAuditFilters {
  target_role?: string;
  action?: string;
  limit?: number;
  offset?: number;
}

// ============ Permissions SDK ============

export class PermissionsSDK {
  constructor(private client: BaseSDKClient) {}

  async listRoles(filters?: { portal?: string; is_active?: boolean }): Promise<{ roles: CustomRole[]; total: number }> {
    return this.client.invoke<{ roles: CustomRole[]; total: number }>('permissions', {
      body: { action: 'roles_list', ...(filters || {}) },
    });
  }

  async getRole(roleKey: string): Promise<RoleDetail> {
    return this.client.invoke<RoleDetail>('permissions', {
      body: { action: 'role_get', roleKey },
    });
  }

  async saveRole(role: RoleInput): Promise<{ role: CustomRole; action: string }> {
    return this.client.invoke<{ role: CustomRole; action: string }>('permissions', {
      body: { action: 'role_save', ...role },
    });
  }

  async deleteRole(roleKey: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('permissions', {
      body: { action: 'role_save', role_key: roleKey },
    });
  }

  async listPermissionDefinitions(category?: string): Promise<{
    definitions: PermissionDefinition[];
    by_category: Record<string, PermissionDefinition[]>;
    total: number;
  }> {
    return this.client.invoke<{
      definitions: PermissionDefinition[];
      by_category: Record<string, PermissionDefinition[]>;
      total: number;
    }>('permissions', {
      body: { action: 'definitions', ...(category ? { category } : {}) },
    });
  }

  async setRolePermissions(
    roleKey: string,
    permissions: Array<{ key: string; granted: boolean }>,
  ): Promise<{ success: boolean; granted: number; revoked: number }> {
    return this.client.invoke<{ success: boolean; granted: number; revoked: number }>(
      'permissions',
      { body: { action: 'role_permissions_save', role_key: roleKey, permissions } },
    );
  }

  async getUserEffectivePermissions(userId: string): Promise<EffectivePermissions> {
    return this.client.invoke<EffectivePermissions>('permissions', {
      body: { action: 'user_effective', userId },
    });
  }

  async checkPermission(permissionAction: string): Promise<{ allowed: boolean }> {
    return this.client.invoke<{ allowed: boolean }>('permissions', {
      body: { action: 'check', permission: permissionAction },
    });
  }

  async checkPermissions(permissions: string[]): Promise<{ results: Record<string, boolean> }> {
    return this.client.invoke<{ results: Record<string, boolean> }>('permissions', {
      body: { action: 'check', permissions },
    });
  }

  async getPermissionAudit(filters?: PermissionAuditFilters): Promise<{
    entries: PermissionAuditEntry[];
    total: number;
    limit: number;
    offset: number;
  }> {
    return this.client.invoke<{
      entries: PermissionAuditEntry[];
      total: number;
      limit: number;
      offset: number;
    }>('permissions', {
      body: { action: 'audit', ...(filters || {}) },
    });
  }
}

// ============ Module Registry Types ============

export interface ModuleRegistryEntry {
  id: string;
  module_key: string;
  name: string;
  description: string;
  version: string;
  category: string;
  subcategory: string | null;
  icon: string | null;
  compatible_portals: string[];
  is_system: boolean;
  is_active: boolean;
  is_beta: boolean;
  author: string;
  edge_functions: string[];
  owned_tables: string[];
  cron_jobs: string[];
  required_permissions: string[];
  required_modules: string[];
  config_schema: Record<string, unknown>;
  default_config: Record<string, unknown>;
  release_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ModuleListFilters {
  category?: string;
  is_active?: boolean;
  is_system?: boolean;
  is_beta?: boolean;
  portal?: string;
  search?: string;
}

export interface ModuleListResponse {
  modules: ModuleRegistryEntry[];
  total: number;
  summary: {
    categories: Record<string, number>;
    system: number;
    active: number;
    beta: number;
  };
}

export interface ModuleDependency {
  depends_on_module_key: string;
  dependency_type: string;
  min_version: string | null;
  dependency_name: string;
  dependency_version: string;
  dependency_active: boolean;
}

export interface ModuleDependent {
  module_key: string;
  dependency_type: string;
  dependent_name: string;
}

export interface ModuleConfigEntry {
  id: string;
  config_key: string;
  config_value: unknown;
  description: string | null;
  company_id: string | null;
  set_by: string;
  set_at: string;
}

export interface ModuleDetailResponse {
  module: ModuleRegistryEntry;
  dependencies: ModuleDependency[];
  dependents: ModuleDependent[];
  companyCount: number;
  configs: ModuleConfigEntry[];
}

export interface CompanyModuleEntry extends ModuleRegistryEntry {
  registry_active: boolean;
  company_active: boolean | null;
  activated_at: string | null;
  is_active_for_company: boolean;
  dependencies: Array<{ depends_on: string; type: string }>;
}

export interface CompanyModulesResponse {
  company: { id: string; name: string };
  modules: CompanyModuleEntry[];
  total: number;
  activeCount: number;
}

export interface ModuleActivationStatus {
  key: string;
  name: string;
  category: string;
  is_system: boolean;
  registry_active: boolean;
  status: 'active' | 'inactive' | 'activating';
  activated_at: string | null;
  dependencies_met: boolean;
  dependents_count: number;
  required_dependencies: string[];
}

export interface ModuleActivationStatusResponse {
  modules: ModuleActivationStatus[];
  companyId: string;
}

export interface ModuleInput {
  module_key: string;
  name: string;
  description?: string;
  version?: string;
  category?: string;
  subcategory?: string;
  icon?: string;
  required_permissions?: string[];
  required_modules?: string[];
  compatible_portals?: string[];
  config_schema?: Record<string, unknown>;
  default_config?: Record<string, unknown>;
  edge_functions?: string[];
  owned_tables?: string[];
  cron_jobs?: string[];
  is_active?: boolean;
  is_system?: boolean;
  is_beta?: boolean;
  release_notes?: string;
}

export interface ModuleConfigResponse {
  moduleKey: string;
  configs: ModuleConfigEntry[];
  configSchema: Record<string, unknown>;
  defaultConfig: Record<string, unknown>;
  total: number;
}

// ============ Module Registry SDK ============

export class ModuleSDK {
  constructor(private client: BaseSDKClient) {}

  async listModules(filters?: ModuleListFilters): Promise<ModuleListResponse> {
    return this.client.invoke<ModuleListResponse>('modules', {
      body: { action: 'list', ...(filters || {}) },
    });
  }

  async getModule(moduleKey: string): Promise<ModuleDetailResponse> {
    return this.client.invoke<ModuleDetailResponse>('modules', {
      body: { action: 'get', moduleKey },
    });
  }

  async saveModule(module: ModuleInput): Promise<{ module: ModuleRegistryEntry; action: string }> {
    return this.client.invoke<{ module: ModuleRegistryEntry; action: string }>('modules', {
      body: { action: 'save', ...module },
    });
  }

  async activateForCompany(moduleKey: string, companyId: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('modules', {
      body: { action: 'activate_for_company', moduleKey, companyId },
    });
  }

  async deactivateForCompany(moduleKey: string, companyId: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('modules', {
      body: { action: 'deactivate_for_company', moduleKey, companyId },
    });
  }

  async getCompanyModules(companyId: string): Promise<CompanyModulesResponse> {
    return this.client.invoke<CompanyModulesResponse>('modules', {
      body: { action: 'get_company_modules', companyId },
    });
  }

  async getModuleConfig(moduleKey: string, companyId?: string): Promise<ModuleConfigResponse> {
    return this.client.invoke<ModuleConfigResponse>('modules', {
      body: { action: 'get', moduleKey, companyId },
    });
  }

  async setModuleConfig(
    moduleKey: string,
    configKey: string,
    value: unknown,
    companyId?: string,
    description?: string,
  ): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('modules', {
      body: { action: 'set', moduleKey, configKey, value, companyId, description },
    });
  }

  async getActivationStatus(companyId: string): Promise<ModuleActivationStatusResponse> {
    return this.client.invoke<ModuleActivationStatusResponse>(`modules-status?companyId=${encodeURIComponent(companyId)}`, {
    });
  }
}

// ============ Rate Limit Types ============

export interface RateLimitConfig {
  id: string;
  tenant_id: string;
  limit_key: string;
  max_attempts: number;
  window_seconds: number;
  lockout_seconds: number;
  scope: string;
  applies_to_portals: string[];
  description: string | null;
  is_active: boolean;
  created_at: string;
}

export interface RateLimitConfigListResponse {
  configs: RateLimitConfig[];
  total: number;
}

export interface RateLimitConfigUpdate {
  maxAttempts?: number;
  windowSeconds?: number;
  lockoutSeconds?: number;
  isActive?: boolean;
  description?: string;
}

export interface LockedAccount {
  id: string;
  tenantId: string;
  email: string;
  role: string;
  portal: string;
  displayName: string | null;
  failedAttempts: number;
  lockedUntil: string;
  lastIpAddress: string;
}

export interface LockedAccountsResponse {
  accounts: LockedAccount[];
  total: number;
}

export interface LoginAttempt {
  id: string;
  tenant_id: string;
  email: string;
  portal: string;
  ip_address: string;
  user_agent: string;
  success: boolean;
  failure_reason: string | null;
  attempted_at: string;
}

export interface LoginAttemptsResponse {
  attempts: LoginAttempt[];
  total: number;
}

// ============ Rate Limit SDK ============

export class RateLimitSDK {
  constructor(private client: BaseSDKClient) {}

  async listConfigs(): Promise<RateLimitConfigListResponse> {
    return this.client.invoke<RateLimitConfigListResponse>('admin', {
      body: { action: 'list_rate_limit_configs' },
    });
  }

  async updateConfig(
    limitKey: string,
    updates: RateLimitConfigUpdate,
  ): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('admin', {
      body: { action: 'update_rate_limit_config', limitKey, updates },
    });
  }

  async listLockedAccounts(): Promise<LockedAccountsResponse> {
    return this.client.invoke<LockedAccountsResponse>('admin', { body: { action: 'locked_accounts' } });
  }

  async unlockAccount(
    userId: string,
    reason: string,
  ): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('admin', {
      body: { action: 'unlock_account', userId, reason },
    });
  }

  async getLoginAttempts(
    email: string,
    limit?: number,
  ): Promise<LoginAttemptsResponse> {
    return this.client.invoke<LoginAttemptsResponse>('admin', {
      body: { action: 'login_attempts', email, limit: limit ?? 50 },
    });
  }
}

// ============ Security Headers SDK ============

export interface SecurityHeaderConfig {
  id: string;
  tenant_id: string;
  config_key: string;
  config_value: string;
  description: string | null;
  is_active: boolean;
  updated_by: string | null;
  updated_at: string;
}

export interface SecurityHeaderConfigListResponse {
  configs: SecurityHeaderConfig[];
}

export class SecurityHeadersSDK {
  constructor(private client: BaseSDKClient) {}

  async listConfig(): Promise<SecurityHeaderConfigListResponse> {
    return this.client.invoke<SecurityHeaderConfigListResponse>('admin', {
      body: { action: 'list_security_headers' },
    });
  }

  async updateConfig(
    configKey: string,
    value: string,
  ): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('admin', {
      body: { action: 'update_security_header', configKey, value },
    });
  }
}

// ============ Field Permissions Types ============

export interface FieldPermission {
  id: string;
  tenant_id: string;
  entity_type: string;
  field_key: string;
  role_key: string;
  can_view: boolean;
  can_edit: boolean;
  jurisdiction: string;
  description: string | null;
  is_active: boolean;
  created_by: string;
  created_at: string;
}

export interface FieldPermissionInput {
  id?: string;
  entityType: string;
  fieldKey: string;
  roleKey: string;
  canView?: boolean;
  canEdit?: boolean;
  jurisdiction?: string;
  description?: string;
  isActive?: boolean;
}

// ============ Field Permissions SDK ============

export class FieldPermissionsSDK {
  constructor(private client: BaseSDKClient) {}

  async checkFieldPermission(
    entityType: string,
    fieldKey: string,
    action: 'view' | 'edit',
  ): Promise<boolean> {
    const res = await this.client.invoke<{ allowed: boolean }>('permissions', {
      body: { action: 'field_check', entityType, fieldKey, fieldAction: action },
    });
    return res.allowed;
  }

  async listFieldPermissions(entityType?: string): Promise<FieldPermission[]> {
    const params = entityType ? `?entityType=${encodeURIComponent(entityType)}` : '';
    const res = await this.client.invoke<{ permissions: FieldPermission[] }>(
      `permissions-field-config${params}`,
      { body: {} },
    );
    return res.permissions;
  }

  async saveFieldPermission(perm: FieldPermissionInput): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('permissions', {
      body: { action: 'field_config', ...perm },
    });
  }
}

// ============ Temporary Access Types ============

export interface TempAccessGrant {
  id: string;
  tenant_id: string;
  user_id: string;
  grant_type: string;
  resource_type: string | null;
  resource_id: string | null;
  permission_key: string | null;
  role_override: string | null;
  granted_by: string;
  granted_at: string;
  expires_at: string;
  revoked_at: string | null;
  revoke_reason: string | null;
  is_active: boolean;
  requires_mfa: boolean;
}

export interface TempAccessGrantRequest {
  userId: string;
  grantType: string;
  resourceType?: string;
  resourceId?: string;
  permissionKey?: string;
  roleOverride?: string;
  expiresAt: string;
  requiresMfa?: boolean;
}

export interface TempAccessResult {
  hasAccess: boolean;
  expiresAt?: string;
  grantType?: string;
  grantId?: string;
  requiresMfa?: boolean;
}

// ============ Temporary Access SDK ============

export class TempAccessSDK {
  constructor(private client: BaseSDKClient) {}

  async grantTempAccess(req: TempAccessGrantRequest): Promise<{ grantId: string }> {
    return this.client.invoke<{ grantId: string }>('permissions', {
      body: { action: 'temp_access_grant', ...req },
    });
  }

  async checkTempAccess(
    userId: string,
    grantType?: string,
    resourceId?: string,
  ): Promise<TempAccessResult> {
    return this.client.invoke<TempAccessResult>('permissions', {
      body: { action: 'temp_access_check', userId, grantType, resourceId },
    });
  }

  async listTempAccess(filters?: {
    userId?: string;
    grantType?: string;
    showExpired?: boolean;
  }): Promise<TempAccessGrant[]> {
    const res = await this.client.invoke<{ grants: TempAccessGrant[] }>(
      'permissions',
      { body: { action: 'temp_access_list', ...(filters || {}) } },
    );
    return res.grants;
  }

  async revokeTempAccess(grantId: string, reason: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('permissions', {
      body: { action: 'temp_access_revoke', grantId, reason },
    });
  }
}

// ============ IP Restrictions Types ============

export interface IPRestriction {
  id: string;
  tenant_id: string;
  restriction_type: string;
  ip_pattern: string;
  description: string | null;
  applies_to_portals: string[];
  applies_to_roles: string[];
  is_active: boolean;
  created_by: string;
  created_at: string;
}

export interface IPRestrictionInput {
  id?: string;
  restrictionType: string;
  ipPattern: string;
  description?: string;
  appliesToPortals?: string[];
  appliesToRoles?: string[];
  isActive?: boolean;
}

// ============ IP Restrictions SDK ============

export class IPRestrictionsSDK {
  constructor(private client: BaseSDKClient) {}

  async checkIP(ipAddress: string): Promise<{ allowed: boolean; reason?: string }> {
    return this.client.invoke<{ allowed: boolean; reason?: string }>('permissions', {
      body: { action: 'ip_check', ipAddress },
    });
  }

  async listIPRestrictions(): Promise<IPRestriction[]> {
    const res = await this.client.invoke<{ restrictions: IPRestriction[] }>('admin', {
      body: { action: 'ip_check' },
    });
    return res.restrictions;
  }

  async saveIPRestriction(restriction: IPRestrictionInput): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('admin', {
      body: { action: 'ip_check', ...restriction },
    });
  }

  async deleteIPRestriction(id: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('admin', {
      body: { action: 'ip_check', id },
    });
  }
}

// ============ Module Health Types ============

export interface ModuleHealth {
  moduleKey: string;
  overallStatus: string;
  companyCount: number;
  healthyCount: number;
  degradedCount: number;
  unhealthyCount: number;
  avgResponseMs: number | null;
  totalErrors24h: number;
  lastCheckAt: string | null;
}

export interface ModuleHealthResult {
  moduleKey: string;
  status: string;
  errorCount24h: number;
  avgResponseMs: number | null;
  details: Record<string, unknown>;
  edgeFunctionsChecked: number;
}

export interface ModuleHealthDashboard {
  modules: ModuleHealth[];
  total: number;
  summary: { healthy: number; degraded: number; unhealthy: number };
}

// ============ Module Health SDK ============

export class ModuleHealthSDK {
  constructor(private client: BaseSDKClient) {}

  async getModuleHealth(moduleKey?: string): Promise<ModuleHealth[]> {
    const res = await this.client.invoke<ModuleHealthDashboard>('modules', {
      body: { action: 'get_health' },
    });
    if (moduleKey) {
      return res.modules.filter((m) => m.moduleKey === moduleKey);
    }
    return res.modules;
  }

  async runModuleHealthCheck(moduleKey: string, companyId?: string): Promise<ModuleHealthResult> {
    return this.client.invoke<ModuleHealthResult>('modules', {
      body: { action: 'run_health_check', moduleKey, companyId },
    });
  }

  async getHealthDashboard(): Promise<ModuleHealthDashboard> {
    return this.client.invoke<ModuleHealthDashboard>('modules', {
      body: { action: 'get_health_dashboard' },
    });
  }
}

// ============ Request Trace Types ============

export interface RequestTrace {
  id: string;
  tenant_id: string | null;
  trace_id: string;
  function_name: string;
  method: string | null;
  user_id: string | null;
  portal: string | null;
  started_at: string;
  duration_ms: number | null;
  status_code: number | null;
  error_message: string | null;
  ip_address: string | null;
  user_agent: string | null;
}

export interface TraceFilters {
  functionName?: string;
  traceId?: string;
  since?: string;
  statusCode?: number;
  limit?: number;
}

export interface TracesResponse {
  traces: RequestTrace[];
  total: number;
  avgLatencyMs: number | null;
}

// ============ Request Traces SDK (extends ObservabilitySDK) ============

export class RequestTracesSDK {
  constructor(private client: BaseSDKClient) {}

  async queryTraces(filters?: TraceFilters): Promise<TracesResponse> {
    return this.client.invoke<TracesResponse>('observability', {
      body: { action: 'query_traces', ...(filters || {}) },
    });
  }
}

// ============ I18n Types ============

export interface I18nLocale {
  id: string;
  tenant_id: string;
  locale_code: string;
  language_code: string;
  country_code: string | null;
  name: string;
  native_name: string;
  is_default: boolean;
  is_active: boolean;
  date_format: string;
  time_format: string;
  number_decimal: string;
  number_thousands: string;
  currency_position: string;
  text_direction: string;
}

export interface I18nNamespace {
  id: string;
  tenant_id: string;
  namespace_key: string;
  name: string;
  description: string | null;
  portal: string;
  sort_order: number;
  is_system: boolean;
}

export interface I18nMissingKeyEntry {
  namespace_key: string;
  translation_key: string;
  source_value: string;
}

export interface I18nMissingKeysResponse {
  missingKeys: I18nMissingKeyEntry[];
  stats: {
    sourceCount: number;
    targetCount: number;
    missingCount: number;
    coverage: number;
  };
}

export interface I18nAutoTranslateResult {
  translated: number;
  failed: number;
  skipped: number;
  total: number;
}

// ============ I18n SDK ============

export class I18nSDK {
  private cache: Map<string, { data: Record<string, string>; expiry: number }> = new Map();
  private allCache: { data: Record<string, Record<string, string>>; expiry: number } | null = null;
  private locale: string = 'en-GB';
  private localeSettings: I18nLocale | null = null;
  private cacheTTL = 5 * 60 * 1000; // 5 minutes

  constructor(private client: BaseSDKClient) {}

  setLocale(locale: string): void {
    this.locale = locale;
    this.localeSettings = null;
  }

  getLocale(): string {
    return this.locale;
  }

  getLocaleSettings(): I18nLocale | null {
    return this.localeSettings;
  }

  setLocaleSettings(settings: I18nLocale): void {
    this.localeSettings = settings;
  }

  clearCache(): void {
    this.cache.clear();
    this.allCache = null;
  }

  async loadNamespace(namespace: string, portal?: string): Promise<Record<string, string>> {
    const cacheKey = `${namespace}:${this.locale}`;
    const cached = this.cache.get(cacheKey);
    if (cached && cached.expiry > Date.now()) {
      return cached.data;
    }

    const result = await this.client.invoke<{ data: Record<string, string> }>('i18n', {
      body: { action: 'load_namespace', namespace, locale: this.locale, portal: portal || undefined },
    });

    const data = result.data || {};
    this.cache.set(cacheKey, { data, expiry: Date.now() + this.cacheTTL });
    return data;
  }

  async loadAll(portal?: string): Promise<Record<string, Record<string, string>>> {
    if (this.allCache && this.allCache.expiry > Date.now()) {
      return this.allCache.data;
    }

    const result = await this.client.invoke<{ data: Record<string, Record<string, string>> }>('i18n', {
      body: { action: 'load_all', locale: this.locale, portal: portal || undefined },
    });

    const data = result.data || {};
    this.allCache = { data, expiry: Date.now() + this.cacheTTL };

    // Also populate per-namespace cache
    for (const [ns, translations] of Object.entries(data)) {
      this.cache.set(`${ns}:${this.locale}`, { data: translations, expiry: Date.now() + this.cacheTTL });
    }

    return data;
  }

  t(key: string, variables?: Record<string, string | number>): string {
    // key format: "namespace.translation.key" or just "translation.key" (uses allCache)
    const parts = key.split('.');
    let value: string | undefined;

    if (this.allCache?.data) {
      // Try namespace.rest pattern
      for (let i = 1; i < parts.length; i++) {
        const ns = parts.slice(0, i).join('.');
        const tKey = parts.slice(i).join('.');
        const nsCache = this.allCache.data[ns];
        if (nsCache && nsCache[tKey] !== undefined) {
          value = nsCache[tKey];
          break;
        }
      }
    }

    // Also check per-namespace cache
    if (!value) {
      for (const [cacheKey, cached] of this.cache.entries()) {
        if (cached.expiry < Date.now()) continue;
        const nsPrefix = cacheKey.split(':')[0];
        if (key.startsWith(nsPrefix + '.')) {
          const tKey = key.slice(nsPrefix.length + 1);
          if (cached.data[tKey] !== undefined) {
            value = cached.data[tKey];
            break;
          }
        }
      }
    }

    // Fallback: return the key part after last namespace match, never raw key with namespace prefix
    if (!value) {
      const lastDot = key.lastIndexOf('.');
      return lastDot >= 0 ? key.slice(lastDot + 1) : key;
    }

    // Interpolate {{variable}} placeholders
    if (variables) {
      return value.replace(/\{\{(\w+)\}\}/g, (_, varName) => {
        return variables[varName] !== undefined ? String(variables[varName]) : `{{${varName}}}`;
      });
    }

    return value;
  }

  formatDate(date: Date | string): string {
    const d = typeof date === 'string' ? new Date(date) : date;
    if (isNaN(d.getTime())) return String(date);

    try {
      return new Intl.DateTimeFormat(this.locale, {
        year: 'numeric', month: '2-digit', day: '2-digit',
      }).format(d);
    } catch {
      return d.toLocaleDateString();
    }
  }

  formatNumber(num: number): string {
    try {
      return new Intl.NumberFormat(this.locale).format(num);
    } catch {
      return String(num);
    }
  }

  formatCurrency(amount: number, currencyCode: string): string {
    try {
      return new Intl.NumberFormat(this.locale, {
        style: 'currency',
        currency: currencyCode,
      }).format(amount);
    } catch {
      return `${currencyCode} ${amount.toFixed(2)}`;
    }
  }

  // --- Admin methods (Terminal only) ---

  async getLocales(activeOnly = true): Promise<I18nLocale[]> {
    const result = await this.client.invoke<{ data: I18nLocale[] }>('i18n', {
      body: { action: 'get_locales', active: activeOnly ? 'true' : 'false' },
    });
    return result.data || [];
  }

  async saveLocale(locale: Partial<I18nLocale> & { localeCode: string; languageCode: string; name: string; nativeName: string }): Promise<I18nLocale> {
    const result = await this.client.invoke<{ data: I18nLocale }>('i18n', {
      body: { action: 'save_locale', ...locale },
    });
    return result.data;
  }

  async getNamespaces(portal?: string): Promise<I18nNamespace[]> {
    const result = await this.client.invoke<{ data: I18nNamespace[] }>('i18n', {
      body: { action: 'get_namespaces', ...(portal ? { portal } : {}) },
    });
    return result.data || [];
  }

  async saveNamespace(ns: { namespaceKey: string; name: string; description?: string; portal?: string; sortOrder?: number }): Promise<I18nNamespace> {
    const result = await this.client.invoke<{ data: I18nNamespace }>('i18n', {
      body: { action: 'save_namespace', ...ns },
    });
    return result.data;
  }

  async saveTranslation(data: { namespaceKey: string; translationKey: string; localeCode: string; value: string; context?: string }): Promise<void> {
    await this.client.invoke('i18n', { body: { action: 'save_translation', ...data } });
    // Invalidate cache for this namespace+locale
    this.cache.delete(`${data.namespaceKey}:${data.localeCode}`);
    this.allCache = null;
  }

  async autoTranslate(data: { namespaceKey: string; sourceLocale: string; targetLocale: string }): Promise<I18nAutoTranslateResult> {
    const result = await this.client.invoke<{ data: I18nAutoTranslateResult }>('i18n', {
      body: { action: 'auto_translate', ...data },
    });
    return result.data;
  }

  async getMissingKeys(targetLocale: string, namespace?: string, sourceLocale?: string): Promise<I18nMissingKeysResponse> {
    const result = await this.client.invoke<{ data: I18nMissingKeysResponse }>('i18n', {
      body: {
        action: 'get_missing_keys',
        targetLocale,
        ...(namespace ? { namespace } : {}),
        ...(sourceLocale ? { sourceLocale } : {}),
      },
    });
    return result.data;
  }
}

// ============ Lifecycle Types ============

export interface LifecycleChecklistItem {
  id: string;
  itemKey: string;
  title: string;
  description: string | null;
  category: string;
  verificationType: string;
  isRequired: boolean;
  isBlocking: boolean;
  sortOrder: number;
  completed: boolean;
  autoVerified: boolean;
  completedBy: string | null;
  completedAt: string | null;
  notes: string | null;
}

export interface LifecycleEvaluation {
  companyId: string;
  phase: string;
  phaseName: string;
  phaseColor: string;
  phaseOrder: number;
  completionPct: number;
  completedCount: number;
  totalItems: number;
  requiredCompleted: number;
  requiredTotal: number;
  daysInPhase: number;
  targetDays: number | null;
  maxDays: number | null;
  warningAfterDays: number | null;
  escalationAfterDays: number | null;
  status: string;
  isOverdue: boolean;
  escalated: boolean;
  canAdvance: boolean;
  autoAdvanced: boolean;
  blockingIncomplete: boolean;
  autoAdvanceEnabled: boolean;
  autoAdvanceWhen: string;
  checklist: LifecycleChecklistItem[];
}

export interface LifecyclePhaseTimeline {
  key: string;
  name: string;
  order: number;
  color: string;
  icon: string | null;
  isCurrent: boolean;
  isCompleted: boolean;
}

export interface LifecycleTransition {
  id: string;
  fromPhase: string;
  toPhase: string;
  transitionType: string;
  triggeredBy: string;
  triggeredByType: string;
  reason: string | null;
  completionPct: number;
  healthScore: number;
  daysInPreviousPhase: number;
  createdAt: string;
}

export interface LifecycleProgress {
  companyId: string;
  phase: string;
  phaseName: string;
  phaseColor: string;
  phaseOrder: number;
  completionPct: number;
  completedCount: number;
  totalItems: number;
  daysInPhase: number;
  status: string;
  isOverdue: boolean;
  phaseTimeline: LifecyclePhaseTimeline[];
  checklist: LifecycleChecklistItem[];
  // Terminal-only fields
  healthScore?: number;
  kpiTargetsMet?: boolean;
  escalated?: boolean;
  escalatedAt?: string | null;
  escalatedTo?: string | null;
  pmNotes?: string | null;
  lastReviewAt?: string | null;
  lastReviewBy?: string | null;
  phasesCompleted?: Array<Record<string, unknown>>;
  phaseEnteredAt?: string;
  targetDays?: number | null;
  maxDays?: number | null;
  warningAfterDays?: number | null;
  escalationAfterDays?: number | null;
  autoAdvance?: boolean;
  autoAdvanceWhen?: string;
  transitions?: LifecycleTransition[];
}

export interface LifecyclePhaseSummary {
  key: string;
  name: string;
  description: string | null;
  order: number;
  color: string;
  icon: string | null;
  targetDays: number | null;
  maxDays: number | null;
  companyCount: number;
  overdueCount: number;
  warningCount: number;
}

export interface LifecycleCompanyOverview {
  companyId: string;
  companyName: string;
  industry: string;
  healthScore: number;
  currentPhase: string;
  phaseName: string;
  phaseColor: string;
  phaseOrder: number;
  daysInPhase: number;
  completionPct: number;
  status: string;
  isOverdue: boolean;
  escalated: boolean;
  phaseEnteredAt: string;
}

export interface LifecycleOverview {
  phases: LifecyclePhaseSummary[];
  companies: LifecycleCompanyOverview[];
  summary: {
    totalCompanies: number;
    totalOverdue: number;
    totalEscalated: number;
    totalWarning: number;
    totalOnTrack: number;
  };
}

export interface LifecyclePhaseConfig {
  id: string;
  phaseKey: string;
  name: string;
  description: string | null;
  phaseOrder: number;
  targetDays: number | null;
  maxDays: number | null;
  warningAfterDays: number | null;
  escalationAfterDays: number | null;
  color: string;
  icon: string | null;
  industry: string;
  jurisdiction: string;
  autoAdvance: boolean;
  autoAdvanceWhen: string;
  isActive: boolean;
  checklistItems: Array<{
    id: string;
    itemKey: string;
    title: string;
    description: string | null;
    category: string;
    verificationType: string;
    verificationConfig: Record<string, unknown>;
    isRequired: boolean;
    isBlocking: boolean;
    sortOrder: number;
    industry: string;
  }>;
}

export interface LifecyclePhaseInput {
  id?: string;
  phaseKey: string;
  name: string;
  description?: string | null;
  phaseOrder?: number;
  targetDays?: number | null;
  maxDays?: number | null;
  warningAfterDays?: number | null;
  escalationAfterDays?: number | null;
  color?: string;
  icon?: string | null;
  industry?: string;
  jurisdiction?: string;
  autoAdvance?: boolean;
  autoAdvanceWhen?: string;
  isActive?: boolean;
}

export interface LifecycleChecklistItemInput {
  id?: string;
  itemKey: string;
  title: string;
  description?: string | null;
  category?: string;
  verificationType?: string;
  verificationConfig?: Record<string, unknown>;
  isRequired?: boolean;
  isBlocking?: boolean;
  sortOrder?: number;
  industry?: string;
}

// ============ Lifecycle SDK ============

export class LifecycleSDK {
  constructor(private client: BaseSDKClient) {}

  async evaluate(companyId: string): Promise<LifecycleEvaluation> {
    return this.client.invoke<LifecycleEvaluation>('lifecycle', {
      body: { action: 'evaluate', companyId },
    });
  }

  async advance(companyId: string, reason?: string): Promise<{ success: boolean; previousPhase: string; currentPhase: string; currentPhaseName: string }> {
    return this.client.invoke('lifecycle', {
      body: { action: 'advance', companyId, reason },
    });
  }

  async revert(companyId: string, reason: string): Promise<{ success: boolean; previousPhase: string; currentPhase: string; currentPhaseName: string }> {
    return this.client.invoke('lifecycle', {
      body: { action: 'revert', companyId, reason },
    });
  }

  async completeItem(companyId: string, checklistItemId: string, notes?: string, completed?: boolean): Promise<{ success: boolean; completed: boolean }> {
    return this.client.invoke('lifecycle', {
      body: { action: 'complete_item', companyId, checklistItemId, notes, completed },
    });
  }

  async getProgress(companyId: string): Promise<LifecycleProgress> {
    return this.client.invoke<LifecycleProgress>('lifecycle', {
      body: { action: 'get_progress', companyId },
    });
  }

  async listOverview(): Promise<LifecycleOverview> {
    return this.client.invoke<LifecycleOverview>('lifecycle', {
      body: { action: 'list_overview' },
    });
  }

  async getPhaseConfig(): Promise<{ phases: LifecyclePhaseConfig[] }> {
    return this.client.invoke<{ phases: LifecyclePhaseConfig[] }>('lifecycle', {
      body: { action: 'get_phase_config' },
    });
  }

  async savePhaseConfig(phase: LifecyclePhaseInput, items?: LifecycleChecklistItemInput[]): Promise<{ success: boolean; phaseId: string }> {
    return this.client.invoke('lifecycle', {
      body: { action: 'save_phase_config', phase, items },
    });
  }
}

// ============ Vertical Types ============

export interface VerticalConfig {
  id: string;
  vertical_key: string;
  name: string;
  description: string | null;
  icon: string | null;
  color: string;
  sub_verticals: string[];
  typical_company_size: string;
  typical_revenue: string;
  default_lifecycle_days: Record<string, number>;
  seasonal_patterns: Record<string, unknown>;
  mobile_required: boolean;
  offline_required: boolean;
  voice_enabled: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  module_count?: number;
}

export interface VerticalTerminologyEntry {
  value: string;
  locale: string;
  context: string | null;
}

export interface VerticalKPI {
  id: string;
  vertical_key: string;
  kpi_key: string;
  name: string;
  description: string | null;
  unit: 'number' | 'percentage' | 'currency' | 'hours' | 'days' | 'ratio';
  target_value: number | null;
  warning_threshold: number | null;
  critical_threshold: number | null;
  higher_is_better: boolean;
  calculation_method: string;
  calculation_config: Record<string, unknown>;
  sort_order: number;
  is_active: boolean;
}

export interface ComplianceRule {
  id: string;
  vertical_key: string;
  jurisdiction: string;
  rule_key: string;
  name: string;
  description: string | null;
  authority: string | null;
  reference_url: string | null;
  is_mandatory: boolean;
  sort_order: number;
}

export interface ModuleBundle {
  id: string;
  bundle_key: string;
  name: string;
  description: string | null;
  vertical_key: string | null;
  icon: string | null;
  color: string | null;
  price_type: 'free' | 'included' | 'premium';
  featured: boolean;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  items?: ModuleBundleItem[];
}

export interface ModuleBundleItem {
  id: string;
  module_key: string;
  is_required: boolean;
  sort_order: number;
}

export interface VerticalDetailResponse {
  vertical: VerticalConfig;
  terminology: Record<string, VerticalTerminologyEntry>;
  kpis: VerticalKPI[];
  compliance: ComplianceRule[];
  bundle: (ModuleBundle & { items: ModuleBundleItem[] }) | null;
}

export interface VerticalInput {
  vertical_key: string;
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  sub_verticals?: string[];
  typical_company_size?: string;
  typical_revenue?: string;
  default_lifecycle_days?: Record<string, number>;
  seasonal_patterns?: Record<string, unknown>;
  mobile_required?: boolean;
  offline_required?: boolean;
  voice_enabled?: boolean;
  is_active?: boolean;
}

export interface KPIInput {
  kpi_key: string;
  name: string;
  description?: string;
  unit?: string;
  target_value?: number;
  warning_threshold?: number;
  critical_threshold?: number;
  higher_is_better?: boolean;
  calculation_method?: string;
  calculation_config?: Record<string, unknown>;
  sort_order?: number;
  is_active?: boolean;
}

export interface MarketplaceItem {
  module_key: string;
  name: string;
  description: string | null;
  icon: string | null;
  category: string;
  is_activated: boolean;
  version?: string;
  is_system?: boolean;
  is_beta?: boolean;
}

export interface MarketplaceBrowseResponse {
  modules: {
    shared_services: MarketplaceItem[];
    industry_bundle: MarketplaceItem[];
    cross_sell: MarketplaceItem[];
    individual: MarketplaceItem[];
  };
  bundles: Array<ModuleBundle & {
    items: ModuleBundleItem[];
    total_modules: number;
    activated_count: number;
    fully_activated: boolean;
  }>;
  total_modules: number;
  total_bundles: number;
  active_count: number;
}

export interface BundleActivationResult {
  success: boolean;
  bundleKey: string;
  companyId: string;
  activated: number;
  skipped: number;
  failed: number;
  results: Array<{ module_key: string; status: string; message?: string }>;
}

export interface FeaturedResponse {
  featured_bundles: Array<ModuleBundle & {
    items: ModuleBundleItem[];
    total_modules: number;
    activated_count: number;
    fully_activated: boolean;
    is_recommended: boolean;
  }>;
  recommended_modules: MarketplaceItem[];
  company_vertical: { vertical_key: string; name: string; icon: string; color: string; description: string } | null;
  active_count: number;
}

// ============ Vertical SDK ============

export class VerticalSDK {
  constructor(private client: BaseSDKClient) {}

  async list(): Promise<{ verticals: VerticalConfig[]; total: number }> {
    return this.client.invoke<{ verticals: VerticalConfig[]; total: number }>('verticals', { body: { action: 'list' } });
  }

  async get(verticalKey: string, locale?: string, jurisdiction?: string): Promise<VerticalDetailResponse> {
    return this.client.invoke<VerticalDetailResponse>('verticals', {
      body: { action: 'get', verticalKey, locale, jurisdiction },
    });
  }

  async save(vertical: VerticalInput): Promise<{ success: boolean; action: string; vertical: VerticalConfig }> {
    return this.client.invoke<{ success: boolean; action: string; vertical: VerticalConfig }>('verticals', {
      body: { action: 'save', ...vertical },
    });
  }

  async getTerminology(verticalKey: string, locale?: string): Promise<{ verticalKey: string; locale: string; terms: Record<string, string>; total: number }> {
    return this.client.invoke('verticals', {
      body: { action: 'get_terminology', verticalKey, locale },
    });
  }

  async getKPIs(verticalKey: string): Promise<{ kpis: VerticalKPI[]; total: number }> {
    return this.client.invoke<{ kpis: VerticalKPI[]; total: number }>('verticals', {
      body: { action: 'list', verticalKey },
    });
  }

  async saveKPI(verticalKey: string, kpi: KPIInput): Promise<{ success: boolean; action: string }> {
    return this.client.invoke<{ success: boolean; action: string }>('verticals', {
      body: { action: 'save', verticalKey, kpi },
    });
  }
}

// ============ Marketplace SDK (Terminal) ============

export class MarketplaceSDK {
  constructor(private client: BaseSDKClient) {}

  async browse(filters?: { category?: string; vertical?: string; search?: string; companyId?: string }): Promise<MarketplaceBrowseResponse> {
    return this.client.invoke<MarketplaceBrowseResponse>('marketplace', {
      body: { action: 'browse', ...(filters || {}) },
    });
  }

  async activateBundle(bundleKey: string, companyId: string): Promise<BundleActivationResult> {
    return this.client.invoke<BundleActivationResult>('marketplace', {
      body: { action: 'activate_bundle', bundleKey, companyId },
    });
  }

  async getFeatured(companyId: string): Promise<FeaturedResponse> {
    return this.client.invoke<FeaturedResponse>('marketplace', {
      body: { action: 'get_featured', companyId },
    });
  }
}

// ============ Sync Types ============

export interface SyncConnector {
  id: string;
  tenant_id: string;
  connector_key: string;
  name: string;
  description: string | null;
  connector_type: string;
  icon: string | null;
  config_schema: Record<string, unknown>;
  supported_entities: string[];
  is_active: boolean;
  is_system: boolean;
  created_at: string;
}

export interface SyncConnection {
  id: string;
  tenant_id: string;
  company_id: string;
  connector_id: string;
  name: string;
  connection_config: Record<string, unknown>;
  direction: string;
  is_recurring: boolean;
  cron_expression: string | null;
  last_sync_at: string | null;
  next_sync_at: string | null;
  status: string;
  error_message: string | null;
  created_by: string;
  created_at: string;
  sync_connectors?: { name: string; connector_key: string; connector_type: string; icon: string | null };
}

export interface SyncConnectionInput {
  id?: string;
  companyId: string;
  connectorId: string;
  name: string;
  connectionConfig?: Record<string, unknown>;
  direction?: string;
  isRecurring?: boolean;
  cronExpression?: string;
  status?: string;
}

export interface FieldMapping {
  id: string;
  tenant_id: string;
  connection_id: string | null;
  connector_key: string;
  source_entity: string;
  target_entity: string;
  source_field: string;
  target_field: string;
  transform_type: string;
  transform_config: Record<string, unknown>;
  is_required: boolean;
  default_value: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface FieldMappingInput {
  id?: string;
  connectorKey: string;
  connectionId?: string;
  sourceEntity: string;
  targetEntity: string;
  sourceField: string;
  targetField: string;
  transformType?: string;
  transformConfig?: Record<string, unknown>;
  isRequired?: boolean;
  defaultValue?: string;
  sortOrder?: number;
}

export interface CSVUploadResult {
  fileKey: string;
  fileName: string;
  headers: string[];
  delimiter: string;
  rowCount: number;
  preview: Record<string, string>[];
}

export interface StartImportRequest {
  companyId: string;
  connectorKey?: string;
  sourceType: string;
  targetEntity: string;
  fileKey?: string;
  connectionId?: string;
  conflictStrategy?: string;
  mappingOverrides?: FieldMappingInput[];
  delimiter?: string;
}

export interface SyncJobStatus {
  jobId: string;
  companyId: string;
  jobType: string;
  sourceType: string;
  targetEntity: string;
  status: string;
  progressPct: number;
  totalRows: number;
  processedRows: number;
  successRows: number;
  errorRows: number;
  skippedRows: number;
  conflictStrategy: string;
  conflictsFound: number;
  conflictsResolved: number;
  errors: Record<string, unknown>[];
  canRollback: boolean;
  rolledBackAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  durationMs: number | null;
  createdBy: string;
  createdAt: string;
}

export interface SyncJob {
  id: string;
  companyId: string;
  jobType: string;
  sourceType: string;
  targetEntity: string;
  status: string;
  progressPct: number;
  totalRows: number;
  successRows: number;
  errorRows: number;
  skippedRows: number;
  conflictStrategy: string;
  conflictsFound: number;
  canRollback: boolean;
  rolledBackAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  durationMs: number | null;
  createdBy: string;
  createdAt: string;
}

export interface SyncJobError {
  id: string;
  rowNumber: number;
  sourceData: Record<string, unknown>;
  mappedData: Record<string, unknown>;
  status: string;
  errorMessage: string | null;
  errorField: string | null;
  createdEntityType: string | null;
  createdEntityId: string | null;
  conflictType: string | null;
  conflictExistingId: string | null;
  conflictResolution: string | null;
  processedAt: string | null;
}

export interface MappingSuggestion {
  sourceField: string;
  targetField: string | null;
  transformType: string;
  confidence: number;
  reason: string;
}

// ============ Sync SDK ============

export class SyncSDK {
  constructor(private client: BaseSDKClient) {}

  async listConnectors(): Promise<{ connectors: SyncConnector[] }> {
    return this.client.invoke<{ connectors: SyncConnector[] }>('sync', {
      body: { action: 'list_connectors' },
    });
  }

  async listConnections(companyId: string): Promise<{ connections: SyncConnection[] }> {
    return this.client.invoke<{ connections: SyncConnection[] }>('sync', {
      body: { action: 'list_connections', companyId },
    });
  }

  async saveConnection(conn: SyncConnectionInput): Promise<{ connection: SyncConnection }> {
    return this.client.invoke<{ connection: SyncConnection }>('sync', {
      body: { action: 'save_connection', ...conn },
    });
  }

  async listMappings(connectorKey: string, sourceEntity?: string, connectionId?: string): Promise<{ mappings: FieldMapping[] }> {
    return this.client.invoke<{ mappings: FieldMapping[] }>('sync', {
      body: { action: 'list_mappings', connectorKey, sourceEntity, connectionId },
    });
  }

  async saveMappings(mappings: FieldMappingInput[]): Promise<{ success: boolean; saved: number; errors: string[]; mappings: FieldMapping[] }> {
    return this.client.invoke<{ success: boolean; saved: number; errors: string[]; mappings: FieldMapping[] }>('sync', {
      body: { action: 'save_mappings', mappings },
    });
  }

  async uploadCSV(content: string, fileName?: string): Promise<CSVUploadResult> {
    return this.client.invoke<CSVUploadResult>('sync', {
      body: { action: 'upload_csv', content, fileName },
    });
  }

  async startImport(req: StartImportRequest): Promise<SyncJobStatus> {
    return this.client.invoke<SyncJobStatus>('sync', {
      body: { action: 'start_import', ...req },
    });
  }

  async getJobStatus(jobId: string): Promise<SyncJobStatus> {
    return this.client.invoke<SyncJobStatus>('sync', {
      body: { action: 'get_job_status', jobId },
    });
  }

  async listJobs(companyId?: string, filters?: { status?: string; jobType?: string; limit?: number; offset?: number }): Promise<{ jobs: SyncJob[]; total: number }> {
    return this.client.invoke<{ jobs: SyncJob[]; total: number }>('sync', {
      body: { action: 'list_jobs', companyId, ...filters },
    });
  }

  async getJobErrors(jobId: string, statusFilter?: string, limit?: number, offset?: number): Promise<{ rows: SyncJobError[]; total: number }> {
    return this.client.invoke<{ rows: SyncJobError[]; total: number }>('sync', {
      body: { action: 'get_job_errors', jobId, statusFilter, limit, offset },
    });
  }

  async rollback(jobId: string): Promise<{ success: boolean; jobId: string; rolledBackCount: number; rollbackErrors: number; rolledBackAt: string }> {
    return this.client.invoke<{ success: boolean; jobId: string; rolledBackCount: number; rollbackErrors: number; rolledBackAt: string }>('sync', {
      body: { action: 'rollback', jobId },
    });
  }

  async aiSuggestMappings(headers: string[], targetEntity: string, sampleData?: Record<string, string>[]): Promise<{ suggestions: MappingSuggestion[]; unmappedHeaders: string[]; unmappedTargetFields: string[]; targetSchema: Record<string, unknown>[]; aiModel: string }> {
    return this.client.invoke('sync', {
      body: { action: 'ai_suggest_mappings', headers, targetEntity, sampleData },
    });
  }
}

// ============ Portfolio Intelligence Types ============

export interface PortfolioDashboard {
  summary: {
    totalCompanies: number;
    totalEmployees: number;
    avgHealthScore: number;
    totalRevenue: number;
    currency: string;
  };
  healthThresholds: { greenMin: number; yellowMin: number; orangeMin: number };
  lifecycleStages: Array<{ lifecycle_stage: string; count: number }>;
  healthDistribution: { green: number; yellow: number; orange: number; red: number };
  topPerformers: Array<PortfolioCompanySummary>;
  needsAttention: Array<PortfolioCompanySummary>;
  recentAnomalies: Array<PortfolioAnomalySummary>;
}

export interface PortfolioCompanySummary {
  company_id: string;
  company_name: string;
  industry: string;
  health_score: number;
  lifecycle_stage: string;
  currency_code: string;
}

export interface PortfolioAnomalySummary {
  id: string;
  anomaly_scope: string;
  anomaly_type: string;
  title: string;
  severity: string;
  status: string;
  affected_count: number;
  detected_at: string;
}

export interface PortfolioGroup {
  id: string;
  tenant_id: string;
  group_key: string;
  name: string;
  description: string | null;
  group_type: string;
  filter_criteria: Record<string, unknown>;
  company_count: number;
  avg_health_score: number;
  total_revenue: number;
  total_employees: number;
  currency_code: string;
  is_active: boolean;
  last_calculated_at: string | null;
  created_by: string;
  created_at: string;
}

export interface GroupInput {
  id?: string;
  name: string;
  description?: string;
  group_type: string;
  group_key?: string;
  filter_criteria?: Record<string, unknown>;
  is_active?: boolean;
}

export interface KPISnapshot {
  id: string;
  company_id: string;
  health_score: number;
  module_adoption_pct: number;
  employee_count: number;
  active_employee_pct: number;
  revenue_monthly: number;
  revenue_growth_pct: number;
  customer_count: number;
  customer_churn_pct: number;
  lifecycle_stage: string;
  days_in_current_stage: number;
  vertical_kpis: Record<string, unknown>;
  currency_code: string;
  snapshot_date: string;
}

export interface BenchmarkResult {
  kpiKey: string;
  companyValue: number;
  groupAvg: number;
  groupMedian: number;
  groupMin: number;
  groupMax: number;
  groupP25: number;
  groupP75: number;
  percentileRank: number;
  rankPosition: number;
  totalInGroup: number;
  companyTrend: string;
  groupTrend: string;
}

export interface PortfolioAnomaly {
  id: string;
  tenant_id: string;
  anomaly_scope: string;
  group_id: string | null;
  affected_companies: string[];
  affected_count: number;
  anomaly_type: string;
  title: string;
  description: string;
  severity: string;
  kpi_key: string | null;
  expected_value: number | null;
  actual_value: number | null;
  deviation_pct: number | null;
  evidence: Record<string, unknown>;
  ai_analysis: string | null;
  ai_confidence: number | null;
  ai_recommended_action: string | null;
  status: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  detected_at: string;
}

export interface PortfolioSynergy {
  id: string;
  tenant_id: string;
  synergy_type: string;
  source_company_id: string | null;
  target_company_id: string | null;
  source_company_name?: string;
  target_company_name?: string;
  group_id: string | null;
  group_name?: string;
  title: string;
  description: string | null;
  estimated_value: number | null;
  actual_value: number | null;
  currency_code: string;
  period_start: string | null;
  period_end: string | null;
  status: string;
  created_by: string;
  created_at: string;
}

export interface SynergyInput {
  id?: string;
  synergy_type: string;
  source_company_id?: string;
  target_company_id?: string;
  group_id?: string;
  title: string;
  description?: string;
  estimated_value?: number;
  actual_value?: number;
  currency_code?: string;
  period_start?: string;
  period_end?: string;
  status?: string;
}

export interface CompanyReport {
  company: {
    id: string;
    name: string;
    industry: string;
    country: string;
    lifecycleStage: string;
    healthScore: number;
    currency: string;
    createdAt: string;
  };
  kpiHistory: KPISnapshot[];
  benchmarks: Array<BenchmarkResult & { group_name: string; group_type: string }>;
  anomalies: PortfolioAnomaly[];
  synergies: PortfolioSynergy[];
  lifecycleStages: Array<{ key: string; name: string; sort_order: number }>;
  lookbackDays: number;
}

export interface AggregatedKPIs {
  group: { id: string; name: string; groupType: string };
  aggregated: {
    companyCount: number;
    totalEmployees: number;
    avgHealthScore: number;
    avgModuleAdoption: number;
    avgActiveEmployeePct: number;
    totalRevenue: number;
    avgRevenueGrowth: number;
    totalCustomers: number;
    avgChurnPct: number;
    minHealth: number;
    maxHealth: number;
  };
  timeSeries: Array<{ snapshot_date: string; company_count: number; avg_health: number; total_revenue: number; total_employees: number }>;
  periodStart: string;
  periodEnd: string;
}

// ============ Portfolio SDK ============

export class PortfolioSDK {
  constructor(private client: BaseSDKClient) {}

  // Dashboard
  async getDashboard(): Promise<PortfolioDashboard> {
    return this.client.invoke<PortfolioDashboard>('portfolio', { body: { action: 'get_dashboard' } });
  }

  async getCompanyReport(companyId: string, days?: number): Promise<CompanyReport> {
    return this.client.invoke<CompanyReport>('portfolio', { body: { action: 'get_company_report', companyId, days } });
  }

  // Benchmarks
  async computeBenchmark(companyId: string, groupId: string, kpiKeys?: string[]): Promise<{ benchmarks: BenchmarkResult[]; companyId: string; groupId: string; snapshotDate: string }> {
    return this.client.invoke('portfolio', { body: { action: 'compute_benchmark', companyId, groupId, kpiKeys } });
  }

  // Groups
  async listGroups(): Promise<{ groups: PortfolioGroup[]; total: number }> {
    return this.client.invoke('portfolio', { body: { action: 'list' } });
  }

  async saveGroup(group: GroupInput): Promise<{ success: boolean; id: string }> {
    return this.client.invoke('portfolio', { body: { action: 'save', group } });
  }

  // KPI Snapshots
  async getKPIHistory(companyId: string, days?: number): Promise<CompanyReport> {
    return this.client.invoke('portfolio', { body: { action: 'get_kpi_history', companyId, days } });
  }

  async takeSnapshot(): Promise<{ success: boolean; snapshotCount: number; snapshotDate: string }> {
    return this.client.invoke('portfolio', { body: { action: 'take_snapshot' } });
  }

  // Aggregation
  async aggregateGroup(groupId: string, periodStart?: string, periodEnd?: string): Promise<AggregatedKPIs> {
    return this.client.invoke('portfolio', { body: { action: 'aggregate_group', groupId, periodStart, periodEnd } });
  }

  // Anomalies
  async detectAnomalies(): Promise<{ anomaliesDetected: number; details: Array<Record<string, unknown>>; thresholds: Record<string, number> }> {
    return this.client.invoke('portfolio', { body: { action: 'detect_anomalies' } });
  }

  async listAnomalies(filters?: { severity?: string; status?: string; scope?: string }): Promise<{ anomalies: PortfolioAnomaly[]; total: number }> {
    // Use company-report or dashboard for anomaly listing — we query via dashboard
    const dashboard = await this.getDashboard();
    let anomalies = dashboard.recentAnomalies as unknown as PortfolioAnomaly[];
    if (filters?.severity) anomalies = anomalies.filter(a => a.severity === filters.severity);
    if (filters?.status) anomalies = anomalies.filter(a => a.status === filters.status);
    if (filters?.scope) anomalies = anomalies.filter(a => a.anomaly_scope === filters.scope);
    return { anomalies, total: anomalies.length };
  }

  // Synergies
  async listSynergies(filters?: { synergyType?: string; status?: string; companyId?: string }): Promise<{ synergies: PortfolioSynergy[]; total: number; stats: Array<Record<string, unknown>>; currency: string }> {
    return this.client.invoke('portfolio', { body: { action: 'list', ...filters } });
  }

  async saveSynergy(synergy: SynergyInput): Promise<{ success: boolean; id: string }> {
    return this.client.invoke('portfolio', { body: { action: 'save', synergy } });
  }
}

// ============ Dead Letter Queue Types ============

export interface DLQItem {
  id: string;
  tenant_id: string;
  operation_type: string;
  operation_id: string | null;
  function_name: string;
  request_body: Record<string, unknown>;
  request_headers: Record<string, unknown>;
  request_method: string;
  company_id: string | null;
  case_id: string | null;
  user_id: string | null;
  entity_type: string | null;
  entity_id: string | null;
  error_message: string;
  error_type: string | null;
  error_stack: string | null;
  http_status: number | null;
  retry_count: number;
  max_retries: number;
  next_retry_at: string | null;
  backoff_seconds: number;
  backoff_multiplier: number;
  status: string;
  is_poison_pill: boolean;
  poison_pill_reason: string | null;
  resolved_at: string | null;
  resolved_by: string | null;
  resolution_type: string | null;
  resolution_notes: string | null;
  first_failed_at: string;
  last_failed_at: string;
  created_at: string;
}

export interface DLQItemDetail {
  item: DLQItem;
  config: DLQConfig | null;
}

export interface DLQStats {
  pending: number;
  retrying: number;
  succeeded24h: number;
  failedPermanent: number;
  poisonPills: number;
  manuallyResolved: number;
  total: number;
  byType: Record<string, { pending: number; retrying: number; succeeded: number; failed: number; poisonPill: number }>;
  avgRetryCount: number;
  oldestPending: string | null;
  timestamp: string;
}

export interface DLQConfig {
  id: string;
  tenant_id: string;
  operation_type: string;
  max_retries: number;
  initial_backoff_seconds: number;
  backoff_multiplier: number;
  max_backoff_seconds: number;
  poison_pill_threshold: number;
  poison_pill_window_hours: number;
  alert_after_failures: number;
  alert_email: string | null;
  alert_on_poison_pill: boolean;
  auto_purge_after_days: number;
  is_active: boolean;
  created_at: string;
}

export interface DLQConfigInput {
  id?: string;
  operation_type: string;
  max_retries?: number;
  initial_backoff_seconds?: number;
  backoff_multiplier?: number;
  max_backoff_seconds?: number;
  poison_pill_threshold?: number;
  poison_pill_window_hours?: number;
  alert_after_failures?: number;
  alert_email?: string | null;
  alert_on_poison_pill?: boolean;
  auto_purge_after_days?: number;
  is_active?: boolean;
}

// ============ Dead Letter Queue SDK ============

export class DLQSDK {
  constructor(private client: BaseSDKClient) {}

  async list(filters?: {
    status?: string;
    operationType?: string;
    companyId?: string;
    functionName?: string;
    dateFrom?: string;
    dateTo?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ items: DLQItem[]; total: number; limit: number; offset: number }> {
    return this.client.invoke('dlq', { body: { action: 'list', ...(filters || {}) } });
  }

  async get(dlqId: string): Promise<DLQItemDetail> {
    return this.client.invoke('dlq', { body: { action: 'get', dlqId } });
  }

  async replay(dlqId: string, modifiedBody?: Record<string, unknown>): Promise<{ success: boolean; error?: string; dlqId: string; status?: string }> {
    return this.client.invoke('dlq', { body: { action: 'replay', dlqId, modifiedBody } });
  }

  async resolve(dlqId: string, resolutionType: string, notes: string): Promise<{ success: boolean; dlqId: string; status: string; resolutionType: string }> {
    return this.client.invoke('dlq', { body: { action: 'resolve', dlqId, resolutionType, notes } });
  }

  async purge(olderThanDays?: number, status?: string): Promise<{ purged: number }> {
    return this.client.invoke('dlq', { body: { action: 'purge', olderThanDays, status } });
  }

  async getStats(): Promise<DLQStats> {
    return this.client.invoke('dlq', { body: { action: 'stats' } });
  }

  async listConfig(): Promise<{ configs: DLQConfig[]; total: number }> {
    return this.client.invoke('dlq', { body: { action: 'list' } });
  }

  async saveConfig(config: DLQConfigInput): Promise<{ success: boolean; configId: string }> {
    return this.client.invoke('dlq', { body: { action: 'save', config } });
  }
}

// ============ GDPR Types ============

export interface GDPRRequest {
  id: string;
  tenant_id: string;
  request_type: string;
  requester_email: string;
  requester_name: string | null;
  requester_user_id: string | null;
  requester_company_id: string | null;
  scope: string;
  scope_entity_id: string | null;
  data_categories: string[];
  legal_basis: string;
  jurisdiction: string;
  status: string;
  priority: string;
  deadline_at: string;
  extended_deadline_at: string | null;
  extension_reason: string | null;
  export_file_key: string | null;
  export_file_url: string | null;
  export_file_hash: string | null;
  export_size_bytes: number | null;
  export_format: string;
  export_encrypted: boolean;
  erasure_completed_at: string | null;
  erasure_tables_processed: string[];
  erasure_records_anonymized: number;
  assigned_to: string | null;
  processed_by: string | null;
  processed_at: string | null;
  internal_notes: string | null;
  response_notes: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface GDPRRequestInput {
  requestType: string;
  requesterEmail: string;
  requesterName?: string;
  scope?: string;
  scopeEntityId?: string;
  dataCategories?: string[];
  jurisdiction?: string;
  priority?: string;
  internalNotes?: string;
  legalBasis: string;
}

export interface GDPRRequestStats {
  pending: number;
  inProgress: number;
  overdue: number;
  completed: number;
  ready: number;
  total: number;
}

export interface GDPRConsentRecord {
  id: string;
  tenant_id: string;
  user_id: string;
  consent_type: string;
  consent_purpose: string;
  consent_description: string | null;
  consented: boolean;
  consented_at: string | null;
  withdrawn_at: string | null;
  ip_address: string | null;
  user_agent: string | null;
  consent_method: string;
  consent_reference: string | null;
  jurisdiction: string;
  data_categories: string[];
  retention_period_days: number | null;
  created_at: string;
}

export interface GDPRConfigItem {
  id: string;
  tenant_id: string;
  config_key: string;
  jurisdiction: string;
  config_value: unknown;
  description: string | null;
  is_active: boolean;
}

export interface GDPRConfigInput {
  id?: string;
  configKey: string;
  jurisdiction: string;
  configValue: unknown;
  description?: string;
  isActive?: boolean;
}

export interface GDPRAuditEvent {
  id: string;
  tenant_id: string;
  event_type: string;
  actor_id: string;
  resource_type: string;
  resource_id: string;
  severity: string;
  payload_hash: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

// ============ GDPR SDK ============

export class GDPRSDK {
  constructor(private client: BaseSDKClient) {}

  async createRequest(req: GDPRRequestInput): Promise<{ requestId: string; deadline: string; status: string; deadlineDays: number; jurisdiction: string }> {
    return this.client.invoke('gdpr', { body: { action: 'request_create', ...req } });
  }

  async listRequests(filters?: {
    status?: string;
    requestType?: string;
    jurisdiction?: string;
    overdue?: string;
    requesterEmail?: string;
    scope?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ requests: GDPRRequest[]; total: number; limit: number; offset: number; stats: GDPRRequestStats }> {
    return this.client.invoke('gdpr', { body: { action: 'request_list', ...(filters || {}) } });
  }

  async getRequest(requestId: string): Promise<{ request: GDPRRequest; auditTrail: GDPRAuditEvent[] }> {
    return this.client.invoke('gdpr', { body: { action: 'request_get', requestId } });
  }

  async updateRequest(requestId: string, updates: {
    status?: string;
    assignedTo?: string;
    internalNotes?: string;
    responseNotes?: string;
    extensionReason?: string;
  }): Promise<{ request: GDPRRequest; auditTrail: GDPRAuditEvent[] }> {
    return this.client.invoke('gdpr', { body: { action: 'request_get', requestId, ...updates } });
  }

  async processExport(requestId: string): Promise<{
    requestId: string; fileUrl: string; fileHash: string; sizeBytes: number;
    tablesExported: number; totalRecords: number; status: string;
  }> {
    return this.client.invoke('gdpr', { body: { action: 'process_export', requestId } });
  }

  async processErasure(requestId: string): Promise<{
    requestId: string; tablesProcessed: number; recordsAnonymized: number;
    tables: string[]; status: string; completedAt: string;
  }> {
    return this.client.invoke('gdpr', { body: { action: 'process_erasure', requestId } });
  }

  async listConsent(userId?: string, consentType?: string): Promise<{ consents: GDPRConsentRecord[]; total: number }> {
    return this.client.invoke('gdpr', { body: { action: 'list_consent', userId, consentType } });
  }

  async recordConsent(consentType: string, consentPurpose: string, consented: boolean, options?: {
    consentDescription?: string; consentReference?: string; consentMethod?: string;
  }): Promise<{ success: boolean; consentId: string }> {
    return this.client.invoke('gdpr', { body: { action: 'record_consent', consentType, consentPurpose, consented, ...options } });
  }

  async withdrawConsent(consentRecordId: string): Promise<{ success: boolean; consentRecordId: string; withdrawnAt: string }> {
    return this.client.invoke('gdpr', { body: { action: 'withdraw_consent', consentRecordId } });
  }

  async getConfig(jurisdiction?: string): Promise<{ configs: GDPRConfigItem[]; jurisdictions: string[]; total: number }> {
    return this.client.invoke('gdpr', { body: { action: 'list', jurisdiction } });
  }

  async saveConfig(config: GDPRConfigInput): Promise<{ success: boolean; configId: string }> {
    return this.client.invoke('gdpr', { body: { action: 'save', ...config } });
  }
}

// ============ API Key Types ============

export interface APIKey {
  id: string;
  tenant_id: string;
  name: string;
  description: string | null;
  key_prefix: string;
  key_hint: string;
  key_type: string;
  environment: string;
  created_by: string;
  company_id: string | null;
  scopes: string[];
  allowed_endpoints: string[];
  allowed_ips: string[];
  rate_limit_per_minute: number;
  rate_limit_per_hour: number;
  rate_limit_per_day: number;
  expires_at: string | null;
  is_active: boolean;
  revoked_at: string | null;
  revoke_reason: string | null;
  last_used_at: string | null;
  total_requests: number;
  total_errors: number;
  created_at: string;
  updated_at: string;
}

export interface APIKeyDetail {
  apiKey: APIKey;
  recentUsage: APIKeyUsageLogEntry[];
  recentErrors: APIKeyUsageLogEntry[];
}

export interface APIKeyUsageLogEntry {
  id: string;
  tenant_id: string;
  api_key_id: string;
  endpoint: string;
  method: string;
  status_code: number | null;
  response_time_ms: number | null;
  ip_address: string | null;
  user_agent: string | null;
  error_message: string | null;
  created_at: string;
}

export interface CreateAPIKeyRequest {
  name: string;
  description?: string;
  keyType: string;
  scopes: string[];
  allowedEndpoints?: string[];
  allowedIps?: string[];
  rateLimitPerMinute?: number;
  rateLimitPerHour?: number;
  rateLimitPerDay?: number;
  expiresAt?: string;
  companyId?: string;
}

export interface APIKeyUsageStats {
  apiKeyId: string;
  name: string;
  totalRequests: number;
  totalErrors: number;
  requestsToday: number;
  requestsThisWeek: number;
  topEndpoints: Array<{ endpoint: string; count: number; errors: number; avgResponseTime: number }>;
  errorRate: number;
  avgResponseTime: number;
  lastUsedAt: string | null;
}

export interface APIKeyScope {
  id: string;
  tenant_id: string;
  scope_key: string;
  name: string;
  description: string | null;
  category: string;
  allowed_methods: string[];
  endpoint_patterns: string[];
  is_active: boolean;
  sort_order: number;
}

export interface ScopeInput {
  scopeKey: string;
  name: string;
  description?: string;
  category?: string;
  allowedMethods?: string[];
  endpointPatterns?: string[];
  isActive?: boolean;
  sortOrder?: number;
}

// ============ API Key SDK ============

export class APIKeySDK {
  constructor(private client: BaseSDKClient) {}

  async create(req: CreateAPIKeyRequest): Promise<{ apiKeyId: string; key: string; keyPrefix: string; keyHint: string; name: string; keyType: string; scopes: string[]; expiresAt: string | null }> {
    return this.client.invoke('api-keys', { body: { action: 'create', ...req } });
  }

  async list(): Promise<{ keys: APIKey[]; total: number; activeCount: number }> {
    return this.client.invoke('api-keys', { body: { action: 'list' } });
  }

  async get(apiKeyId: string): Promise<APIKeyDetail> {
    return this.client.invoke('api-keys', { body: { action: 'get', apiKeyId } });
  }

  async rotate(apiKeyId: string, gracePeriodHours?: number): Promise<{ newKey: string; keyPrefix: string; keyHint: string; gracePeriodHours: number; rotatedAt: string }> {
    return this.client.invoke('api-keys', { body: { action: 'rotate', apiKeyId, gracePeriodHours } });
  }

  async revoke(apiKeyId: string, reason: string): Promise<{ success: boolean; apiKeyId: string; revokedAt: string }> {
    return this.client.invoke('api-keys', { body: { action: 'revoke', apiKeyId, reason } });
  }

  async getUsageStats(apiKeyId: string): Promise<APIKeyUsageStats> {
    return this.client.invoke('api-keys', { body: { action: 'get_usage_stats', apiKeyId } });
  }

  async listScopes(): Promise<{ scopes: APIKeyScope[]; total: number }> {
    return this.client.invoke('api-keys', { body: { action: 'list_scopes' } });
  }

  async saveScope(scope: ScopeInput): Promise<{ success: boolean; scope: APIKeyScope }> {
    return this.client.invoke('api-keys', { body: { action: 'save', ...scope } });
  }
}

// ============ Audit Chain Types ============

export interface ChainVerificationResult {
  verificationId: string;
  valid: boolean;
  eventsChecked: number;
  eventsTotal: number;
  durationMs: number;
  firstSequence: number | null;
  lastSequence: number | null;
  anchorCreated: boolean;
  firstInvalidSequence?: number;
  errorMessage?: string;
}

export interface ChainStatus {
  isValid: boolean | null;
  lastVerifiedAt: string | null;
  lastVerificationDurationMs: number | null;
  lastEventsChecked: number | null;
  totalEvents: number;
  totalVerifications: number;
  consecutiveValid: number;
  nextScheduledVerification: string;
  anchorsCount: number;
  oldestEvent: string | null;
  newestEvent: string | null;
  lastVerificationId: string | null;
  lastFirstInvalidSequence: number | null;
  lastErrorMessage: string | null;
}

export interface ChainVerification {
  id: string;
  isValid: boolean;
  eventsChecked: number;
  eventsTotal: number;
  firstSequence: number | null;
  lastSequence: number | null;
  firstEventHash: string | null;
  lastEventHash: string | null;
  firstInvalidSequence: number | null;
  errorMessage: string | null;
  errorDetails: Record<string, unknown>;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  triggeredBy: string;
  triggeredByUser: string | null;
  isAnchor: boolean;
  anchorHash: string | null;
  anchorSequence: number | null;
  createdAt: string;
}

export interface AuditEventWithChainContext {
  event: {
    id: string;
    tenantId: string;
    sequence: number;
    eventHash: string;
    prevHash: string;
    eventType: string;
    eventCategory: string;
    actorId: string | null;
    actorEmail: string | null;
    actorRole: string | null;
    actorType: string;
    entityType: string | null;
    entityId: string | null;
    caseId: string | null;
    requestId: string | null;
    ipAddress: string | null;
    userAgent: string | null;
    metadata: Record<string, unknown> | null;
    beforeState: Record<string, unknown> | null;
    afterState: Record<string, unknown> | null;
    severity: string;
    createdAt: string;
    verified: boolean;
    verifiedAt: string | null;
  };
  chainContext: {
    previousEvent: { id: string; sequence: number; eventHash: string; eventType: string; createdAt: string } | null;
    nextEvent: { id: string; sequence: number; eventHash: string; prevHash: string; eventType: string; createdAt: string } | null;
    prevHashValid: boolean;
    nextHashValid: boolean | null;
    isGenesisEvent: boolean;
    isLatestEvent: boolean;
  };
}

export interface ICCReportResult {
  reportId: string;
  reportUrl: string;
  reportHash: string;
  valid: boolean;
  eventsTotal: number;
  generatedAt: string;
  generatedBy: string;
}

export interface AuditChainConfigItem {
  id: string;
  tenantId: string;
  configKey: string;
  configValue: unknown;
  description: string | null;
}

// ============ Audit Chain SDK ============

export class AuditChainSDK {
  constructor(private client: BaseSDKClient) {}

  async verifyChain(options?: { fromSequence?: number; toSequence?: number; createAnchor?: boolean }): Promise<ChainVerificationResult> {
    return this.client.invoke('audit', { body: { action: 'verify_chain', ...(options || {}) } });
  }

  async getStatus(): Promise<ChainStatus> {
    return this.client.invoke('audit', { body: { action: 'get_status' } });
  }

  async getHistory(limit?: number, offset?: number): Promise<{ verifications: ChainVerification[]; total: number }> {
    return this.client.invoke('audit', { body: { action: 'get_history', limit: limit || 50, offset: offset || 0 } });
  }

  async generateICCReport(): Promise<ICCReportResult> {
    return this.client.invoke('audit', { body: { action: 'generate_icc_report' } });
  }

  async getEventDetail(eventId?: string, sequence?: number): Promise<AuditEventWithChainContext> {
    return this.client.invoke('audit', { body: { action: 'get_event_detail', eventId, sequence } });
  }

  async getConfig(): Promise<AuditChainConfigItem[]> {
    return this.client.invoke('audit', { body: { action: 'config' } });
  }
}

// ============ Cache Types ============

export interface CacheStats {
  available: boolean;
  totalKeys: number;
  memoryUsed: string;
  hits: number;
  misses: number;
  hitRate: number;
  namespaceCounts: Record<string, number>;
  config: CacheConfigItem[];
  message?: string;
}

export interface CacheConfigItem {
  id: string;
  tenant_id: string;
  cache_type: string;
  ttl_seconds: number;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CacheConfigListResponse {
  configs: CacheConfigItem[];
  tenantId: string;
}

export interface CacheConfigSaveResponse {
  success: boolean;
  config: CacheConfigItem;
}

export interface CacheInvalidateResponse {
  success: boolean;
  pattern?: string;
  keysRemoved: number;
  message?: string;
}

// ============ Cache SDK ============

export class CacheSDK {
  constructor(private client: BaseSDKClient) {}

  async getStats(): Promise<CacheStats> {
    return this.client.invoke('cache', { body: { action: 'stats' } });
  }

  async listConfig(): Promise<CacheConfigListResponse> {
    return this.client.invoke('cache', { body: { action: 'list' } });
  }

  async saveConfig(cacheType: string, ttlSeconds: number, description?: string, isActive?: boolean): Promise<CacheConfigSaveResponse> {
    return this.client.invoke('cache', {
      body: { action: 'save', cacheType, ttlSeconds, description, isActive },
    });
  }

  async invalidatePattern(pattern: string): Promise<CacheInvalidateResponse> {
    return this.client.invoke('cache', {
      body: { action: 'invalidate', pattern },
    });
  }

  async flushAll(): Promise<CacheInvalidateResponse> {
    return this.client.invoke('cache', {
      body: { action: 'flush', confirm: true },
    });
  }
}

// ============ PII Encryption Types ============

export interface PIIEncryptionConfigItem {
  id: string;
  tableName: string;
  columnName: string;
  encryptionType: string;
  isSearchable: boolean;
  isActive: boolean;
  migrated: boolean;
  migratedAt: string | null;
  description: string | null;
  tenantId: string;
}

export interface PIIStats {
  totalPIIFields: number;
  activeFields: number;
  encryptedFields: number;
  unencryptedFields: number;
  keyConfigured: boolean;
  lastRotation: PIIRotationEntry | null;
  rotationHistory: PIIRotationEntry[];
  configs: PIIEncryptionConfigItem[];
}

export interface PIIRotationEntry {
  id: string;
  type: string;
  status: string;
  affectedRows: number;
  affectedTables?: string[];
  startedAt: string;
  completedAt: string | null;
  rotatedBy: string;
  errorMessage?: string | null;
}

export interface PIIConfigListResponse {
  configs: PIIConfigRaw[];
  tables: string[];
  total: number;
}

export interface PIIConfigRaw {
  id: string;
  tenant_id: string;
  table_name: string;
  column_name: string;
  encryption_type: string;
  is_searchable: boolean;
  is_active: boolean;
  description: string | null;
  migrated: boolean;
  migrated_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PIIEncryptResponse {
  encrypted: string;
  hash: string;
}

export interface PIIDecryptResponse {
  decrypted: string;
}

export interface PIIEncryptExistingResponse {
  rowsEncrypted: number;
  totalRows: number;
  errors: string[];
  errorsCount: number;
  logId: string;
}

export interface PIIRotateKeyResponse {
  tablesRotated: number;
  rowsRotated: number;
  newKey: string;
  errors: string[];
  errorsCount: number;
  logId: string;
  message: string;
}

// ============ PII Encryption SDK ============

export class PIISDK {
  constructor(private client: BaseSDKClient) {}

  async getStats(): Promise<PIIStats> {
    return this.client.invoke('pii', { body: { action: 'stats' } });
  }

  async getConfig(): Promise<PIIConfigListResponse> {
    return this.client.invoke('pii', { body: { action: 'list' } });
  }

  async saveConfig(input: {
    id?: string;
    tableName: string;
    columnName: string;
    encryptionType?: string;
    isSearchable?: boolean;
    description?: string;
    isActive?: boolean;
  }): Promise<{ success: boolean; configId: string }> {
    return this.client.invoke('pii', {
      body: { action: 'save', ...input },
    });
  }

  async toggleConfig(id: string, isActive: boolean): Promise<{ success: boolean }> {
    return this.client.invoke('pii', {
      body: { action: 'toggle', id, isActive },
    });
  }

  async encryptField(value: string): Promise<PIIEncryptResponse> {
    return this.client.invoke('pii', { body: { action: 'encrypt', value } });
  }

  async decryptField(encrypted: string): Promise<PIIDecryptResponse> {
    return this.client.invoke('pii', { body: { action: 'decrypt', encrypted } });
  }

  async encryptExisting(tableName: string, columnName: string): Promise<PIIEncryptExistingResponse> {
    return this.client.invoke('pii', { body: { action: 'encrypt_existing', tableName, columnName } });
  }

  async rotateKey(oldKey: string, newKey?: string): Promise<PIIRotateKeyResponse> {
    return this.client.invoke('pii', { body: { action: 'rotate_key', oldKey, newKey } });
  }

  async getRotationHistory(limit?: number, offset?: number): Promise<{ rotations: PIIRotationEntry[]; total: number }> {
    return this.client.invoke('pii', {
      body: { action: 'rotation_history', limit: limit || 50, offset: offset || 0 },
    });
  }
}

// ============ Circuit Breaker Types ============

export interface CircuitBreakerServiceStatus {
  serviceKey: string;
  name: string;
  description: string | null;
  isActive: boolean;
  state: 'closed' | 'open' | 'half_open';
  failureCount: number;
  successCount: number;
  lastFailureAt: string | number | null;
  lastSuccessAt: string | number | null;
  lastFailureError: string | null;
  openedAt: string | number | null;
  stats: {
    totalCalls: number;
    totalFailures: number;
    totalFallbacks: number;
    totalBlocked: number;
  };
  config: {
    failureThreshold: number;
    failureWindowSeconds: number;
    cooldownSeconds: number;
    halfOpenMaxCalls: number;
    successThreshold: number;
    callTimeoutMs: number;
    fallbackType: string;
    fallbackValue: Record<string, unknown>;
    alertOnOpen: boolean;
    alertEmail: string | null;
  };
}

export interface CircuitBreakerDashboard {
  services: CircuitBreakerServiceStatus[];
  summary: {
    total: number;
    closed: number;
    open: number;
    halfOpen: number;
    hasIssues: boolean;
  };
}

export interface CircuitBreakerEvent {
  id: string;
  serviceKey: string;
  eventType: string;
  fromState: string | null;
  toState: string | null;
  failureCount: number | null;
  errorMessage: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface CircuitBreakerConfigItem {
  id: string;
  serviceKey: string;
  name: string;
  description: string | null;
  failureThreshold: number;
  failureWindowSeconds: number;
  cooldownSeconds: number;
  halfOpenMaxCalls: number;
  successThreshold: number;
  callTimeoutMs: number;
  fallbackType: string;
  fallbackValue: Record<string, unknown>;
  alertOnOpen: boolean;
  alertEmail: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface CircuitBreakerConfigInput {
  id?: string;
  serviceKey: string;
  name: string;
  description?: string;
  failureThreshold?: number;
  failureWindowSeconds?: number;
  cooldownSeconds?: number;
  halfOpenMaxCalls?: number;
  successThreshold?: number;
  callTimeoutMs?: number;
  fallbackType?: string;
  fallbackValue?: Record<string, unknown>;
  alertOnOpen?: boolean;
  alertEmail?: string;
  isActive?: boolean;
}

// ============ Circuit Breaker SDK ============

export class CircuitBreakerSDK {
  constructor(private client: BaseSDKClient) {}

  async getDashboard(): Promise<CircuitBreakerDashboard> {
    return this.client.invoke('circuit-breaker', {
      body: { action: 'dashboard' },
    });
  }

  async getServiceStatus(serviceKey: string): Promise<CircuitBreakerServiceStatus> {
    return this.client.invoke('circuit-breaker', {
      body: { action: 'check', serviceKey },
    });
  }

  async recordResult(serviceKey: string, success: boolean, errorMessage?: string, durationMs?: number): Promise<{
    serviceKey: string;
    recorded: string;
    previousState: string;
    currentState: string;
    failureCount: number;
    stateChanged: boolean;
    stateTransition: string | null;
  }> {
    return this.client.invoke('circuit-breaker', {
      body: { action: 'record', serviceKey, success, errorMessage, durationMs },
    });
  }

  async resetCircuit(serviceKey: string, reason: string): Promise<{ success: boolean; previousState: string; currentState: string }> {
    return this.client.invoke('circuit-breaker', {
      body: { action: 'reset', serviceKey, reason },
    });
  }

  async forceOpen(serviceKey: string, reason: string): Promise<{ success: boolean; previousState: string; currentState: string }> {
    return this.client.invoke('circuit-breaker', {
      body: { action: 'force_open', serviceKey, reason },
    });
  }

  async getEvents(serviceKey?: string, limit?: number, offset?: number): Promise<{ events: CircuitBreakerEvent[]; total: number }> {
    return this.client.invoke('circuit-breaker', {
      body: { action: 'events', serviceKey, limit: limit || 50, offset: offset || 0 },
    });
  }

  async listConfig(): Promise<{ configs: CircuitBreakerConfigItem[] }> {
    return this.client.invoke('circuit-breaker', {
      body: { action: 'config_list' },
    });
  }

  async saveConfig(config: CircuitBreakerConfigInput): Promise<{ success: boolean; configId: string }> {
    return this.client.invoke('circuit-breaker', {
      body: { action: 'config_save', ...config },
    });
  }

  async toggleConfig(id: string, isActive: boolean): Promise<{ success: boolean }> {
    return this.client.invoke('circuit-breaker', {
      body: { action: 'config_toggle', id, isActive },
    });
  }
}

// ============ Batch API ============

export interface BatchRequest {
  id: string;
  function: string;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
}

export interface BatchResult {
  id: string;
  status: number;
  body: unknown;
  durationMs: number;
}

export interface BatchResponse {
  results: BatchResult[];
  timing: { totalMs: number; parallelCalls: number; avgCallMs: number };
}

export interface BatchStats {
  totalBatches24h: number;
  totalRequests24h: number;
  avgBatchSize: number;
  avgDurationMs: number;
  totalSuccess24h: number;
  totalErrors24h: number;
  errorRate: number;
  topUsers: Array<{ userId: string; count: number }>;
  hourlyDistribution: Array<{ hour: number; count: number }>;
}

export interface BatchConfigItem {
  id: string;
  tenant_id: string;
  config_key: string;
  config_value: unknown;
  description: string | null;
}

export class BatchSDK {
  private pendingCalls: Array<{ request: BatchRequest; resolve: (v: unknown) => void; reject: (e: Error) => void }> = [];
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private batchWindowMs = 50;

  constructor(private client: BaseSDKClient) {}

  /**
   * Explicit batch: execute multiple calls in one request.
   */
  async execute(requests: Omit<BatchRequest, 'id'>[]): Promise<BatchResponse> {
    const withIds = requests.map((r, i) => ({ ...r, id: String(i + 1) }));
    return this.client.invoke<BatchResponse>('batch', { body: { action: 'execute', requests: withIds } });
  }

  /**
   * Auto-batch: queue a call to be batched within 50ms window.
   * Usage: const result = await batchSDK.queue('users', 'GET');
   */
  async queue<T>(functionName: string, method: string = 'POST', body?: unknown): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const id = `auto_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      this.pendingCalls.push({
        request: { id, function: functionName, method: method as BatchRequest['method'], body },
        resolve: resolve as (v: unknown) => void,
        reject,
      });

      if (this.flushTimer) clearTimeout(this.flushTimer);
      this.flushTimer = setTimeout(() => this.flush(), this.batchWindowMs);
    });
  }

  private async flush(): Promise<void> {
    const calls = [...this.pendingCalls];
    this.pendingCalls = [];
    this.flushTimer = null;

    if (calls.length === 0) return;

    // Single call? Don't batch, call directly
    if (calls.length === 1) {
      try {
        const result = await this.client.invoke(calls[0].request.function, {
          method: calls[0].request.method,
          body: calls[0].request.body,
        });
        calls[0].resolve(result);
      } catch (err) {
        calls[0].reject(err instanceof Error ? err : new Error(String(err)));
      }
      return;
    }

    // Multiple calls -> batch
    try {
      const response = await this.execute(calls.map(c => c.request));
      for (const call of calls) {
        const result = response.results.find(r => r.id === call.request.id);
        if (result && result.status >= 200 && result.status < 300) {
          call.resolve(result.body);
        } else {
          const errBody = result?.body as Record<string, unknown> | undefined;
          call.reject(new Error(String(errBody?.error || `Batch call failed: ${result?.status}`)));
        }
      }
    } catch (err) {
      for (const call of calls) {
        call.reject(err instanceof Error ? err : new Error(String(err)));
      }
    }
  }

  // ---- Terminal-only admin methods ----

  async getBatchStats(): Promise<BatchStats> {
    return this.client.invoke<BatchStats>('batch', { body: { action: 'stats' } });
  }

  async getBatchConfig(): Promise<{ configs: BatchConfigItem[] }> {
    return this.client.invoke<{ configs: BatchConfigItem[] }>('batch', { body: { action: 'list' } });
  }

  async saveBatchConfig(key: string, value: unknown, description?: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('batch', {
      body: { action: 'save', key, value, description },
    });
  }
}

// ============ Tracking Types ============

export interface TrackingEvent {
  eventType: string;
  eventCategory?: string;
  eventAction?: string;
  eventLabel?: string;
  eventValue?: number;
  pageUrl?: string;
  pageTitle?: string;
  referrer?: string;
  entityType?: string;
  entityId?: string;
  caseId?: string;
  scrollDepthPct?: number;
  timeOnPageMs?: number;
  viewportWidth?: number;
  viewportHeight?: number;
  deviceType?: string;
  browser?: string;
  os?: string;
  screenWidth?: number;
  screenHeight?: number;
  properties?: Record<string, unknown>;
  clientTimestamp?: string;
  sessionToken?: string;
  portal?: string;
}

export interface TrackingQueryFilters {
  userId?: string;
  portal?: string;
  eventType?: string;
  eventCategory?: string;
  entityType?: string;
  entityId?: string;
  caseId?: string;
  sessionId?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface TrackingQueryResult {
  events: Record<string, unknown>[];
  total: number;
  limit: number;
  offset: number;
}

export interface TrackingAggregateResult {
  metric: string;
  groupBy: string;
  dateFrom: string;
  dateTo: string;
  data: unknown;
}

export interface TrackingSession {
  id: string;
  tenant_id: string;
  user_id: string | null;
  session_token: string;
  portal: string;
  started_at: string;
  last_activity_at: string;
  duration_ms: number;
  page_views: number;
  events_count: number;
  clicks_count: number;
  entry_page: string | null;
  exit_page: string | null;
  pages_visited: string[];
  is_active: boolean;
}

export interface TrackingConfigItem {
  id: string;
  tenant_id: string;
  event_type: string;
  event_category: string;
  is_active: boolean;
  portals: string[];
  sample_rate: number;
  capture_ip: boolean;
  capture_user_agent: boolean;
  capture_scroll_depth: boolean;
  capture_time_on_page: boolean;
  description: string | null;
}

export interface TrackingConfigInput {
  id?: string;
  eventType?: string;
  eventCategory?: string;
  isActive?: boolean;
  portals?: string[];
  sampleRate?: number;
  captureIp?: boolean;
  captureUserAgent?: boolean;
  captureScrollDepth?: boolean;
  captureTimeOnPage?: boolean;
  description?: string;
}

export interface UserTimelineResult {
  userId: string;
  totalEvents: number;
  summary: {
    eventTypes: Record<string, number>;
    avgTimeOnPageMs: number;
    portals: string[];
    firstActivity: string | null;
    lastActivity: string | null;
  };
  events: Record<string, unknown>[];
}

export interface EntityAnalyticsResult {
  entityType: string;
  entityId: string;
  totalEvents: number;
  totalViews: number;
  uniqueViewers: number;
  avgTimeMs: number;
  scrollDistribution: { pct25: number; pct50: number; pct75: number; pct100: number };
  eventTypes: Record<string, number>;
  dailyActivity: Record<string, number>;
  recentEvents: Record<string, unknown>[];
}

export interface FunnelResult {
  totalSessions: number;
  dateFrom: string;
  dateTo: string;
  steps: {
    step: number;
    eventType: string;
    label: string | null;
    count: number;
    dropOffPct: number;
    conversionFromStartPct: number;
  }[];
  overallConversionPct: number;
}

// ============ Tracking SDK (all portals) ============

export class TrackingSDK {
  private queue: TrackingEvent[] = [];
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private sessionToken: string;
  private portal: string;
  private destroyed = false;

  constructor(private client: BaseSDKClient, portal: string) {
    this.portal = portal;
    this.sessionToken = `ts_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    this.startAutoFlush();
  }

  /**
   * Track any event. Call this everywhere.
   */
  track(eventType: string, properties?: Record<string, unknown>): void {
    if (this.destroyed) return;

    this.queue.push({
      eventType,
      eventCategory: properties?.category as string || 'interaction',
      eventAction: properties?.action as string,
      eventLabel: properties?.label as string,
      eventValue: properties?.value as number,
      pageUrl: typeof window !== 'undefined' ? window.location.pathname : undefined,
      pageTitle: typeof document !== 'undefined' ? document.title : undefined,
      entityType: properties?.entityType as string,
      entityId: properties?.entityId as string,
      caseId: properties?.caseId as string,
      scrollDepthPct: properties?.scrollDepth as number,
      timeOnPageMs: properties?.timeOnPage as number,
      viewportWidth: typeof window !== 'undefined' ? window.innerWidth : undefined,
      viewportHeight: typeof window !== 'undefined' ? window.innerHeight : undefined,
      properties: properties || {},
      clientTimestamp: new Date().toISOString(),
      sessionToken: this.sessionToken,
      portal: this.portal,
    });

    if (this.queue.length >= 20) this.flush();
  }

  // Convenience methods
  trackPageView(url?: string): void { this.track('page_view', { category: 'navigation', url }); }
  trackClick(elementId: string, label?: string): void { this.track('click', { category: 'interaction', elementId, label }); }
  trackDocumentOpen(documentId: string, documentType?: string): void { this.track('document_open', { category: 'document', entityType: 'document', entityId: documentId, documentType }); }
  trackDocumentTime(documentId: string, timeMs: number, scrollDepth: number): void { this.track('document_time_spent', { category: 'document', entityType: 'document', entityId: documentId, timeOnPage: timeMs, scrollDepth }); }
  trackFormStart(formId: string): void { this.track('form_start', { category: 'form', formId }); }
  trackFormSubmit(formId: string): void { this.track('form_submit', { category: 'form', formId }); }
  trackFormError(formId: string, field: string, error: string): void { this.track('form_error', { category: 'form', formId, field, error }); }
  trackFormAbandon(formId: string): void { this.track('form_abandon', { category: 'form', formId }); }
  trackSearch(query: string, resultCount: number): void { this.track('search', { category: 'interaction', query, resultCount }); }
  trackError(error: string, stack?: string): void { this.track('client_error', { category: 'error', error, stack }); }
  trackCTAClick(ctaId: string, label?: string): void { this.track('cta_click', { category: 'interaction', ctaId, label }); }

  getSessionToken(): string {
    return this.sessionToken;
  }

  async flush(): Promise<void> {
    if (this.queue.length === 0) return;
    const events = [...this.queue];
    this.queue = [];

    try {
      await this.client.invoke('tracking', {
        body: { action: 'ingest', events },
        retries: 1,
        retryDelayMs: 500,
      });
    } catch {
      // Best-effort. Lost events are acceptable.
    }
  }

  private startAutoFlush(): void {
    if (typeof window !== 'undefined') {
      this.flushTimer = setInterval(() => this.flush(), 5000);
      window.addEventListener('beforeunload', () => this.flush());
      window.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') this.flush();
      });
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.flush();
    if (this.flushTimer) clearInterval(this.flushTimer);
  }
}

// ============ Tracking Analytics SDK (terminal only) ============

export class TrackingAnalyticsSDK {
  constructor(private client: BaseSDKClient) {}

  async query(filters: TrackingQueryFilters, limit = 50, offset = 0): Promise<TrackingQueryResult> {
    return this.client.invoke<TrackingQueryResult>('tracking', {
      body: { action: 'query', filters, limit, offset },
    });
  }

  async aggregate(metric: string, groupBy: string, dateFrom?: string, dateTo?: string, portal?: string): Promise<TrackingAggregateResult> {
    return this.client.invoke<TrackingAggregateResult>('tracking', {
      body: { action: 'aggregate', metric, groupBy, dateFrom, dateTo, portal },
    });
  }

  async getSessions(filters?: { userId?: string; portal?: string; active?: boolean }): Promise<{ sessions: TrackingSession[]; total: number }> {
    return this.client.invoke<{ sessions: TrackingSession[]; total: number }>('tracking', {
      body: { action: 'get_sessions', filters },
    });
  }

  async getUserTimeline(userId: string, dateFrom?: string, dateTo?: string, eventType?: string, limit?: number): Promise<UserTimelineResult> {
    return this.client.invoke<UserTimelineResult>('tracking', {
      body: { action: 'get_user_timeline', userId, dateFrom, dateTo, eventType, limit },
    });
  }

  async getEntityAnalytics(entityType: string, entityId: string): Promise<EntityAnalyticsResult> {
    return this.client.invoke<EntityAnalyticsResult>('tracking', {
      body: { action: 'get_entity_analytics', entityType, entityId },
    });
  }

  async getFunnel(steps: string[], dateFrom?: string, dateTo?: string, portal?: string): Promise<FunnelResult> {
    return this.client.invoke<FunnelResult>('tracking', {
      body: { action: 'get_funnel', steps, dateFrom, dateTo, portal },
    });
  }

  async getConfig(): Promise<{ configs: TrackingConfigItem[] }> {
    return this.client.invoke<{ configs: TrackingConfigItem[] }>('tracking', {
      body: { action: 'list' },
    });
  }

  async saveConfig(config: TrackingConfigInput): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('tracking', {
      body: { action: 'save', config },
    });
  }
}

// ============ Warehouse SDK (terminal only) ============

export interface WarehouseQueryParams {
  table?: 'daily' | 'weekly' | 'monthly' | 'features';
  granularity?: 'total' | 'portal' | 'user' | 'event_type' | 'case';
  portal?: string;
  userId?: string;
  companyId?: string;
  caseId?: string;
  entityType?: string;
  entityId?: string;
  featureGroup?: string;
  featureName?: string;
  dateFrom?: string;
  dateTo?: string;
  yearMonth?: string;
  windowType?: string;
  page?: number;
  pageSize?: number;
  orderBy?: string;
  orderDir?: 'asc' | 'desc';
}

export interface WarehouseQueryResult {
  table: string;
  data: DailyMetric[] | WeeklyRollup[] | MonthlyRollup[] | FeatureRow[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface DailyMetric {
  id: string;
  tenant_id: string;
  metric_date: string;
  portal: string | null;
  user_id: string | null;
  granularity: string;
  total_events: number;
  unique_users: number;
  unique_sessions: number;
  page_views: number;
  clicks: number;
  form_submits: number;
  form_errors: number;
  document_opens: number;
  searches: number;
  errors: number;
  avg_time_on_page_ms: number;
  avg_scroll_depth_pct: number;
  bounce_rate_pct: number;
  login_count: number;
  login_failures: number;
  device_breakdown: Record<string, number>;
  browser_breakdown: Record<string, number>;
  country_breakdown: Record<string, number>;
  hourly_distribution: Record<string, number>;
}

export interface WeeklyRollup {
  id: string;
  tenant_id: string;
  week_start: string;
  week_end: string;
  portal: string | null;
  user_id: string | null;
  granularity: string;
  total_events: number;
  unique_users: number;
  unique_sessions: number;
  page_views: number;
  clicks: number;
  wow_events_change_pct: number | null;
  wow_users_change_pct: number | null;
  wow_sessions_change_pct: number | null;
  active_days: number;
}

export interface MonthlyRollup {
  id: string;
  tenant_id: string;
  month_start: string;
  month_end: string;
  year_month: string;
  portal: string | null;
  user_id: string | null;
  granularity: string;
  total_events: number;
  unique_users: number;
  unique_sessions: number;
  page_views: number;
  clicks: number;
  mom_events_change_pct: number | null;
  mom_users_change_pct: number | null;
  yoy_events_change_pct: number | null;
  active_days: number;
  active_weeks: number;
}

export interface FeatureRow {
  id: string;
  tenant_id: string;
  entity_type: string;
  entity_id: string;
  feature_group: string;
  feature_name: string;
  value_numeric: number | null;
  value_text: string | null;
  value_json: unknown;
  window_type: string;
  window_start: string | null;
  window_end: string | null;
  confidence: number | null;
  data_points: number;
  computed_at: string;
}

export interface WarehouseExportParams {
  table?: 'daily' | 'weekly' | 'monthly' | 'features';
  format?: 'csv' | 'json';
  granularity?: string;
  portal?: string;
  userId?: string;
  companyId?: string;
  caseId?: string;
  dateFrom?: string;
  dateTo?: string;
  yearMonth?: string;
  featureGroup?: string;
  entityType?: string;
  entityId?: string;
  windowType?: string;
  columns?: string[];
  maxRows?: number;
}

export interface AggregationRunResult {
  success: boolean;
  date?: string;
  week_start?: string;
  year_month?: string;
  tenants_processed: number;
  total_events_processed?: number;
  total_rows_created: number;
  total_features_computed?: number;
  duration_ms: number;
  details: { tenant_id: string; rowsCreated: number }[];
}

export interface FeatureDefinition {
  id: string;
  feature_group: string;
  feature_name: string;
  entity_type: string;
  description: string | null;
  calculation_type: string;
  source_event_types: string[] | null;
  window_types: string[];
  is_active: boolean;
}

export class WarehouseSDK {
  constructor(private client: BaseSDKClient) {}

  /** Query warehouse tables with filters and pagination */
  async query(params: WarehouseQueryParams): Promise<WarehouseQueryResult> {
    return this.client.invoke<WarehouseQueryResult>('warehouse', {
      body: { action: 'query', ...params },
    });
  }

  /** Get daily metrics */
  async getDailyMetrics(params: Omit<WarehouseQueryParams, 'table'>): Promise<WarehouseQueryResult> {
    return this.query({ ...params, table: 'daily' });
  }

  /** Get weekly rollups */
  async getWeeklyRollups(params: Omit<WarehouseQueryParams, 'table'>): Promise<WarehouseQueryResult> {
    return this.query({ ...params, table: 'weekly' });
  }

  /** Get monthly rollups */
  async getMonthlyRollups(params: Omit<WarehouseQueryParams, 'table'>): Promise<WarehouseQueryResult> {
    return this.query({ ...params, table: 'monthly' });
  }

  /** Get ML features */
  async getFeatures(params: Omit<WarehouseQueryParams, 'table'>): Promise<WarehouseQueryResult> {
    return this.query({ ...params, table: 'features' });
  }

  /** Export warehouse data as CSV or JSON */
  async exportData(params: WarehouseExportParams): Promise<Blob> {
    const response = await this.client.invoke<Blob>('warehouse', {
      body: { action: 'export', ...params },
    });
    return response;
  }

  /** Trigger nightly aggregation manually (admin only) */
  async triggerNightlyAggregation(date?: string): Promise<AggregationRunResult> {
    return this.client.invoke<AggregationRunResult>('warehouse', {
      body: { action: 'trigger_nightly', ...(date ? { date } : {}) },
    });
  }

  /** Trigger weekly aggregation manually (admin only) */
  async triggerWeeklyAggregation(date?: string): Promise<AggregationRunResult> {
    return this.client.invoke<AggregationRunResult>('warehouse', {
      body: { action: 'trigger_weekly', ...(date ? { date } : {}) },
    });
  }

  /** Trigger monthly aggregation manually (admin only) */
  async triggerMonthlyAggregation(date?: string): Promise<AggregationRunResult> {
    return this.client.invoke<AggregationRunResult>('warehouse', {
      body: { action: 'trigger_monthly', ...(date ? { date } : {}) },
    });
  }
}

// ============ Behavioral Analytics SDK (terminal only) ============

export interface BehavioralScore {
  id: string;
  tenant_id: string;
  user_id: string;
  case_id: string | null;
  brs_score: number;
  brs_grade: string;
  brs_trend: string;
  brs_trend_pct: number;
  cooperation_score: number;
  engagement_score: number;
  compliance_score: number;
  pressure_score: number;
  risk_score: number;
  pressure_level: string;
  pressure_response_type: string | null;
  signal_breakdown: Record<string, unknown>;
  category_breakdown: Record<string, unknown>;
  confidence: number;
  data_quality: string;
  signals_computed: number;
  archetype_id: string | null;
  archetype_match_confidence: number | null;
  window_type: string;
  computed_at: string;
}

export interface BehavioralSignalValue {
  id: string;
  user_id: string;
  case_id: string | null;
  signal_key: string;
  raw_value: number;
  normalized_value: number;
  decayed_value: number | null;
  confidence: number;
  data_points: number;
  window_type: string;
  components: Record<string, unknown>;
  trend: string | null;
  computed_at: string;
}

export interface BehavioralSignalDefinition {
  id: string;
  signal_key: string;
  name: string;
  description: string | null;
  category: string;
  weight: number;
  min_value: number;
  max_value: number;
  threshold_low: number;
  threshold_medium: number;
  threshold_high: number;
  source_type: string;
  direction: string;
  is_active: boolean;
  display_order: number;
  color: string | null;
}

export interface BehavioralArchetype {
  id: string;
  archetype_key: string;
  name: string;
  description: string;
  category: string;
  signal_profile: Record<string, { min: number; max: number }>;
  typical_behaviors: string[];
  risk_indicators: string[];
  recommended_strategy: string | null;
  recommended_communication_style: string | null;
  escalation_likelihood: string;
  match_threshold: number;
  is_active: boolean;
  display_order: number;
  color: string | null;
}

export interface BehavioralGradeConfig {
  id: string;
  grade: string;
  min_score: number;
  max_score: number;
  label: string;
  color: string;
  description: string | null;
  enforcement_recommendation: string | null;
}

export interface BehavioralScoreHistory {
  id: string;
  user_id: string;
  case_id: string | null;
  score_type: string;
  score_value: number;
  window_type: string;
  computed_at: string;
}

export interface BRSComputeResult {
  success: boolean;
  window_type: string;
  results: {
    user_id: string;
    brs_score: number;
    brs_grade: string;
    brs_grade_label: string;
    brs_grade_color: string;
    brs_trend: string;
    cooperation_score: number;
    engagement_score: number;
    compliance_score: number;
    pressure_score: number;
    risk_score: number;
    confidence: number;
    data_quality: string;
    archetype: { key: string; confidence: number } | null;
    signal_breakdown: Record<string, unknown>;
  }[];
  computed_at: string;
}

export interface BehavioralQueryResult<T> {
  queryType: string;
  data: T[];
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export class BehavioralAnalyticsSDK {
  constructor(private client: BaseSDKClient) {}

  /** Compute BRS for a user or all directors in a case */
  async computeBRS(params: { userId?: string; caseId?: string; windowType?: string }): Promise<BRSComputeResult> {
    return this.client.invoke<BRSComputeResult>('behavioral', { body: { action: 'compute', ...params } });
  }

  /** Query behavioral scores */
  async getScores(params: {
    userId?: string; caseId?: string; grade?: string; windowType?: string;
    page?: number; pageSize?: number; orderBy?: string; orderDir?: 'asc' | 'desc';
  }): Promise<BehavioralQueryResult<BehavioralScore>> {
    return this.client.invoke<BehavioralQueryResult<BehavioralScore>>('behavioral', {
      body: { action: 'query', queryType: 'scores', ...params },
    });
  }

  /** Query signal values for a user */
  async getSignals(params: {
    userId?: string; caseId?: string; windowType?: string;
    page?: number; pageSize?: number;
  }): Promise<BehavioralQueryResult<BehavioralSignalValue>> {
    return this.client.invoke<BehavioralQueryResult<BehavioralSignalValue>>('behavioral', {
      body: { action: 'query', queryType: 'signals', ...params },
    });
  }

  /** Get all archetype definitions */
  async getArchetypes(): Promise<BehavioralQueryResult<BehavioralArchetype>> {
    return this.client.invoke<BehavioralQueryResult<BehavioralArchetype>>('behavioral', {
      body: { action: 'query', queryType: 'archetypes' },
    });
  }

  /** Get score history for trend charts */
  async getHistory(params: {
    userId?: string; caseId?: string; scoreType?: string; windowType?: string;
    dateFrom?: string; dateTo?: string; page?: number; pageSize?: number;
  }): Promise<BehavioralQueryResult<BehavioralScoreHistory>> {
    return this.client.invoke<BehavioralQueryResult<BehavioralScoreHistory>>('behavioral', {
      body: { action: 'query', queryType: 'history', ...params },
    });
  }

  /** Get BRS leaderboard */
  async getLeaderboard(params: {
    windowType?: string; page?: number; pageSize?: number; orderDir?: 'asc' | 'desc';
  }): Promise<BehavioralQueryResult<BehavioralScore>> {
    return this.client.invoke<BehavioralQueryResult<BehavioralScore>>('behavioral', {
      body: { action: 'query', queryType: 'leaderboard', ...params },
    });
  }

  /** Get signal definitions (admin) */
  async getSignalDefinitions(): Promise<BehavioralQueryResult<BehavioralSignalDefinition>> {
    return this.client.invoke<BehavioralQueryResult<BehavioralSignalDefinition>>('behavioral', {
      body: { action: 'query', queryType: 'signal_definitions' },
    });
  }

  /** Get grade config (admin) */
  async getGradeConfig(): Promise<BehavioralQueryResult<BehavioralGradeConfig>> {
    return this.client.invoke<BehavioralQueryResult<BehavioralGradeConfig>>('behavioral', {
      body: { action: 'query', queryType: 'grade_config' },
    });
  }

  /** Save signal definition (admin) */
  async saveSignal(signal: Partial<BehavioralSignalDefinition>): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('behavioral', {
      body: { action: 'save_signal', signal },
    });
  }

  /** Save grade config (admin) */
  async saveGrade(grade: Partial<BehavioralGradeConfig>): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('behavioral', {
      body: { action: 'save_grade', grade },
    });
  }

  /** Save archetype (admin) */
  async saveArchetype(archetype: Partial<BehavioralArchetype>): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('behavioral', {
      body: { action: 'save_archetype', archetype },
    });
  }
}

// ============ Intelligence SDK (terminal only) ============

export interface IntelligenceBenchmark {
  id: string;
  metric_key: string;
  period_type: string;
  period_start: string;
  period_end: string;
  value_mean: number | null;
  value_median: number | null;
  value_p25: number | null;
  value_p75: number | null;
  value_p90: number | null;
  value_min: number | null;
  value_max: number | null;
  value_stddev: number | null;
  sample_size: number;
  change_vs_previous_pct: number | null;
  trend_direction: string | null;
  companies_included: number;
  computed_at: string;
}

export interface IntelligencePrediction {
  id: string;
  prediction_type: string;
  entity_type: string;
  entity_id: string;
  predicted_value: number | null;
  predicted_label: string | null;
  predicted_range_low: number | null;
  predicted_range_high: number | null;
  probability: number | null;
  horizon_days: number | null;
  prediction_date: string;
  model_version: string | null;
  model_type: string | null;
  feature_importance: Record<string, number>;
  confidence: number;
  data_points: number;
  computed_at: string;
}

export interface IntelligenceRecommendation {
  id: string;
  entity_type: string;
  entity_id: string;
  recommendation_type: string;
  title: string;
  description: string;
  priority: string;
  confidence: number;
  based_on: Record<string, unknown>;
  expected_impact: Record<string, unknown>;
  suggested_action: string | null;
  status: string;
  acted_on_at: string | null;
  acted_on_by: string | null;
  outcome: string | null;
  expires_at: string | null;
  computed_at: string;
}

export interface IntelligencePeerGroup {
  id: string;
  group_key: string;
  name: string;
  description: string | null;
  matching_dimensions: Record<string, string>;
  benchmark_metrics: string[];
  is_active: boolean;
}

export interface IntelligenceBenchmarkMetric {
  id: string;
  metric_key: string;
  name: string;
  description: string | null;
  category: string;
  unit: string | null;
  direction: string;
  is_active: boolean;
}

export interface IntelligenceModel {
  id: string;
  model_key: string;
  name: string;
  description: string | null;
  prediction_type: string;
  entity_type: string;
  model_type: string;
  accuracy: number | null;
  predictions_made: number;
  predictions_correct: number;
  is_active: boolean;
}

export interface IntelligenceQueryResult<T> {
  queryType: string;
  data: T[];
  pagination?: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface IntelligenceComputeResult {
  success: boolean;
  action: string;
  benchmarksCreated?: number;
  predictionsCreated?: number;
  recommendationsCreated?: number;
  duration_ms: number;
}

export class IntelligenceSDK {
  constructor(private client: BaseSDKClient) {}

  // Compute actions
  async computeBenchmarks(periodType?: string): Promise<IntelligenceComputeResult> {
    return this.client.invoke<IntelligenceComputeResult>('intelligence', {
      body: { action: 'compute_benchmarks', periodType },
    });
  }

  async computePredictions(): Promise<IntelligenceComputeResult> {
    return this.client.invoke<IntelligenceComputeResult>('intelligence', {
      body: { action: 'compute_predictions' },
    });
  }

  async generateRecommendations(): Promise<IntelligenceComputeResult> {
    return this.client.invoke<IntelligenceComputeResult>('intelligence', {
      body: { action: 'generate_recommendations' },
    });
  }

  // Query actions
  async getBenchmarks(params?: { metricKey?: string; periodType?: string; peerGroupId?: string; dateFrom?: string; dateTo?: string; page?: number; pageSize?: number }): Promise<IntelligenceQueryResult<IntelligenceBenchmark>> {
    return this.client.invoke<IntelligenceQueryResult<IntelligenceBenchmark>>('intelligence', {
      body: { action: 'query', queryType: 'benchmarks', ...params },
    });
  }

  async getPredictions(params?: { predictionType?: string; entityType?: string; entityId?: string; page?: number; pageSize?: number }): Promise<IntelligenceQueryResult<IntelligencePrediction>> {
    return this.client.invoke<IntelligenceQueryResult<IntelligencePrediction>>('intelligence', {
      body: { action: 'query', queryType: 'predictions', ...params },
    });
  }

  async getRecommendations(params?: { status?: string; priority?: string; recommendationType?: string; entityType?: string; entityId?: string; page?: number; pageSize?: number }): Promise<IntelligenceQueryResult<IntelligenceRecommendation>> {
    return this.client.invoke<IntelligenceQueryResult<IntelligenceRecommendation>>('intelligence', {
      body: { action: 'query', queryType: 'recommendations', ...params },
    });
  }

  async updateRecommendation(recommendationId: string, newStatus: string, notes?: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('intelligence', {
      body: { action: 'query', queryType: 'update_recommendation', recommendationId, newStatus, notes },
    });
  }

  async getPeerGroups(): Promise<IntelligenceQueryResult<IntelligencePeerGroup>> {
    return this.client.invoke<IntelligenceQueryResult<IntelligencePeerGroup>>('intelligence', {
      body: { action: 'query', queryType: 'peer_groups' },
    });
  }

  async getBenchmarkMetrics(): Promise<IntelligenceQueryResult<IntelligenceBenchmarkMetric>> {
    return this.client.invoke<IntelligenceQueryResult<IntelligenceBenchmarkMetric>>('intelligence', {
      body: { action: 'query', queryType: 'benchmark_metrics' },
    });
  }

  async getModels(): Promise<IntelligenceQueryResult<IntelligenceModel>> {
    return this.client.invoke<IntelligenceQueryResult<IntelligenceModel>>('intelligence', {
      body: { action: 'query', queryType: 'models' },
    });
  }
}

// ============ Dashboard Builder SDK (terminal only) ============

export interface CustomDashboard {
  id: string;
  tenant_id: string;
  created_by: string;
  name: string;
  description: string | null;
  icon: string | null;
  category: string;
  layout_type: string;
  columns: number;
  row_height: number;
  gap: number;
  visibility: string;
  is_default: boolean;
  is_template: boolean;
  is_pinned: boolean;
  auto_refresh: boolean;
  refresh_interval_seconds: number;
  default_filters: Record<string, unknown>;
  view_count: number;
  last_viewed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DashboardWidget {
  id: string;
  dashboard_id: string;
  widget_type: string;
  grid_x: number;
  grid_y: number;
  grid_w: number;
  grid_h: number;
  title: string | null;
  subtitle: string | null;
  show_title: boolean;
  data_source: string;
  data_config: Record<string, unknown>;
  widget_config: Record<string, unknown>;
  conditional_rules: unknown[];
  display_order: number;
  is_visible: boolean;
}

export interface WidgetTypeDefinition {
  id: string;
  type_key: string;
  name: string;
  description: string | null;
  category: string;
  icon: string | null;
  default_w: number;
  default_h: number;
  min_w: number;
  min_h: number;
  max_w: number;
  max_h: number;
  supported_sources: string[];
}

export interface DashboardTemplate {
  id: string;
  name: string;
  description: string | null;
  category: string;
  icon: string | null;
  tags: string[];
  complexity: string;
  use_count: number;
  dashboard_config: Record<string, unknown>;
  widgets_config: unknown[];
}

export class DashboardBuilderSDK {
  constructor(private client: BaseSDKClient) {}

  async listDashboards(): Promise<{ dashboards: CustomDashboard[] }> {
    return this.client.invoke<{ dashboards: CustomDashboard[] }>('dashboard-builder', { body: { action: 'list' } });
  }

  async getDashboard(dashboardId: string): Promise<{ dashboard: CustomDashboard; widgets: DashboardWidget[] }> {
    return this.client.invoke<{ dashboard: CustomDashboard; widgets: DashboardWidget[] }>('dashboard-builder', { body: { action: 'get', dashboardId } });
  }

  async createDashboard(dashboard: Partial<CustomDashboard>): Promise<{ success: boolean; dashboard: CustomDashboard }> {
    return this.client.invoke<{ success: boolean; dashboard: CustomDashboard }>('dashboard-builder', { body: { action: 'create', dashboard } });
  }

  async updateDashboard(dashboardId: string, updates: Partial<CustomDashboard>): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('dashboard-builder', { body: { action: 'update', dashboardId, updates } });
  }

  async deleteDashboard(dashboardId: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('dashboard-builder', { body: { action: 'role_save', dashboardId } });
  }

  async saveWidget(widget: Partial<DashboardWidget>): Promise<{ success: boolean; widget: DashboardWidget }> {
    return this.client.invoke<{ success: boolean; widget: DashboardWidget }>('dashboard-builder', { body: { action: 'save_widget', widget } });
  }

  async deleteWidget(widgetId: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('dashboard-builder', { body: { action: 'delete_widget', widgetId } });
  }

  async batchSaveWidgets(widgets: Partial<DashboardWidget>[]): Promise<{ success: boolean; count: number }> {
    return this.client.invoke<{ success: boolean; count: number }>('dashboard-builder', { body: { action: 'batch_save_widgets', widgets } });
  }

  async getWidgetData(dataSource: string, dataConfig: Record<string, unknown>): Promise<{ data: unknown }> {
    return this.client.invoke<{ data: unknown }>('dashboard-builder', { body: { action: 'get_widget_data', dataSource, dataConfig } });
  }

  async listTemplates(): Promise<{ templates: DashboardTemplate[] }> {
    return this.client.invoke<{ templates: DashboardTemplate[] }>('dashboard-builder', { body: { action: 'list_templates' } });
  }

  async cloneTemplate(templateId: string): Promise<{ success: boolean; dashboardId: string }> {
    return this.client.invoke<{ success: boolean; dashboardId: string }>('dashboard-builder', { body: { action: 'clone_template', templateId } });
  }

  async listWidgetTypes(): Promise<{ widgetTypes: WidgetTypeDefinition[] }> {
    return this.client.invoke<{ widgetTypes: WidgetTypeDefinition[] }>('dashboard-builder', { body: { action: 'list_widget_types' } });
  }

  async shareDashboard(dashboardId: string, shareWith: { userId?: string; role?: string; canEdit?: boolean }): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('dashboard-builder', { body: { action: 'share', dashboardId, shareWith } });
  }

  async favoriteDashboard(dashboardId: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('dashboard-builder', { body: { action: 'favorite', dashboardId } });
  }

  async unfavoriteDashboard(dashboardId: string): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('dashboard-builder', { body: { action: 'unfavorite', dashboardId } });
  }

  async listFavorites(): Promise<{ favorites: string[] }> {
    return this.client.invoke<{ favorites: string[] }>('dashboard-builder', { body: { action: 'list_favorites' } });
  }
}

// ============ Data Lineage SDK (terminal only) ============

export interface DataSource {
  id: string;
  source_key: string;
  name: string;
  description: string | null;
  source_type: string;
  source_portal: string | null;
  source_system: string | null;
  source_category: string | null;
  owner_team: string | null;
  ingestion_method: string | null;
  ingestion_frequency: string | null;
  edge_function_name: string | null;
  destination_tables: string[] | null;
  expected_freshness_minutes: number | null;
  status: string;
  health_status: string;
  is_active: boolean;
}

export interface LineageDefinition {
  id: string;
  source_table: string | null;
  source_columns: string[] | null;
  destination_table: string;
  destination_columns: string[] | null;
  transformation_type: string;
  transformation_description: string | null;
  edge_function_name: string | null;
  trigger_type: string | null;
  freshness_sla_minutes: number | null;
}

export interface LineageRun {
  id: string;
  edge_function_name: string | null;
  run_type: string;
  status: string;
  rows_read: number;
  rows_created: number;
  rows_updated: number;
  source_table: string | null;
  destination_table: string | null;
  source_portal: string | null;
  started_at: string;
  completed_at: string | null;
  duration_ms: number | null;
  error_message: string | null;
}

export interface IsolationPolicy {
  id: string;
  source_portal: string;
  visibility_portals: string[];
  isolation_level: string;
  description: string | null;
}

export interface QualityScore {
  id: string;
  table_name: string;
  metric_date: string;
  total_rows: number;
  null_rate_pct: number;
  duplicate_rate_pct: number;
  freshness_lag_minutes: number;
  is_fresh: boolean;
  quality_score: number;
  quality_grade: string;
  issues: unknown[];
}

export interface LineageQueryResult<T> {
  queryType: string;
  data?: T[];
  upstream?: LineageDefinition[];
  downstream?: LineageDefinition[];
  upstream_edges?: LineageDefinition[];
  downstream_edges?: LineageDefinition[];
  tables_visited?: string[];
  tables?: QualityScore[];
  summary?: { total_tables: number; stale_tables: number; avg_quality_score: number };
  pagination?: { page: number; pageSize: number; total: number };
}

export class DataLineageSDK {
  constructor(private client: BaseSDKClient) {}

  async getSources(params?: { sourceType?: string; sourcePortal?: string; status?: string }): Promise<LineageQueryResult<DataSource>> {
    return this.client.invoke<LineageQueryResult<DataSource>>('data-lineage', { body: { action: 'query', queryType: 'sources', ...params } });
  }

  async getLineageGraph(): Promise<LineageQueryResult<LineageDefinition>> {
    return this.client.invoke<LineageQueryResult<LineageDefinition>>('data-lineage', { body: { action: 'query', queryType: 'lineage_graph' } });
  }

  async getLineageForTable(tableName: string): Promise<LineageQueryResult<LineageDefinition>> {
    return this.client.invoke<LineageQueryResult<LineageDefinition>>('data-lineage', { body: { action: 'query', queryType: 'lineage_for_table', tableName } });
  }

  async getUpstream(tableName: string): Promise<LineageQueryResult<LineageDefinition>> {
    return this.client.invoke<LineageQueryResult<LineageDefinition>>('data-lineage', { body: { action: 'query', queryType: 'lineage_upstream', tableName } });
  }

  async getDownstream(tableName: string): Promise<LineageQueryResult<LineageDefinition>> {
    return this.client.invoke<LineageQueryResult<LineageDefinition>>('data-lineage', { body: { action: 'query', queryType: 'lineage_downstream', tableName } });
  }

  async getIsolationPolicies(): Promise<LineageQueryResult<IsolationPolicy>> {
    return this.client.invoke<LineageQueryResult<IsolationPolicy>>('data-lineage', { body: { action: 'query', queryType: 'isolation_policies' } });
  }

  async getQualityScores(tableName?: string): Promise<LineageQueryResult<QualityScore>> {
    return this.client.invoke<LineageQueryResult<QualityScore>>('data-lineage', { body: { action: 'query', queryType: 'quality_scores', tableName } });
  }

  async getQualityReport(): Promise<LineageQueryResult<QualityScore>> {
    return this.client.invoke<LineageQueryResult<QualityScore>>('data-lineage', { body: { action: 'query', queryType: 'quality_report' } });
  }

  async getRunHistory(params?: { status?: string; edgeFunctionName?: string }): Promise<LineageQueryResult<LineageRun>> {
    return this.client.invoke<LineageQueryResult<LineageRun>>('data-lineage', { body: { action: 'query', queryType: 'run_history', ...params } });
  }

  async saveSource(source: Partial<DataSource>): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('data-lineage', { body: { action: 'save_source', source } });
  }

  async saveLineage(lineage: Partial<LineageDefinition>): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('data-lineage', { body: { action: 'save_lineage', lineage } });
  }

  async savePolicy(policy: Partial<IsolationPolicy>): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('data-lineage', { body: { action: 'save_policy', policy } });
  }
}

// ============ Data Catalog SDK (terminal only) ============

export interface CatalogTable {
  id: string; table_name: string; description: string | null; business_purpose: string | null;
  category: string; portal_scope: string[] | null; data_domain: string | null;
  owner_team: string | null; is_pii: boolean; rls_enabled: boolean; tags: string[];
  quality_score: number | null; quality_grade: string | null;
}

export interface CatalogColumn {
  id: string; catalog_table_id: string; column_name: string; data_type: string;
  is_nullable: boolean; is_primary_key: boolean; description: string | null;
  business_meaning: string | null; is_pii: boolean; is_encrypted: boolean; source_system: string | null;
}

export interface CatalogGlossaryTerm {
  id: string; term: string; definition: string; domain: string;
  related_tables: string[] | null; synonyms: string[] | null;
}

export interface IntegrationRegistryEntry {
  id: string; integration_key: string; name: string; description: string | null;
  integration_type: string; category: string | null; api_base_url: string | null;
  auth_type: string | null; rate_limit_per_minute: number | null;
  pricing_model: string | null; status: string; health_status: string | null;
  available_for_portals: string[] | null; is_active: boolean;
}

export interface CatalogSearchResults {
  tables: { id: string; table_name: string; description: string | null; category: string }[];
  columns: { id: string; column_name: string; description: string | null; business_meaning: string | null }[];
  glossary: { id: string; term: string; definition: string; domain: string }[];
}

export class DataCatalogSDK {
  constructor(private client: BaseSDKClient) {}

  async listTables(params?: { category?: string; domain?: string; search?: string; tag?: string; page?: number }): Promise<{ data: CatalogTable[]; pagination?: { total: number } }> {
    return this.client.invoke('catalog', { body: { action: 'query', queryType: 'list_tables', ...params } });
  }

  async getTable(tableName: string): Promise<{ table: CatalogTable; columns: CatalogColumn[]; relationships: { outgoing: unknown[]; incoming: unknown[] }; lineage: { upstream: unknown[]; downstream: unknown[] } }> {
    return this.client.invoke('catalog', { body: { action: 'query', queryType: 'get_table', tableName } });
  }

  async search(searchTerm: string): Promise<{ results: CatalogSearchResults }> {
    return this.client.invoke('catalog', { body: { action: 'query', queryType: 'search', search: searchTerm } });
  }

  async getGlossary(params?: { domain?: string; search?: string }): Promise<{ data: CatalogGlossaryTerm[] }> {
    return this.client.invoke('catalog', { body: { action: 'query', queryType: 'glossary', ...params } });
  }

  async getIntegrations(params?: { integrationType?: string; category?: string; status?: string }): Promise<{ data: IntegrationRegistryEntry[]; summary: { total: number; active: number; configured: number; planned: number } }> {
    return this.client.invoke('catalog', { body: { action: 'query', queryType: 'integrations', ...params } });
  }

  async getFreshnessReport(): Promise<{ tables: CatalogTable[] }> {
    return this.client.invoke('catalog', { body: { action: 'query', queryType: 'freshness_report' } });
  }

  async saveTable(table: Partial<CatalogTable>): Promise<{ success: boolean }> {
    return this.client.invoke('catalog', { body: { action: 'save_table', table } });
  }

  async saveColumn(column: Partial<CatalogColumn>): Promise<{ success: boolean }> {
    return this.client.invoke('catalog', { body: { action: 'save_column', column } });
  }

  async saveGlossaryTerm(term: Partial<CatalogGlossaryTerm>): Promise<{ success: boolean }> {
    return this.client.invoke('catalog', { body: { action: 'save_glossary', term } });
  }

  async saveIntegration(integration: Partial<IntegrationRegistryEntry>): Promise<{ success: boolean }> {
    return this.client.invoke('catalog', { body: { action: 'save_integration', integration } });
  }

  async autoDiscover(): Promise<{ db_tables: number; cataloged_tables: number; missing_from_catalog: string[]; coverage_pct: number }> {
    return this.client.invoke('catalog', { body: { action: 'auto_discover' } });
  }
}

// ============ Enrichment SDK (terminal only) ============

export interface EnrichmentProvider {
  id: string; provider_key: string; name: string; description: string | null;
  api_base_url: string; auth_type: string; supported_enrichment_types: string[];
  rate_limit_per_minute: number | null; default_cache_ttl_hours: number;
  pricing_model: string; cost_per_call_pence: number; coverage_regions: string[] | null;
  data_quality_rating: string | null; priority: number; is_active: boolean;
}

export interface EnrichmentResult {
  success: boolean; source: string; provider: string; enrichment_type: string; entity_id: string;
  data: Record<string, unknown>; raw_data?: Record<string, unknown>;
  fetched_at: string; expires_at?: string; response_time_ms?: number; cost_pence?: number;
  warning?: string;
}

export interface EnrichmentUsageStats {
  period: string; totalCalls: number; cacheHits: number; cacheHitRate: number;
  errors: number; errorRate: number; totalCostPence: number; totalCostGBP: string;
  byProvider: Record<string, number>;
}

export class EnrichmentSDK {
  constructor(private client: BaseSDKClient) {}

  async fetch(params: { providerKey: string; enrichmentType: string; entityId: string; entityType?: string; forceRefresh?: boolean }): Promise<EnrichmentResult> {
    return this.client.invoke<EnrichmentResult>('enrichment-fetch', { body: { action: 'fetch', ...params } });
  }

  async listProviders(): Promise<{ providers: EnrichmentProvider[] }> {
    return this.client.invoke<{ providers: EnrichmentProvider[] }>('enrichment-fetch', { body: { action: 'list_providers' } });
  }

  async getUsageStats(providerKey?: string): Promise<EnrichmentUsageStats> {
    return this.client.invoke<EnrichmentUsageStats>('enrichment-fetch', { body: { action: 'get_usage_stats', providerKey } });
  }

  async saveProvider(provider: Partial<EnrichmentProvider>): Promise<{ success: boolean }> {
    return this.client.invoke<{ success: boolean }>('enrichment-fetch', { body: { action: 'save_provider', provider } });
  }
}

// ============ Company Integration Admin SDK (terminal only) ============

export interface CompanyIntegrationProvider {
  id: string; provider_key: string; name: string; description: string | null;
  category: string; auth_type: string; supported_data_types: unknown[];
  default_sync_frequency_minutes: number; is_active: boolean;
}

export interface CompanyIntegrationConnection {
  id: string; company_id: string; provider_key: string; connection_name: string | null;
  status: string; last_sync_at: string | null; next_sync_at: string | null;
  last_error: string | null; sync_frequency_minutes: number; connected_at: string;
}

export interface CompanyIntegrationDataRow {
  id: string; company_id: string; provider_key: string; data_type: string;
  data_period_start: string; data_period_end: string; data_granularity: string;
  metrics: Record<string, unknown>; dimensions: Record<string, unknown>;
  source_portal: string; source_system: string; fetched_at: string;
}

export class CompanyIntegrationAdminSDK {
  constructor(private client: BaseSDKClient) {}

  async listProviders(category?: string): Promise<{ providers: CompanyIntegrationProvider[] }> {
    return this.client.invoke('company-integration', { body: { action: 'list_providers', category } });
  }

  async getConnections(companyId: string): Promise<{ connections: CompanyIntegrationConnection[] }> {
    return this.client.invoke('company-integration', { body: { action: 'get_connections', companyId } });
  }

  async getData(params: { companyId: string; providerKey?: string; dataType?: string; dateFrom?: string; dateTo?: string; page?: number }): Promise<{ data: CompanyIntegrationDataRow[]; pagination: { total: number } }> {
    return this.client.invoke('company-integration', { body: { action: 'get_data', ...params } });
  }

  async getPortfolioOverview(): Promise<{ total_connections: number; by_provider: Record<string, number>; by_status: Record<string, number>; companies_with_integrations: number }> {
    return this.client.invoke('company-integration', { body: { action: 'portfolio_overview' } });
  }
}

// ============ OpenAPI SDK (terminal only) ============

export interface OpenAPISpec {
  id: string; function_name: string; function_group: string; summary: string;
  description: string | null; tags: string[]; deprecated: boolean; version: string;
  last_updated_at: string;
}

export class OpenAPISDK {
  constructor(private client: BaseSDKClient) {}

  async listSpecs(): Promise<{ specs: OpenAPISpec[]; total: number }> {
    return this.client.invoke('openapi-spec', { body: { action: 'list_specs' } });
  }

  async saveSpec(spec: Record<string, unknown>): Promise<{ success: boolean }> {
    return this.client.invoke('openapi-spec', { body: { action: 'save_spec', spec } });
  }

  async getCoverage(): Promise<{ total_functions: number; documented: number; undocumented: number; coverage_pct: number; documented_functions: string[] }> {
    return this.client.invoke('openapi-spec', { body: { action: 'get_coverage' } });
  }
}

// ============ CP Delivery Rules SDK (terminal only) ============

export interface DeliveryRule {
  id: string; playbook_id: string | null; recurring: boolean; cron_expression: string | null;
  timezone: string; delivery_window_start: string | null; delivery_window_end: string | null;
  delivery_channel: string; is_active: boolean;
}

export interface AnnexDeliveryConfig {
  id: string; annex_id: string; cp_case_id: string; required_formats: string[] | null;
  submission_schedule: string | null; submission_timezone: string; grace_period_hours: number;
  late_penalty_action: string; instructions: Record<string, string>; is_mandatory: boolean;
}

export interface ScheduleOverride {
  id: string; cp_case_id: string; schedule_type: string; reference_id: string | null;
  override_cron: string | null; override_deadline_at: string | null; reason: string;
  expires_at: string | null; is_active: boolean;
}

export interface AllowedFileType {
  id: string; extension: string; mime_type: string; display_name: string;
  category: string; max_file_size_mb: number; allowed_portals: string[]; is_active: boolean;
}

export class CPDeliveryRulesSDK {
  constructor(private client: BaseSDKClient) {}

  async listRules(playbookId?: string): Promise<{ rules: DeliveryRule[] }> {
    return this.client.invoke('cp', { body: { action: 'list_rules', playbookId } });
  }
  async saveRule(rule: Partial<DeliveryRule>): Promise<{ success: boolean }> {
    return this.client.invoke('cp', { body: { action: 'save_rule', rule } });
  }
  async listAnnexConfigs(caseId?: string): Promise<{ configs: AnnexDeliveryConfig[] }> {
    return this.client.invoke('cp', { body: { action: 'list_annex_configs', caseId } });
  }
  async saveAnnexConfig(config: Partial<AnnexDeliveryConfig>): Promise<{ success: boolean }> {
    return this.client.invoke('cp', { body: { action: 'save_annex_config', config } });
  }
  async listOverrides(caseId: string): Promise<{ overrides: ScheduleOverride[] }> {
    return this.client.invoke('cp', { body: { action: 'list_overrides', caseId } });
  }
  async saveOverride(override: Partial<ScheduleOverride>): Promise<{ success: boolean }> {
    return this.client.invoke('cp', { body: { action: 'save_override', override } });
  }
  async listCalendar(jurisdiction?: string, year?: number): Promise<{ holidays: unknown[] }> {
    return this.client.invoke('cp', { body: { action: 'list_calendar', jurisdiction, year } });
  }
  async saveCalendarEntry(entry: Record<string, unknown>): Promise<{ success: boolean }> {
    return this.client.invoke('cp', { body: { action: 'save_calendar_entry', entry } });
  }
  async listFileTypes(category?: string, portal?: string): Promise<{ fileTypes: AllowedFileType[] }> {
    return this.client.invoke('cp', { body: { action: 'list_file_types', category, portal } });
  }
  async saveFileType(fileType: Partial<AllowedFileType>): Promise<{ success: boolean }> {
    return this.client.invoke('cp', { body: { action: 'save_file_type', fileType } });
  }
}

// ============ CP Correction Admin SDK (terminal only) ============

export interface CPCorrectionRequest {
  id: string; cp_case_id: string; annex_id: string | null; request_type: string;
  reason: string; specific_fields: { field: string; issue: string }[]; deadline_at: string | null;
  status: string; created_by: string; created_at: string;
}

export class CPCorrectionAdminSDK {
  constructor(private client: BaseSDKClient) {}

  async create(params: { caseId: string; annexId?: string; requestType: string; reason: string; specificFields?: { field: string; issue: string }[]; instructions?: string; deadlineAt?: string; linkedAnomalyId?: string }): Promise<{ success: boolean; correctionRequest: CPCorrectionRequest }> {
    return this.client.invoke('cp', { body: { action: 'create', ...params } });
  }
  async list(params?: { caseId?: string; status?: string; page?: number }): Promise<{ requests: CPCorrectionRequest[]; total: number }> {
    return this.client.invoke('cp', { body: { action: 'list', ...params } });
  }
  async resolve(correctionRequestId: string): Promise<{ success: boolean }> {
    return this.client.invoke('cp', { body: { action: 'resolve', correctionRequestId } });
  }
  async getResponses(correctionRequestId: string): Promise<{ responses: unknown[] }> {
    return this.client.invoke('cp', { body: { action: 'get_responses', correctionRequestId } });
  }
}

// ============ AI Observability Extensions (terminal only) ============

export interface AIInsights {
  top_patterns: AIErrorPattern[];
  active_alerts: AIAnomalyAlert[];
  recent_runs: AIAnalysisRun[];
  performance_bottlenecks: AIPerformanceInsight[];
  security_findings: AISecurityFinding[];
  unresolved_patterns: number;
  active_alerts_count: number;
  security_findings_count: number;
}

export interface AIErrorPattern {
  id: string; pattern_fingerprint: string; pattern_description: string | null;
  error_type: string | null; source_function: string | null;
  occurrence_count: number; occurrence_trend: { date: string; count: number }[];
  portals_affected: string[]; ai_root_cause: string | null; ai_fix_suggestion: string | null;
  ai_severity: string | null; is_resolved: boolean; regression_detected: boolean;
  first_seen_at: string; last_seen_at: string;
}

export interface AIAnomalyAlert {
  id: string; alert_type: string; title: string; description: string;
  severity: string; ai_analysis: string | null; ai_recommendation: string | null;
  confidence_score: number; is_acknowledged: boolean; is_resolved: boolean;
  time_to_acknowledge_ms: number | null; time_to_resolve_ms: number | null;
  detected_at: string;
}

export interface AIAnalysisRun {
  id: string; run_type: string; status: string;
  errors_analyzed: number; anomalies_detected: number; patterns_found: number;
  kimi_calls_made: number; tokens_used: number; cost_estimate_pence: number;
  duration_ms: number | null; started_at: string;
}

export interface AIPerformanceInsight {
  id: string; function_name: string; avg_duration_ms: number; p95_duration_ms: number;
  error_rate_pct: number; throughput_rpm: number; trend: string | null;
  bottleneck_analysis: Record<string, unknown>; optimization_suggestion: string | null;
  is_bottleneck: boolean; severity: string | null;
}

export interface AISecurityFinding {
  id: string; finding_type: string; severity: string; title: string; description: string;
  affected_users: string[]; affected_ips: string[];
  ai_recommendation: string | null; confidence_score: number;
  is_false_positive: boolean; is_resolved: boolean; detected_at: string;
}

export interface AIDebugResponse {
  session_id: string;
  response: { root_cause?: string; fix_steps?: string[]; related_code_paths?: string[]; confidence?: number; follow_up_questions?: string[] };
  tokens_used: number; duration_ms: number;
}

// Extend ObservabilitySDK with AI methods (added to existing class via separate class for clarity)
export class AIObservabilitySDK {
  constructor(private client: BaseSDKClient) {}

  async getInsights(): Promise<AIInsights> {
    return this.client.invoke('observability', { body: { action: 'insights' } });
  }
  async listPatterns(params?: { severity?: string; resolved?: boolean; regression?: boolean; page?: number }): Promise<{ patterns: AIErrorPattern[]; total: number }> {
    return this.client.invoke('observability', { body: { action: 'patterns', ...params } });
  }
  async listAlerts(params?: { alertType?: string; severity?: string; resolved?: boolean; page?: number }): Promise<{ alerts: AIAnomalyAlert[]; total: number }> {
    return this.client.invoke('observability', { body: { action: 'alerts', ...params } });
  }
  async getPerformanceInsights(params?: { functionName?: string; bottleneckOnly?: boolean; page?: number }): Promise<{ insights: AIPerformanceInsight[]; total: number }> {
    return this.client.invoke('observability', { body: { action: 'performance', ...params } });
  }
  async getSecurityFindings(params?: { findingType?: string; severity?: string; resolved?: boolean; page?: number }): Promise<{ findings: AISecurityFinding[]; total: number }> {
    return this.client.invoke('observability', { body: { action: 'security', ...params } });
  }
  async getErrorAnalysis(errorLogId: string): Promise<{ analysis: Record<string, unknown> | null }> {
    return this.client.invoke('observability', { body: { action: 'error_analysis', errorLogId } });
  }
  async askDebugAssistant(query: string, errorLogId?: string): Promise<AIDebugResponse> {
    return this.client.invoke('observability', { body: { action: 'debug', query, errorLogId } });
  }
  async getDebugSessions(limit?: number): Promise<{ sessions: unknown[] }> {
    return this.client.invoke('observability', { body: { action: 'debug_sessions', pageSize: limit } });
  }
  async getRuns(runType?: string): Promise<{ runs: AIAnalysisRun[]; total: number }> {
    return this.client.invoke('observability', { body: { action: 'runs', runType } });
  }
  async resolvePattern(patternId: string): Promise<{ success: boolean }> {
    return this.client.invoke('observability', { body: { action: 'resolve_pattern', patternId } });
  }
  async acknowledgeAlert(alertId: string): Promise<{ success: boolean }> {
    return this.client.invoke('observability', { body: { action: 'acknowledge_alert', alertId } });
  }
  async resolveAlert(alertId: string, notes?: string): Promise<{ success: boolean }> {
    return this.client.invoke('observability', { body: { action: 'resolve_alert', alertId, notes } });
  }
  async markFalsePositive(params: { alertId?: string; findingId?: string }): Promise<{ success: boolean }> {
    return this.client.invoke('observability', { body: { action: 'mark_false_positive', ...params } });
  }
  async rateDebugSession(sessionId: string, rating: number, feedback?: string): Promise<{ success: boolean }> {
    return this.client.invoke('observability', { body: { action: 'rate_debug', sessionId, rating, feedback } });
  }
}

// ============ Client Error SDK (ALL portals) ============

export class ClientErrorSDK {
  private buffer: { errorType: string; errorMessage: string; errorStack?: string; page?: string; component?: string; portal: string; timestamp: string }[] = [];
  private flushTimer: ReturnType<typeof setInterval> | null = null;
  private destroyed = false;

  constructor(private client: BaseSDKClient, private portal: string) {
    if (typeof window !== 'undefined') {
      window.addEventListener('error', (e) => this.captureError(e));
      window.addEventListener('unhandledrejection', (e) => this.captureRejection(e));
      this.flushTimer = setInterval(() => this.flush(), 10000);
      window.addEventListener('beforeunload', () => this.flush());
    }
  }

  captureError(event: ErrorEvent): void {
    if (this.destroyed) return;
    this.enqueue({
      errorType: 'uncaught_error',
      errorMessage: event.message || 'Unknown error',
      errorStack: event.error?.stack,
      page: typeof window !== 'undefined' ? window.location.pathname : undefined,
      portal: this.portal,
      timestamp: new Date().toISOString(),
    });
  }

  captureRejection(event: PromiseRejectionEvent): void {
    if (this.destroyed) return;
    const reason = event.reason;
    this.enqueue({
      errorType: 'unhandled_rejection',
      errorMessage: reason?.message || String(reason) || 'Unhandled promise rejection',
      errorStack: reason?.stack,
      page: typeof window !== 'undefined' ? window.location.pathname : undefined,
      portal: this.portal,
      timestamp: new Date().toISOString(),
    });
  }

  captureManual(errorType: string, message: string, stack?: string, component?: string): void {
    if (this.destroyed) return;
    this.enqueue({
      errorType, errorMessage: message, errorStack: stack, component,
      page: typeof window !== 'undefined' ? window.location.pathname : undefined,
      portal: this.portal, timestamp: new Date().toISOString(),
    });
  }

  private enqueue(error: typeof this.buffer[0]): void {
    this.buffer.push(error);
    if (this.buffer.length >= 20) this.flush();
  }

  private async flush(): Promise<void> {
    if (this.buffer.length === 0) return;
    const batch = this.buffer.splice(0, 20);
    try {
      await this.client.invoke('observability', { body: { action: 'client_errors', errors: batch } });
    } catch { /* best-effort: never block UI */ }
  }

  destroy(): void {
    this.destroyed = true;
    this.flush();
    if (this.flushTimer) clearInterval(this.flushTimer);
  }
}

// ============ Kernel AI SDK (Terminal) ============

export interface AIModelConfig {
  model_key: string;
  provider: string;
  display_name: string;
  provider_format: 'openai_compatible' | 'anthropic';
  max_tokens: number;
  max_input_tokens: number;
  supports_json_mode: boolean;
  supports_vision: boolean;
  cost_per_1k_input_pence: number;
  cost_per_1k_output_pence: number;
  is_active: boolean;
  is_default: boolean;
  priority: number;
  api_key_configured: boolean;
}

export interface AIProviderRouting {
  id: string;
  tenant_id: string;
  action: string;
  primary_model_key: string;
  fallback_model_key: string | null;
  is_active: boolean;
}

export interface AIUsageStats {
  total_calls: number;
  total_tokens: number;
  total_cost_pence: number;
  by_action: Record<string, number>;
  by_model: Record<string, number>;
  by_provider: Record<string, { calls: number; tokens: number; cost_pence: number }>;
  errors: number;
  fallbacks: number;
}

export class KernelAISDK {
  constructor(private client: BaseSDKClient) {}

  async listModels(includeInactive = true): Promise<{ models: AIModelConfig[] }> {
    return this.client.invoke('kernel-ai-call', { body: { action: 'list_models', includeInactive } });
  }

  async getRouting(tenantId?: string): Promise<{ routing: AIProviderRouting[] }> {
    return this.client.invoke('kernel-ai-call', {
      body: { action: 'configure_routing', subAction: 'get', routingTenantId: tenantId },
    });
  }

  async setRouting(params: {
    routingAction: string;
    primaryModelKey: string;
    fallbackModelKey?: string;
    tenantId?: string;
  }): Promise<{ success: boolean }> {
    return this.client.invoke('kernel-ai-call', {
      body: { action: 'configure_routing', subAction: 'set', ...params },
    });
  }

  async resetRouting(routingAction: string, tenantId?: string): Promise<{ success: boolean; message: string }> {
    return this.client.invoke('kernel-ai-call', {
      body: { action: 'configure_routing', subAction: 'reset', routingAction, routingTenantId: tenantId },
    });
  }

  async getUsageStats(hours = 24): Promise<{ stats: AIUsageStats; budget: Record<string, unknown> | null }> {
    return this.client.invoke('kernel-ai-call', { body: { action: 'usage_stats', hours } });
  }

  // ─── Template Attachment Management ─────────────────────────────────────

  async uploadTemplateAttachment(params: {
    templateKey: string; fileName: string; fileContent: string;
    injectionRole?: 'system_context' | 'user_context' | 'reference' | 'few_shot' | 'knowledge_base';
    position?: number; uploadedBy: string;
  }): Promise<{ attachment_id: string; template_key: string; file_name: string }> {
    return this.client.invoke('kernel-ai-call', {
      body: { action: 'upload_template_attachment', ...params },
    });
  }

  async listTemplateAttachments(templateKey: string): Promise<{
    attachments: Array<{
      id: string; file_name: string; mime_type: string; file_size_bytes: number;
      injection_role: string; position: number; is_active: boolean; uploaded_by: string;
    }>; count: number;
  }> {
    return this.client.invoke('kernel-ai-call', {
      body: { action: 'list_template_attachments', templateKey },
    });
  }

  async deleteTemplateAttachment(attachmentId: string): Promise<{ success: boolean }> {
    return this.client.invoke('kernel-ai-call', {
      body: { action: 'delete_template_attachment', attachmentId },
    });
  }
}

// ============ Kernel Gateway SDK (Terminal) ============

export interface GatewayServiceHealth {
  slug: string;
  status: 'healthy' | 'degraded' | 'unreachable';
  circuit: 'CLOSED' | 'OPEN' | 'HALF_OPEN' | 'UNKNOWN';
  failures: number;
  latency_ms: number;
  last_error: string | null;
}

export interface GatewayHealthResult {
  gateway: string;
  overall: 'healthy' | 'degraded' | 'partial';
  services: Record<string, GatewayServiceHealth>;
  service_count: number;
  checked_count: number;
  checked_at: string;
}

export interface CircuitBreakerInfo {
  state: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
  failures: number;
  openedAt: string | null;
  lastError: string | null;
  halfOpenSuccesses: number;
}

export interface BatchCallResult {
  id: string;
  service: string;
  action: string;
  success: boolean;
  result?: unknown;
  error?: string;
  duration_ms: number;
}

export class KernelGatewaySDK {
  constructor(private client: BaseSDKClient) {}

  async health(): Promise<GatewayHealthResult> {
    return this.client.invoke('kernel-gateway', { body: { action: 'health' } });
  }

  async getCircuits(service?: string): Promise<{ circuits?: Record<string, CircuitBreakerInfo>; state?: string; failures?: number }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'circuit_status', subAction: 'get', service },
    });
  }

  async resetCircuit(service: string): Promise<{ success: boolean; message: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'circuit_status', subAction: 'reset', service },
    });
  }

  async route(service: string, action: string, payload?: Record<string, unknown>): Promise<unknown> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service, routeAction: action, payload },
    });
  }

  async batch(
    calls: Array<{ service: string; action: string; payload?: Record<string, unknown>; id?: string }>,
    mode: 'parallel' | 'sequential' = 'parallel',
  ): Promise<{ mode: string; total: number; succeeded: number; failed: number; results: BatchCallResult[] }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'batch', calls, mode },
    });
  }

  async listServices(): Promise<{ services: Array<{ alias: string; slug: string }>; total: number }> {
    return this.client.invoke('kernel-gateway', { body: { action: 'list_services' } });
  }
}

// ============ Kernel Deadline Enforcement SDK (Terminal) ============

export interface OverdueDeadline {
  id: string;
  tenant_id: string;
  cp_case_id: string | null;
  deadline_type: string;
  deadline_at: string;
  on_expiry_action: string;
  on_expiry_severity: string;
  enforcement_status: string;
  jurisdiction: string;
  effective_deadline: string;
  hours_overdue: number;
  is_overdue: boolean;
}

export interface UpcomingDeadline {
  id: string;
  cp_case_id: string | null;
  deadline_type: string;
  deadline_at: string;
  on_expiry_action: string;
  on_expiry_severity: string;
  jurisdiction: string;
  effective_deadline: string;
  hours_remaining: number;
  is_urgent: boolean;
}

export interface EnforcementResult {
  actionId: string;
  status: 'pending' | 'executed' | 'rejected';
  requiresApproval: boolean;
}

export class DeadlineEnforcementSDK {
  constructor(private client: BaseSDKClient) {}

  async processBatch(options?: { tenantId?: string; dryRun?: boolean }): Promise<{
    batch_processed: number; queued_for_approval: number; auto_executed: number; errors: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'deadline_enforcement', serviceAction: 'process_batch', payload: options ?? {} },
    });
  }

  async checkOverdue(filters?: { caseId?: string; deadlineType?: string; severity?: string; limit?: number }): Promise<{
    overdue: OverdueDeadline[]; count: number; checked_at: string;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'deadline_enforcement', serviceAction: 'check_overdue', payload: filters ?? {} },
    });
  }

  async listUpcoming(options?: { hours?: number; caseId?: string; limit?: number }): Promise<{
    upcoming: UpcomingDeadline[]; count: number; window_hours: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'deadline_enforcement', serviceAction: 'list_upcoming', payload: options ?? {} },
    });
  }

  async enforceOne(deadlineConfigId: string): Promise<EnforcementResult> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'deadline_enforcement', serviceAction: 'enforce_one', payload: { deadlineConfigId } },
    });
  }

  async approveAction(enforcementActionId: string, approvedBy?: string): Promise<{ actionId: string; status: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'deadline_enforcement', serviceAction: 'approve_action', payload: { enforcementActionId, approvedBy } },
    });
  }

  async rejectAction(enforcementActionId: string, reason: string, rejectedBy?: string): Promise<{ success: boolean }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'deadline_enforcement', serviceAction: 'reject_action', payload: { enforcementActionId, reason, rejectedBy } },
    });
  }
}

// ============ Kernel Deemed Admission SDK (Terminal) ============

export interface DeemedAdmissionEvent {
  id: string;
  entity_type: 'annex' | 'notice' | 'signing';
  entity_id: string;
  activated: boolean;
  activated_at: string | null;
  activated_by: string | null;
  deactivated_at: string | null;
  reason: string;
  jurisdiction: string;
  template_key: string | null;
  approval_gate_id: string | null;
}

export class DeemedAdmissionSDK {
  constructor(private client: BaseSDKClient) {}

  async activate(params: {
    caseId: string; entityType: 'annex' | 'notice' | 'signing'; entityId: string;
    reason: string; triggeredBy: string; jurisdiction?: string;
    templateKey?: string; approvalGateId?: string; deadlineId?: string;
  }): Promise<{ eventId: string; activated: boolean; activatedAt: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'deemed_admission', serviceAction: 'activate', payload: params },
    });
  }

  async deactivate(params: {
    caseId: string; entityType: string; entityId: string;
    reason: string; reversedBy?: string;
  }): Promise<{ success: boolean; event_id: string; deactivated_at: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'deemed_admission', serviceAction: 'deactivate', payload: params },
    });
  }

  async getStatus(caseId: string, entityId: string): Promise<{
    activated: boolean; activated_at: string | null; reason: string | null;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'deemed_admission', serviceAction: 'get_status', payload: { caseId, entityId } },
    });
  }

  async listByCase(caseId: string, includeDeactivated = false): Promise<{
    cp_case_id: string; total: number; active_count: number; events: DeemedAdmissionEvent[];
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'deemed_admission', serviceAction: 'list_by_case', payload: { caseId, includeDeactivated } },
    });
  }

  async calculateImpact(caseId: string): Promise<{
    cp_case_id: string; active_count: number; impact_summary: unknown[]; recalculated_at: string;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'deemed_admission', serviceAction: 'calculate_impact', payload: { caseId } },
    });
  }
}

// ============ Kernel Legal Notice Generator SDK (Terminal) ============

export interface LegalNotice {
  id: string;
  notice_ref: string;
  notice_type: string;
  subject: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'draft' | 'queued' | 'sent' | 'responded' | 'deemed_admitted' | 'resolved';
  wave: number;
  response_deadline: string | null;
  response_received: boolean;
  deemed_admitted: boolean;
  created_at: string;
}

export class LegalNoticeSDK {
  constructor(private client: BaseSDKClient) {}

  async generate(params: {
    caseId: string; noticeType?: string; templateKey: string;
    variables?: Record<string, unknown>; severity?: string;
    responseDeadlineHours?: number; wave?: number;
    anomalyId?: string; relatedDeadlineId?: string;
    apaConsequence?: string; addendumClause?: string; createdBy: string;
  }): Promise<{ noticeId: string; noticeRef: string; status: string; approvalGateId: string | null; subject: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'legal_notice', serviceAction: 'generate', payload: params },
    });
  }

  async preview(params: {
    templateKey: string; caseId?: string;
    variables?: Record<string, unknown>; jurisdiction?: string; language?: string;
  }): Promise<{ subject: string; html_body: string; text_body: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'legal_notice', serviceAction: 'preview', payload: params },
    });
  }

  async send(noticeId: string, approvalGateId: string, sentBy?: string): Promise<{
    noticeId: string; noticeRef: string; status: string; dispatchedChannels: string[];
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'legal_notice', serviceAction: 'send', payload: { noticeId, approvalGateId, sentBy } },
    });
  }

  async list(caseId: string, filters?: { status?: string; noticeType?: string; limit?: number }): Promise<{
    cp_case_id: string; notices: LegalNotice[]; count: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'legal_notice', serviceAction: 'list', payload: { caseId, ...filters } },
    });
  }

  async get(noticeId: string): Promise<{ notice: LegalNotice & { body: string } }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'legal_notice', serviceAction: 'get', payload: { noticeId } },
    });
  }
}

// ============ Kernel Audit Chain Verifier SDK (Terminal) ============

export interface ChainVerification {
  id: string;
  is_valid: boolean;
  events_checked: number;
  events_total: number;
  first_sequence: number | null;
  last_sequence: number | null;
  first_invalid_sequence: number | null;
  completed_at: string;
  triggered_by: string;
  is_anchor: boolean;
  duration_ms: number;
  error_message: string | null;
}

export class AuditChainVerifierSDK {
  constructor(private client: BaseSDKClient) {}

  async verify(triggeredBy?: string): Promise<unknown> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'audit_chain', serviceAction: 'verify', payload: { triggeredBy } },
    });
  }

  async quickVerify(lastN = 1000): Promise<{
    is_valid: boolean; events_checked: number; chain_status: string;
    verification_id: string; duration_ms: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'audit_chain', serviceAction: 'quick_verify', payload: { lastN } },
    });
  }

  async getStatus(): Promise<{
    chain_status: string; total_events: number; unverified_events: number;
    last_verification: ChainVerification | null; needs_verification: boolean;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'audit_chain', serviceAction: 'get_status', payload: {} },
    });
  }

  async generateReport(options?: { fromSequence?: number; toSequence?: number; reportTitle?: string; requestedBy?: string }): Promise<unknown> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'audit_chain', serviceAction: 'generate_report', payload: options ?? {} },
    });
  }

  async listVerifications(limit?: number, includeAnchorsOnly?: boolean): Promise<{ verifications: ChainVerification[]; count: number }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'audit_chain', serviceAction: 'list_verifications', payload: { limit, includeAnchorsOnly } },
    });
  }

  async tamperCheck(fromSequence: number, toSequence?: number): Promise<{
    is_valid: boolean; chain_status: string; first_invalid_sequence: number | null;
    events_checked: number; error_message: string | null;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'audit_chain', serviceAction: 'tamper_check', payload: { fromSequence, toSequence } },
    });
  }
}

// ============ Kernel Document Version Control SDK (Terminal) ============

export interface AnnexVersionDiff {
  id: string;
  annex_id: string;
  cp_case_id: string;
  old_version_number: number;
  new_version_number: number;
  changes_summary: string | null;
  material_changes_detected: boolean;
  ai_risk_assessment: string | null;
  ai_confidence: number | null;
  anomaly_finding_id: string | null;
  reviewed: boolean;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export class DocumentVersionControlSDK {
  constructor(private client: BaseSDKClient) {}

  async getVersionHistory(annexId: string, includeExtracted = false): Promise<{
    annex: Record<string, unknown>; version_count: number;
    has_any_material_changes: boolean; versions: unknown[];
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'doc_version', serviceAction: 'get_version_history', payload: { annexId, includeExtracted } },
    });
  }

  async getDiff(params: { diffId?: string; annexId?: string; fromVersion?: number; toVersion?: number }): Promise<{ diff: AnnexVersionDiff }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'doc_version', serviceAction: 'get_diff', payload: params },
    });
  }

  async listMaterialChanges(caseId: string, options?: { annexId?: string; unreviewed?: boolean; limit?: number }): Promise<{
    material_changes: AnnexVersionDiff[]; count: number; unreviewed_count: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'doc_version', serviceAction: 'list_material_changes', payload: { caseId, ...options } },
    });
  }

  async compareVersions(annexId: string, fromVersionId: string, toVersionId: string): Promise<{
    diff_id: string; computed_now: boolean; material_changes_detected: boolean;
    changes_count: number; summary: string | null; ai_risk_assessment: string | null;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'doc_version', serviceAction: 'compare_versions', payload: { annexId, fromVersionId, toVersionId } },
    });
  }

  async flagForForensics(diffId: string, flaggedBy: string, reason?: string): Promise<{ success: boolean; finding_id: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'doc_version', serviceAction: 'flag_for_forensics', payload: { diffId, flaggedBy, reason } },
    });
  }

  async markReviewed(diffId: string, reviewedBy: string, reviewNotes?: string): Promise<{ success: boolean; reviewed_at: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'doc_version', serviceAction: 'mark_reviewed', payload: { diffId, reviewedBy, reviewNotes } },
    });
  }

  async getSummary(caseId: string): Promise<{
    total_annexes: number; total_version_diffs: number; material_changes_count: number;
    unreviewed_material_changes: number; flagged_for_forensics: number; risk_level: string;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'doc_version', serviceAction: 'get_summary', payload: { caseId } },
    });
  }
}

// ============ Kernel Forensic Package Builder SDK (Terminal) ============

export interface ForensicPackageSummary {
  id: string;
  cp_case_id: string;
  built_at: string;
  built_by: string;
  overall_risk_score: number;
  overall_risk_level: 'low' | 'medium' | 'high' | 'critical';
  status: 'draft' | 'reviewed' | 'submitted';
  package_hash: string;
}

export class ForensicPackageBuilderSDK {
  constructor(private client: BaseSDKClient) {}

  async build(caseId: string, builtBy: string, includeAuditChain = true): Promise<{
    package_id: string; overall_risk_score: number; overall_risk_level: string;
    recommended_actions: string[]; summary: Record<string, unknown>; package_hash: string;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'forensic', serviceAction: 'build', payload: { caseId, builtBy, includeAuditChain } },
    });
  }

  async getPackage(params: { packageId?: string; caseId?: string }): Promise<{ package: Record<string, unknown> }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'forensic', serviceAction: 'get_package', payload: params },
    });
  }

  async list(options?: { caseId?: string; limit?: number }): Promise<{ packages: ForensicPackageSummary[]; count: number }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'forensic', serviceAction: 'list', payload: options ?? {} },
    });
  }

  async exportSummary(params: { packageId?: string; caseId?: string }): Promise<{
    summary_text: string; risk_level: string; risk_score: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'forensic', serviceAction: 'export_summary', payload: params },
    });
  }
}

// ============ Runtime Executor SDK (Terminal) ============

export interface WorkflowExecution {
  workflow_instance_id: string;
  status: 'running' | 'paused' | 'completed' | 'failed' | 'compensated';
  steps_completed?: number;
  paused_at_step?: number;
  step_label?: string;
  error?: string;
}

export class RuntimeExecutorSDK {
  constructor(private client: BaseSDKClient) {}

  async execute(params: {
    entityType: string; entityId: string; toState: string;
    triggeredBy: string; context?: Record<string, unknown>; transitionKey?: string;
  }): Promise<{
    success: boolean; fromState?: string; toState?: string;
    side_effects_executed: number; side_effects_failed: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'runtime_executor', serviceAction: 'execute', payload: params },
    });
  }

  async evaluateAuto(options?: { scopedTenantId?: string; dryRun?: boolean }): Promise<{
    evaluated: number; triggered: number; errors: number; triggered_entities: string[];
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'runtime_executor', serviceAction: 'evaluate_auto', payload: options ?? {} },
    });
  }

  async runWorkflow(params: {
    workflowKey: string; entityType?: string; entityId: string;
    payload?: Record<string, unknown>; triggeredBy: string;
  }): Promise<WorkflowExecution> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'runtime_executor', serviceAction: 'run_workflow', payload: params },
    });
  }

  async resumeWorkflow(workflowInstanceId: string, resumeContext?: Record<string, unknown>): Promise<WorkflowExecution> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'runtime_executor', serviceAction: 'resume_workflow', payload: { workflowInstanceId, resumeContext } },
    });
  }

  async getPendingAuto(options?: { entityType?: string; limit?: number }): Promise<{ instances: unknown[]; count: number }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'runtime_executor', serviceAction: 'get_pending_auto', payload: options ?? {} },
    });
  }
}

// ============ Entity State SDK (ALL portals — portal isolation enforced server-side) ============

export interface EntityState {
  entity_type: string;
  entity_id: string;
  current_state: string;
  previous_state: string | null;
  transition_count: number;
  last_transition_at: string | null;
  available_transitions: Array<{
    toState: string; label: string; requiresApproval: boolean;
    allowedRoles: string[]; autoTransitionAt?: string | null; hasGuards?: boolean;
  }>;
  instance_id: string;
  from_cache?: boolean;
}

export class EntityStateSDK {
  constructor(private client: BaseSDKClient) {}

  async get(entityType: string, entityId: string): Promise<EntityState> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'entity_state', serviceAction: 'get', payload: { entityType, entityId } },
    });
  }

  async getBatch(entities: Array<{ entityType: string; entityId: string }>): Promise<{
    entities: EntityState[]; count: number; errors: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'entity_state', serviceAction: 'get_batch', payload: { entities } },
    });
  }

  async getAvailableTransitions(entityType: string, entityId: string): Promise<{
    current_state: string; available_transitions: EntityState['available_transitions']; portal: string;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'entity_state', serviceAction: 'get_available_transitions', payload: { entityType, entityId } },
    });
  }

  async getHistory(entityType: string, entityId: string, limit?: number): Promise<{
    history: unknown[]; count: number; portal: string;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'entity_state', serviceAction: 'get_history', payload: { entityType, entityId, limit } },
    });
  }

  async getCaseSummary(caseId: string): Promise<{
    cp_case_id: string; case_sm_state: EntityState | null;
    notices: { count: number; items: unknown[] };
    annexes: { count: number; items: unknown[]; deemed_admitted: number };
    stuck_entities: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'entity_state', serviceAction: 'get_case_summary', payload: { caseId } },
    });
  }
}

// ============ Graph SDK (Terminal) ============

export interface GraphNode {
  id: string;
  name: string;
  node_type: 'company' | 'person' | 'fund' | 'trust' | 'government' | 'unknown';
  external_id: string | null;
  metadata: Record<string, unknown>;
  verified: boolean;
  linked_entity_type: string | null;
  linked_entity_id: string | null;
}

export interface GraphEdge {
  id: string;
  source_node_id: string;
  target_node_id: string;
  relationship_type: string;
  ownership_pct: number | null;
  confidence: number;
  is_active: boolean;
}

export interface SubgraphResult {
  center_node_id: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  node_count: number;
  edge_count: number;
}

export interface OwnershipEntry {
  node_id: string;
  name: string;
  node_type: string;
  depth: number;
  direct_pct: number;
  effective_pct: number;
  is_ubo: boolean;
  has_significant_control: boolean;
}

export interface ConflictResult {
  conflict_type: string;
  shared_node: GraphNode;
  found_between: string[];
  severity: string;
}

export class GraphSDK {
  constructor(private client: BaseSDKClient) {}

  async addNode(params: {
    nodeType: string; name: string; externalId?: string; externalIdType?: string;
    metadata?: Record<string, unknown>; source?: string;
    linkedEntityType?: string; linkedEntityId?: string;
  }): Promise<{ node_id: string; created: boolean; updated: boolean }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'graph', serviceAction: 'add_node', payload: params },
    });
  }

  async addRelationship(params: {
    sourceNodeId: string; targetNodeId: string; relationshipType: string;
    ownershipPct?: number; votingPct?: number; effectiveFrom?: string;
    source?: string; confidence?: number; evidence?: Record<string, unknown>;
  }): Promise<{ edge_id: string; created: boolean; updated: boolean }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'graph', serviceAction: 'add_relationship', payload: params },
    });
  }

  async getNeighbors(nodeId: string, options?: {
    relationshipType?: string; direction?: 'inbound' | 'outbound' | 'both';
  }): Promise<{ node_id: string; neighbors: unknown[]; count: number }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'graph', serviceAction: 'get_neighbors', payload: { nodeId, ...options } },
    });
  }

  async traverse(startNodeId: string, options?: {
    maxHops?: number; relationshipTypes?: string[]; direction?: string;
  }): Promise<{ start_node_id: string; nodes_found: number; traversal: unknown[] }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'graph', serviceAction: 'traverse', payload: { startNodeId, ...options } },
    });
  }

  async getOwnershipChain(companyNodeId: string): Promise<{
    company_node_id: string; ownership_chain: OwnershipEntry[];
    ultimate_beneficial_owners: OwnershipEntry[]; significant_controllers: OwnershipEntry[];
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'graph', serviceAction: 'get_ownership_chain', payload: { companyNodeId } },
    });
  }

  async detectConflicts(nodeIds: string[], conflictTypes?: string[]): Promise<{
    conflicts: ConflictResult[]; conflict_count: number; has_conflicts: boolean;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'graph', serviceAction: 'detect_conflicts', payload: { nodeIds, conflictTypes } },
    });
  }

  async importEnrichment(enrichmentResultId: string, entityType?: string, entityId?: string): Promise<{
    entity_node_id: string | null; nodes_created: number; edges_created: number;
    directors_processed: number; shareholders_processed: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'graph', serviceAction: 'import_enrichment', payload: { enrichmentResultId, entityType, entityId } },
    });
  }

  async getSubgraph(nodeId: string, maxHops?: number): Promise<SubgraphResult> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'graph', serviceAction: 'get_subgraph', payload: { nodeId, maxHops } },
    });
  }

  async searchNodes(query: string, nodeType?: string, limit?: number): Promise<{
    results: GraphNode[]; count: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'graph', serviceAction: 'search_nodes', payload: { query, nodeType, limit } },
    });
  }
}

// ============ Data Contract SDK (Terminal) ============

export interface ContractViolation {
  id: string;
  function_name: string;
  action_name: string | null;
  direction: 'request' | 'response';
  violation_type: string;
  schema_path: string | null;
  expected: string;
  received: string;
  severity: string;
  trace_id: string | null;
  created_at: string;
}

export interface ContractCoverage {
  coverage: { total_endpoints: number; with_request_schema: number; with_response_schema: number; coverage_pct: number };
  violations: { total: number; by_severity: Record<string, number>; top_violating_functions: Array<{ function_name: string; violations: number }>; top_violation_types: Array<{ type: string; count: number }> };
}

export class DataContractSDK {
  constructor(private client: BaseSDKClient) {}

  async validate(functionName: string, payload: unknown, direction: 'request' | 'response' = 'request'): Promise<{
    valid: boolean; errors: Array<{ path: string; type: string; message: string }>; error_count: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'data_contract', serviceAction: 'validate', payload: { functionName, direction, payload } },
    });
  }

  async getSchema(functionName: string): Promise<{ schema: Record<string, unknown> }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'data_contract', serviceAction: 'get_schema', payload: { functionName } },
    });
  }

  async getCoverage(hours?: number): Promise<ContractCoverage> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'data_contract', serviceAction: 'get_coverage', payload: { hours } },
    });
  }

  async getViolations(filters?: { functionName?: string; direction?: string; severity?: string; limit?: number; hours?: number }): Promise<{
    violations: ContractViolation[]; count: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'data_contract', serviceAction: 'get_violations', payload: filters ?? {} },
    });
  }

  async registerSchema(params: {
    functionName: string; requestSchema?: Record<string, unknown>; responseSchema?: Record<string, unknown>;
    summary?: string; description?: string;
  }): Promise<{ success: boolean; function_name: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'data_contract', serviceAction: 'register_schema', payload: params },
    });
  }
}

// ============ Knowledge SDK (Terminal) ============

export interface DecisionRationale {
  id: string;
  decision_type: string;
  chosen_option: string;
  summary: string;
  reasoning: Record<string, unknown>;
  decided_by: string;
  decided_at: string;
  linked_entity_type: string | null;
  linked_entity_id: string | null;
}

export interface LessonLearned {
  id: string;
  title: string;
  lesson_type: string;
  effectiveness_rating: number | null;
  root_cause: string | null;
  status: string;
  created_at: string;
  relevance_score?: number;
}

export interface DecisionPrecedent {
  id: string;
  pattern_description: string;
  decision_type: string;
  jurisdiction: string | null;
  director_archetype: string | null;
  decision_template: Record<string, unknown>;
  effectiveness_score: number | null;
  sample_size: number;
}

export class KnowledgeSDK {
  constructor(private client: BaseSDKClient) {}

  async recordDecision(params: {
    decisionType: string; chosenOption: string; summary: string;
    consideredOptions?: unknown[]; reasoning?: Record<string, unknown>;
    linkedEntityType?: string; linkedEntityId?: string; caseId?: string;
    contextSnapshot?: Record<string, unknown>; decidedBy: string;
  }): Promise<{ decision_id: string; recorded_at: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'knowledge', serviceAction: 'record_decision', payload: params },
    });
  }

  async recordLesson(params: {
    title: string; description?: string; lessonType?: string;
    expectedOutcome?: Record<string, unknown>; actualOutcome?: Record<string, unknown>;
    varianceExplanation?: string; rootCause?: string; contributingFactors?: string[];
    transferableTo?: Record<string, unknown>; effectivenessRating?: number;
    caseId?: string; decisionRationaleId?: string; createdBy: string;
  }): Promise<{ lesson_id: string; recorded_at: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'knowledge', serviceAction: 'record_lesson', payload: params },
    });
  }

  async searchPrecedents(filters?: {
    decisionType?: string; jurisdiction?: string; directorArchetype?: string;
    query?: string; minEffectiveness?: number; tags?: string[];
  }): Promise<{ precedents: DecisionPrecedent[]; related_lessons: LessonLearned[] }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'knowledge', serviceAction: 'search_precedents', payload: filters ?? {} },
    });
  }

  async createPrecedent(params: {
    patternDescription: string; decisionType: string;
    jurisdiction?: string; directorArchetype?: string;
    decisionTemplate?: Record<string, unknown>; effectivenessScore?: number;
    sourceCaseIds?: string[]; tags?: string[]; createdBy: string;
  }): Promise<{ precedent_id: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'knowledge', serviceAction: 'create_precedent', payload: params },
    });
  }

  async getDecisionContext(params: { entityType?: string; entityId?: string; caseId?: string }): Promise<{
    decisions: DecisionRationale[]; lessons: LessonLearned[];
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'knowledge', serviceAction: 'get_decision_context', payload: params },
    });
  }

  async getLessonsForCase(caseId: string): Promise<{
    relevant_lessons: LessonLearned[]; relevant_precedents: DecisionPrecedent[];
    case_context: Record<string, unknown>;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'knowledge', serviceAction: 'get_lessons_for_case', payload: { caseId } },
    });
  }

  async getStats(): Promise<{
    total_decisions: number; total_lessons: number; total_precedents: number;
    avg_effectiveness_rating: number | null; published_lessons: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'knowledge', serviceAction: 'get_stats', payload: {} },
    });
  }

  async linkDecision(decisionId: string, params: {
    linkedEntityType?: string; linkedEntityId?: string; caseId?: string;
  }): Promise<{ success: boolean }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'knowledge', serviceAction: 'link_decision', payload: { decisionId, ...params } },
    });
  }
}

// ============ Explainability SDK (Terminal) ============

export interface AIDecisionExplanation {
  id: string;
  decision_type: string;
  decision_result: string;
  decision_label: string | null;
  entity_type: string | null;
  entity_id: string | null;
  model_used: string | null;
  confidence: number | null;
  prompt_snapshot: string | null;
  response_snapshot: string | null;
  reasoning_chain: unknown[];
  feature_attribution: unknown[];
  created_at: string;
}

export interface AIDecisionFeedback {
  id: string;
  feedback_type: 'confirmed' | 'overridden' | 'partially_correct' | 'incorrect';
  override_reason: string | null;
  feedback_by: string;
  feedback_at: string;
}

export class ExplainabilitySDK {
  constructor(private client: BaseSDKClient) {}

  async logDecision(params: {
    decisionType: string; decisionResult: string; decisionLabel?: string;
    entityType?: string; entityId?: string;
    modelUsed?: string; templateKey?: string;
    promptSnapshot?: string; responseSnapshot?: string; responseParsed?: Record<string, unknown>;
    reasoningChain?: unknown[]; confidence?: number;
    featureAttribution?: Array<{ feature: string; value: unknown; impact_pct?: number; direction?: string }>;
    callerFunction?: string; callerModule?: string;
  }): Promise<{ decision_id: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'explainability', serviceAction: 'log_decision', payload: params },
    });
  }

  async explain(params: { decisionId?: string; entityType?: string; entityId?: string }): Promise<{
    decision: AIDecisionExplanation; features: unknown[]; feedback: AIDecisionFeedback[];
    has_been_overridden: boolean;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'explainability', serviceAction: 'explain', payload: params },
    });
  }

  async getSimilarDecisions(params: { decisionId?: string; decisionType?: string; decisionResult?: string }): Promise<{
    similar_decisions: AIDecisionExplanation[]; accuracy: { accuracy_pct: number | null; confirmed: number; overridden: number };
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'explainability', serviceAction: 'get_similar_decisions', payload: params },
    });
  }

  async submitFeedback(params: {
    decisionId: string; feedbackType: string; feedbackBy: string;
    overrideReason?: string; correctAnswer?: string; improvementSuggestion?: string;
  }): Promise<{ feedback_id: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'explainability', serviceAction: 'submit_feedback', payload: params },
    });
  }

  async getConfidenceReport(entityType: string, entityId: string): Promise<{
    total_decisions: number; avg_confidence: number | null; low_confidence_count: number;
    confidence_distribution: { high: number; medium: number; low: number };
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'explainability', serviceAction: 'get_confidence_report', payload: { entityType, entityId } },
    });
  }

  async getFeatureAttribution(decisionId: string): Promise<{
    features: unknown[]; feature_count: number; has_counterfactuals: boolean;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'explainability', serviceAction: 'get_feature_attribution', payload: { decisionId } },
    });
  }

  async getStats(hours?: number): Promise<{
    total_decisions: number; total_feedback: number; avg_confidence: number | null;
    override_rate_pct: number; low_confidence_count: number;
    by_decision_type: Record<string, number>; by_feedback_type: Record<string, number>;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'explainability', serviceAction: 'get_stats', payload: { hours } },
    });
  }
}

// ============ Policy Enforcer SDK (Terminal + ALL portals) ============

export interface PolicyEnforcementResult {
  allowed: boolean;
  blocked: boolean;
  enforcement_mode: string;
  violations: Array<{ policy_id: string; policy_name: string; enforcement: string; severity: string }>;
  warnings: unknown[];
  enforcement_log_id: string | null;
  approval_gate_id: string | null;
}

export interface PolicyEnforcementLog {
  id: string;
  policy_name: string | null;
  entity_type: string | null;
  entity_id: string | null;
  action_type: string;
  actor_id: string | null;
  actor_portal: string | null;
  enforcement_mode: string;
  was_blocked: boolean;
  severity: string;
  created_at: string;
}

export class PolicyEnforcerSDK {
  constructor(private client: BaseSDKClient) {}

  async enforce(params: {
    entityType?: string; entityId?: string; actionType: string;
    actorId?: string; portal?: string; role?: string;
    context?: Record<string, unknown>;
  }): Promise<PolicyEnforcementResult> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'policy_enforcer', serviceAction: 'enforce', payload: params },
    });
  }

  async check(params: {
    entityType?: string; entityId?: string; actionType: string;
    portal?: string; role?: string;
  }): Promise<{ allowed: boolean; would_block: boolean; violations: unknown[] }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'policy_enforcer', serviceAction: 'check', payload: params },
    });
  }

  async getViolations(filters?: {
    entityType?: string; entityId?: string; actorId?: string;
    severity?: string; enforcementMode?: string; blockedOnly?: boolean;
    hours?: number; limit?: number;
  }): Promise<{
    violations: PolicyEnforcementLog[]; count: number; total_blocked: number;
    by_enforcement_mode: Record<string, number>;
    top_policies: Array<{ policy_name: string; count: number }>;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'policy_enforcer', serviceAction: 'get_violations', payload: filters ?? {} },
    });
  }

  async quarantineEntity(entityType: string, entityId: string, reason: string, quarantinedBy?: string): Promise<{ success: boolean }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'policy_enforcer', serviceAction: 'quarantine_entity', payload: { entityType, entityId, reason, quarantinedBy } },
    });
  }

  async releaseQuarantine(entityType: string, entityId: string, reason?: string, releasedBy?: string): Promise<{ success: boolean }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'policy_enforcer', serviceAction: 'release_quarantine', payload: { entityType, entityId, reason, releasedBy } },
    });
  }
}

// ============ Self-Optimizer SDK (Terminal) ============

export class SelfOptimizerSDK {
  constructor(private client: BaseSDKClient) {}

  async analyzeFeedback(options?: { days?: number; minOverrides?: number }): Promise<{
    decisions_analyzed: number; overrides_found: number; patterns_detected: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'self_optimizer', serviceAction: 'analyze_feedback', payload: options ?? {} },
    });
  }

  async analyzeDrift(options?: { recentDays?: number; baselineDays?: number }): Promise<{
    drifts: Array<{ type: string; baseline_avg: number; recent_avg: number; drift_pct: number }>;
    has_significant_drift: boolean;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'self_optimizer', serviceAction: 'analyze_drift', payload: options ?? {} },
    });
  }

  async suggestImprovements(patternId?: string): Promise<{ suggestions: Array<{ pattern_id: string; suggestion: string }> }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'self_optimizer', serviceAction: 'suggest_improvements', payload: { patternId } },
    });
  }

  async applyOptimization(patternId: string, appliedBy: string): Promise<{ success: boolean }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'self_optimizer', serviceAction: 'apply_optimization', payload: { patternId, appliedBy } },
    });
  }

  async revertOptimization(patternId: string, reason?: string): Promise<{ success: boolean }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'self_optimizer', serviceAction: 'revert_optimization', payload: { patternId, reason } },
    });
  }

  async getStats(): Promise<{
    total_patterns: number; pending_review: number; applied: number;
    by_status: Record<string, number>;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'self_optimizer', serviceAction: 'get_stats', payload: {} },
    });
  }
}

// ============ Intent Detector SDK (ALL portals) ============

export interface IntentSignal {
  intent_type: string;
  confidence: number;
  suggested_action: string;
  pattern_key: string;
}

export interface ProactiveSuggestion {
  type: string;
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  action: string;
  source: string;
  confidence?: number;
}

export class IntentDetectorSDK {
  constructor(private client: BaseSDKClient) {}

  async detect(userId: string, portal?: string): Promise<{
    intents: IntentSignal[]; events_analyzed: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'intent_detector', serviceAction: 'detect', payload: { userId, portal } },
    });
  }

  async getSuggestions(userId: string, options?: { portal?: string; caseId?: string }): Promise<{
    suggestions: ProactiveSuggestion[]; suggestion_count: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'intent_detector', serviceAction: 'get_suggestions', payload: { userId, ...options } },
    });
  }

  async recordOutcome(signalId: string, actedOn: boolean, dismissed?: boolean): Promise<{ success: boolean }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'intent_detector', serviceAction: 'record_outcome', payload: { signalId, actedOn, dismissed } },
    });
  }

  async learnPatterns(options?: { targetAction?: string; lookbackHours?: number }): Promise<{
    patterns_learned: number; suggestion: string;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'intent_detector', serviceAction: 'learn_patterns', payload: options ?? {} },
    });
  }

  async getStats(hours?: number): Promise<{
    total_signals: number; hit_rate_pct: number; avg_confidence: number | null;
    by_intent_type: Record<string, number>;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'intent_detector', serviceAction: 'get_stats', payload: { hours } },
    });
  }
}

// ============ CSV Bulk Import SDK (Terminal + Company) ============

export interface ImportJob {
  id: string;
  status: string;
  target_entity: string;
  total_rows: number;
  processed_rows: number;
  success_rows: number;
  error_rows: number;
  skipped_rows: number;
  progress_pct: number;
  duration_ms: number | null;
  can_rollback: boolean;
}

export interface ImportEntitySchema {
  entity_key: string;
  display_name: string;
  target_table: string;
  columns: Array<{ name: string; type: string; required: boolean; unique?: boolean; description?: string }>;
  unique_columns: string[];
}

export class CsvBulkImportSDK {
  constructor(private client: BaseSDKClient) {}

  async parsePreview(csvContent: string, fileName?: string): Promise<{
    total_rows: number; headers: string[];
    columns: Array<{ name: string; detected_type: string; sample_values: string[] }>;
    preview_rows: Record<string, string>[];
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'csv_import', serviceAction: 'parse_preview', payload: { csvContent, fileName } },
    });
  }

  async validate(entityKey: string, fieldMappings: Array<{ source: string; target: string }>, csvContent?: string): Promise<{
    valid: boolean; errors: string[]; warnings: string[];
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'csv_import', serviceAction: 'validate', payload: { entityKey, fieldMappings, csvContent } },
    });
  }

  async startImport(params: {
    entityKey: string; csvContent: string;
    fieldMappings: Array<{ source: string; target: string }>;
    conflictStrategy?: 'skip' | 'overwrite' | 'create_duplicate';
    companyId?: string; createdBy: string;
  }): Promise<{ job_id: string; status: string; total_rows: number; success_rows: number; error_rows: number }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'csv_import', serviceAction: 'start_import', payload: params },
    });
  }

  async getStatus(jobId: string): Promise<{ job: ImportJob }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'csv_import', serviceAction: 'get_status', payload: { jobId } },
    });
  }

  async getErrors(jobId: string, options?: { offset?: number; limit?: number; errorField?: string }): Promise<{
    errors: Array<{ row_number: number; error_message: string; error_field: string; source_data: Record<string, unknown> }>;
    total_errors: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'csv_import', serviceAction: 'get_errors', payload: { jobId, ...options } },
    });
  }

  async exportErrors(jobId: string): Promise<{ csv: string; error_count: number }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'csv_import', serviceAction: 'export_errors', payload: { jobId } },
    });
  }

  async listSchemas(): Promise<{ schemas: ImportEntitySchema[]; count: number }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'csv_import', serviceAction: 'list_schemas', payload: {} },
    });
  }

  async rollback(jobId: string, rolledBackBy?: string): Promise<{ success: boolean; rolled_back_count: number }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'csv_import', serviceAction: 'rollback', payload: { jobId, rolledBackBy } },
    });
  }
}

// ============ Query Builder SDK (ALL portals) ============

export interface QueryFilter {
  field: string;
  op: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'like' | 'ilike' | 'is_null' | 'contains' | 'overlaps';
  value: unknown;
}

export interface QuerySort {
  field: string;
  direction: 'asc' | 'desc';
}

export interface QueryResult<T = Record<string, unknown>> {
  entity: string;
  data: T[];
  count: number | null;
  page: number;
  pageSize: number;
  totalPages: number | null;
  hasMore: boolean;
}

export interface QueryableEntity {
  entity_key: string;
  display_name: string;
  allowed_filters: Array<{ field: string; operators: string[]; type: string }>;
  allowed_sorts: string[];
  default_sort: string;
  default_page_size: number;
  max_page_size: number;
}

export class QueryBuilderSDK {
  constructor(private client: BaseSDKClient) {}

  async query<T = Record<string, unknown>>(entityKey: string, options?: {
    filters?: QueryFilter[];
    sort?: QuerySort[];
    page?: number;
    pageSize?: number;
    select?: string;
    includeCount?: boolean;
  }): Promise<QueryResult<T>> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'query_builder', serviceAction: 'query', payload: { entityKey, ...options } },
    });
  }

  async count(entityKey: string, filters?: QueryFilter[]): Promise<{ entity: string; count: number }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'query_builder', serviceAction: 'count', payload: { entityKey, filters } },
    });
  }

  async aggregate(entityKey: string, params: {
    groupBy: string;
    aggregates: Array<{ field: string; fn: 'count' | 'sum' | 'avg' | 'min' | 'max'; alias?: string }>;
    filters?: QueryFilter[];
  }): Promise<{ entity: string; group_by: string; results: Record<string, unknown>[] }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'query_builder', serviceAction: 'aggregate', payload: { entityKey, ...params } },
    });
  }

  async listQueryableEntities(): Promise<{ entities: QueryableEntity[]; count: number }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'query_builder', serviceAction: 'list_queryable_entities', payload: {} },
    });
  }
}

// ============ Data Anonymizer SDK (Terminal) ============

export class DataAnonymizerSDK {
  constructor(private client: BaseSDKClient) {}

  async maskRecord(record: Record<string, unknown>, piiFieldMap: Record<string, string>): Promise<{
    masked_record: Record<string, unknown>; fields_masked: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'data_anonymizer', serviceAction: 'mask_record', payload: { record, piiFieldMap } },
    });
  }

  async maskBatch(records: Record<string, unknown>[], piiFieldMap: Record<string, string>): Promise<{
    masked_records: Record<string, unknown>[]; total_records: number; total_fields_masked: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'data_anonymizer', serviceAction: 'mask_batch', payload: { records, piiFieldMap } },
    });
  }

  async detectPii(text: string): Promise<{
    pii_detected: boolean; detections: Array<{ type: string; match: string }>; types_found: string[];
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'data_anonymizer', serviceAction: 'detect_pii', payload: { text } },
    });
  }

  async exportAnonymized(tableName: string, options?: { format?: 'json' | 'csv'; limit?: number }): Promise<{
    table: string; records_exported: number; fields_masked_total: number; pii_fields: string[]; output: string;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'data_anonymizer', serviceAction: 'export_anonymized', payload: { tableName, ...options } },
    });
  }

  async manageRules(subAction: 'list' | 'upsert' | 'delete', params?: Record<string, unknown>): Promise<unknown> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'data_anonymizer', serviceAction: 'manage_rules', payload: { subAction, ...params } },
    });
  }

  async previewMasking(sampleData: Record<string, unknown>, piiFieldMap?: Record<string, string>): Promise<{
    original: Record<string, unknown>; masked: Record<string, unknown>; fields_masked: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'data_anonymizer', serviceAction: 'preview_masking', payload: { sampleData, piiFieldMap } },
    });
  }

  async getStats(hours?: number): Promise<{
    total_operations: number; total_fields_masked: number; by_operation: Record<string, number>;
    by_pii_type: Record<string, number>; active_rules: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'data_anonymizer', serviceAction: 'get_stats', payload: { hours } },
    });
  }
}

// ============ File Converter SDK (ALL portals) ============

export class FileConverterSDK {
  constructor(private client: BaseSDKClient) {}

  async convert(content: string, toFormat: string, fromFormat?: string): Promise<{
    converted: string; from_format: string; to_format: string; length: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'file_converter', serviceAction: 'convert', payload: { content, toFormat, fromFormat } },
    });
  }

  async extractText(content: string, format?: string): Promise<{ text: string; format: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'file_converter', serviceAction: 'extract_text', payload: { content, format } },
    });
  }

  async detectFormat(content: string): Promise<{ format: string; confidence: number; mimeType: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'file_converter', serviceAction: 'detect_format', payload: { content } },
    });
  }

  async batchConvert(items: Array<{ content: string; toFormat: string; fromFormat?: string; id?: string }>): Promise<{
    results: Array<{ id: string | null; success: boolean; converted?: string; error?: string }>; total: number; succeeded: number;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'file_converter', serviceAction: 'batch_convert', payload: { items } },
    });
  }

  async ocr(imageBase64: string, language?: string): Promise<{ text: string; method: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'file_converter', serviceAction: 'ocr', payload: { imageBase64, language } },
    });
  }

  async extractStructured(content: string, format?: string): Promise<{ format: string; records?: unknown[]; events?: unknown[]; data?: unknown; count?: number }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'file_converter', serviceAction: 'extract_structured', payload: { content, format } },
    });
  }

  async sanitize(content: string, format?: string): Promise<{ sanitized: string; format: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'file_converter', serviceAction: 'sanitize', payload: { content, format } },
    });
  }

  async merge(contents: string[], format: string, separator?: string): Promise<{ merged: string; input_count: number }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'file_converter', serviceAction: 'merge', payload: { contents, format, separator } },
    });
  }

  async diff(contentA: string, contentB: string, format?: string): Promise<{
    changes?: unknown[]; change_count?: number; identical: boolean;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'file_converter', serviceAction: 'diff', payload: { contentA, contentB, format } },
    });
  }

  async encode(content: string, operation: string): Promise<{ result: string; operation: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'file_converter', serviceAction: 'encode', payload: { content, operation } },
    });
  }

  async templateConvert(content: string, fromFormat?: string, cssTemplate?: string): Promise<{ html: string; from_format: string }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'file_converter', serviceAction: 'template_convert', payload: { content, fromFormat, cssTemplate } },
    });
  }

  async getSupportedFormats(): Promise<Record<string, unknown>> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'file_converter', serviceAction: 'get_supported_formats', payload: {} },
    });
  }
}

// ============ Test Data Generator SDK (Terminal only) ============

export class TestDataGeneratorSDK {
  constructor(private client: BaseSDKClient) {}

  async generate(entityType: string, options?: { count?: number; seed?: number; companyId?: string; persist?: boolean }): Promise<{
    entity_type: string; generated: number; seed: number; sample: Record<string, unknown>[];
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'test_data', serviceAction: 'generate', payload: { entityType, ...options } },
    });
  }

  async generateScenario(options?: {
    seed?: number; companies?: number; casesPerCompany?: number;
    customersPerCompany?: number; invoicesPerCustomer?: number;
  }): Promise<{ seed: number; generated: Record<string, number>; total_records: number }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'test_data', serviceAction: 'generate_scenario', payload: options ?? {} },
    });
  }

  async seedEnvironment(profile?: 'minimal' | 'standard' | 'large' | 'stress', seed?: number): Promise<{
    profile: string; users_generated: number; scenario: Record<string, number>;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'test_data', serviceAction: 'seed_environment', payload: { profile, seed } },
    });
  }

  async clearTestData(): Promise<{ cleared: Record<string, number>; total_records_deleted: number }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'test_data', serviceAction: 'clear_test_data', payload: {} },
    });
  }

  async listGenerators(): Promise<{ generators: unknown[]; profiles: Record<string, string> }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'test_data', serviceAction: 'list_generators', payload: {} },
    });
  }

  async getStats(): Promise<{ test_data_counts: Record<string, number>; total_test_records: number }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'test_data', serviceAction: 'get_stats', payload: {} },
    });
  }
}

// ============ Health Aggregator SDK (Terminal) ============

export class HealthAggregatorSDK {
  constructor(private client: BaseSDKClient) {}

  async checkAll(): Promise<{
    overall_status: string; db: { status: string }; redis: { status: string };
    services: Array<{ service: string; status: string; latency_ms: number }>;
    summary: { total: number; healthy: number; degraded: number; unreachable: number };
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'health_aggregator', serviceAction: 'check_all', payload: {} },
    });
  }

  async checkService(serviceKey: string): Promise<{
    service: string; current: { status: string; latency_ms: number };
    sla: Record<string, unknown> | null; recent_history: unknown[]; dependencies: string[];
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'health_aggregator', serviceAction: 'check_service', payload: { serviceKey } },
    });
  }

  async getHistory(hours?: number): Promise<{ snapshots: unknown[]; count: number }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'health_aggregator', serviceAction: 'get_history', payload: { hours } },
    });
  }

  async getStats(hours?: number): Promise<{
    stats: Array<{ service: string; uptime_pct: number; avg_latency_ms: number; p95_latency_ms: number }>;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'health_aggregator', serviceAction: 'get_stats', payload: { hours } },
    });
  }

  async getBaselines(serviceKey?: string): Promise<{
    baselines: Record<string, { p50: number; p95: number; p99: number; anomaly: boolean }>;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'health_aggregator', serviceAction: 'get_baselines', payload: { serviceKey } },
    });
  }

  async getSlaReport(year?: number, month?: number): Promise<{
    report: Array<{ service: string; sla_target_pct: number; actual_uptime_pct: number; sla_met: boolean }>;
    overall_sla_met: boolean;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'health_aggregator', serviceAction: 'get_sla_report', payload: { year, month } },
    });
  }

  async getDependencyGraph(): Promise<{
    nodes: Array<{ service: string; dependencies: string[]; dependents: string[]; impact_score: number }>;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'health_aggregator', serviceAction: 'get_dependency_graph', payload: {} },
    });
  }

  async predictCascade(serviceKey: string): Promise<{
    affected_services: string[]; affected_count: number; impact_level: string;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'health_aggregator', serviceAction: 'predict_cascade', payload: { serviceKey } },
    });
  }

  async checkAlerts(): Promise<{
    alerts: Array<{ service: string; severity: string; message: string; duration_minutes: number }>;
    has_critical: boolean;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'health_aggregator', serviceAction: 'check_alerts', payload: {} },
    });
  }

  async suggestRemediation(serviceKey?: string): Promise<{
    recommendations: Array<{ service: string; status: string; recommendations: string[] }>;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'health_aggregator', serviceAction: 'suggest_remediation', payload: { serviceKey } },
    });
  }

  async runProbes(): Promise<{
    probes_run: number; passed: number; failed: number;
    results: Array<{ service: string; status: string; latency_ms: number; error: string | null }>;
  }> {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'health_aggregator', serviceAction: 'run_probes', payload: {} },
    });
  }
}

// ─── Session Manager SDK ─────────────────────────────────────────────────────

export class SessionManagerSDK {
  constructor(private client: BaseSDKClient) {}

  private gw(serviceAction: string, payload: Record<string, unknown> = {}) {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'session_manager', serviceAction, payload },
    });
  }

  // Core
  async listSessions(userId?: string, opts?: { activeOnly?: boolean; limit?: number }): Promise<{
    sessions: Array<Record<string, unknown>>; total: number; user_id: string;
  }> {
    return this.gw('list_sessions', { userId, ...opts }) as Promise<{ sessions: Array<Record<string, unknown>>; total: number; user_id: string }>;
  }

  async getSession(sessionId: string): Promise<{ session: Record<string, unknown> }> {
    return this.gw('get_session', { sessionId }) as Promise<{ session: Record<string, unknown> }>;
  }

  async terminate(sessionId: string, reason?: string): Promise<{ success: boolean; session_id: string; reason: string }> {
    return this.gw('terminate', { sessionId, reason }) as Promise<{ success: boolean; session_id: string; reason: string }>;
  }

  async terminateAll(userId?: string, reason?: string): Promise<{
    success: boolean; user_id: string; terminated_count: number; reason: string;
  }> {
    return this.gw('terminate_all', { userId, reason }) as Promise<{ success: boolean; user_id: string; terminated_count: number; reason: string }>;
  }

  async terminateDevice(deviceFingerprint: string, opts?: { userId?: string; blockDevice?: boolean; blockReason?: string }): Promise<{
    success: boolean; terminated_count: number; device_blocked: boolean;
  }> {
    return this.gw('terminate_device', { deviceFingerprint, ...opts }) as Promise<{ success: boolean; terminated_count: number; device_blocked: boolean }>;
  }

  // Presence
  async heartbeat(page?: string, sessionId?: string): Promise<{
    ok?: boolean; expired?: boolean; idle_warning?: boolean; seconds_remaining?: number; reauth_required?: boolean; reason?: string;
  }> {
    return this.gw('heartbeat', { page, sessionId }) as Promise<{ ok?: boolean; expired?: boolean; idle_warning?: boolean; seconds_remaining?: number; reauth_required?: boolean; reason?: string }>;
  }

  async getOnline(opts?: { portal?: string; role?: string }): Promise<{
    online_count: number; total_sessions: number; users: Array<{ user: Record<string, unknown>; sessions: unknown[] }>;
  }> {
    return this.gw('get_online', opts || {}) as Promise<{ online_count: number; total_sessions: number; users: Array<{ user: Record<string, unknown>; sessions: unknown[] }> }>;
  }

  async getPresenceStats(): Promise<{
    online_now: number; per_portal: Record<string, number>;
    today: { total_sessions: number; avg_duration_minutes: number; peak_hour: number | null };
  }> {
    return this.gw('get_presence_stats') as Promise<{ online_now: number; per_portal: Record<string, number>; today: { total_sessions: number; avg_duration_minutes: number; peak_hour: number | null } }>;
  }

  // Device Trust
  async getDevices(userId?: string): Promise<{ devices: Array<Record<string, unknown>>; total: number; user_id: string }> {
    return this.gw('get_devices', { userId }) as Promise<{ devices: Array<Record<string, unknown>>; total: number; user_id: string }>;
  }

  async setDeviceTrust(deviceFingerprint: string, trustLevel: 'trusted' | 'unknown' | 'blocked', opts?: { userId?: string; reason?: string }): Promise<{
    success: boolean; user_id: string; device_fingerprint: string; trust_level: string;
  }> {
    return this.gw('set_device_trust', { deviceFingerprint, trustLevel, ...opts }) as Promise<{ success: boolean; user_id: string; device_fingerprint: string; trust_level: string }>;
  }

  async labelDevice(deviceFingerprint: string, label: string): Promise<{ success: boolean }> {
    return this.gw('label_device', { deviceFingerprint, label }) as Promise<{ success: boolean }>;
  }

  // Security
  async checkSuspicious(sessionId: string): Promise<{
    session_id: string; risk_score: number;
    findings: Array<{ check: string; risk: number; detail: string }>;
    recommended_action: string;
  }> {
    return this.gw('check_suspicious', { sessionId }) as Promise<{ session_id: string; risk_score: number; findings: Array<{ check: string; risk: number; detail: string }>; recommended_action: string }>;
  }

  async checkIpRules(ip: string, role?: string, portal?: string): Promise<{
    allowed: boolean; matched_rule: Record<string, unknown> | null; reason?: string;
  }> {
    return this.gw('check_ip_rules', { ip, role, portal }) as Promise<{ allowed: boolean; matched_rule: Record<string, unknown> | null; reason?: string }>;
  }

  async forceReauth(sessionId: string): Promise<{ success: boolean; session_id: string; reauth_deadline: string }> {
    return this.gw('force_reauth', { sessionId }) as Promise<{ success: boolean; session_id: string; reauth_deadline: string }>;
  }

  // Replay + Forensics
  async getReplay(sessionId: string): Promise<{
    session_id: string; session: Record<string, unknown> | null;
    timeline: Array<Record<string, unknown>>; event_count: number;
  }> {
    return this.gw('get_replay', { sessionId }) as Promise<{ session_id: string; session: Record<string, unknown> | null; timeline: Array<Record<string, unknown>>; event_count: number }>;
  }

  async getForensics(userId: string, opts?: { from?: string; to?: string }): Promise<{
    user: Record<string, unknown> | null;
    period: { from: string; to: string };
    summary: Record<string, unknown>;
    sessions: Array<Record<string, unknown>>;
    devices: Array<Record<string, unknown>>;
    activity_log: Array<Record<string, unknown>>;
    ip_trail: string[]; country_trail: string[];
  }> {
    return this.gw('get_forensics', { userId, ...opts }) as Promise<{ user: Record<string, unknown> | null; period: { from: string; to: string }; summary: Record<string, unknown>; sessions: Array<Record<string, unknown>>; devices: Array<Record<string, unknown>>; activity_log: Array<Record<string, unknown>>; ip_trail: string[]; country_trail: string[] }>;
  }

  // Config
  async getLimits(): Promise<{ limits: Array<Record<string, unknown>> }> {
    return this.gw('get_limits') as Promise<{ limits: Array<Record<string, unknown>> }>;
  }

  async setLimits(role: string, config: {
    portal?: string; max_concurrent?: number; session_ttl_hours?: number;
    idle_timeout_minutes?: number; idle_warning_minutes?: number;
    force_mfa_on_new_device?: boolean; require_reauth_for_sensitive?: boolean; reauth_ttl_minutes?: number;
  }): Promise<{ success: boolean; role: string; portal: string }> {
    return this.gw('set_limits', { role, ...config }) as Promise<{ success: boolean; role: string; portal: string }>;
  }

  // Analytics + Activity
  async getAnalytics(period?: '1d' | '7d' | '30d' | '90d'): Promise<Record<string, unknown>> {
    return this.gw('get_analytics', { period }) as Promise<Record<string, unknown>>;
  }

  async getActivity(opts?: {
    userId?: string; sessionId?: string; eventType?: string;
    from?: string; to?: string; limit?: number; offset?: number;
  }): Promise<{ activity: Array<Record<string, unknown>>; total: number; limit: number; offset: number }> {
    return this.gw('get_activity', opts || {}) as Promise<{ activity: Array<Record<string, unknown>>; total: number; limit: number; offset: number }>;
  }

  async cleanup(): Promise<{ success: boolean; stats: Record<string, number> }> {
    return this.gw('cleanup') as Promise<{ success: boolean; stats: Record<string, number> }>;
  }
}

// ─── Event Capture SDK ───────────────────────────────────────────────────────

export class EventCaptureSDK {
  constructor(private client: BaseSDKClient) {}

  private gw(serviceAction: string, payload: Record<string, unknown> = {}) {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'event_capture', serviceAction, payload },
    });
  }

  // Core
  async capture(eventType: string, payload: Record<string, unknown> = {}, opts?: {
    source?: string; correlationId?: string; idempotencyKey?: string; severity?: string;
    entityType?: string; entityId?: string; userId?: string; sessionId?: string;
  }): Promise<{
    captured: boolean; capture_id: string; correlation_id: string; routed_to: string[];
    enriched: string[]; transformed: boolean; priority: string;
    deduplicated?: boolean; sampled_out?: boolean; rate_limited?: boolean;
  }> {
    return this.gw('capture', { eventType, payload, ...opts }) as ReturnType<EventCaptureSDK['capture']>;
  }

  async captureBatch(events: Array<{ eventType: string; payload?: Record<string, unknown>; [key: string]: unknown }>): Promise<{
    captured: number; deduplicated: number; sampled_out: number; rate_limited: number; errors: number; total: number;
  }> {
    return this.gw('capture_batch', { events }) as ReturnType<EventCaptureSDK['captureBatch']>;
  }

  async replay(opts: { captureIds?: string[] } | { eventType: string; from: string; to: string }): Promise<{
    replayed: number; failed: number; total: number;
  }> {
    return this.gw('replay', opts) as ReturnType<EventCaptureSDK['replay']>;
  }

  // Rules
  async getRules(): Promise<{ rules: Array<Record<string, unknown>> }> {
    return this.gw('get_rules') as Promise<{ rules: Array<Record<string, unknown>> }>;
  }

  async saveRule(rule: Record<string, unknown>): Promise<{ success: boolean; rule_id: string }> {
    return this.gw('save_rule', rule) as Promise<{ success: boolean; rule_id: string }>;
  }

  async deleteRule(ruleId: string): Promise<{ success: boolean }> {
    return this.gw('delete_rule', { ruleId }) as Promise<{ success: boolean }>;
  }

  async testRule(eventType: string, payload?: Record<string, unknown>, opts?: { portal?: string; severity?: string }): Promise<{
    matched_rule: Record<string, unknown> | null; would_route_to: string[];
    would_enrich: Record<string, boolean>; would_sample: boolean; sample_rate: number;
    transform_preview: Record<string, unknown> | null; event_priority: string;
  }> {
    return this.gw('test_rule', { eventType, payload, ...opts }) as ReturnType<EventCaptureSDK['testRule']>;
  }

  // Schema
  async getSchemas(eventType?: string): Promise<{ schemas: Array<Record<string, unknown>> }> {
    return this.gw('get_schemas', { eventType }) as Promise<{ schemas: Array<Record<string, unknown>> }>;
  }

  async saveSchema(eventType: string, payloadSchema: Record<string, unknown>, opts?: {
    examplePayload?: Record<string, unknown>; breakingChanges?: unknown[]; migrationGuide?: string;
  }): Promise<{ success: boolean; event_type: string; version: number }> {
    return this.gw('save_schema', { event_type: eventType, payload_schema: payloadSchema, ...opts }) as ReturnType<EventCaptureSDK['saveSchema']>;
  }

  async validatePayload(eventType: string, payload: Record<string, unknown>): Promise<{
    valid: boolean; errors?: string[]; schema_version: number | null;
  }> {
    return this.gw('validate_payload', { eventType, payload }) as ReturnType<EventCaptureSDK['validatePayload']>;
  }

  async checkCompatibility(eventType: string, version1?: number, version2?: number): Promise<{
    compatible: boolean; changes: Array<{ field: string; change: string }>;
  }> {
    return this.gw('check_compatibility', { event_type: eventType, version1, version2 }) as ReturnType<EventCaptureSDK['checkCompatibility']>;
  }

  // Metrics
  async getMetrics(period?: '1h' | '24h' | '7d'): Promise<{
    period: string; buckets: Array<Record<string, unknown>>; totals: Record<string, number>;
  }> {
    return this.gw('get_metrics', { period }) as ReturnType<EventCaptureSDK['getMetrics']>;
  }

  async getTopEvents(period?: '1h' | '24h' | '7d'): Promise<{
    period: string; events: Array<{ type: string; count: number; avg_ms: number; error_rate: number }>;
  }> {
    return this.gw('get_top_events', { period }) as ReturnType<EventCaptureSDK['getTopEvents']>;
  }

  async getCaptureLog(opts?: {
    eventType?: string; correlationId?: string; source?: string;
    from?: string; to?: string; errorsOnly?: boolean; limit?: number; offset?: number;
  }): Promise<{ log: Array<Record<string, unknown>>; total: number; limit: number; offset: number }> {
    return this.gw('get_capture_log', opts || {}) as ReturnType<EventCaptureSDK['getCaptureLog']>;
  }

  async getPipelineHealth(): Promise<{
    events_per_min: number; total_last_5min: number; error_rate_pct: number;
    dedup_rate_pct: number; rate_limit_hits: number; avg_routing_ms: number; aggregation_buffer_size: number;
  }> {
    return this.gw('get_pipeline_health') as ReturnType<EventCaptureSDK['getPipelineHealth']>;
  }

  // Correlation
  async getCorrelation(correlationId: string): Promise<{ correlation: Record<string, unknown> }> {
    return this.gw('get_correlation', { correlationId }) as Promise<{ correlation: Record<string, unknown> }>;
  }

  async getEntityEvents(entityType: string, entityId: string): Promise<{
    entity: { type: string; id: string };
    audit_events: Array<Record<string, unknown>>;
    correlations: Array<Record<string, unknown>>;
    capture_log: Array<Record<string, unknown>>;
  }> {
    return this.gw('get_entity_events', { entityType, entityId }) as ReturnType<EventCaptureSDK['getEntityEvents']>;
  }

  // Retention
  async getRetention(): Promise<{ policies: Array<Record<string, unknown>> }> {
    return this.gw('get_retention') as Promise<{ policies: Array<Record<string, unknown>> }>;
  }

  async saveRetention(eventPattern: string, target: string, retentionDays: number, opts?: {
    archiveBeforeDelete?: boolean;
  }): Promise<{ success: boolean }> {
    return this.gw('save_retention', { event_pattern: eventPattern, target, retention_days: retentionDays, ...opts }) as Promise<{ success: boolean }>;
  }

  // Stream
  async getStreamConfig(): Promise<{ event_types: string[] }> {
    return this.gw('stream_config', { subAction: 'get' }) as Promise<{ event_types: string[] }>;
  }

  async setStreamConfig(eventTypes: string[]): Promise<{ success: boolean; event_types: string[] }> {
    return this.gw('stream_config', { subAction: 'set', event_types: eventTypes }) as Promise<{ success: boolean; event_types: string[] }>;
  }
}

// ─── Integration Orchestrator SDK ────────────────────────────────────────────

export class IntegrationOrchestratorSDK {
  constructor(private client: BaseSDKClient) {}

  private gw(serviceAction: string, payload: Record<string, unknown> = {}) {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'integration_orchestrator', serviceAction, payload },
    });
  }

  // Workflow Management
  async getWorkflows(opts?: { trigger_type?: string; entity_type?: string }): Promise<{ workflows: Array<Record<string, unknown>> }> {
    return this.gw('get_workflows', opts || {}) as Promise<{ workflows: Array<Record<string, unknown>> }>;
  }
  async saveWorkflow(workflow: Record<string, unknown>): Promise<{ success: boolean; workflow_id: string; version: number }> {
    return this.gw('save_workflow', workflow) as Promise<{ success: boolean; workflow_id: string; version: number }>;
  }
  async deleteWorkflow(name: string): Promise<{ success: boolean }> {
    return this.gw('delete_workflow', { name }) as Promise<{ success: boolean }>;
  }
  async getWorkflowVersions(name: string): Promise<{ versions: Array<Record<string, unknown>> }> {
    return this.gw('get_workflow_versions', { name }) as Promise<{ versions: Array<Record<string, unknown>> }>;
  }
  async cloneWorkflow(sourceWorkflowId: string, newName: string): Promise<{ success: boolean; workflow_id: string }> {
    return this.gw('clone_workflow', { sourceWorkflowId, newName }) as Promise<{ success: boolean; workflow_id: string }>;
  }

  // Execution
  async runWorkflow(workflowId: string, opts?: { entityType?: string; entityId?: string; dry_run?: boolean; triggerContext?: Record<string, unknown> }): Promise<{ run_id: string; status: string }> {
    return this.gw('run_workflow', { workflowId, ...opts }) as Promise<{ run_id: string; status: string }>;
  }
  async getRun(runId: string): Promise<{ run: Record<string, unknown> }> {
    return this.gw('get_run', { runId }) as Promise<{ run: Record<string, unknown> }>;
  }
  async getRuns(opts?: { workflowId?: string; entityType?: string; status?: string; limit?: number; offset?: number }): Promise<{ runs: Array<Record<string, unknown>>; total: number }> {
    return this.gw('get_runs', opts || {}) as Promise<{ runs: Array<Record<string, unknown>>; total: number }>;
  }
  async cancelRun(runId: string): Promise<{ success: boolean }> {
    return this.gw('cancel_run', { runId }) as Promise<{ success: boolean }>;
  }
  async retryRun(runId: string): Promise<{ success: boolean; resuming_from: string }> {
    return this.gw('retry_run', { runId }) as Promise<{ success: boolean; resuming_from: string }>;
  }
  async webhookCallback(path: string, payload?: Record<string, unknown>): Promise<{ success: boolean; run_id: string }> {
    return this.gw('webhook_callback', { path, payload }) as Promise<{ success: boolean; run_id: string }>;
  }
  async approveStep(runId: string, approved: boolean, opts?: { approvedBy?: string; rejectReason?: string }): Promise<{ success: boolean }> {
    return this.gw('approve_step', { runId, approved, ...opts }) as Promise<{ success: boolean }>;
  }
  async getTimeline(runId: string): Promise<{ run_id: string; timeline: Array<Record<string, unknown>>; total_duration_ms: number }> {
    return this.gw('get_timeline', { runId }) as Promise<{ run_id: string; timeline: Array<Record<string, unknown>>; total_duration_ms: number }>;
  }

  // Token Lifecycle
  async getTokens(): Promise<{ tokens: Array<Record<string, unknown>> }> {
    return this.gw('get_tokens') as Promise<{ tokens: Array<Record<string, unknown>> }>;
  }
  async refreshToken(connectionId: string): Promise<{ success: boolean }> {
    return this.gw('refresh_token', { connectionId }) as Promise<{ success: boolean }>;
  }

  // Rate Budgets
  async getBudgets(): Promise<{ budgets: Array<Record<string, unknown>> }> {
    return this.gw('get_budgets') as Promise<{ budgets: Array<Record<string, unknown>> }>;
  }
  async checkBudget(providerKey: string, count?: number): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number }> {
    return this.gw('check_budget', { providerKey, count }) as Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number }>;
  }
  async recordCall(providerKey: string, success: boolean, responseMs: number, costPence?: number, was429?: boolean): Promise<{ success: boolean }> {
    return this.gw('record_call', { providerKey, success, responseMs, costPence, was429 }) as Promise<{ success: boolean }>;
  }

  // SLA + Dependencies
  async getSla(): Promise<{ providers: Array<Record<string, unknown>> }> {
    return this.gw('get_sla') as Promise<{ providers: Array<Record<string, unknown>> }>;
  }
  async getProviderDependencies(): Promise<{ dependencies: Array<Record<string, unknown>> }> {
    return this.gw('get_provider_dependencies') as Promise<{ dependencies: Array<Record<string, unknown>> }>;
  }
  async saveProviderDependency(dep: Record<string, unknown>): Promise<{ success: boolean }> {
    return this.gw('save_provider_dependency', dep) as Promise<{ success: boolean }>;
  }
  async getImpactAnalysis(providerKey: string): Promise<{ provider: string; affected_workflows: Array<Record<string, unknown>>; impact_level: string }> {
    return this.gw('get_impact_analysis', { providerKey }) as Promise<{ provider: string; affected_workflows: Array<Record<string, unknown>>; impact_level: string }>;
  }

  // Freshness
  async getFreshness(opts?: { entityType?: string; entityId?: string; staleOnly?: boolean }): Promise<{ scores: Array<Record<string, unknown>> }> {
    return this.gw('get_freshness', opts || {}) as Promise<{ scores: Array<Record<string, unknown>> }>;
  }
  async triggerRefresh(limit?: number): Promise<{ stale_count: number; triggered: number }> {
    return this.gw('trigger_refresh', { limit }) as Promise<{ stale_count: number; triggered: number }>;
  }

  // Health + Cost
  async getHealth(): Promise<Record<string, unknown>> {
    return this.gw('get_health') as Promise<Record<string, unknown>>;
  }
  async getCostReport(period?: '7d' | '30d' | '90d'): Promise<Record<string, unknown>> {
    return this.gw('get_cost_report', { period }) as Promise<Record<string, unknown>>;
  }
  async forecastCost(workflowId: string, entityCount: number): Promise<{ estimated_total_pence: number; per_entity_pence: number; confidence: string; breakdown: Array<Record<string, unknown>> }> {
    return this.gw('forecast_cost', { workflowId, entityCount }) as Promise<{ estimated_total_pence: number; per_entity_pence: number; confidence: string; breakdown: Array<Record<string, unknown>> }>;
  }

  // Reconciliation
  async reconcile(entityType: string, entityId: string, fields?: string[]): Promise<{ fields_checked: number; conflicts_found: number; results: Array<Record<string, unknown>> }> {
    return this.gw('reconcile', { entityType, entityId, fields }) as Promise<{ fields_checked: number; conflicts_found: number; results: Array<Record<string, unknown>> }>;
  }
  async getConflicts(opts?: { entityType?: string; severity?: string; unresolvedOnly?: boolean; limit?: number; offset?: number }): Promise<{ conflicts: Array<Record<string, unknown>>; total: number }> {
    return this.gw('get_conflicts', opts || {}) as Promise<{ conflicts: Array<Record<string, unknown>>; total: number }>;
  }

  // Analytics
  async getWorkflowAnalytics(): Promise<{ analytics: Array<Record<string, unknown>> }> {
    return this.gw('get_workflow_analytics') as Promise<{ analytics: Array<Record<string, unknown>> }>;
  }
  async getStepAnalytics(): Promise<{ steps: Record<string, unknown> }> {
    return this.gw('get_step_analytics') as Promise<{ steps: Record<string, unknown> }>;
  }

  // Cache
  async getCacheStats(): Promise<{ cache_hits_7d: number; api_calls_7d: number; hit_rate_pct: number; estimated_savings_pence: number }> {
    return this.gw('get_cache_stats') as Promise<{ cache_hits_7d: number; api_calls_7d: number; hit_rate_pct: number; estimated_savings_pence: number }>;
  }
  async invalidateCache(providerKey?: string): Promise<{ success: boolean }> {
    return this.gw('invalidate_cache', { providerKey }) as Promise<{ success: boolean }>;
  }
}

// ─── Data Export SDK ─────────────────────────────────────────────────────────

export class DataExportSDK {
  constructor(private client: BaseSDKClient) {}

  private gw(serviceAction: string, payload: Record<string, unknown> = {}) {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'data_export', serviceAction, payload },
    });
  }

  // Core
  async export(opts: { templateId?: string; sourceType?: string; sourceConfig?: Record<string, unknown>; format?: string; maxRows?: number }): Promise<{ job_id: string; status: string }> {
    return this.gw('export', opts) as Promise<{ job_id: string; status: string }>;
  }
  async exportBatch(exports: Array<Record<string, unknown>>): Promise<{ job_ids: string[]; total: number; succeeded: number }> {
    return this.gw('export_batch', { exports }) as Promise<{ job_ids: string[]; total: number; succeeded: number }>;
  }
  async getJob(jobId: string, download?: boolean): Promise<{ job: Record<string, unknown> }> {
    return this.gw('get_job', { jobId, download }) as Promise<{ job: Record<string, unknown> }>;
  }
  async getJobs(opts?: { templateId?: string; status?: string; format?: string; limit?: number; offset?: number }): Promise<{ jobs: Array<Record<string, unknown>>; total: number }> {
    return this.gw('get_jobs', opts || {}) as Promise<{ jobs: Array<Record<string, unknown>>; total: number }>;
  }

  // Templates
  async getTemplates(opts?: { category?: string; format?: string; scheduledOnly?: boolean }): Promise<{ templates: Array<Record<string, unknown>> }> {
    return this.gw('get_templates', opts || {}) as Promise<{ templates: Array<Record<string, unknown>> }>;
  }
  async saveTemplate(template: Record<string, unknown>): Promise<{ success: boolean }> {
    return this.gw('save_template', template) as Promise<{ success: boolean }>;
  }
  async deleteTemplate(templateId: string): Promise<{ success: boolean }> {
    return this.gw('delete_template', { templateId }) as Promise<{ success: boolean }>;
  }
  async preview(templateId: string): Promise<{ preview: Array<Record<string, unknown>>; total_preview: number }> {
    return this.gw('preview', { templateId }) as Promise<{ preview: Array<Record<string, unknown>>; total_preview: number }>;
  }

  // Scheduling
  async getSchedule(): Promise<{ schedules: Array<Record<string, unknown>> }> {
    return this.gw('get_schedule') as Promise<{ schedules: Array<Record<string, unknown>> }>;
  }

  // Delivery
  async deliver(jobId: string, deliveryType: string, target: string): Promise<{ success: boolean }> {
    return this.gw('deliver', { jobId, deliveryType, target }) as Promise<{ success: boolean }>;
  }
  async getDeliveries(jobId: string): Promise<{ deliveries: Array<Record<string, unknown>> }> {
    return this.gw('get_deliveries', { jobId }) as Promise<{ deliveries: Array<Record<string, unknown>> }>;
  }

  // Approval
  async approveExport(jobId: string, approved: boolean): Promise<{ success: boolean }> {
    return this.gw('approve_export', { jobId, approved }) as Promise<{ success: boolean }>;
  }
  async getPendingApprovals(): Promise<{ pending: Array<Record<string, unknown>> }> {
    return this.gw('get_pending_approvals') as Promise<{ pending: Array<Record<string, unknown>> }>;
  }

  // Diff + Delta
  async diffExports(jobId1: string, jobId2: string): Promise<Record<string, unknown>> {
    return this.gw('diff_exports', { jobId1, jobId2 }) as Promise<Record<string, unknown>>;
  }
  async getDeltaStatus(templateId: string): Promise<{ delta_status: Record<string, unknown> }> {
    return this.gw('get_delta_status', { templateId }) as Promise<{ delta_status: Record<string, unknown> }>;
  }

  // Quotas
  async getQuotas(): Promise<{ quotas: Array<Record<string, unknown>> }> {
    return this.gw('get_quotas') as Promise<{ quotas: Array<Record<string, unknown>> }>;
  }
  async checkQuota(format?: string, rows?: number): Promise<{ allowed: boolean; remaining_today?: number; remaining_hour?: number }> {
    return this.gw('check_quota', { format, rows }) as Promise<{ allowed: boolean; remaining_today?: number; remaining_hour?: number }>;
  }

  // Downloads
  async getDownloads(opts?: { jobId?: string; userId?: string }): Promise<{ downloads: Array<Record<string, unknown>> }> {
    return this.gw('get_downloads', opts || {}) as Promise<{ downloads: Array<Record<string, unknown>> }>;
  }
  async getDownloadAnomalies(): Promise<{ anomalies: Array<Record<string, unknown>> }> {
    return this.gw('get_download_anomalies') as Promise<{ anomalies: Array<Record<string, unknown>> }>;
  }

  // Formats
  async getFormats(): Promise<{ formats: Array<Record<string, unknown>> }> {
    return this.gw('get_formats') as Promise<{ formats: Array<Record<string, unknown>> }>;
  }
  async convert(jobId: string, targetFormat: string): Promise<{ job_id: string }> {
    return this.gw('convert', { jobId, targetFormat }) as Promise<{ job_id: string }>;
  }

  // System
  async getStats(): Promise<Record<string, unknown>> {
    return this.gw('get_stats') as Promise<Record<string, unknown>>;
  }

  // Integration
  async registerAsWorkflowStep(templateId?: string): Promise<{ step_config: Record<string, unknown> }> {
    return this.gw('register_as_workflow_step', { templateId }) as Promise<{ step_config: Record<string, unknown> }>;
  }
  async getWatermarkOptions(): Promise<{ watermarks: Array<Record<string, unknown>> }> {
    return this.gw('get_watermark_options') as Promise<{ watermarks: Array<Record<string, unknown>> }>;
  }
}

// ─── Webhook Inbound SDK ─────────────────────────────────────────────────────

export class WebhookInboundSDK {
  constructor(private client: BaseSDKClient) {}

  private gw(serviceAction: string, payload: Record<string, unknown> = {}) {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'webhook_inbound', serviceAction, payload },
    });
  }

  // Core
  async receive(path: string, rawBody: string, headers: Record<string, string>, sourceIp?: string): Promise<Record<string, unknown>> {
    return this.gw('receive', { path, rawBody, headers, sourceIp }) as Promise<Record<string, unknown>>;
  }
  async verifyEndpoint(path: string, challenge?: string): Promise<Record<string, unknown>> {
    return this.gw('verify_endpoint', { path, challenge }) as Promise<Record<string, unknown>>;
  }
  async replay(eventId: string): Promise<{ replayed: boolean; result: Record<string, unknown> }> {
    return this.gw('replay', { eventId }) as Promise<{ replayed: boolean; result: Record<string, unknown> }>;
  }

  // Endpoints
  async getEndpoints(): Promise<{ endpoints: Array<Record<string, unknown>> }> {
    return this.gw('get_endpoints') as Promise<{ endpoints: Array<Record<string, unknown>> }>;
  }
  async saveEndpoint(endpoint: Record<string, unknown>): Promise<{ success: boolean; path: string; secret: string }> {
    return this.gw('save_endpoint', endpoint) as Promise<{ success: boolean; path: string; secret: string }>;
  }
  async deleteEndpoint(endpointId: string): Promise<{ success: boolean }> {
    return this.gw('delete_endpoint', { endpointId }) as Promise<{ success: boolean }>;
  }
  async testEndpoint(path: string, payload?: Record<string, unknown>, headers?: Record<string, string>): Promise<Record<string, unknown>> {
    return this.gw('test_endpoint', { path, payload, headers }) as Promise<Record<string, unknown>>;
  }

  // Secret Rotation
  async rotateSecret(endpointId: string, graceHours?: number): Promise<{ success: boolean; new_secret: string; grace_period_until: string }> {
    return this.gw('rotate_secret', { endpointId, graceHours }) as Promise<{ success: boolean; new_secret: string; grace_period_until: string }>;
  }
  async completeRotation(endpointId: string): Promise<{ success: boolean }> {
    return this.gw('complete_rotation', { endpointId }) as Promise<{ success: boolean }>;
  }

  // Transform Templates
  async getTransformTemplates(): Promise<{ templates: Array<Record<string, unknown>> }> {
    return this.gw('get_transform_templates') as Promise<{ templates: Array<Record<string, unknown>> }>;
  }
  async saveTransformTemplate(template: Record<string, unknown>): Promise<{ success: boolean }> {
    return this.gw('save_transform_template', template) as Promise<{ success: boolean }>;
  }

  // Providers
  async getProviders(): Promise<{ providers: Array<Record<string, unknown>> }> {
    return this.gw('get_providers') as Promise<{ providers: Array<Record<string, unknown>> }>;
  }
  async saveProvider(provider: Record<string, unknown>): Promise<{ success: boolean }> {
    return this.gw('save_provider', provider) as Promise<{ success: boolean }>;
  }

  // Monitoring
  async getEvents(opts?: { endpointId?: string; eventType?: string; status?: string; limit?: number; offset?: number }): Promise<{ events: Array<Record<string, unknown>>; total: number }> {
    return this.gw('get_events', opts || {}) as Promise<{ events: Array<Record<string, unknown>>; total: number }>;
  }
  async getMetrics(period?: '1h' | '24h' | '7d', endpointId?: string): Promise<{ metrics: Array<Record<string, unknown>> }> {
    return this.gw('get_metrics', { period, endpointId }) as Promise<{ metrics: Array<Record<string, unknown>> }>;
  }
  async getHealth(): Promise<{ endpoints: Array<Record<string, unknown>>; total: number; healthy: number; failing: number }> {
    return this.gw('get_health') as Promise<{ endpoints: Array<Record<string, unknown>>; total: number; healthy: number; failing: number }>;
  }

  // System
  async retryFailed(endpointId: string, from?: string, to?: string): Promise<{ found: number; replayed: number }> {
    return this.gw('retry_failed', { endpointId, from, to }) as Promise<{ found: number; replayed: number }>;
  }
  async getStats(): Promise<Record<string, unknown>> {
    return this.gw('get_stats') as Promise<Record<string, unknown>>;
  }
}

// ─── Warehouse Aggregator SDK ─────────────────────────────────────────���──────

export class WarehouseAggregatorSDK {
  constructor(private client: BaseSDKClient) {}

  private gw(serviceAction: string, payload: Record<string, unknown> = {}) {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'warehouse_aggregator', serviceAction, payload },
    });
  }

  // Pipelines
  async getPipelines(opts?: { pipelineType?: string; realtimeOnly?: boolean }): Promise<{ pipelines: Array<Record<string, unknown>> }> {
    return this.gw('get_pipelines', opts || {}) as Promise<{ pipelines: Array<Record<string, unknown>> }>;
  }
  async savePipeline(pipeline: Record<string, unknown>): Promise<{ success: boolean; version: number }> {
    return this.gw('save_pipeline', pipeline) as Promise<{ success: boolean; version: number }>;
  }
  async deletePipeline(name: string): Promise<{ success: boolean }> {
    return this.gw('delete_pipeline', { name }) as Promise<{ success: boolean }>;
  }
  async getDependencyGraph(): Promise<{ graph: Array<Record<string, unknown>> }> {
    return this.gw('get_dependency_graph') as Promise<{ graph: Array<Record<string, unknown>> }>;
  }
  async getPipelineVersions(name: string): Promise<{ versions: Array<Record<string, unknown>> }> {
    return this.gw('get_pipeline_versions', { name }) as Promise<{ versions: Array<Record<string, unknown>> }>;
  }

  // Execution
  async runPipeline(pipelineId: string, opts?: { periodStart?: string; periodEnd?: string }): Promise<Record<string, unknown>> {
    return this.gw('run_pipeline', { pipelineId, ...opts }) as Promise<Record<string, unknown>>;
  }
  async backfill(pipelineId: string, fromDate: string, toDate: string): Promise<Record<string, unknown>> {
    return this.gw('backfill', { pipelineId, fromDate, toDate }) as Promise<Record<string, unknown>>;
  }
  async dryRun(pipelineId: string, periodStart?: string): Promise<Record<string, unknown>> {
    return this.gw('dry_run', { pipelineId, periodStart }) as Promise<Record<string, unknown>>;
  }
  async getRuns(opts?: { pipelineId?: string; status?: string; limit?: number; offset?: number }): Promise<{ runs: Array<Record<string, unknown>>; total: number }> {
    return this.gw('get_runs', opts || {}) as Promise<{ runs: Array<Record<string, unknown>>; total: number }>;
  }
  async retryFailed(runId: string): Promise<Record<string, unknown>> {
    return this.gw('retry_failed', { runId }) as Promise<Record<string, unknown>>;
  }

  // Custom Metrics
  async getCustomMetrics(): Promise<{ metrics: Array<Record<string, unknown>> }> {
    return this.gw('get_custom_metrics') as Promise<{ metrics: Array<Record<string, unknown>> }>;
  }
  async saveCustomMetric(metric: Record<string, unknown>): Promise<{ success: boolean }> {
    return this.gw('save_custom_metric', metric) as Promise<{ success: boolean }>;
  }

  // Views
  async getViews(): Promise<{ views: Array<Record<string, unknown>> }> {
    return this.gw('get_views') as Promise<{ views: Array<Record<string, unknown>> }>;
  }
  async saveView(view: Record<string, unknown>): Promise<{ success: boolean }> {
    return this.gw('save_view', view) as Promise<{ success: boolean }>;
  }
  async refreshView(viewId: string): Promise<{ success: boolean }> {
    return this.gw('refresh_view', { viewId }) as Promise<{ success: boolean }>;
  }

  // Anomalies
  async getAnomalies(opts?: { severity?: string; pipelineId?: string; unacknowledgedOnly?: boolean }): Promise<{ anomalies: Array<Record<string, unknown>> }> {
    return this.gw('get_anomalies', opts || {}) as Promise<{ anomalies: Array<Record<string, unknown>> }>;
  }
  async acknowledgeAnomaly(anomalyId: string): Promise<{ success: boolean }> {
    return this.gw('acknowledge_anomaly', { anomalyId }) as Promise<{ success: boolean }>;
  }

  // Reconciliation
  async getReconciliation(opts?: { passedOnly?: boolean; from?: string }): Promise<{ reconciliations: Array<Record<string, unknown>> }> {
    return this.gw('get_reconciliation', opts || {}) as Promise<{ reconciliations: Array<Record<string, unknown>> }>;
  }

  // Health + Quality
  async getHealth(): Promise<{ pipelines: Array<Record<string, unknown>> }> {
    return this.gw('get_health') as Promise<{ pipelines: Array<Record<string, unknown>> }>;
  }
  async getQuality(): Promise<{ quality: Array<Record<string, unknown>> }> {
    return this.gw('get_quality') as Promise<{ quality: Array<Record<string, unknown>> }>;
  }
  async getFreshness(): Promise<{ freshness: Array<Record<string, unknown>> }> {
    return this.gw('get_freshness') as Promise<{ freshness: Array<Record<string, unknown>> }>;
  }
  async getCostReport(): Promise<Record<string, unknown>> {
    return this.gw('get_cost_report') as Promise<Record<string, unknown>>;
  }
  async getAggStats(): Promise<Record<string, unknown>> {
    return this.gw('get_stats') as Promise<Record<string, unknown>>;
  }
}

// ─── Configuration Engine SDK ────────────────────────────────────────────────

export class ConfigurationEngineSDK {
  constructor(private client: BaseSDKClient) {}

  private gw(serviceAction: string, payload: Record<string, unknown> = {}) {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'configuration_engine', serviceAction, payload },
    });
  }

  // Resolve
  async resolve(configKey: string, opts?: { caseId?: string; jurisdiction?: string }): Promise<Record<string, unknown>> {
    return this.gw('resolve', { configKey, ...opts }) as Promise<Record<string, unknown>>;
  }
  async resolveBatch(configKeys: string[], opts?: { caseId?: string; jurisdiction?: string }): Promise<{ results: Array<Record<string, unknown>> }> {
    return this.gw('resolve_batch', { configKeys, ...opts }) as Promise<{ results: Array<Record<string, unknown>> }>;
  }
  async set(configKey: string, value: unknown, level: string, opts?: { caseId?: string; jurisdiction?: string }): Promise<Record<string, unknown>> {
    return this.gw('set', { configKey, value, level, ...opts }) as Promise<Record<string, unknown>>;
  }
  async setBulk(entries: Array<{ configKey: string; value: unknown; level: string; caseId?: string; jurisdiction?: string }>): Promise<{ success: boolean; applied: number }> {
    return this.gw('set_bulk', { entries }) as Promise<{ success: boolean; applied: number }>;
  }
  async deleteConfig(configKey: string, level: string, caseId?: string): Promise<{ success: boolean }> {
    return this.gw('delete', { configKey, level, caseId }) as Promise<{ success: boolean }>;
  }

  // Search
  async search(query: string): Promise<{ results: Array<Record<string, unknown>> }> {
    return this.gw('search', { query }) as Promise<{ results: Array<Record<string, unknown>> }>;
  }
  async getAll(): Promise<{ configs: Array<Record<string, unknown>> }> {
    return this.gw('get_all') as Promise<{ configs: Array<Record<string, unknown>> }>;
  }
  async getCategories(): Promise<{ categories: Array<{ category: string; count: number }> }> {
    return this.gw('get_categories') as Promise<{ categories: Array<{ category: string; count: number }> }>;
  }
  async getInheritanceTree(configKey: string, opts?: { caseId?: string; jurisdiction?: string }): Promise<Record<string, unknown>> {
    return this.gw('get_inheritance_tree', { configKey, ...opts }) as Promise<Record<string, unknown>>;
  }

  // Schema
  async getSchemas(opts?: { category?: string; config_table?: string }): Promise<{ schemas: Array<Record<string, unknown>> }> {
    return this.gw('get_schemas', opts || {}) as Promise<{ schemas: Array<Record<string, unknown>> }>;
  }
  async saveSchema(schema: Record<string, unknown>): Promise<{ success: boolean }> {
    return this.gw('save_schema', schema) as Promise<{ success: boolean }>;
  }
  async validate(configKey: string, value: unknown): Promise<{ valid: boolean; errors?: string[] }> {
    return this.gw('validate', { configKey, value }) as Promise<{ valid: boolean; errors?: string[] }>;
  }
  async lint(): Promise<{ warnings: Array<Record<string, unknown>>; errors: Array<Record<string, unknown>>; healthy_pct: number }> {
    return this.gw('lint') as Promise<{ warnings: Array<Record<string, unknown>>; errors: Array<Record<string, unknown>>; healthy_pct: number }>;
  }

  // Diff + History
  async diff(mode: string, params?: Record<string, unknown>): Promise<Record<string, unknown>> {
    return this.gw('diff', { mode, ...params }) as Promise<Record<string, unknown>>;
  }
  async compareJurisdictions(jurisdictions: string[]): Promise<Record<string, unknown>> {
    return this.gw('compare_jurisdictions', { jurisdictions }) as Promise<Record<string, unknown>>;
  }
  async getHistory(opts?: { configKey?: string; limit?: number; offset?: number }): Promise<{ history: Array<Record<string, unknown>>; total: number }> {
    return this.gw('get_history', opts || {}) as Promise<{ history: Array<Record<string, unknown>>; total: number }>;
  }
  async rollback(changeId: string): Promise<{ success: boolean }> {
    return this.gw('rollback', { changeId }) as Promise<{ success: boolean }>;
  }

  // Snapshots
  async createSnapshot(label: string, description?: string): Promise<{ success: boolean; snapshot_id: string; config_count: number }> {
    return this.gw('create_snapshot', { label, description }) as Promise<{ success: boolean; snapshot_id: string; config_count: number }>;
  }
  async restoreSnapshot(snapshotId: string, dryRun?: boolean): Promise<Record<string, unknown>> {
    return this.gw('restore_snapshot', { snapshotId, dryRun }) as Promise<Record<string, unknown>>;
  }

  // Import/Export
  async exportConfig(): Promise<Record<string, unknown>> {
    return this.gw('export_config') as Promise<Record<string, unknown>>;
  }
  async importConfig(configs: Record<string, unknown>, dryRun?: boolean): Promise<Record<string, unknown>> {
    return this.gw('import_config', { configs, dryRun }) as Promise<Record<string, unknown>>;
  }
  async applyTemplate(templateId: string, jurisdiction?: string): Promise<{ success: boolean; applied: number }> {
    return this.gw('apply_template', { templateId, jurisdiction }) as Promise<{ success: boolean; applied: number }>;
  }

  // Environments
  async getEnvironments(): Promise<{ environments: Array<Record<string, unknown>> }> {
    return this.gw('get_environments') as Promise<{ environments: Array<Record<string, unknown>> }>;
  }
  async saveEnvironment(name: string, description?: string): Promise<{ success: boolean }> {
    return this.gw('save_environment', { name, description }) as Promise<{ success: boolean }>;
  }
  async promote(fromEnvironment: string, dryRun?: boolean): Promise<Record<string, unknown>> {
    return this.gw('promote', { fromEnvironment, dryRun }) as Promise<Record<string, unknown>>;
  }

  // Approval
  async getPendingApprovals(): Promise<{ pending: Array<Record<string, unknown>> }> {
    return this.gw('get_pending_approvals') as Promise<{ pending: Array<Record<string, unknown>> }>;
  }
  async approveConfigChange(approvalId: string, approved: boolean): Promise<{ success: boolean }> {
    return this.gw('approve_config_change', { approvalId, approved }) as Promise<{ success: boolean }>;
  }

  // Impact + Dashboard
  async analyzeImpact(configKey: string): Promise<Record<string, unknown>> {
    return this.gw('analyze_impact', { configKey }) as Promise<Record<string, unknown>>;
  }
  async getConfigWebhooks(): Promise<{ webhooks: Array<Record<string, unknown>> }> {
    return this.gw('get_config_webhooks') as Promise<{ webhooks: Array<Record<string, unknown>> }>;
  }
  async getDashboard(): Promise<Record<string, unknown>> {
    return this.gw('get_dashboard') as Promise<Record<string, unknown>>;
  }

  // Templates
  async getTemplates(): Promise<{ templates: Array<Record<string, unknown>> }> {
    return this.gw('get_templates') as Promise<{ templates: Array<Record<string, unknown>> }>;
  }
  async saveTemplate(template: Record<string, unknown>): Promise<{ success: boolean }> {
    return this.gw('save_template', template) as Promise<{ success: boolean }>;
  }
}

// ─── Permission Engine SDK ───────────────────────────────────────────────────

export class PermissionEngineSDK {
  constructor(private client: BaseSDKClient) {}

  private gw(serviceAction: string, payload: Record<string, unknown> = {}) {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'permission_engine', serviceAction, payload },
    });
  }

  // Core Evaluation
  async evaluate(permissionKey: string, opts?: { resourceType?: string; resourceId?: string; context?: Record<string, unknown> }): Promise<{ allowed: boolean; reason: string; maskedFields?: Record<string, string> }> {
    return this.gw('evaluate', { permissionKey, ...opts }) as Promise<{ allowed: boolean; reason: string; maskedFields?: Record<string, string> }>;
  }
  async evaluateBatch(permissions: string[], opts?: { resourceType?: string; context?: Record<string, unknown> }): Promise<{ results: Array<Record<string, unknown>> }> {
    return this.gw('evaluate_batch', { permissions, ...opts }) as Promise<{ results: Array<Record<string, unknown>> }>;
  }
  async canAccessResource(resourceType: string, resourceId: string): Promise<{ allowed: boolean; reason: string }> {
    return this.gw('can_access_resource', { resourceType, resourceId }) as Promise<{ allowed: boolean; reason: string }>;
  }
  async getEffective(userId?: string): Promise<Record<string, unknown>> {
    return this.gw('get_effective', { userId }) as Promise<Record<string, unknown>>;
  }
  async maskField(entityType: string, fieldKey: string, value: unknown): Promise<{ masked: boolean; value: string }> {
    return this.gw('mask_field', { entityType, fieldKey, value }) as Promise<{ masked: boolean; value: string }>;
  }

  // Policies
  async getPolicies(opts?: { permissionKey?: string }): Promise<{ policies: Array<Record<string, unknown>> }> {
    return this.gw('get_policies', opts || {}) as Promise<{ policies: Array<Record<string, unknown>> }>;
  }
  async savePolicy(policy: Record<string, unknown>): Promise<{ success: boolean; version: number }> {
    return this.gw('save_policy', policy) as Promise<{ success: boolean; version: number }>;
  }
  async deletePolicy(policyId: string): Promise<{ success: boolean }> {
    return this.gw('delete_policy', { policyId }) as Promise<{ success: boolean }>;
  }
  async testPolicy(conditions: Array<Record<string, unknown>>, effect: string, permissionKey?: string): Promise<Record<string, unknown>> {
    return this.gw('test_policy', { conditions, effect, permissionKey }) as Promise<Record<string, unknown>>;
  }
  async checkConflicts(): Promise<{ conflicts: Array<Record<string, unknown>> }> {
    return this.gw('check_conflicts') as Promise<{ conflicts: Array<Record<string, unknown>> }>;
  }

  // Inheritance + Bundles
  async getInheritance(role?: string): Promise<{ role: string; chain: string[]; depth: number }> {
    return this.gw('get_inheritance', { role }) as Promise<{ role: string; chain: string[]; depth: number }>;
  }
  async saveInheritance(childRole: string, parentRole: string): Promise<{ success: boolean }> {
    return this.gw('save_inheritance', { child_role: childRole, parent_role: parentRole }) as Promise<{ success: boolean }>;
  }
  async getBundles(): Promise<{ bundles: Array<Record<string, unknown>> }> {
    return this.gw('get_bundles') as Promise<{ bundles: Array<Record<string, unknown>> }>;
  }
  async saveBundle(bundle: Record<string, unknown>): Promise<{ success: boolean }> {
    return this.gw('save_bundle', bundle) as Promise<{ success: boolean }>;
  }

  // Delegations
  async delegate(delegateId: string, permissions: string[], expiresAt: string, opts?: { conditions?: Array<Record<string, unknown>> }): Promise<{ success: boolean }> {
    return this.gw('delegate', { delegateId, permissions, expiresAt, ...opts }) as Promise<{ success: boolean }>;
  }
  async getDelegations(userId?: string): Promise<{ delegations: Array<Record<string, unknown>> }> {
    return this.gw('get_delegations', { userId }) as Promise<{ delegations: Array<Record<string, unknown>> }>;
  }
  async revokeDelegation(delegationId: string, reason?: string): Promise<{ success: boolean }> {
    return this.gw('revoke_delegation', { delegationId, reason }) as Promise<{ success: boolean }>;
  }

  // Permission Requests
  async requestPermission(permissionKey: string, reason: string, durationHours?: number): Promise<{ success: boolean }> {
    return this.gw('request_permission', { permissionKey, reason, durationHours }) as Promise<{ success: boolean }>;
  }
  async reviewRequest(requestId: string, approved: boolean, reviewNotes?: string): Promise<{ success: boolean }> {
    return this.gw('review_request', { requestId, approved, reviewNotes }) as Promise<{ success: boolean }>;
  }
  async getRequests(opts?: { status?: string; userId?: string }): Promise<{ requests: Array<Record<string, unknown>> }> {
    return this.gw('get_requests', opts || {}) as Promise<{ requests: Array<Record<string, unknown>> }>;
  }

  // Simulation
  async simulate(userId: string, permissionKey: string, context?: Record<string, unknown>): Promise<Record<string, unknown>> {
    return this.gw('simulate', { userId, permissionKey, context }) as Promise<Record<string, unknown>>;
  }
  async compareUsers(userId1: string, userId2: string): Promise<Record<string, unknown>> {
    return this.gw('compare_users', { userId1, userId2 }) as Promise<Record<string, unknown>>;
  }

  // Masking + Revocation
  async getMaskingRules(): Promise<{ rules: Array<Record<string, unknown>> }> {
    return this.gw('get_masking_rules') as Promise<{ rules: Array<Record<string, unknown>> }>;
  }
  async saveMaskingRule(rule: Record<string, unknown>): Promise<{ success: boolean }> {
    return this.gw('save_masking_rule', rule) as Promise<{ success: boolean }>;
  }
  async revokeAll(userId: string, reason?: string): Promise<{ success: boolean }> {
    return this.gw('revoke_all', { userId, reason }) as Promise<{ success: boolean }>;
  }
  async checkRevocation(userId: string): Promise<{ revoked: boolean }> {
    return this.gw('check_revocation', { userId }) as Promise<{ revoked: boolean }>;
  }

  // Analytics + Dashboard
  async getEvaluationLog(opts?: { userId?: string; deniedOnly?: boolean; limit?: number }): Promise<{ log: Array<Record<string, unknown>>; total: number }> {
    return this.gw('get_evaluation_log', opts || {}) as Promise<{ log: Array<Record<string, unknown>>; total: number }>;
  }
  async getDenyReport(): Promise<Record<string, unknown>> {
    return this.gw('get_deny_report') as Promise<Record<string, unknown>>;
  }
  async getAnalytics(): Promise<Record<string, unknown>> {
    return this.gw('get_analytics') as Promise<Record<string, unknown>>;
  }
  async getDashboard(): Promise<Record<string, unknown>> {
    return this.gw('get_dashboard') as Promise<Record<string, unknown>>;
  }
}

// ─── Module Lifecycle SDK ────────────────────────────────────────────────────

export class ModuleLifecycleSDK {
  constructor(private client: BaseSDKClient) {}

  private gw(serviceAction: string, payload: Record<string, unknown> = {}) {
    return this.client.invoke('kernel-gateway', {
      body: { action: 'route', service: 'module_lifecycle', serviceAction, payload },
    });
  }

  // Portal Registry
  async getPortalModules(opts?: { category?: string; portal_scope?: string }): Promise<{ modules: Array<Record<string, unknown>> }> {
    return this.gw('get_portal_modules', opts || {}) as Promise<{ modules: Array<Record<string, unknown>> }>;
  }
  async getModuleCatalog(): Promise<Record<string, unknown>> {
    return this.gw('get_module_catalog') as Promise<Record<string, unknown>>;
  }

  // Install + Lifecycle
  async install(moduleKey: string, opts?: { companyId?: string; autoResolveDeps?: boolean }): Promise<{ success: boolean; auto_installed?: string[] }> {
    return this.gw('install', { moduleKey, ...opts }) as Promise<{ success: boolean; auto_installed?: string[] }>;
  }
  async upgrade(moduleKey: string, toVersion: string, companyId?: string): Promise<{ success: boolean }> {
    return this.gw('upgrade', { moduleKey, toVersion, companyId }) as Promise<{ success: boolean }>;
  }
  async rollback(moduleKey: string, companyId: string): Promise<{ success: boolean }> {
    return this.gw('rollback', { moduleKey, companyId }) as Promise<{ success: boolean }>;
  }
  async uninstall(moduleKey: string, companyId: string): Promise<{ success: boolean }> {
    return this.gw('uninstall', { moduleKey, companyId }) as Promise<{ success: boolean }>;
  }
  async activateBundle(bundleKey: string, companyId: string): Promise<{ success: boolean; installed: number }> {
    return this.gw('activate_bundle', { bundleKey, companyId }) as Promise<{ success: boolean; installed: number }>;
  }
  async migrateCpToCompany(companyId: string): Promise<{ modules_migrated: number; modules_archived: number }> {
    return this.gw('migrate_cp_to_company', { companyId }) as Promise<{ modules_migrated: number; modules_archived: number }>;
  }
  async getCompanyModules(companyId?: string): Promise<{ modules: Array<Record<string, unknown>> }> {
    return this.gw('get_company_modules', { companyId }) as Promise<{ modules: Array<Record<string, unknown>> }>;
  }

  // Adoption
  async getAdoption(moduleKey: string, companyId: string): Promise<{ adoption: Array<Record<string, unknown>> }> {
    return this.gw('get_adoption', { moduleKey, companyId }) as Promise<{ adoption: Array<Record<string, unknown>> }>;
  }
  async getAdoptionRanking(moduleKey: string): Promise<{ ranking: Array<Record<string, unknown>> }> {
    return this.gw('get_adoption_ranking', { moduleKey }) as Promise<{ ranking: Array<Record<string, unknown>> }>;
  }
  async getFeatureUsage(moduleKey: string, companyId: string): Promise<{ features: Array<Record<string, unknown>> }> {
    return this.gw('get_feature_usage', { moduleKey, companyId }) as Promise<{ features: Array<Record<string, unknown>> }>;
  }

  // Feedback
  async submitFeedback(moduleKey: string, rating: number, comment?: string, companyId?: string): Promise<{ success: boolean; sentiment?: string }> {
    return this.gw('submit_feedback', { moduleKey, rating, comment, companyId }) as Promise<{ success: boolean; sentiment?: string }>;
  }
  async getFeedback(opts?: { moduleKey?: string; companyId?: string; portal?: string }): Promise<{ feedback: Array<Record<string, unknown>>; avg_rating: number }> {
    return this.gw('get_feedback', opts || {}) as Promise<{ feedback: Array<Record<string, unknown>>; avg_rating: number }>;
  }

  // Recommendations
  async getRecommendations(companyId?: string): Promise<{ recommendations: Array<Record<string, unknown>> }> {
    return this.gw('get_recommendations', { companyId }) as Promise<{ recommendations: Array<Record<string, unknown>> }>;
  }
  async dismissRecommendation(recommendationId: string, reason?: string): Promise<{ success: boolean }> {
    return this.gw('dismiss_recommendation', { recommendationId, reason }) as Promise<{ success: boolean }>;
  }

  // Quotas
  async checkQuota(moduleKey: string): Promise<{ allowed: boolean; remaining?: number }> {
    return this.gw('check_quota', { moduleKey }) as Promise<{ allowed: boolean; remaining?: number }>;
  }

  // A/B Tests
  async createAbTest(moduleKey: string, companyId: string, versionA: string, versionB: string, splitPct?: number): Promise<{ success: boolean }> {
    return this.gw('create_ab_test', { moduleKey, companyId, versionA, versionB, splitPct }) as Promise<{ success: boolean }>;
  }
  async concludeAbTest(testId: string, winner: 'a' | 'b'): Promise<{ success: boolean }> {
    return this.gw('conclude_ab_test', { testId, winner }) as Promise<{ success: boolean }>;
  }

  // Compatibility + Health
  async getCompatibility(): Promise<{ compatibility: Array<Record<string, unknown>> }> {
    return this.gw('get_compatibility') as Promise<{ compatibility: Array<Record<string, unknown>> }>;
  }
  async checkHealth(companyId: string): Promise<{ health: Array<Record<string, unknown>> }> {
    return this.gw('check_health', { companyId }) as Promise<{ health: Array<Record<string, unknown>> }>;
  }
  async compareModules(moduleA: string, moduleB: string): Promise<Record<string, unknown>> {
    return this.gw('compare_modules', { moduleA, moduleB }) as Promise<Record<string, unknown>>;
  }

  // Dashboard
  async getModuleDashboard(): Promise<Record<string, unknown>> {
    return this.gw('get_dashboard') as Promise<Record<string, unknown>>;
  }
  async getPortalSummary(): Promise<Record<string, unknown>> {
    return this.gw('get_portal_summary') as Promise<Record<string, unknown>>;
  }
  async getModuleStats(): Promise<Record<string, unknown>> {
    return this.gw('get_stats') as Promise<Record<string, unknown>>;
  }
}

// ─── Template Engine SDK ──────────────────────────────────────────────────
// 44 Actions: Unified Templates — Marketplace, AI Generation, Inheritance,
// Scheduling, Access Control, Dependency Graph, Performance Profiling

export class TemplateEngineSDK {
  private client: BaseSDKClient;
  constructor(client: BaseSDKClient) { this.client = client; }
  private gw(action: string, extra: Record<string, unknown> = {}): Promise<unknown> {
    return this.client.callGateway('template_engine', action, extra);
  }

  // Unified Rendering
  async render(sourceTable: string, templateKey: string, variables?: Record<string, unknown>, opts?: { jurisdiction?: string; language?: string; deviceType?: string }): Promise<Record<string, unknown>> {
    return this.gw('render', { sourceTable, templateKey, variables, ...opts }) as Promise<Record<string, unknown>>;
  }
  async renderBatch(items: Array<{ sourceTable: string; templateKey: string; variables?: Record<string, unknown>; jurisdiction?: string; language?: string }>): Promise<{ results: Array<Record<string, unknown>>; total: number; succeeded: number }> {
    return this.gw('render_batch', { items }) as Promise<{ results: Array<Record<string, unknown>>; total: number; succeeded: number }>;
  }
  async preview(sourceTable: string, templateKey: string, variables?: Record<string, unknown>, opts?: { jurisdiction?: string; language?: string }): Promise<Record<string, unknown>> {
    return this.gw('preview', { sourceTable, templateKey, variables, ...opts }) as Promise<Record<string, unknown>>;
  }
  async validateVariables(sourceTable: string, templateKey: string, variables?: Record<string, unknown>): Promise<{ valid: boolean; required: string[]; missing: string[]; extra: string[] }> {
    return this.gw('validate_variables', { sourceTable, templateKey, variables }) as Promise<{ valid: boolean; required: string[]; missing: string[]; extra: string[] }>;
  }
  async getSupportedTables(): Promise<{ tables: Array<Record<string, unknown>>; total_tables: number }> {
    return this.gw('get_supported_tables') as Promise<{ tables: Array<Record<string, unknown>>; total_tables: number }>;
  }

  // Search + Discovery
  async search(query: string, opts?: { sourceTable?: string; language?: string; limit?: number }): Promise<{ results: Array<Record<string, unknown>>; total: number }> {
    return this.gw('search', { query, ...opts }) as Promise<{ results: Array<Record<string, unknown>>; total: number }>;
  }
  async getAll(opts?: { sourceTable?: string; language?: string; category?: string; limit?: number }): Promise<{ templates: Record<string, Array<Record<string, unknown>>> }> {
    return this.gw('get_all', opts || {}) as Promise<{ templates: Record<string, Array<Record<string, unknown>>> }>;
  }
  async getTemplate(sourceTable: string, templateKey: string, opts?: { jurisdiction?: string; language?: string }): Promise<Record<string, unknown>> {
    return this.gw('get_template', { sourceTable, templateKey, ...opts }) as Promise<Record<string, unknown>>;
  }

  // CRUD
  async saveTemplate(sourceTable: string, templateKey: string, data: Record<string, unknown>, changeSummary?: string): Promise<{ success: boolean; template_id: string; version: number }> {
    return this.gw('save_template', { sourceTable, templateKey, data, changeSummary }) as Promise<{ success: boolean; template_id: string; version: number }>;
  }
  async deleteTemplate(sourceTable: string, templateKey: string): Promise<{ success: boolean }> {
    return this.gw('delete_template', { sourceTable, templateKey }) as Promise<{ success: boolean }>;
  }
  async cloneTemplate(sourceTable: string, templateKey: string, opts?: { newKey?: string; targetJurisdiction?: string; targetLanguage?: string }): Promise<{ success: boolean; cloned_id: string; template_key: string }> {
    return this.gw('clone_template', { sourceTable, templateKey, ...opts }) as Promise<{ success: boolean; cloned_id: string; template_key: string }>;
  }

  // Versioning
  async getVersions(sourceTable: string, templateKey: string, limit?: number): Promise<{ versions: Array<Record<string, unknown>> }> {
    return this.gw('get_versions', { sourceTable, templateKey, limit }) as Promise<{ versions: Array<Record<string, unknown>> }>;
  }
  async rollbackVersion(sourceTable: string, templateKey: string, version: number): Promise<{ success: boolean; new_version: number }> {
    return this.gw('rollback_version', { sourceTable, templateKey, version }) as Promise<{ success: boolean; new_version: number }>;
  }
  async compareVersions(sourceTable: string, templateKey: string, versionA: number, versionB: number): Promise<Record<string, unknown>> {
    return this.gw('compare_versions', { sourceTable, templateKey, versionA, versionB }) as Promise<Record<string, unknown>>;
  }

  // Inheritance
  async getInheritanceChain(sourceTable: string, templateKey: string): Promise<Record<string, unknown>> {
    return this.gw('get_inheritance_chain', { sourceTable, templateKey }) as Promise<Record<string, unknown>>;
  }
  async setInheritance(childTable: string, childKey: string, parentTable: string, parentKey: string, overrideSections?: string[]): Promise<{ success: boolean }> {
    return this.gw('set_inheritance', { childTable, childKey, parentTable, parentKey, overrideSections }) as Promise<{ success: boolean }>;
  }
  async propagateParentChange(parentTable: string, parentKey: string): Promise<{ success: boolean; children_updated: number }> {
    return this.gw('propagate_parent_change', { parentTable, parentKey }) as Promise<{ success: boolean; children_updated: number }>;
  }

  // Partials / Composition
  async getPartials(opts?: { contentType?: string; limit?: number }): Promise<{ partials: Array<Record<string, unknown>> }> {
    return this.gw('get_partials', opts || {}) as Promise<{ partials: Array<Record<string, unknown>> }>;
  }
  async savePartial(partialKey: string, name: string, content: string, opts?: { contentType?: string; variables?: string[]; applicableTables?: string[]; jurisdiction?: string; language?: string }): Promise<{ success: boolean; partial_id: string; version: number }> {
    return this.gw('save_partial', { partialKey, name, content, ...opts }) as Promise<{ success: boolean; partial_id: string; version: number }>;
  }
  async renderPartial(partialKey: string, variables?: Record<string, unknown>): Promise<{ rendered: string; missing_variables: string[] }> {
    return this.gw('render_partial', { partialKey, variables }) as Promise<{ rendered: string; missing_variables: string[] }>;
  }
  async getDependencyGraph(partialKey?: string): Promise<Record<string, unknown>> {
    return this.gw('get_dependency_graph', { partialKey }) as Promise<Record<string, unknown>>;
  }

  // AI Generation
  async generateTemplate(description: string, sourceTable: string, opts?: { jurisdiction?: string; language?: string }): Promise<Record<string, unknown>> {
    return this.gw('generate_template', { description, sourceTable, ...opts }) as Promise<Record<string, unknown>>;
  }
  async suggestImprovements(sourceTable: string, templateKey: string): Promise<Record<string, unknown>> {
    return this.gw('suggest_improvements', { sourceTable, templateKey }) as Promise<Record<string, unknown>>;
  }

  // Marketplace
  async publishToMarketplace(sourceTable: string, templateKey: string, name: string, opts?: { description?: string; category?: string; verticalKey?: string; tags?: string[]; compatibleJurisdictions?: string[]; compatibleLanguages?: string[] }): Promise<{ success: boolean; marketplace_id: string }> {
    return this.gw('publish_to_marketplace', { sourceTable, templateKey, name, ...opts }) as Promise<{ success: boolean; marketplace_id: string }>;
  }
  async browseMarketplace(opts?: { verticalKey?: string; category?: string; language?: string; sortBy?: string; limit?: number; offset?: number }): Promise<{ items: Array<Record<string, unknown>>; total: number }> {
    return this.gw('browse_marketplace', opts || {}) as Promise<{ items: Array<Record<string, unknown>>; total: number }>;
  }
  async installFromMarketplace(marketplaceId: string): Promise<{ success: boolean; template_id: string; template_key: string }> {
    return this.gw('install_from_marketplace', { marketplaceId }) as Promise<{ success: boolean; template_id: string; template_key: string }>;
  }
  async rateMarketplaceTemplate(marketplaceId: string, rating: number, comment?: string): Promise<{ success: boolean }> {
    return this.gw('rate_marketplace_template', { marketplaceId, rating, comment }) as Promise<{ success: boolean }>;
  }
  async getMarketplaceStats(): Promise<Record<string, unknown>> {
    return this.gw('get_marketplace_stats') as Promise<Record<string, unknown>>;
  }

  // Access Control
  async getAccessRules(sourceTable: string, templateKey: string): Promise<Record<string, unknown>> {
    return this.gw('get_access_rules', { sourceTable, templateKey }) as Promise<Record<string, unknown>>;
  }
  async saveAccessRule(sourceTable: string, templateKey: string, opts?: { canViewRoles?: string[]; canEditRoles?: string[]; canRenderRoles?: string[]; canDeleteRoles?: string[]; portalScope?: string }): Promise<{ success: boolean }> {
    return this.gw('save_access_rule', { sourceTable, templateKey, ...opts }) as Promise<{ success: boolean }>;
  }

  // Scheduling
  async createSchedule(sourceTable: string, templateKey: string, name: string, cronExpression: string, opts?: { timezone?: string; variablesConfig?: Record<string, unknown>; deliveryType?: string; recipients?: unknown[]; outputFormat?: string }): Promise<{ success: boolean; schedule_id: string; next_run_at: string }> {
    return this.gw('create_schedule', { sourceTable, templateKey, name, cronExpression, ...opts }) as Promise<{ success: boolean; schedule_id: string; next_run_at: string }>;
  }
  async getSchedules(): Promise<{ schedules: Array<Record<string, unknown>> }> {
    return this.gw('get_schedules') as Promise<{ schedules: Array<Record<string, unknown>> }>;
  }

  // Multi-Language
  async getTranslations(sourceTable: string, templateKey: string): Promise<{ translations: Array<Record<string, unknown>>; languages_present: string[]; languages_missing: string[] }> {
    return this.gw('get_translations', { sourceTable, templateKey }) as Promise<{ translations: Array<Record<string, unknown>>; languages_present: string[]; languages_missing: string[] }>;
  }
  async createTranslation(sourceTable: string, templateKey: string, targetLanguage: string, useAI?: boolean): Promise<{ success: boolean; template_id: string; language: string; ai_translated: boolean }> {
    return this.gw('create_translation', { sourceTable, templateKey, targetLanguage, useAI }) as Promise<{ success: boolean; template_id: string; language: string; ai_translated: boolean }>;
  }
  async getCoverage(sourceTable?: string): Promise<{ coverage: Record<string, Record<string, unknown>> }> {
    return this.gw('get_coverage', { sourceTable }) as Promise<{ coverage: Record<string, Record<string, unknown>> }>;
  }

  // Performance
  async getPerformance(opts?: { sourceTable?: string; days?: number }): Promise<Record<string, unknown>> {
    return this.gw('get_performance', opts || {}) as Promise<Record<string, unknown>>;
  }
  async getOptimizeSuggestions(days?: number): Promise<{ suggestions: Array<Record<string, unknown>>; total: number }> {
    return this.gw('optimize_suggestions', { days }) as Promise<{ suggestions: Array<Record<string, unknown>>; total: number }>;
  }

  // Analytics
  async getAnalytics(sourceTable: string, templateKey: string, days?: number): Promise<Record<string, unknown>> {
    return this.gw('get_analytics', { sourceTable, templateKey, days }) as Promise<Record<string, unknown>>;
  }
  async getUnused(days?: number): Promise<{ unused: Array<Record<string, unknown>>; total: number }> {
    return this.gw('get_unused', { days }) as Promise<{ unused: Array<Record<string, unknown>>; total: number }>;
  }

  // Import/Export
  async exportTemplates(opts?: { sourceTable?: string; includeVersions?: boolean; includePartials?: boolean }): Promise<{ export: Record<string, unknown> }> {
    return this.gw('export_templates', opts || {}) as Promise<{ export: Record<string, unknown> }>;
  }
  async importTemplates(data: Record<string, unknown>, dryRun?: boolean): Promise<Record<string, unknown>> {
    return this.gw('import_templates', { data, dryRun }) as Promise<Record<string, unknown>>;
  }

  // Dashboard
  async getTemplateDashboard(): Promise<Record<string, unknown>> {
    return this.gw('get_dashboard') as Promise<Record<string, unknown>>;
  }
}

// ─── Chat Module SDK (Terminal: Full + Admin + Bulk + Analytics) ───────────

export class ChatModuleSDK {
  private client: BaseSDKClient;
  constructor(client: BaseSDKClient) { this.client = client; }
  private gw(action: string, extra: Record<string, unknown> = {}): Promise<unknown> {
    return this.client.callGateway('chat_module', action, extra);
  }

  // Conversations
  async createConversation(params: { type: string; name?: string; participantUserIds: string[]; isPublic?: boolean; channelCategory?: string; description?: string }): Promise<{ conversation_id: string }> { return this.gw('create_conversation', params) as Promise<{ conversation_id: string }>; }
  async listConversations(params?: Record<string, unknown>): Promise<{ conversations: Array<Record<string, unknown>>; total: number }> { return this.gw('list_conversations', params || {}) as Promise<{ conversations: Array<Record<string, unknown>>; total: number }>; }
  async getConversation(conversationId: string): Promise<Record<string, unknown>> { return this.gw('get_conversation', { conversationId }) as Promise<Record<string, unknown>>; }
  async updateConversation(conversationId: string, updates: Record<string, unknown>): Promise<{ success: boolean }> { return this.gw('update_conversation', { conversationId, ...updates }) as Promise<{ success: boolean }>; }
  async archiveConversation(conversationId: string, archive?: boolean): Promise<{ success: boolean }> { return this.gw('archive_conversation', { conversationId, archive }) as Promise<{ success: boolean }>; }
  async muteConversation(conversationId: string, mute?: boolean, opts?: Record<string, unknown>): Promise<{ success: boolean }> { return this.gw('mute_conversation', { conversationId, mute, ...opts }) as Promise<{ success: boolean }>; }
  async pinConversation(conversationId: string, pin?: boolean): Promise<{ success: boolean }> { return this.gw('pin_conversation', { conversationId, pin }) as Promise<{ success: boolean }>; }

  // Messages
  async sendMessage(params: { conversationId: string; body: string; messageType?: string; replyToMessageId?: string; mentions?: Array<Record<string, unknown>> }): Promise<{ message_id: string }> { return this.gw('send_message', params) as Promise<{ message_id: string }>; }
  async listMessages(conversationId: string, opts?: Record<string, unknown>): Promise<{ messages: Array<Record<string, unknown>>; has_more: boolean }> { return this.gw('list_messages', { conversationId, ...opts }) as Promise<{ messages: Array<Record<string, unknown>>; has_more: boolean }>; }
  async editMessage(messageId: string, body: string): Promise<{ success: boolean }> { return this.gw('edit_message', { messageId, body }) as Promise<{ success: boolean }>; }
  async deleteMessage(messageId: string): Promise<{ success: boolean }> { return this.gw('delete_message', { messageId }) as Promise<{ success: boolean }>; }
  async forwardMessage(messageId: string, targetConversationId: string): Promise<{ message_id: string }> { return this.gw('forward_message', { messageId, targetConversationId }) as Promise<{ message_id: string }>; }
  async pinMessage(messageId: string, pin?: boolean): Promise<{ success: boolean }> { return this.gw('pin_message', { messageId, pin }) as Promise<{ success: boolean }>; }
  async react(messageId: string, emojiCode: string, remove?: boolean): Promise<{ success: boolean }> { return this.gw('react', { messageId, emojiCode, remove }) as Promise<{ success: boolean }>; }
  async getThread(messageId: string): Promise<Record<string, unknown>> { return this.gw('get_thread', { messageId }) as Promise<Record<string, unknown>>; }
  async undoMessage(messageId: string): Promise<{ success: boolean }> { return this.gw('undo_message', { messageId }) as Promise<{ success: boolean }>; }
  async mentionAutocomplete(conversationId: string, query: string): Promise<{ suggestions: Array<Record<string, unknown>> }> { return this.gw('mention_autocomplete', { conversationId, query }) as Promise<{ suggestions: Array<Record<string, unknown>> }>; }

  // Read Receipts
  async markRead(conversationId: string, messageId?: string): Promise<{ success: boolean }> { return this.gw('mark_read', { conversationId, messageId }) as Promise<{ success: boolean }>; }
  async getReadReceipts(messageId: string): Promise<{ receipts: Array<Record<string, unknown>> }> { return this.gw('get_read_receipts', { messageId }) as Promise<{ receipts: Array<Record<string, unknown>> }>; }

  // Participants
  async addParticipant(conversationId: string, userId: string, roleInChat?: string): Promise<{ success: boolean }> { return this.gw('add_participant', { conversationId, userId, roleInChat }) as Promise<{ success: boolean }>; }
  async removeParticipant(conversationId: string, userId: string): Promise<{ success: boolean }> { return this.gw('remove_participant', { conversationId, userId }) as Promise<{ success: boolean }>; }
  async listParticipants(conversationId: string): Promise<{ participants: Array<Record<string, unknown>> }> { return this.gw('list_participants', { conversationId }) as Promise<{ participants: Array<Record<string, unknown>> }>; }

  // Discovery
  async searchPeople(query: string, opts?: Record<string, unknown>): Promise<{ people: Array<Record<string, unknown>> }> { return this.gw('search_people', { query, ...opts }) as Promise<{ people: Array<Record<string, unknown>> }>; }
  async searchGroups(query: string, opts?: Record<string, unknown>): Promise<{ groups: Array<Record<string, unknown>> }> { return this.gw('search_groups', { query, ...opts }) as Promise<{ groups: Array<Record<string, unknown>> }>; }
  async browseChannels(opts?: Record<string, unknown>): Promise<{ channels: Array<Record<string, unknown>> }> { return this.gw('browse_channels', opts || {}) as Promise<{ channels: Array<Record<string, unknown>> }>; }
  async searchMessages(query: string, opts?: Record<string, unknown>): Promise<{ messages: Array<Record<string, unknown>> }> { return this.gw('search_messages', { query, ...opts }) as Promise<{ messages: Array<Record<string, unknown>> }>; }

  // Channels
  async joinChannel(conversationId: string): Promise<{ success: boolean }> { return this.gw('join_channel', { conversationId }) as Promise<{ success: boolean }>; }
  async leaveChannel(conversationId: string): Promise<{ success: boolean }> { return this.gw('leave_channel', { conversationId }) as Promise<{ success: boolean }>; }
  async handleJoinRequest(requestId: string, decision: string): Promise<{ success: boolean }> { return this.gw('handle_join_request', { requestId, decision }) as Promise<{ success: boolean }>; }

  // Presence
  async heartbeat(activeConversationId?: string): Promise<{ success: boolean }> { return this.gw('heartbeat', { activeConversationId, deviceType: 'desktop' }) as Promise<{ success: boolean }>; }
  async setStatus(status: string, customStatusText?: string): Promise<{ success: boolean }> { return this.gw('set_status', { status, customStatusText }) as Promise<{ success: boolean }>; }
  async getPresence(userIds: string[]): Promise<{ presence: Record<string, Record<string, unknown>> }> { return this.gw('get_presence', { userIds }) as Promise<{ presence: Record<string, Record<string, unknown>> }>; }

  // Folders + Labels + Favorites
  async createFolder(name: string, opts?: Record<string, unknown>): Promise<{ folder_id: string }> { return this.gw('create_folder', { name, ...opts }) as Promise<{ folder_id: string }>; }
  async listFolders(): Promise<{ folders: Array<Record<string, unknown>> }> { return this.gw('list_folders') as Promise<{ folders: Array<Record<string, unknown>> }>; }
  async moveToFolder(conversationId: string, folderId: string | null): Promise<{ success: boolean }> { return this.gw('move_to_folder', { conversationId, folderId }) as Promise<{ success: boolean }>; }
  async listLabels(): Promise<{ labels: Array<Record<string, unknown>> }> { return this.gw('list_labels') as Promise<{ labels: Array<Record<string, unknown>> }>; }
  async applyLabel(conversationId: string, labelId: string): Promise<{ success: boolean }> { return this.gw('apply_label', { conversationId, labelId }) as Promise<{ success: boolean }>; }
  async removeLabel(conversationId: string, labelId: string): Promise<{ success: boolean }> { return this.gw('remove_label', { conversationId, labelId }) as Promise<{ success: boolean }>; }
  async addFavorite(entityType: string, entityId: string, note?: string): Promise<{ success: boolean }> { return this.gw('add_favorite', { entityType, entityId, note }) as Promise<{ success: boolean }>; }
  async removeFavorite(entityType: string, entityId: string): Promise<{ success: boolean }> { return this.gw('remove_favorite', { entityType, entityId }) as Promise<{ success: boolean }>; }
  async listFavorites(entityType?: string): Promise<{ favorites: Array<Record<string, unknown>> }> { return this.gw('list_favorites', { entityType }) as Promise<{ favorites: Array<Record<string, unknown>> }>; }

  // Scheduled + Follow-Ups
  async scheduleMessage(params: Record<string, unknown>): Promise<{ schedule_id: string }> { return this.gw('schedule_message', params) as Promise<{ schedule_id: string }>; }
  async listScheduled(): Promise<{ scheduled: Array<Record<string, unknown>> }> { return this.gw('list_scheduled') as Promise<{ scheduled: Array<Record<string, unknown>> }>; }
  async cancelScheduled(scheduleId: string): Promise<{ success: boolean }> { return this.gw('cancel_scheduled', { scheduleId }) as Promise<{ success: boolean }>; }
  async setFollowUp(entityType: string, entityId: string, remindAt: string, note?: string): Promise<{ follow_up_id: string }> { return this.gw('set_follow_up', { entityType, entityId, remindAt, note }) as Promise<{ follow_up_id: string }>; }
  async listFollowUps(): Promise<{ follow_ups: Array<Record<string, unknown>> }> { return this.gw('list_follow_ups') as Promise<{ follow_ups: Array<Record<string, unknown>> }>; }
  async dismissFollowUp(followUpId: string): Promise<{ success: boolean }> { return this.gw('dismiss_follow_up', { followUpId }) as Promise<{ success: boolean }>; }

  // Automations
  async createAutomation(params: Record<string, unknown>): Promise<{ automation_id: string }> { return this.gw('create_automation', params) as Promise<{ automation_id: string }>; }
  async listAutomations(): Promise<{ automations: Array<Record<string, unknown>> }> { return this.gw('list_automations') as Promise<{ automations: Array<Record<string, unknown>> }>; }
  async updateAutomation(automationId: string, updates: Record<string, unknown>): Promise<{ success: boolean }> { return this.gw('update_automation', { automationId, ...updates }) as Promise<{ success: boolean }>; }
  async deleteAutomation(automationId: string): Promise<{ success: boolean }> { return this.gw('delete_automation', { automationId }) as Promise<{ success: boolean }>; }

  // Export
  async exportConversation(conversationId: string, opts?: Record<string, unknown>): Promise<Record<string, unknown>> { return this.gw('export_conversation', { conversationId, ...opts }) as Promise<Record<string, unknown>>; }
  async getExportHistory(): Promise<{ exports: Array<Record<string, unknown>> }> { return this.gw('get_export_history') as Promise<{ exports: Array<Record<string, unknown>> }>; }

  // AI
  async aiSmartReply(conversationId: string): Promise<{ suggestions: string[] }> { return this.gw('ai_smart_reply', { conversationId }) as Promise<{ suggestions: string[] }>; }
  async aiTranslate(messageId: string, targetLanguage: string): Promise<{ translated: string }> { return this.gw('ai_translate', { messageId, targetLanguage }) as Promise<{ translated: string }>; }
  async aiSummarize(conversationId: string, messageCount?: number): Promise<{ summary: string }> { return this.gw('ai_summarize', { conversationId, messageCount }) as Promise<{ summary: string }>; }
  async aiSearch(query: string): Promise<Record<string, unknown>> { return this.gw('ai_search', { query }) as Promise<Record<string, unknown>>; }

  // Inbox
  async getUnifiedInbox(opts?: Record<string, unknown>): Promise<{ items: Array<Record<string, unknown>> }> { return this.gw('get_unified_inbox', opts || {}) as Promise<{ items: Array<Record<string, unknown>> }>; }
  async getInboundEmails(opts?: Record<string, unknown>): Promise<{ emails: Array<Record<string, unknown>> }> { return this.gw('get_inbound_emails', opts || {}) as Promise<{ emails: Array<Record<string, unknown>> }>; }

  // ─── TERMINAL-ONLY ───────────────────────────────────────────────────

  // Bulk Messaging
  async createBulkMessage(params: { name: string; body: string; targetFilter: Record<string, unknown>; deliveryType?: string; scheduledAt?: string }): Promise<{ bulk_id: string; target_count: number }> { return this.gw('create_bulk_message', params) as Promise<{ bulk_id: string; target_count: number }>; }
  async previewBulkTargets(targetFilter: Record<string, unknown>): Promise<{ preview: Array<Record<string, unknown>>; total_estimated: number }> { return this.gw('preview_bulk_targets', { targetFilter }) as Promise<{ preview: Array<Record<string, unknown>>; total_estimated: number }>; }
  async sendBulkMessage(bulkId: string): Promise<{ status: string }> { return this.gw('send_bulk_message', { bulkId }) as Promise<{ status: string }>; }

  // Contact Permissions
  async grantContactPermission(userId: string, contactUserId: string, opts?: { companyId?: string; expiresAt?: string }): Promise<{ success: boolean }> { return this.gw('manage_contact_permissions', { subAction: 'grant', userId, contactUserId, ...opts }) as Promise<{ success: boolean }>; }
  async revokeContactPermission(userId: string, contactUserId: string): Promise<{ success: boolean }> { return this.gw('manage_contact_permissions', { subAction: 'revoke', userId, contactUserId }) as Promise<{ success: boolean }>; }
  async listContactPermissions(companyId?: string): Promise<{ permissions: Array<Record<string, unknown>> }> { return this.gw('manage_contact_permissions', { subAction: 'list', companyId }) as Promise<{ permissions: Array<Record<string, unknown>> }>; }

  // Analytics
  async getChatAnalytics(opts?: { companyId?: string; days?: number }): Promise<{ analytics: Array<Record<string, unknown>> }> { return this.gw('get_chat_analytics', opts || {}) as Promise<{ analytics: Array<Record<string, unknown>> }>; }

  // Permission Management
  async listChatPermissions(): Promise<{ permissions: Array<Record<string, unknown>> }> { return this.gw('manage_chat_permissions', { subAction: 'list' }) as Promise<{ permissions: Array<Record<string, unknown>> }>; }
  async setChatPermission(params: Record<string, unknown>): Promise<{ success: boolean }> { return this.gw('manage_chat_permissions', { subAction: 'set', ...params }) as Promise<{ success: boolean }>; }
}

// ─── API Catalog SDK (Terminal: Full + Admin) ─────────────────────────────

export class ApiCatalogSDK {
  private client: BaseSDKClient;
  constructor(client: BaseSDKClient) { this.client = client; }
  private gw(action: string, extra: Record<string, unknown> = {}): Promise<unknown> {
    return this.client.callGateway('api_catalog', action, extra);
  }

  // Provider CRUD
  async listProviders(opts?: { category?: string; status?: string; providerTypes?: string[] }): Promise<{ providers: Array<Record<string, unknown>> }> { return this.gw('list_providers', opts || {}) as Promise<{ providers: Array<Record<string, unknown>> }>; }
  async getProvider(providerKey: string): Promise<Record<string, unknown>> { return this.gw('get_provider', { providerKey }) as Promise<Record<string, unknown>>; }
  async createProvider(params: Record<string, unknown>): Promise<{ provider_id: string }> { return this.gw('create_provider', params) as Promise<{ provider_id: string }>; }
  async updateProvider(providerKey: string, updates: Record<string, unknown>): Promise<{ success: boolean }> { return this.gw('update_provider', { providerKey, ...updates }) as Promise<{ success: boolean }>; }
  async deprecateProvider(providerKey: string): Promise<{ success: boolean }> { return this.gw('deprecate_provider', { providerKey }) as Promise<{ success: boolean }>; }

  // Endpoint CRUD
  async listEndpoints(providerKey: string): Promise<{ endpoints: Array<Record<string, unknown>> }> { return this.gw('list_endpoints', { providerKey }) as Promise<{ endpoints: Array<Record<string, unknown>> }>; }
  async createEndpoint(providerKey: string, params: Record<string, unknown>): Promise<{ endpoint_id: string }> { return this.gw('create_endpoint', { providerKey, ...params }) as Promise<{ endpoint_id: string }>; }
  async updateEndpoint(providerKey: string, endpointKey: string, updates: Record<string, unknown>): Promise<{ success: boolean }> { return this.gw('update_endpoint', { providerKey, endpointKey, ...updates }) as Promise<{ success: boolean }>; }
  async seedEndpoints(providerKey: string, endpoints: Array<Record<string, unknown>>): Promise<{ created: number }> { return this.gw('seed_endpoints', { providerKey, endpoints }) as Promise<{ created: number }>; }

  // Auto-Discovery
  async importOpenApiSpec(providerKey: string, specUrl: string): Promise<{ endpoints_created: number }> { return this.gw('import_openapi_spec', { providerKey, specUrl }) as Promise<{ endpoints_created: number }>; }
  async previewOpenApiImport(providerKey: string, specUrl: string): Promise<{ preview: Array<Record<string, unknown>> }> { return this.gw('preview_openapi_import', { providerKey, specUrl }) as Promise<{ preview: Array<Record<string, unknown>> }>; }
  async refreshOpenApiSpec(providerKey: string): Promise<{ added: number; changed: number; deprecated: number }> { return this.gw('refresh_openapi_spec', { providerKey }) as Promise<{ added: number; changed: number; deprecated: number }>; }

  // Credential Management
  async storeCredentials(providerKey: string, params: { companyId?: string; authType: string; credentials?: Record<string, unknown>; oauthTokens?: Record<string, unknown>; connectionConfig?: Record<string, unknown> }): Promise<{ credential_id: string }> { return this.gw('store_credentials', { providerKey, ...params }) as Promise<{ credential_id: string }>; }
  async getCredentialStatus(providerKey: string, companyId?: string): Promise<Record<string, unknown>> { return this.gw('get_credential_status', { providerKey, companyId }) as Promise<Record<string, unknown>>; }
  async validateCredentials(providerKey: string, companyId?: string): Promise<{ valid: boolean; status: string }> { return this.gw('validate_credentials', { providerKey, companyId }) as Promise<{ valid: boolean; status: string }>; }
  async revokeCredentials(providerKey: string, companyId?: string): Promise<{ success: boolean }> { return this.gw('revoke_credentials', { providerKey, companyId }) as Promise<{ success: boolean }>; }

  // Proxy Call
  async proxyCall(providerKey: string, endpointKey: string, params?: { companyId?: string; params?: Record<string, unknown> }): Promise<Record<string, unknown>> { return this.gw('proxy_call', { providerKey, endpointKey, ...params }) as Promise<Record<string, unknown>>; }
  async proxyBatch(calls: Array<{ providerKey: string; endpointKey: string; companyId?: string; params?: Record<string, unknown> }>): Promise<{ results: Array<Record<string, unknown>> }> { return this.gw('proxy_batch', { calls }) as Promise<{ results: Array<Record<string, unknown>> }>; }

  // Marketplace
  async browseMarketplace(opts?: { category?: string; search?: string; sortBy?: string; limit?: number; offset?: number }): Promise<{ items: Array<Record<string, unknown>>; total: number }> { return this.gw('browse_marketplace', opts || {}) as Promise<{ items: Array<Record<string, unknown>>; total: number }>; }
  async getMarketplaceDetail(providerKey: string): Promise<Record<string, unknown>> { return this.gw('get_marketplace_detail', { providerKey }) as Promise<Record<string, unknown>>; }
  async startSetupWizard(providerKey: string, companyId?: string): Promise<Record<string, unknown>> { return this.gw('start_setup_wizard', { providerKey, companyId }) as Promise<Record<string, unknown>>; }
  async rateProvider(providerKey: string, rating: number, comment?: string): Promise<{ success: boolean }> { return this.gw('rate_provider', { providerKey, rating, comment }) as Promise<{ success: boolean }>; }
  async getMarketplaceStats(): Promise<Record<string, unknown>> { return this.gw('get_marketplace_stats') as Promise<Record<string, unknown>>; }

  // Data Sync
  async createSyncSchedule(params: Record<string, unknown>): Promise<{ schedule_id: string }> { return this.gw('create_sync_schedule', params) as Promise<{ schedule_id: string }>; }
  async listSyncSchedules(companyId?: string): Promise<{ schedules: Array<Record<string, unknown>> }> { return this.gw('list_sync_schedules', { companyId }) as Promise<{ schedules: Array<Record<string, unknown>> }>; }
  async updateSyncSchedule(scheduleId: string, updates: Record<string, unknown>): Promise<{ success: boolean }> { return this.gw('update_sync_schedule', { scheduleId, ...updates }) as Promise<{ success: boolean }>; }
  async runSyncNow(scheduleId: string): Promise<Record<string, unknown>> { return this.gw('run_sync_now', { scheduleId }) as Promise<Record<string, unknown>>; }
  async getSyncHistory(scheduleId: string, limit?: number): Promise<{ runs: Array<Record<string, unknown>> }> { return this.gw('get_sync_history', { scheduleId, limit }) as Promise<{ runs: Array<Record<string, unknown>> }>; }

  // Sandbox
  async enableSandbox(providerKey: string, companyId: string, enable?: boolean): Promise<{ success: boolean }> { return this.gw('enable_sandbox', { providerKey, companyId, enable }) as Promise<{ success: boolean }>; }
  async setMockResponse(providerKey: string, endpointKey: string, params: Record<string, unknown>): Promise<{ success: boolean }> { return this.gw('set_mock_response', { providerKey, endpointKey, ...params }) as Promise<{ success: boolean }>; }
  async recordResponse(providerKey: string, endpointKey: string, companyId: string): Promise<{ success: boolean }> { return this.gw('record_response', { providerKey, endpointKey, companyId }) as Promise<{ success: boolean }>; }
  async listSandboxScenarios(providerKey: string): Promise<{ scenarios: Array<Record<string, unknown>> }> { return this.gw('list_sandbox_scenarios', { providerKey }) as Promise<{ scenarios: Array<Record<string, unknown>> }>; }

  // AI
  async aiSuggestFieldMapping(providerKey: string, endpointKey: string, sampleResponse?: Record<string, unknown>): Promise<Record<string, unknown>> { return this.gw('ai_suggest_field_mapping', { providerKey, endpointKey, sampleResponse }) as Promise<Record<string, unknown>>; }
  async aiDiagnoseError(providerKey: string, errorContext: Record<string, unknown>): Promise<Record<string, unknown>> { return this.gw('ai_diagnose_error', { providerKey, ...errorContext }) as Promise<Record<string, unknown>>; }
  async aiUsageRecommendations(companyId?: string): Promise<{ recommendations: Array<Record<string, unknown>> }> { return this.gw('ai_usage_recommendations', { companyId }) as Promise<{ recommendations: Array<Record<string, unknown>> }>; }
  async aiGenerateTransform(providerKey: string, endpointKey: string, targetSchema: Record<string, unknown>): Promise<Record<string, unknown>> { return this.gw('ai_generate_transform', { providerKey, endpointKey, targetSchema }) as Promise<Record<string, unknown>>; }

  // Dependencies
  async checkDependencies(sourceType: string, sourceKey: string, companyId?: string): Promise<{ satisfied: boolean; missing: Array<Record<string, unknown>> }> { return this.gw('check_dependencies', { sourceType, sourceKey, companyId }) as Promise<{ satisfied: boolean; missing: Array<Record<string, unknown>> }>; }
  async getDependencyGraph(providerKey?: string): Promise<Record<string, unknown>> { return this.gw('get_dependency_graph', { providerKey }) as Promise<Record<string, unknown>>; }
  async setDependency(params: Record<string, unknown>): Promise<{ success: boolean }> { return this.gw('set_dependency', params) as Promise<{ success: boolean }>; }

  // Dashboard
  async healthDashboard(): Promise<Record<string, unknown>> { return this.gw('health_dashboard') as Promise<Record<string, unknown>>; }
  async usageAnalytics(opts?: { providerKey?: string; companyId?: string; days?: number }): Promise<Record<string, unknown>> { return this.gw('usage_analytics', opts || {}) as Promise<Record<string, unknown>>; }
  async getProviderHealth(providerKey: string): Promise<Record<string, unknown>> { return this.gw('get_provider_health', { providerKey }) as Promise<Record<string, unknown>>; }
  async getCatalogDashboard(): Promise<Record<string, unknown>> { return this.gw('get_catalog_dashboard') as Promise<Record<string, unknown>>; }
}

