/**
 * chart-annotations — Edge Function for chart annotation CRUD.
 *
 * Spec Section 5.7: Multi-user annotation collaboration with last-write-wins.
 * Actions: list, get, create, update, delete, batch_create.
 *
 * Follows auth/index.ts inline pattern: CORS, JWT verification, Supabase client,
 * Redis caching (fail-open, lazy singleton), structured JSON logging.
 *
 * Rule 3: Production-ready (error handling, retry-safe, structured logging).
 * Rule 9: Custom JWT auth (tenant_id + user_id from claims).
 * Rule 10: Tenant isolation (RLS + query-level tenant_id).
 * Rule 11: Soft delete only.
 * Rule 15: Audit trail for mutations.
 * Rule 31: Redis cache with fail-open.
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { verify } from 'npm:jsonwebtoken';
import Redis from 'npm:ioredis';

// ─── Types ───────────────────────────────────────────────────────────────────

interface JwtClaims {
  user_id: string;
  tenant_id: string;
  role: string;
  portal: string;
  session_id?: string;
}

// ─── CORS ────────────────────────────────────────────────────────────────────

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': '*',
};

function corsResponse(): Response {
  return new Response(null, { status: 204, headers: corsHeaders });
}

// ─── Response Helpers ────────────────────────────────────────────────────────

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function errorResponse(message: string, status = 400): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// ─── Utilities ───────────────────────────────────────────────────────────────

function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 10)}`;
}

function getSupabase() {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );
}

// ─── Structured Logging ──────────────────────────────────────────────────────

function log(level: string, message: string, data?: unknown) {
  console.log(JSON.stringify({
    level,
    service: 'chart-annotations',
    message,
    data,
    at: new Date().toISOString(),
  }));
}

// ─── Redis Client (fail-open, lazy singleton) ────────────────────────────────

let redisClient: InstanceType<typeof Redis> | null = null;

function getRedis(): InstanceType<typeof Redis> | null {
  if (!redisClient) {
    const redisUrl = Deno.env.get('REDIS_URL');
    if (!redisUrl) return null;
    try {
      redisClient = new Redis(redisUrl, {
        connectTimeout: 3000,
        commandTimeout: 2000,
        maxRetriesPerRequest: 1,
        lazyConnect: true,
        enableOfflineQueue: false,
      });
    } catch {
      return null;
    }
  }
  return redisClient;
}

async function cacheGet(key: string): Promise<string | null> {
  try {
    const r = getRedis();
    if (!r) return null;
    return await r.get(key);
  } catch {
    return null;
  }
}

async function cacheSet(key: string, value: string, ttl: number): Promise<void> {
  try {
    const r = getRedis();
    if (!r) return;
    await r.setex(key, ttl, value);
  } catch {
    /* best-effort */
  }
}

async function cacheInvalidate(pattern: string): Promise<void> {
  try {
    const r = getRedis();
    if (!r) return;
    const keys = await r.keys(pattern);
    if (keys.length > 0) await r.del(...keys);
  } catch {
    /* best-effort */
  }
}

// ─── JWT Verification ────────────────────────────────────────────────────────

function verifyJwt(req: Request): JwtClaims {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    throw { status: 401, message: 'Missing Authorization header' };
  }
  const token = authHeader.slice(7);
  try {
    const claims = verify(token, Deno.env.get('JWT_SECRET')!, {
      algorithms: ['HS256'],
      issuer: 'certus-lao-platform',
    }) as JwtClaims;
    if (!claims.tenant_id || !claims.user_id) {
      throw { status: 401, message: 'JWT missing required claims' };
    }
    return claims;
  } catch (err: unknown) {
    if ((err as { status?: number }).status === 401) throw err;
    throw { status: 401, message: 'Invalid or expired JWT token' };
  }
}

// ─── Audit Logging ───────────────────────────────────────────────────────────

