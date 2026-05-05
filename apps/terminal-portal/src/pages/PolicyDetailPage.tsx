import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  DataTable,
  Table,
  TableHead,
  TableRow,
  TableHeader,
  TableBody,
  TableCell,
  TableContainer,
  Button,
  Tag,
  Toggle,
  Modal,
  TextInput,
  TextArea,
  Select,
  SelectItem,
  InlineNotification,
  InlineLoading,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  TrashCan,
  Play,
  Locked,
  Checkmark,
  Close,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { policySDK } from '../lib/sdk';
import type {
  PolicyDetail,
  PolicyRule,
  PolicyRuleInput,
  PolicyEvaluation,
  PolicyTestResult,
} from '../sdk/index';

const RULE_TYPES = [
  'role_check',
  'portal_check',
  'field_check',
  'action_check',
  'entity_check',
  'state_check',
  'permission_check',
  'time_check',
  'count_check',
  'custom_query',
];

const EVAL_HEADERS = [
  { key: 'evaluated_at', header: 'Time' },
  { key: 'action', header: 'Action' },
  { key: 'actor_role', header: 'Actor Role' },
  { key: 'actor_portal', header: 'Portal' },
  { key: 'result', header: 'Result' },
  { key: 'rules_evaluated', header: 'Rules' },
  { key: 'rules_failed', header: 'Failed' },
];

const RESULT_COLORS: Record<string, string> = {
  blocked: '#da1e28',
  warned: '#f1c21b',
  allowed: '#198038',
  logged: '#0f62fe',
};

