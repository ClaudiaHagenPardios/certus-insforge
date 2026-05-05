/**
 * AI Provider Management — Terminal Portal
 * CS-PGE-TRM-AI-PROVIDERS
 *
 * Configure the multi-provider LLM gateway (kernel-ai-call).
 * View all registered AI providers/models, activate/deactivate,
 * set routing rules per action, view 24h usage stats per provider.
 * Role: platform_admin only.
 */

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  DataTable, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, TableContainer,
  TableToolbar, TableToolbarContent,
  Button, Tag, InlineNotification, InlineLoading, Tile,
  Select, SelectItem, Modal, Tabs, TabList, Tab, TabPanels, TabPanel,
  StructuredListWrapper, StructuredListHead, StructuredListRow, StructuredListCell, StructuredListBody,
} from '@carbon/react';
import {
  Logout, ArrowLeft, Renew, Checkmark, Warning, MachineLearning,
  Settings, ChartBar, Edit,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { kernelAISDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { AIModelConfig, AIProviderRouting, AIUsageStats } from '../sdk/index';

const AI_ACTIONS = ['chat', 'analyze', 'classify', 'extract', 'summarize', 'translate'];

const PROVIDER_COLOURS: Record<string, string> = {
  kimi: 'blue',
  anthropic: 'purple',
  openai: 'teal',
  deepseek: 'cyan',
  mistral: 'magenta',
};

function providerTag(provider: string) {
  return (
    <Tag type={(PROVIDER_COLOURS[provider] ?? 'gray') as Parameters<typeof Tag>[0]['type']}>
      {provider}
    </Tag>
  );
}

function statusTag(model: AIModelConfig) {
  if (!model.is_active) return <Tag type="gray">Disabled</Tag>;
  if (!model.api_key_configured) return <Tag type="warm-gray">No API Key</Tag>;
  return <Tag type="green">Active</Tag>;
}

function pence(p: number) {
  if (p >= 100) return `£${(p / 100).toFixed(2)}`;
  return `${p.toFixed(2)}p`;
}

export default function AIProvidersPage() {
  usePageTracking('ai-providers');
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [models, setModels] = useState<AIModelConfig[]>([]);
  const [routing, setRouting] = useState<AIProviderRouting[]>([]);
  const [stats, setStats] = useState<AIUsageStats | null>(null);
  const [budget, setBudget] = useState<Record<string, unknown> | null>(null);

  // Routing edit modal
  const [editAction, setEditAction] = useState<string | null>(null);
  const [editPrimary, setEditPrimary] = useState('');
  const [editFallback, setEditFallback] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const activeModels = models.filter(m => m.is_active && m.api_key_configured);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [modelsRes, routingRes, statsRes] = await Promise.all([
        kernelAISDK.listModels(true),
        kernelAISDK.getRouting(),
        kernelAISDK.getUsageStats(24),
      ]);
      setModels(modelsRes.models);
      setRouting(routingRes.routing);
      setStats(statsRes.stats);
      setBudget(statsRes.budget);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load AI provider data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const openEditRouting = (action: string) => {
    const existing = routing.find(r => r.action === action && r.tenant_id === 'SYSTEM');
    setEditAction(action);
    setEditPrimary(existing?.primary_model_key ?? '');
    setEditFallback(existing?.fallback_model_key ?? '');
    setSaveSuccess(false);
  };

  const handleSaveRouting = async () => {
    if (!editAction || !editPrimary) return;
    setSaving(true);
    setError(null);
    try {
      await kernelAISDK.setRouting({
        routingAction: editAction,
        primaryModelKey: editPrimary,
        fallbackModelKey: editFallback || undefined,
      });
      setSaveSuccess(true);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save routing');
    } finally {
      setSaving(false);
    }
  };

  const handleResetRouting = async (action: string) => {
    try {
      await kernelAISDK.resetRouting(action);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset routing');
    }
  };

  const modelHeaders = [
    { key: 'display_name', header: 'Model' },
    { key: 'provider', header: 'Provider' },
    { key: 'provider_format', header: 'Format' },
    { key: 'max_input_tokens', header: 'Max Input' },
    { key: 'cost_in', header: 'Cost In /1K' },
    { key: 'cost_out', header: 'Cost Out /1K' },
    { key: 'status', header: 'Status' },
  ];

  const modelRows = models.map(m => ({
    id: m.model_key,
    display_name: m.display_name,
    provider: m.provider,
    provider_format: m.provider_format === 'anthropic' ? 'Anthropic' : 'OpenAI-compat',
    max_input_tokens: (m.max_input_tokens / 1000).toFixed(0) + 'K',
    cost_in: pence(m.cost_per_1k_input_pence),
    cost_out: pence(m.cost_per_1k_output_pence),
    status: m,
    _model: m,
  }));

  return (
    <Theme theme="g100">
      <Header aria-label="LAO Platform">
        <HeaderName prefix="Certus">AI Providers</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/admin')}>
            <ArrowLeft size={20} />
          </HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Refresh" onClick={loadData}>
            <Renew size={20} />
          </HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ paddingTop: '3rem', padding: '3rem 1rem 1rem' }}>
        {error && (
          <InlineNotification
            kind="error" title="Error" subtitle={error}
            onCloseButtonClick={() => setError(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {loading ? (
          <InlineLoading description="Loading AI provider data…" />
        ) : (
          <Tabs>
            <TabList aria-label="AI Provider tabs">
              <Tab><MachineLearning size={16} /> Models</Tab>
              <Tab><Settings size={16} /> Routing Rules</Tab>
              <Tab><ChartBar size={16} /> Usage (24h)</Tab>
            </TabList>

            <TabPanels>
              {/* ── Models Tab ─────────────────────────────────────────── */}
              <TabPanel>
                <div style={{ marginBottom: '1rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                  <Tile style={{ minWidth: 160 }}>
                    <p style={{ fontSize: 12, color: '#8d8d8d' }}>Total Models</p>
                    <p style={{ fontSize: 28, fontWeight: 600 }}>{models.length}</p>
                  </Tile>
                  <Tile style={{ minWidth: 160 }}>
                    <p style={{ fontSize: 12, color: '#8d8d8d' }}>Active & Ready</p>
                    <p style={{ fontSize: 28, fontWeight: 600, color: '#42be65' }}>{activeModels.length}</p>
                  </Tile>
                  <Tile style={{ minWidth: 160 }}>
                    <p style={{ fontSize: 12, color: '#8d8d8d' }}>Needs API Key</p>
                    <p style={{ fontSize: 28, fontWeight: 600, color: '#f1c21b' }}>
                      {models.filter(m => m.is_active && !m.api_key_configured).length}
                    </p>
                  </Tile>
                  <Tile style={{ minWidth: 160 }}>
                    <p style={{ fontSize: 12, color: '#8d8d8d' }}>Disabled</p>
                    <p style={{ fontSize: 28, fontWeight: 600, color: '#6f6f6f' }}>
                      {models.filter(m => !m.is_active).length}
                    </p>
                  </Tile>
                </div>

                <InlineNotification
                  kind="info"
                  title="Activating a provider"
                  subtitle="Set the provider's API key as a Supabase Secret (e.g. ANTHROPIC_API_KEY), then set is_active=true via a migration or direct DB update. Routing rules are configured in the Routing Rules tab."
                  style={{ marginBottom: '1rem' }}
                />

                <TableContainer title="AI Models" description="All registered LLM provider models">
                  <TableToolbar>
                    <TableToolbarContent>
                      <Button size="sm" kind="ghost" renderIcon={Renew} onClick={loadData}>Refresh</Button>
                    </TableToolbarContent>
                  </TableToolbar>
                  <DataTable rows={modelRows} headers={modelHeaders}>
                    {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                      <Table {...getTableProps()} size="sm">
                        <TableHead>
                          <TableRow>
                            {headers.map(h => (
                              <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>
                            ))}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {rows.map(row => (
                            <TableRow {...getRowProps({ row })} key={row.id}>
                              {row.cells.map(cell => (
                                <TableCell key={cell.id}>
                                  {cell.info.header === 'provider'
                                    ? providerTag(cell.value as string)
                                    : cell.info.header === 'status'
                                    ? statusTag(cell.value as AIModelConfig)
                                    : String(cell.value ?? '')}
                                </TableCell>
                              ))}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    )}
                  </DataTable>
                </TableContainer>
              </TabPanel>

              {/* ── Routing Rules Tab ──────────────────────────────────── */}
              <TabPanel>
                <InlineNotification
                  kind="info"
                  title="Routing Rules"
                  subtitle="Per-action routing: which model handles each AI action type. The fallback model is used automatically if the primary fails after 3 retries."
                  style={{ marginBottom: '1rem' }}
                />

                <StructuredListWrapper ariaLabel="Routing rules">
                  <StructuredListHead>
                    <StructuredListRow head>
                      <StructuredListCell head>Action</StructuredListCell>
                      <StructuredListCell head>Primary Model</StructuredListCell>
                      <StructuredListCell head>Fallback Model</StructuredListCell>
                      <StructuredListCell head>Actions</StructuredListCell>
                    </StructuredListRow>
                  </StructuredListHead>
                  <StructuredListBody>
                    {AI_ACTIONS.map(action => {
                      const rule = routing.find(r => r.action === action);
                      const primaryModel = models.find(m => m.model_key === rule?.primary_model_key);
                      const fallbackModel = models.find(m => m.model_key === rule?.fallback_model_key);
                      return (
                        <StructuredListRow key={action}>
                          <StructuredListCell>
                            <strong>{action}</strong>
                          </StructuredListCell>
                          <StructuredListCell>
                            {primaryModel ? (
                              <span>
                                {providerTag(primaryModel.provider)}{' '}
                                {primaryModel.display_name}
                                {!primaryModel.api_key_configured && (
                                  <Tag type="warm-gray" style={{ marginLeft: 4 }}>No Key</Tag>
                                )}
                              </span>
                            ) : (
                              <Tag type="gray">Auto (smallest fit)</Tag>
                            )}
                          </StructuredListCell>
                          <StructuredListCell>
                            {fallbackModel ? (
                              <span>
                                {providerTag(fallbackModel.provider)}{' '}
                                {fallbackModel.display_name}
                              </span>
                            ) : (
                              <span style={{ color: '#6f6f6f' }}>None</span>
                            )}
                          </StructuredListCell>
                          <StructuredListCell>
                            <Button
                              size="sm" kind="ghost" renderIcon={Edit}
                              onClick={() => openEditRouting(action)}
                            >
                              Edit
                            </Button>
                            {rule && rule.tenant_id !== 'SYSTEM' && (
                              <Button
                                size="sm" kind="danger--ghost"
                                onClick={() => handleResetRouting(action)}
                                style={{ marginLeft: 4 }}
                              >
                                Reset to Default
                              </Button>
                            )}
                          </StructuredListCell>
                        </StructuredListRow>
                      );
                    })}
                  </StructuredListBody>
                </StructuredListWrapper>
              </TabPanel>

              {/* ── Usage Stats Tab ────────────────────────────────────── */}
              <TabPanel>
                {stats ? (
                  <>
                    <div style={{ marginBottom: '1rem', display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
                      <Tile style={{ minWidth: 160 }}>
                        <p style={{ fontSize: 12, color: '#8d8d8d' }}>Total Calls (24h)</p>
                        <p style={{ fontSize: 28, fontWeight: 600 }}>{stats.total_calls.toLocaleString()}</p>
                      </Tile>
                      <Tile style={{ minWidth: 160 }}>
                        <p style={{ fontSize: 12, color: '#8d8d8d' }}>Total Tokens</p>
                        <p style={{ fontSize: 28, fontWeight: 600 }}>{stats.total_tokens.toLocaleString()}</p>
                      </Tile>
                      <Tile style={{ minWidth: 160 }}>
                        <p style={{ fontSize: 12, color: '#8d8d8d' }}>Total Cost</p>
                        <p style={{ fontSize: 28, fontWeight: 600 }}>{pence(stats.total_cost_pence)}</p>
                      </Tile>
                      <Tile style={{ minWidth: 160 }}>
                        <p style={{ fontSize: 12, color: '#8d8d8d' }}>Errors</p>
                        <p style={{ fontSize: 28, fontWeight: 600, color: stats.errors > 0 ? '#fa4d56' : '#42be65' }}>
                          {stats.errors}
                        </p>
                      </Tile>
                      <Tile style={{ minWidth: 160 }}>
                        <p style={{ fontSize: 12, color: '#8d8d8d' }}>Fallbacks Used</p>
                        <p style={{ fontSize: 28, fontWeight: 600, color: stats.fallbacks > 0 ? '#f1c21b' : '#42be65' }}>
                          {stats.fallbacks}
                        </p>
                      </Tile>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                      <Tile>
                        <h4 style={{ marginBottom: '1rem' }}>By Provider</h4>
                        {Object.entries(stats.by_provider).length === 0 ? (
                          <p style={{ color: '#6f6f6f' }}>No calls yet</p>
                        ) : (
                          <StructuredListWrapper ariaLabel="Usage by provider">
                            <StructuredListHead>
                              <StructuredListRow head>
                                <StructuredListCell head>Provider</StructuredListCell>
                                <StructuredListCell head>Calls</StructuredListCell>
                                <StructuredListCell head>Tokens</StructuredListCell>
                                <StructuredListCell head>Cost</StructuredListCell>
                              </StructuredListRow>
                            </StructuredListHead>
                            <StructuredListBody>
                              {Object.entries(stats.by_provider).map(([provider, data]) => (
                                <StructuredListRow key={provider}>
                                  <StructuredListCell>{providerTag(provider)}</StructuredListCell>
                                  <StructuredListCell>{data.calls.toLocaleString()}</StructuredListCell>
                                  <StructuredListCell>{data.tokens.toLocaleString()}</StructuredListCell>
                                  <StructuredListCell>{pence(data.cost_pence)}</StructuredListCell>
                                </StructuredListRow>
                              ))}
                            </StructuredListBody>
                          </StructuredListWrapper>
                        )}
                      </Tile>

                      <Tile>
                        <h4 style={{ marginBottom: '1rem' }}>By Action</h4>
                        {Object.entries(stats.by_action).length === 0 ? (
                          <p style={{ color: '#6f6f6f' }}>No calls yet</p>
                        ) : (
                          <StructuredListWrapper ariaLabel="Usage by action">
                            <StructuredListHead>
                              <StructuredListRow head>
                                <StructuredListCell head>Action</StructuredListCell>
                                <StructuredListCell head>Calls</StructuredListCell>
                              </StructuredListRow>
                            </StructuredListHead>
                            <StructuredListBody>
                              {Object.entries(stats.by_action)
                                .sort(([, a], [, b]) => b - a)
                                .map(([action, count]) => (
                                  <StructuredListRow key={action}>
                                    <StructuredListCell><Tag type="outline">{action}</Tag></StructuredListCell>
                                    <StructuredListCell>{count.toLocaleString()}</StructuredListCell>
                                  </StructuredListRow>
                                ))}
                            </StructuredListBody>
                          </StructuredListWrapper>
                        )}
                      </Tile>
                    </div>

                    {budget && (
                      <Tile>
                        <h4 style={{ marginBottom: '1rem' }}>Budget (Today)</h4>
                        <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap' }}>
                          <div>
                            <p style={{ fontSize: 12, color: '#8d8d8d' }}>Calls Used / Max</p>
                            <p>{String(budget.current_calls_today ?? 0)} / {String(budget.max_calls_per_day ?? '∞')}</p>
                          </div>
                          <div>
                            <p style={{ fontSize: 12, color: '#8d8d8d' }}>Tokens Used / Max</p>
                            <p>{String(budget.current_tokens_today ?? 0)} / {String(budget.max_tokens_per_day ?? '∞')}</p>
                          </div>
                          <div>
                            <p style={{ fontSize: 12, color: '#8d8d8d' }}>Cost Used / Max</p>
                            <p>{pence(Number(budget.current_cost_today_pence ?? 0))} / {pence(Number(budget.max_cost_pence_per_day ?? 0))}</p>
                          </div>
                          <div>
                            <p style={{ fontSize: 12, color: '#8d8d8d' }}>Block At</p>
                            <p>{String(budget.block_at_pct ?? 100)}%</p>
                          </div>
                        </div>
                      </Tile>
                    )}
                  </>
                ) : (
                  <p style={{ color: '#6f6f6f' }}>No usage data available.</p>
                )}
              </TabPanel>
            </TabPanels>
          </Tabs>
        )}
      </div>

      {/* ── Edit Routing Modal ─────────────────────────────────────────── */}
      <Modal
        open={editAction !== null}
        modalHeading={`Edit Routing — ${editAction}`}
        primaryButtonText={saving ? 'Saving…' : 'Save'}
        secondaryButtonText="Cancel"
        onRequestSubmit={handleSaveRouting}
        onRequestClose={() => { setEditAction(null); setSaveSuccess(false); }}
        primaryButtonDisabled={saving || !editPrimary}
      >
        {saveSuccess && (
          <InlineNotification kind="success" title="Saved" subtitle="Routing rule updated." style={{ marginBottom: '1rem' }} />
        )}
        <p style={{ marginBottom: '1rem', color: '#c6c6c6' }}>
          Configure which model handles the <strong>{editAction}</strong> action.
          Fallback is used automatically if the primary model fails after 3 retries.
        </p>
        <Select
          id="edit-primary-model"
          labelText="Primary Model"
          value={editPrimary}
          onChange={e => setEditPrimary(e.target.value)}
          style={{ marginBottom: '1rem' }}
        >
          <SelectItem value="" text="— Select primary model —" />
          {models.map(m => (
            <SelectItem
              key={m.model_key}
              value={m.model_key}
              text={`${m.display_name} (${m.provider})${!m.api_key_configured ? ' — No Key' : !m.is_active ? ' — Disabled' : ''}`}
            />
          ))}
        </Select>
        <Select
          id="edit-fallback-model"
          labelText="Fallback Model (optional)"
          value={editFallback}
          onChange={e => setEditFallback(e.target.value)}
        >
          <SelectItem value="" text="— None —" />
          {models.filter(m => m.model_key !== editPrimary).map(m => (
            <SelectItem
              key={m.model_key}
              value={m.model_key}
              text={`${m.display_name} (${m.provider})${!m.api_key_configured ? ' — No Key' : !m.is_active ? ' — Disabled' : ''}`}
            />
          ))}
        </Select>
        {saving && <InlineLoading description="Saving routing rule…" style={{ marginTop: '1rem' }} />}
      </Modal>
    </Theme>
  );
}