// deno-lint-ignore no-explicit-any
async function auditLog(supabase: any, params: {
  tenantId: string;
  userId: string;
  action: string;
  entityId: string;
  severity: string;
  metadata: Record<string, unknown>;
}): Promise<void> {
  try {
    await supabase.from('audit_events').insert({
      id: generateId('aud'),
      tenant_id: params.tenantId,
      user_id: params.userId,
      event_type: `chart_annotation.${params.action}`,
      entity_type: 'chart_annotation',
      entity_id: params.entityId,
      severity: params.severity,
      portal: 'terminal',
      metadata: params.metadata,
    });
  } catch (err: unknown) {
    log('error', 'audit_log_failed', { error: (err as Error).message, action: params.action });
  }
}

// ─── RLS Context ─────────────────────────────────────────────────────────────

// deno-lint-ignore no-explicit-any
async function setRlsContext(supabase: any, tenantId: string, userId: string): Promise<void> {
  await supabase.rpc('set_config', { setting: 'app.tenant_id', value: tenantId });
  await supabase.rpc('set_config', { setting: 'app.user_id', value: userId });
}

// ─── Cache Keys ──────────────────────────────────────────────────────────────

const CACHE_TTL = 30; // seconds

function listCacheKey(tenantId: string, chartId: string): string {
  return `chart_annotations:${tenantId}:${chartId}:list`;
}

function invalidateCachePattern(tenantId: string, chartId: string): string {
  return `chart_annotations:${tenantId}:${chartId}:*`;
}

// ─── Annotation select columns ──────────────────────────────────────────────

const ANNOTATION_COLUMNS = 'id, tenant_id, chart_id, tool, points, style, text, tool_config, coordinate_space, fallback_policy, alert_config, target_sub_panel_id, bound_to_indicator_id, created_by, modified_by, visibility, shared_with, visible, locked, z_order, group_id, created_at, modified_at';

// ─── Action Handlers ─────────────────────────────────────────────────────────

// deno-lint-ignore no-explicit-any
async function handle_list(req: Request, body: Record<string, any>): Promise<Response> {
  const claims = verifyJwt(req);
  const { chart_id } = body;
  if (!chart_id) return errorResponse('Missing chart_id');

  // Check cache
  const cacheKey = listCacheKey(claims.tenant_id, chart_id);
  const cached = await cacheGet(cacheKey);
  if (cached) {
    log('debug', 'cache_hit', { chart_id, tenant_id: claims.tenant_id });
    return jsonResponse({ annotations: JSON.parse(cached), cached: true });
  }

  const supabase = getSupabase();
  await setRlsContext(supabase, claims.tenant_id, claims.user_id);

  const { data, error } = await supabase
    .from('chart_annotations')
    .select(ANNOTATION_COLUMNS)
    .eq('tenant_id', claims.tenant_id)
    .eq('chart_id', chart_id)
    .eq('is_deleted', false)
    .order('z_order', { ascending: true });

  if (error) {
    log('error', 'list_failed', { error: error.message, chart_id });
    return errorResponse(error.message, 500);
  }

  // Cache result
  await cacheSet(cacheKey, JSON.stringify(data), CACHE_TTL);
  log('info', 'list_ok', { chart_id, count: data.length, tenant_id: claims.tenant_id });
  return jsonResponse({ annotations: data });
}

// deno-lint-ignore no-explicit-any
async function handle_get(req: Request, body: Record<string, any>): Promise<Response> {
  const claims = verifyJwt(req);
  const { id } = body;
  if (!id) return errorResponse('Missing id');

  const supabase = getSupabase();
  await setRlsContext(supabase, claims.tenant_id, claims.user_id);

  const { data, error } = await supabase
    .from('chart_annotations')
    .select(ANNOTATION_COLUMNS)
    .eq('id', id)
    .eq('tenant_id', claims.tenant_id)
    .eq('is_deleted', false)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return errorResponse('Annotation not found', 404);
    log('error', 'get_failed', { error: error.message, id });
    return errorResponse(error.message, 500);
  }

  log('info', 'get_ok', { id, tenant_id: claims.tenant_id });
  return jsonResponse({ annotation: data });
}