export default function PolicyDetailPage() {
  const navigate = useNavigate();
  const { id: policyId } = useParams<{ id: string }>();
  const { user, signOut } = useAuth();

  const [detail, setDetail] = useState<PolicyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // Rule editing
  const [editRules, setEditRules] = useState<PolicyRuleInput[]>([]);
  const [showRuleModal, setShowRuleModal] = useState(false);
  const [ruleIndex, setRuleIndex] = useState<number | null>(null);
  const [ruleKey, setRuleKey] = useState('');
  const [ruleType, setRuleType] = useState('role_check');
  const [ruleConfigJson, setRuleConfigJson] = useState('{}');
  const [ruleOperator, setRuleOperator] = useState('AND');
  const [ruleNegate, setRuleNegate] = useState(false);

  // Test modal
  const [showTestModal, setShowTestModal] = useState(false);
  const [testAction, setTestAction] = useState('');
  const [testRole, setTestRole] = useState('');
  const [testPortal, setTestPortal] = useState('terminal');
  const [testEntity, setTestEntity] = useState('');
  const [testEntityId, setTestEntityId] = useState('');
  const [testContextJson, setTestContextJson] = useState('{}');
  const [testResult, setTestResult] = useState<PolicyTestResult | null>(null);
  const [testing, setTesting] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!policyId) return;
    try {
      setLoading(true);
      const result = await policySDK.get(policyId);
      setDetail(result);
      setEditRules(
        result.rules.map((r: PolicyRule) => ({
          id: r.id,
          ruleKey: r.rule_key,
          ruleType: r.rule_type,
          ruleConfig: r.rule_config,
          logicOperator: r.logic_operator,
          negate: r.negate,
          sortOrder: r.sort_order,
          isActive: r.is_active,
        })),
      );
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load policy');
    } finally {
      setLoading(false);
    }
  }, [policyId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const policy = detail?.policy;
  const isSystem = policy?.is_system ?? false;

  const openAddRule = () => {
    setRuleIndex(null);
    setRuleKey('');
    setRuleType('role_check');
    setRuleConfigJson('{}');
    setRuleOperator('AND');
    setRuleNegate(false);
    setShowRuleModal(true);
  };

  const openEditRule = (idx: number) => {
    const r = editRules[idx];
    setRuleIndex(idx);
    setRuleKey(r.ruleKey);
    setRuleType(r.ruleType);
    setRuleConfigJson(JSON.stringify(r.ruleConfig, null, 2));
    setRuleOperator(r.logicOperator || 'AND');
    setRuleNegate(r.negate || false);
    setShowRuleModal(true);
  };

  const handleSaveRule = () => {
    let config: Record<string, unknown>;
    try {
      config = JSON.parse(ruleConfigJson);
    } catch {
      setToast({ kind: 'error', title: 'Invalid JSON in rule config' });
      return;
    }

    const newRule: PolicyRuleInput = {
      ruleKey: ruleKey.trim(),
      ruleType,
      ruleConfig: config,
      logicOperator: ruleOperator,
      negate: ruleNegate,
      sortOrder: ruleIndex !== null ? ruleIndex : editRules.length,
    };

    if (ruleIndex !== null) {
      newRule.id = editRules[ruleIndex].id;
      const updated = [...editRules];
      updated[ruleIndex] = newRule;
      setEditRules(updated);
    } else {
      setEditRules([...editRules, newRule]);
    }
    setShowRuleModal(false);
  };

  const handleRemoveRule = (idx: number) => {
    setEditRules(editRules.filter((_, i) => i !== idx));
  };

  const handleSaveRules = async () => {
    if (!policy) return;
    setSaving(true);
    try {
      await policySDK.save({
        id: policy.id,
        policyKey: policy.policy_key,
        name: policy.name,
        category: policy.category,
        enforcement: policy.enforcement,
        violationMessage: policy.violation_message,
        rules: editRules.map((r, idx) => ({ ...r, sortOrder: idx })),
      });
      setToast({ kind: 'success', title: 'Rules saved successfully' });
      await loadDetail();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Failed to save rules' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (!testAction || !testRole || !testPortal) return;
    setTesting(true);
    setTestResult(null);
    try {
      let ctx: Record<string, unknown> = {};
      try {
        ctx = JSON.parse(testContextJson);
      } catch {
        /* empty */
      }
      const result = await policySDK.test({
        policyKey: policy?.policy_key,
        action: testAction,
        actorRole: testRole,
        actorPortal: testPortal,
        entityType: testEntity || undefined,
        entityId: testEntityId || undefined,
        context: ctx,
      });
      setTestResult(result);
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Test failed' });
    } finally {
      setTesting(false);
    }
  };

  const evalRows = (detail?.recentEvaluations || []).map((e: PolicyEvaluation) => ({
    id: e.id,
    evaluated_at: new Date(e.evaluated_at).toLocaleString(),
    action: e.action || '-',
    actor_role: e.actor_role || '-',
    actor_portal: e.actor_portal || '-',
    result: e.result,
    rules_evaluated: e.rules_evaluated,
    rules_failed: e.rules_failed,
  }));

  return (
    <Theme theme="g100">
      <div style={{ minHeight: '100vh', background: '#161616' }}>
        <Header aria-label="Policy Detail">
          <HeaderName prefix="">
            <span
              style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              onClick={() => navigate('/admin/policies')}
            >
              <ArrowLeft size={16} />
              {policy?.name || 'Policy Detail'}
            </span>
          </HeaderName>
          <HeaderGlobalBar>
            <HeaderGlobalAction aria-label="Sign out" onClick={handleSignOut}>
              <Logout size={20} />
            </HeaderGlobalAction>
          </HeaderGlobalBar>
        </Header>

        <div style={{ padding: '3rem 2rem 2rem' }}>
          {toast && (
            <InlineNotification
              kind={toast.kind}
              title={toast.title}
              onCloseButtonClick={() => setToast(null)}
              style={{ marginBottom: '1rem', maxWidth: '600px' }}
            />
          )}

          {loading ? (
            <InlineLoading description="Loading policy..." />
          ) : error ? (
            <InlineNotification kind="error" title={error} />
          ) : policy ? (
            <>
              {/* Policy Info */}
              <div style={{ background: '#262626', padding: '1.5rem', marginBottom: '1.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
                  <h2 style={{ color: '#f4f4f4', margin: 0 }}>{policy.name}</h2>
                  {isSystem && (
                    <Tag type="high-contrast" size="sm" renderIcon={Locked}>
                      System Policy
                    </Tag>
                  )}
                  <Tag type={policy.is_active ? 'green' : 'gray'} size="sm">
                    {policy.is_active ? 'ACTIVE' : 'INACTIVE'}
                  </Tag>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', color: '#c6c6c6', fontSize: '0.875rem' }}>
                  <div>
                    <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Policy Key</div>
                    <code style={{ color: '#78a9ff' }}>{policy.policy_key}</code>
                  </div>
                  <div>
                    <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Category</div>
                    <Tag type="blue" size="sm">{policy.category.toUpperCase()}</Tag>
                  </div>
                  <div>
                    <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Enforcement</div>
                    <Tag type={policy.enforcement === 'block' ? 'red' : policy.enforcement === 'warn' ? 'green' : 'blue'} size="sm">
                      {policy.enforcement.toUpperCase()}
                    </Tag>
                  </div>
                  <div>
                    <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Severity</div>
                    {policy.severity}
                  </div>
                  <div>
                    <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Entity</div>
                    {policy.applies_to_entity || 'All'}
                  </div>
                  <div>
                    <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Action</div>
                    {policy.applies_to_action || 'All'}
                  </div>
                  <div>
                    <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Portals</div>
                    {(policy.applies_to_portals || []).join(', ')}
                  </div>
                  <div>
                    <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Jurisdiction</div>
                    {policy.jurisdiction}
                  </div>
                </div>
                {policy.description && (
                  <div style={{ marginTop: '1rem', color: '#c6c6c6' }}>{policy.description}</div>
                )}
                <div style={{ marginTop: '1rem' }}>
                  <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Violation Message</div>
                  <div style={{ color: '#fa4d56' }}>{policy.violation_message}</div>
                </div>
                {policy.violation_message_internal && (
                  <div style={{ marginTop: '0.5rem' }}>
                    <div style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>Internal Note</div>
                    <div style={{ color: '#8d8d8d', fontStyle: 'italic' }}>{policy.violation_message_internal}</div>
                  </div>
                )}
              </div>

              {/* Stats */}
              {detail.stats && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1rem', marginBottom: '1.5rem' }}>
                  <div style={{ background: '#262626', padding: '1rem', borderLeft: '3px solid #0f62fe' }}>
                    <div style={{ color: '#c6c6c6', fontSize: '0.75rem' }}>Total Evaluations</div>
                    <div style={{ color: '#f4f4f4', fontSize: '1.5rem', fontWeight: 600 }}>{detail.stats.totalEvaluations}</div>
                  </div>
                  <div style={{ background: '#262626', padding: '1rem', borderLeft: '3px solid #da1e28' }}>
                    <div style={{ color: '#c6c6c6', fontSize: '0.75rem' }}>Blocked</div>
                    <div style={{ color: '#fa4d56', fontSize: '1.5rem', fontWeight: 600 }}>{detail.stats.blocked}</div>
                  </div>
                  <div style={{ background: '#262626', padding: '1rem', borderLeft: '3px solid #f1c21b' }}>
                    <div style={{ color: '#c6c6c6', fontSize: '0.75rem' }}>Warned</div>
                    <div style={{ color: '#f1c21b', fontSize: '1.5rem', fontWeight: 600 }}>{detail.stats.warned}</div>
                  </div>
                  <div style={{ background: '#262626', padding: '1rem', borderLeft: '3px solid #198038' }}>
                    <div style={{ color: '#c6c6c6', fontSize: '0.75rem' }}>Allowed</div>
                    <div style={{ color: '#42be65', fontSize: '1.5rem', fontWeight: 600 }}>{detail.stats.allowed}</div>
                  </div>
                </div>
              )}

              <Tabs>
                <TabList aria-label="Policy tabs">
                  <Tab>Rules ({editRules.length})</Tab>
                  <Tab>Recent Evaluations ({detail.recentEvaluations?.length || 0})</Tab>
                  <Tab>Test Policy</Tab>
                </TabList>
                <TabPanels>
                  {/* Rules Tab */}
                  <TabPanel>
                    <div style={{ marginBottom: '1rem', display: 'flex', gap: '0.5rem' }}>
                      <Button kind="primary" size="sm" renderIcon={Add} onClick={openAddRule}>
                        Add Rule
                      </Button>
                      <Button
                        kind="secondary"
                        size="sm"
                        onClick={handleSaveRules}
                        disabled={saving}
                      >
                        {saving ? 'Saving...' : 'Save Rules'}
                      </Button>
                    </div>
                    {editRules.length === 0 ? (
                      <div style={{ color: '#8d8d8d', padding: '2rem', textAlign: 'center' }}>
                        No rules defined. This policy triggers for all matching scope.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {editRules.map((r, idx) => (
                          <div key={idx} style={{ background: '#262626', padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                                <span style={{ color: '#8d8d8d', fontSize: '0.75rem' }}>#{idx + 1}</span>
                                <code style={{ color: '#78a9ff' }}>{r.ruleKey}</code>
                                <Tag type="blue" size="sm">{r.ruleType}</Tag>
                                <Tag type="gray" size="sm">{r.logicOperator}</Tag>
                                {r.negate && <Tag type="red" size="sm">NEGATE</Tag>}
                              </div>
                              <code style={{ color: '#c6c6c6', fontSize: '0.75rem' }}>
                                {JSON.stringify(r.ruleConfig)}
                              </code>
                            </div>
                            <div style={{ display: 'flex', gap: '0.25rem' }}>
                              <Button kind="ghost" size="sm" onClick={() => openEditRule(idx)}>
                                Edit
                              </Button>
                              <Button kind="danger--ghost" size="sm" hasIconOnly renderIcon={TrashCan} iconDescription="Remove" onClick={() => handleRemoveRule(idx)} />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </TabPanel>

                  {/* Evaluations Tab */}
                  <TabPanel>
                    {evalRows.length === 0 ? (
                      <div style={{ color: '#8d8d8d', padding: '2rem', textAlign: 'center' }}>
                        No recent evaluations for this policy.
                      </div>
                    ) : (
                      <DataTable rows={evalRows} headers={EVAL_HEADERS}>
                        {({ rows: tRows, headers: tHeaders, getTableProps, getHeaderProps, getRowProps }) => (
                          <TableContainer>
                            <Table {...getTableProps()} size="sm">
                              <TableHead>
                                <TableRow>
                                  {tHeaders.map((h) => (
                                    <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>
                                  ))}
                                </TableRow>
                              </TableHead>
                              <TableBody>
                                {tRows.map((row) => (
                                  <TableRow {...getRowProps({ row })} key={row.id}>
                                    {row.cells.map((cell) => (
                                      <TableCell key={cell.id}>
                                        {cell.id.includes('result') ? (
                                          <span style={{ color: RESULT_COLORS[cell.value as string] || '#f4f4f4', fontWeight: 600 }}>
                                            {(cell.value as string).toUpperCase()}
                                          </span>
                                        ) : (
                                          cell.value
                                        )}
                                      </TableCell>
                                    ))}
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </TableContainer>
                        )}
                      </DataTable>
                    )}
                  </TabPanel>

                  {/* Test Tab */}
                  <TabPanel>
                    <div style={{ maxWidth: '600px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                        <TextInput
                          id="test-action"
                          labelText="Action"
                          value={testAction}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTestAction(e.target.value)}
                          placeholder="e.g. delete, view, send"
                        />
                        <TextInput
                          id="test-role"
                          labelText="Actor Role"
                          value={testRole}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTestRole(e.target.value)}
                          placeholder="e.g. counterparty_signatory"
                        />
                        <Select
                          id="test-portal"
                          labelText="Actor Portal"
                          value={testPortal}
                          onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setTestPortal(e.target.value)}
                        >
                          <SelectItem value="terminal" text="Terminal" />
                          <SelectItem value="counterparty" text="Counterparty" />
                          <SelectItem value="company" text="Company" />
                          <SelectItem value="customer" text="Customer" />
                        </Select>
                        <TextInput
                          id="test-entity"
                          labelText="Entity Type (optional)"
                          value={testEntity}
                          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTestEntity(e.target.value)}
                          placeholder="e.g. document"
                        />
                      </div>
                      <TextArea
                        id="test-context"
                        labelText="Context JSON (optional)"
                        value={testContextJson}
                        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setTestContextJson(e.target.value)}
                        rows={3}
                        placeholder='{"case_id": "case_123"}'
                      />
                      <div style={{ marginTop: '1rem' }}>
                        <Button kind="primary" size="sm" renderIcon={Play} onClick={handleTest} disabled={testing || !testAction || !testRole}>
                          {testing ? 'Testing...' : 'Test Policy'}
                        </Button>
                      </div>

                      {testResult && (
                        <div style={{ marginTop: '1rem', background: '#262626', padding: '1rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                            {testResult.allowed ? (
                              <>
                                <Checkmark size={20} style={{ color: '#42be65' }} />
                                <span style={{ color: '#42be65', fontWeight: 600, fontSize: '1rem' }}>ALLOWED</span>
                              </>
                            ) : (
                              <>
                                <Close size={20} style={{ color: '#fa4d56' }} />
                                <span style={{ color: '#fa4d56', fontWeight: 600, fontSize: '1rem' }}>BLOCKED</span>
                              </>
                            )}
                          </div>
                          <div style={{ color: '#c6c6c6', fontSize: '0.875rem' }}>
                            {testResult.policiesEvaluated} policies evaluated,{' '}
                            {testResult.wouldBlock} would block, {testResult.wouldWarn} would warn
                          </div>
                          {testResult.results.map((r, idx) => (
                            <div key={idx} style={{ marginTop: '0.5rem', padding: '0.5rem', background: '#1a1a1a' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <code style={{ color: '#78a9ff' }}>{r.policyKey}</code>
                                {r.wouldBlock && <Tag type="red" size="sm">WOULD BLOCK</Tag>}
                                {r.wouldWarn && <Tag type="green" size="sm">WOULD WARN</Tag>}
                                {!r.wouldBlock && !r.wouldWarn && <Tag type="gray" size="sm">PASS</Tag>}
                              </div>
                              <div style={{ color: '#8d8d8d', fontSize: '0.75rem', marginTop: '0.25rem' }}>
                                {r.message}
                              </div>
                              {r.ruleResults.length > 0 && (
                                <div style={{ marginTop: '0.25rem' }}>
                                  {r.ruleResults.map((rr, rrIdx) => (
                                    <span key={rrIdx} style={{ marginRight: '0.5rem', color: rr.passed ? '#42be65' : '#fa4d56', fontSize: '0.75rem' }}>
                                      {rr.passed ? 'PASS' : 'FAIL'}: {rr.ruleKey}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </TabPanel>
                </TabPanels>
              </Tabs>
            </>
          ) : null}

          {/* Rule Edit Modal */}
          <Modal
            open={showRuleModal}
            modalHeading={ruleIndex !== null ? 'Edit Rule' : 'Add Rule'}
            primaryButtonText="Save Rule"
            secondaryButtonText="Cancel"
            onRequestSubmit={handleSaveRule}
            onRequestClose={() => setShowRuleModal(false)}
            primaryButtonDisabled={!ruleKey.trim()}
          >
            <TextInput
              id="rule-key"
              labelText="Rule Key"
              value={ruleKey}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRuleKey(e.target.value)}
              placeholder="e.g. check_role"
              style={{ marginBottom: '1rem' }}
            />
            <Select
              id="rule-type"
              labelText="Rule Type"
              value={ruleType}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setRuleType(e.target.value)}
              style={{ marginBottom: '1rem' }}
            >
              {RULE_TYPES.map((t) => (
                <SelectItem key={t} value={t} text={t} />
              ))}
            </Select>
            <TextArea
              id="rule-config"
              labelText="Rule Config (JSON)"
              value={ruleConfigJson}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setRuleConfigJson(e.target.value)}
              rows={5}
              style={{ marginBottom: '1rem', fontFamily: 'monospace' }}
            />
            <Select
              id="rule-operator"
              labelText="Logic Operator"
              value={ruleOperator}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setRuleOperator(e.target.value)}
              style={{ marginBottom: '1rem' }}
            >
              <SelectItem value="AND" text="AND" />
              <SelectItem value="OR" text="OR" />
            </Select>
            <Toggle
              id="rule-negate"
              labelText="Negate"
              toggled={ruleNegate}
              onToggle={(val: boolean) => setRuleNegate(val)}
              labelA="No"
              labelB="Yes"
            />
          </Modal>
        </div>
      </div>
    </Theme>
  );
}