// deno-lint-ignore no-explicit-any
async function handle_create(req: Request, body: Record<string, any>): Promise<Response> {
  const claims = verifyJwt(req);
  const { chart_id, tool, points, style, text, tool_config, coordinate_space, fallback_policy, alert_config, target_sub_panel_id, bound_to_indicator_id, visibility, shared_with, visible, locked, z_order, group_id } = body;

  if (!chart_id) return errorResponse('Missing chart_id');
  if (!tool) return errorResponse('Missing tool');

  const supabase = getSupabase();
  await setRlsContext(supabase, claims.tenant_id, claims.user_id);

  const row = {
    tenant_id: claims.tenant_id,
    chart_id,
    tool,
    points: points ?? [],
    style: style ?? {},
    text: text ?? null,
    tool_config: tool_config ?? null,
    coordinate_space: coordinate_space ?? 'data-anchored',
    fallback_policy: fallback_policy ?? 'hide',
    alert_config: alert_config ?? null,
    target_sub_panel_id: target_sub_panel_id ?? null,
    bound_to_indicator_id: bound_to_indicator_id ?? null,
    created_by: claims.user_id,
    modified_by: claims.user_id,
    visibility: visibility ?? 'private',
    shared_with: shared_with ?? [],
    visible: visible ?? true,
    locked: locked ?? false,
    z_order: z_order ?? 0,
    group_id: group_id ?? null,
  };

  const { data, error } = await supabase
    .from('chart_annotations')
    .insert(row)
    .select(ANNOTATION_COLUMNS)
    .single();

  if (error) {
    log('error', 'create_failed', { error: error.message, chart_id });
    return errorResponse(error.message, 500);
  }

  // Invalidate cache
  await cacheInvalidate(invalidateCachePattern(claims.tenant_id, chart_id));

  // Audit
  await auditLog(supabase, {
    tenantId: claims.tenant_id,
    userId: claims.user_id,
    action: 'create',
    entityId: data.id,
    severity: 'LOW',
    metadata: { chart_id, tool },
  });

  log('info', 'create_ok', { id: data.id, chart_id, tenant_id: claims.tenant_id });
  return jsonResponse({ annotation: data }, 201);
}

// deno-lint-ignore no-explicit-any
async function handle_update(req: Request, body: Record<string, any>): Promise<Response> {
  const claims = verifyJwt(req);
  const { id, ...updates } = body;
  if (!id) return errorResponse('Missing id');

  // Remove action from updates
  delete updates.action;

  const supabase = getSupabase();
  await setRlsContext(supabase, claims.tenant_id, claims.user_id);

  // Set modified_by to current user (last-write-wins)
  updates.modified_by = claims.user_id;

  const { data, error } = await supabase
    .from('chart_annotations')
    .update(updates)
    .eq('id', id)
    .eq('tenant_id', claims.tenant_id)
    .eq('is_deleted', false)
    .select(ANNOTATION_COLUMNS)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return errorResponse('Annotation not found', 404);
    log('error', 'update_failed', { error: error.message, id });
    return errorResponse(error.message, 500);
  }

  // Invalidate cache
  await cacheInvalidate(invalidateCachePattern(claims.tenant_id, data.chart_id));

  // Audit
  await auditLog(supabase, {
    tenantId: claims.tenant_id,
    userId: claims.user_id,
    action: 'update',
    entityId: id,
    severity: 'LOW',
    metadata: { updated_fields: Object.keys(updates) },
  });

  log('info', 'update_ok', { id, tenant_id: claims.tenant_id });
  return jsonResponse({ annotation: data });
}

// deno-lint-ignore no-explicit-any
async function handle_delete(req: Request, body: Record<string, any>): Promise<Response> {
  const claims = verifyJwt(req);
  const { id } = body;
  if (!id) return errorResponse('Missing id');

  const supabase = getSupabase();
  await setRlsContext(supabase, claims.tenant_id, claims.user_id);

  // Soft delete (Rule 11)
  const { data, error } = await supabase
    .from('chart_annotations')
    .update({
      is_deleted: true,
      deleted_at: new Date().toISOString(),
      deleted_by: claims.user_id,
      modified_by: claims.user_id,
    })
    .eq('id', id)
    .eq('tenant_id', claims.tenant_id)
    .eq('is_deleted', false)
    .select('id, chart_id')
    .single();

  if (error) {
    if (error.code === 'PGRST116') return errorResponse('Annotation not found', 404);
    log('error', 'delete_failed', { error: error.message, id });
    return errorResponse(error.message, 500);
  }

  // Invalidate cache
  await cacheInvalidate(invalidateCachePattern(claims.tenant_id, data.chart_id));

  // Audit
  await auditLog(supabase, {
    tenantId: claims.tenant_id,
    userId: claims.user_id,
    action: 'delete',
    entityId: id,
    severity: 'MEDIUM',
    metadata: { chart_id: data.chart_id },
  });

  log('info', 'delete_ok', { id, tenant_id: claims.tenant_id });
  return jsonResponse({ success: true, id });
}

// deno-lint-ignore no-explicit-any
async function handle_batch_create(req: Request, body: Record<string, any>): Promise<Response> {
  const claims = verifyJwt(req);
  const { chart_id, annotations } = body;

  if (!chart_id) return errorResponse('Missing chart_id');
  if (!Array.isArray(annotations) || annotations.length === 0) {
    return errorResponse('Missing or empty annotations array');
  }
  if (annotations.length > 100) {
    return errorResponse('Batch size exceeds maximum of 100');
  }

  const supabase = getSupabase();
  await setRlsContext(supabase, claims.tenant_id, claims.user_id);

  const rows = annotations.map((a: Record<string, unknown>) => ({
    tenant_id: claims.tenant_id,
    chart_id,
    tool: a.tool,
    points: a.points ?? [],
    style: a.style ?? {},
    text: a.text ?? null,
    tool_config: a.tool_config ?? null,
    coordinate_space: a.coordinate_space ?? 'data-anchored',
    fallback_policy: a.fallback_policy ?? 'hide',
    alert_config: a.alert_config ?? null,
    target_sub_panel_id: a.target_sub_panel_id ?? null,
    bound_to_indicator_id: a.bound_to_indicator_id ?? null,
    created_by: claims.user_id,
    modified_by: claims.user_id,
    visibility: a.visibility ?? 'private',
    shared_with: a.shared_with ?? [],
    visible: a.visible ?? true,
    locked: a.locked ?? false,
    z_order: a.z_order ?? 0,
    group_id: a.group_id ?? null,
  }));

  const { data, error } = await supabase
    .from('chart_annotations')
    .insert(rows)
    .select(ANNOTATION_COLUMNS);

  if (error) {
    log('error', 'batch_create_failed', { error: error.message, chart_id, count: rows.length });
    return errorResponse(error.message, 500);
  }

  // Invalidate cache
  await cacheInvalidate(invalidateCachePattern(claims.tenant_id, chart_id));

  // Audit
  await auditLog(supabase, {
    tenantId: claims.tenant_id,
    userId: claims.user_id,
    action: 'batch_create',
    entityId: chart_id,
    severity: 'LOW',
    metadata: { chart_id, count: data.length },
  });

  log('info', 'batch_create_ok', { chart_id, count: data.length, tenant_id: claims.tenant_id });
  return jsonResponse({ annotations: data, count: data.length }, 201);
}

// ─── Main Handler ────────────────────────────────────────────────────────────

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return corsResponse();
  if (req.method !== 'POST') return errorResponse('Method not allowed', 405);

  try {
    const body = await req.json().catch(() => ({}));
    const action = (body as Record<string, unknown>).action as string;
    if (!action) return errorResponse('Missing action');

    switch (action) {
      case 'list':         return await handle_list(req, body);
      case 'get':          return await handle_get(req, body);
      case 'create':       return await handle_create(req, body);
      case 'update':       return await handle_update(req, body);
      case 'delete':       return await handle_delete(req, body);
      case 'batch_create': return await handle_batch_create(req, body);
      default:             return errorResponse(`Unknown action: ${action}`);
    }
  } catch (err: unknown) {
    const e = err as { status?: number; message?: string };
    const status = e.status || 500;
    const message = e.message || 'Internal server error';
    if (status >= 500) log('error', 'unhandled_error', { message, status });
    return errorResponse(message, status);
  }
});
