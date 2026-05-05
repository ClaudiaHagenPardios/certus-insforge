import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Button,
  TextInput,
  TextArea,
  Select,
  SelectItem,
  Toggle,
  Tag,
  Modal,
  InlineNotification,
  InlineLoading,
  Accordion,
  AccordionItem,
  NumberInput,
  CodeSnippet,
  StructuredListWrapper,
  StructuredListHead,
  StructuredListRow,
  StructuredListCell,
  StructuredListBody,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  TrashCan,
  Save,
  Code,
  Checkmark,
  WarningAlt,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { stateMachineSDK } from '../lib/sdk';
import type {
  StateMachineStateDefinition,
  StateMachineTransition,
  StateMachineGuard,
  StateMachineSideEffect,
} from '../sdk/index';

const ENTITY_TYPES = ['case', 'notice', 'annex', 'apa', 'signing_event', 'playbook_step', 'document_assignment', 'document_submission', 'invitation', 'custom'];
const GUARD_TYPES = ['field_required', 'field_equals', 'field_not_equals', 'score_above', 'score_below', 'deadline_expired', 'deadline_not_expired', 'field_in', 'field_exists', 'custom'];
const SIDE_EFFECT_TYPES = ['send_notification', 'send_email', 'send_mailbox', 'publish_to_mailbox', 'create_approval_queue_item', 'recalculate_apa', 'create_signing_request', 'assign_playbook', 'create_cp_portal', 'revoke_cp_access', 'archive_data', 'create_forensic_package', 'set_response_deadline', 'create_anomaly_finding', 'forward_to_analyst', 'custom'];
const ROLES = ['platform_admin', 'org_admin', 'lead_counsel', 'senior_case_manager', 'case_manager', 'analyst', 'finance_ops', 'compliance_ops', 'system'];

export default function StateMachineConfigPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { signOut } = useAuth();
  const isNew = id === 'new';

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string } | null>(null);

  // Config fields
  const [machineKey, setMachineKey] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [entityType, setEntityType] = useState('case');
  const [jurisdiction, setJurisdiction] = useState('UK');
  const [isActive, setIsActive] = useState(true);
  const [states, setStates] = useState<StateMachineStateDefinition[]>([
    { key: 'draft', label: 'Draft', color: '#8d8d8d', description: '' },
  ]);
  const [initialState, setInitialState] = useState('draft');
  const [terminalStates, setTerminalStates] = useState<string[]>([]);
  const [transitions, setTransitions] = useState<StateMachineTransition[]>([]);

  // Modals
  const [showPreview, setShowPreview] = useState(false);
  const [showTransitionModal, setShowTransitionModal] = useState(false);
  const [editingTransition, setEditingTransition] = useState<StateMachineTransition | null>(null);
  const [editingTransitionIndex, setEditingTransitionIndex] = useState<number>(-1);

  // Transition form
  const [tFromState, setTFromState] = useState('');
  const [tToState, setTToState] = useState('');
  const [tKey, setTKey] = useState('');
  const [tLabel, setTLabel] = useState('');
  const [tDescription, setTDescription] = useState('');
  const [tRequiredRole, setTRequiredRole] = useState('');
  const [tRequiresApproval, setTRequiresApproval] = useState(false);
  const [tGuards, setTGuards] = useState<StateMachineGuard[]>([]);
  const [tSideEffects, setTSideEffects] = useState<StateMachineSideEffect[]>([]);

  const loadConfig = useCallback(async () => {
    if (isNew || !id) return;
    setLoading(true);
    try {
      const result = await stateMachineSDK.getConfigById(id);
      const c = result.config;
      setMachineKey(c.machineKey);
      setName(c.name);
      setDescription(c.description || '');
      setEntityType(c.entityType);
      setJurisdiction(c.jurisdiction);
      setIsActive(c.isActive);
      setStates(c.states);
      setInitialState(c.initialState);
      setTerminalStates(c.terminalStates);
      setTransitions(result.transitions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load config');
    } finally {
      setLoading(false);
    }
  }, [id, isNew]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  function addState() {
    const key = `state_${states.length + 1}`;
    setStates([...states, { key, label: `State ${states.length + 1}`, color: '#8d8d8d', description: '' }]);
  }

  function updateState(index: number, field: keyof StateMachineStateDefinition, value: string) {
    const updated = [...states];
    updated[index] = { ...updated[index], [field]: value };
    setStates(updated);
  }

  function removeState(index: number) {
    const stateKey = states[index].key;
    setStates(states.filter((_, i) => i !== index));
    setTerminalStates(terminalStates.filter(t => t !== stateKey));
    setTransitions(transitions.filter(t => t.fromState !== stateKey && t.toState !== stateKey));
    if (initialState === stateKey && states.length > 1) {
      setInitialState(states[index === 0 ? 1 : 0].key);
    }
  }

  function toggleTerminal(key: string) {
    if (terminalStates.includes(key)) {
      setTerminalStates(terminalStates.filter(t => t !== key));
    } else {
      setTerminalStates([...terminalStates, key]);
    }
  }

  function openTransitionModal(transition?: StateMachineTransition, index?: number) {
    if (transition && index !== undefined) {
      setEditingTransition(transition);
      setEditingTransitionIndex(index);
      setTFromState(transition.fromState);
      setTToState(transition.toState);
      setTKey(transition.transitionKey);
      setTLabel(transition.label);
      setTDescription(transition.description || '');
      setTRequiredRole(transition.requiredRole || '');
      setTRequiresApproval(transition.requiresApproval);
      setTGuards(transition.guards || []);
      setTSideEffects(transition.sideEffects || []);
    } else {
      setEditingTransition(null);
      setEditingTransitionIndex(-1);
      setTFromState(states[0]?.key || '');
      setTToState(states.length > 1 ? states[1].key : states[0]?.key || '');
      setTKey('');
      setTLabel('');
      setTDescription('');
      setTRequiredRole('');
      setTRequiresApproval(false);
      setTGuards([]);
      setTSideEffects([]);
    }
    setShowTransitionModal(true);
  }

  function saveTransition() {
    const t: StateMachineTransition = {
      fromState: tFromState,
      toState: tToState,
      transitionKey: tKey,
      label: tLabel,
      description: tDescription || undefined,
      guards: tGuards,
      sideEffects: tSideEffects,
      requiredRole: tRequiredRole || null,
      requiresApproval: tRequiresApproval,
    };

    if (editingTransitionIndex >= 0) {
      const updated = [...transitions];
      updated[editingTransitionIndex] = { ...editingTransition, ...t };
      setTransitions(updated);
    } else {
      setTransitions([...transitions, t]);
    }
    setShowTransitionModal(false);
  }

  function removeTransition(index: number) {
    setTransitions(transitions.filter((_, i) => i !== index));
  }

  function addGuard() {
    setTGuards([...tGuards, { type: 'field_required', field: '' }]);
  }

  function updateGuard(index: number, field: string, value: unknown) {
    const updated = [...tGuards];
    updated[index] = { ...updated[index], [field]: value };
    setTGuards(updated);
  }

  function removeGuard(index: number) {
    setTGuards(tGuards.filter((_, i) => i !== index));
  }

  function addSideEffect() {
    setTSideEffects([...tSideEffects, { type: 'send_notification', template: '' }]);
  }

  function updateSideEffect(index: number, field: string, value: unknown) {
    const updated = [...tSideEffects];
    updated[index] = { ...updated[index], [field]: value };
    setTSideEffects(updated);
  }

  function removeSideEffect(index: number) {
    setTSideEffects(tSideEffects.filter((_, i) => i !== index));
  }

  async function handleSave() {
    if (!machineKey || !name || !entityType || states.length === 0 || !initialState) {
      setToast({ kind: 'error', title: 'Please fill all required fields' });
      return;
    }

    setSaving(true);
    try {
      const result = await stateMachineSDK.saveConfig({
        id: isNew ? undefined : id,
        machineKey,
        name,
        description: description || undefined,
        entityType,
        jurisdiction,
        states,
        initialState,
        terminalStates,
        isActive,
        transitions,
      });

      setToast({
        kind: 'success',
        title: `State machine ${result.isUpdate ? 'updated' : 'created'} (v${result.version}) — ${result.statesCount} states, ${result.transitionsCount} transitions`,
      });

      if (isNew && result.configId) {
        navigate(`/admin/state-machines/${result.configId}`, { replace: true });
      }
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Failed to save config' });
    } finally {
      setSaving(false);
    }
  }

  function getPreviewJSON() {
    return JSON.stringify({
      machineKey,
      name,
      description,
      entityType,
      jurisdiction,
      states,
      initialState,
      terminalStates,
      isActive,
      transitions: transitions.map(t => ({
        fromState: t.fromState,
        toState: t.toState,
        transitionKey: t.transitionKey,
        label: t.label,
        guards: t.guards,
        sideEffects: t.sideEffects,
        requiredRole: t.requiredRole,
        requiresApproval: t.requiresApproval,
      })),
    }, null, 2);
  }

  if (loading) {
    return (
      <Theme theme="g100">
        <Header aria-label="Terminal">
          <HeaderName prefix="Certus">State Machine Config</HeaderName>
        </Header>
        <div style={{ padding: '4rem 2rem' }}>
          <InlineLoading description="Loading configuration..." />
        </div>
      </Theme>
    );
  }

  return (
    <Theme theme="g100">
      <Header aria-label="Terminal">
        <HeaderName prefix="Certus">
          {isNew ? 'New State Machine' : `Edit: ${name}`}
        </HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/admin/state-machines')}>
            <ArrowLeft size={20} />
          </HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Sign out" onClick={signOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem', maxWidth: '1200px' }}>
        {error && (
          <InlineNotification kind="error" title="Error" subtitle={error} onClose={() => setError('')} style={{ marginBottom: '1rem' }} />
        )}
        {toast && (
          <InlineNotification kind={toast.kind} title={toast.title} onClose={() => setToast(null)} style={{ marginBottom: '1rem' }} />
        )}

        {/* Visual State Diagram */}
        <div style={{ marginBottom: '2rem', padding: '1.5rem', background: '#262626', borderRadius: '8px' }}>
          <h4 style={{ color: '#f4f4f4', marginBottom: '1rem' }}>State Diagram</h4>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
            {states.map(state => {
              const isTerminal = terminalStates.includes(state.key);
              const isInitial = initialState === state.key;
              return (
                <div
                  key={state.key}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    padding: '0.75rem 1rem',
                    borderRadius: isTerminal ? '24px' : '8px',
                    border: `2px solid ${state.color}`,
                    borderStyle: isTerminal ? 'double' : 'solid',
                    borderWidth: isTerminal ? '4px' : '2px',
                    background: isInitial ? `${state.color}22` : 'transparent',
                    minWidth: '80px',
                  }}
                >
                  <div style={{
                    width: '12px',
                    height: '12px',
                    borderRadius: '50%',
                    backgroundColor: state.color,
                    marginBottom: '0.25rem',
                  }} />
                  <span style={{ color: '#f4f4f4', fontSize: '0.75rem', fontWeight: 600 }}>
                    {state.label}
                  </span>
                  {isInitial && (
                    <span style={{ color: '#a8a8a8', fontSize: '0.625rem', marginTop: '0.125rem' }}>INITIAL</span>
                  )}
                  {isTerminal && (
                    <span style={{ color: '#a8a8a8', fontSize: '0.625rem', marginTop: '0.125rem' }}>TERMINAL</span>
                  )}
                </div>
              );
            })}
          </div>
          {transitions.length > 0 && (
            <div style={{ marginTop: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              {transitions.map((t, i) => (
                <Tag key={i} type="outline" style={{ cursor: 'pointer' }} onClick={() => openTransitionModal(t, i)}>
                  {states.find(s => s.key === t.fromState)?.label || t.fromState}
                  {' -> '}
                  {states.find(s => s.key === t.toState)?.label || t.toState}
                  {' '}
                  ({t.label})
                  {t.guards.length > 0 && <Checkmark size={12} style={{ marginLeft: '4px' }} />}
                  {t.requiresApproval && <WarningAlt size={12} style={{ marginLeft: '4px' }} />}
                </Tag>
              ))}
            </div>
          )}
        </div>

        {/* Config Fields */}
        <Accordion>
          <AccordionItem title="General Configuration" open>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', padding: '1rem 0' }}>
              <TextInput
                id="machineKey"
                labelText="Machine Key"
                value={machineKey}
                onChange={e => setMachineKey(e.target.value)}
                placeholder="e.g. case, notice, annex"
              />
              <TextInput
                id="name"
                labelText="Name"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. Case Lifecycle"
              />
              <Select
                id="entityType"
                labelText="Entity Type"
                value={entityType}
                onChange={e => setEntityType(e.target.value)}
              >
                {ENTITY_TYPES.map(et => (
                  <SelectItem key={et} value={et} text={et} />
                ))}
              </Select>
              <TextInput
                id="jurisdiction"
                labelText="Jurisdiction"
                value={jurisdiction}
                onChange={e => setJurisdiction(e.target.value)}
                placeholder="UK"
              />
              <TextArea
                id="description"
                labelText="Description"
                value={description}
                onChange={e => setDescription(e.target.value)}
                rows={2}
              />
              <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                <Toggle
                  id="isActive"
                  labelText="Active"
                  labelA="Inactive"
                  labelB="Active"
                  toggled={isActive}
                  onToggle={v => setIsActive(v)}
                />
              </div>
            </div>
          </AccordionItem>

          <AccordionItem title={`States (${states.length})`} open>
            <div style={{ padding: '1rem 0' }}>
              {states.map((state, index) => (
                <div key={index} style={{ display: 'flex', gap: '0.75rem', marginBottom: '0.75rem', alignItems: 'flex-end' }}>
                  <TextInput
                    id={`state-key-${index}`}
                    labelText="Key"
                    value={state.key}
                    onChange={e => updateState(index, 'key', e.target.value)}
                    size="sm"
                    style={{ flex: 1 }}
                  />
                  <TextInput
                    id={`state-label-${index}`}
                    labelText="Label"
                    value={state.label}
                    onChange={e => updateState(index, 'label', e.target.value)}
                    size="sm"
                    style={{ flex: 1 }}
                  />
                  <TextInput
                    id={`state-color-${index}`}
                    labelText="Color"
                    value={state.color}
                    onChange={e => updateState(index, 'color', e.target.value)}
                    size="sm"
                    style={{ flex: 0.5 }}
                  />
                  <div style={{ width: '24px', height: '24px', borderRadius: '50%', backgroundColor: state.color, flexShrink: 0 }} />
                  <TextInput
                    id={`state-desc-${index}`}
                    labelText="Description"
                    value={state.description || ''}
                    onChange={e => updateState(index, 'description', e.target.value)}
                    size="sm"
                    style={{ flex: 2 }}
                  />
                  <Button
                    kind={initialState === state.key ? 'primary' : 'ghost'}
                    size="sm"
                    onClick={() => setInitialState(state.key)}
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    {initialState === state.key ? 'Initial' : 'Set Initial'}
                  </Button>
                  <Button
                    kind={terminalStates.includes(state.key) ? 'danger' : 'ghost'}
                    size="sm"
                    onClick={() => toggleTerminal(state.key)}
                    style={{ whiteSpace: 'nowrap' }}
                  >
                    {terminalStates.includes(state.key) ? 'Terminal' : 'Set Terminal'}
                  </Button>
                  <Button
                    kind="danger--ghost"
                    size="sm"
                    renderIcon={TrashCan}
                    iconDescription="Remove"
                    hasIconOnly
                    onClick={() => removeState(index)}
                    disabled={states.length <= 1}
                  />
                </div>
              ))}
              <Button kind="ghost" size="sm" renderIcon={Add} onClick={addState}>
                Add State
              </Button>
            </div>
          </AccordionItem>

          <AccordionItem title={`Transitions (${transitions.length})`} open>
            <div style={{ padding: '1rem 0' }}>
              {transitions.length > 0 ? (
                <StructuredListWrapper isCondensed>
                  <StructuredListHead>
                    <StructuredListRow head>
                      <StructuredListCell head>From</StructuredListCell>
                      <StructuredListCell head>To</StructuredListCell>
                      <StructuredListCell head>Key</StructuredListCell>
                      <StructuredListCell head>Label</StructuredListCell>
                      <StructuredListCell head>Guards</StructuredListCell>
                      <StructuredListCell head>Effects</StructuredListCell>
                      <StructuredListCell head>Role</StructuredListCell>
                      <StructuredListCell head>Approval</StructuredListCell>
                      <StructuredListCell head></StructuredListCell>
                    </StructuredListRow>
                  </StructuredListHead>
                  <StructuredListBody>
                    {transitions.map((t, i) => (
                      <StructuredListRow key={i}>
                        <StructuredListCell>
                          <Tag type="outline">{states.find(s => s.key === t.fromState)?.label || t.fromState}</Tag>
                        </StructuredListCell>
                        <StructuredListCell>
                          <Tag type="outline">{states.find(s => s.key === t.toState)?.label || t.toState}</Tag>
                        </StructuredListCell>
                        <StructuredListCell>{t.transitionKey}</StructuredListCell>
                        <StructuredListCell>{t.label}</StructuredListCell>
                        <StructuredListCell>{t.guards?.length || 0}</StructuredListCell>
                        <StructuredListCell>{t.sideEffects?.length || 0}</StructuredListCell>
                        <StructuredListCell>{t.requiredRole || '-'}</StructuredListCell>
                        <StructuredListCell>
                          {t.requiresApproval ? <Tag type="red">Yes</Tag> : 'No'}
                        </StructuredListCell>
                        <StructuredListCell>
                          <div style={{ display: 'flex', gap: '0.25rem' }}>
                            <Button kind="ghost" size="sm" onClick={() => openTransitionModal(t, i)}>Edit</Button>
                            <Button kind="danger--ghost" size="sm" renderIcon={TrashCan} iconDescription="Remove" hasIconOnly onClick={() => removeTransition(i)} />
                          </div>
                        </StructuredListCell>
                      </StructuredListRow>
                    ))}
                  </StructuredListBody>
                </StructuredListWrapper>
              ) : (
                <p style={{ color: '#a8a8a8', marginBottom: '1rem' }}>No transitions defined yet.</p>
              )}
              <Button kind="ghost" size="sm" renderIcon={Add} onClick={() => openTransitionModal()}>
                Add Transition
              </Button>
            </div>
          </AccordionItem>
        </Accordion>

        {/* Action Bar */}
        <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem', justifyContent: 'flex-end' }}>
          <Button kind="secondary" renderIcon={Code} onClick={() => setShowPreview(true)}>
            Preview JSON
          </Button>
          <Button kind="primary" renderIcon={Save} onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : (isNew ? 'Create State Machine' : 'Save Changes')}
          </Button>
        </div>

        {/* Transition Modal */}
        <Modal
          open={showTransitionModal}
          modalHeading={editingTransition ? 'Edit Transition' : 'New Transition'}
          primaryButtonText="Save"
          secondaryButtonText="Cancel"
          onRequestSubmit={saveTransition}
          onRequestClose={() => setShowTransitionModal(false)}
          size="lg"
        >
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1rem' }}>
            <Select id="t-from" labelText="From State" value={tFromState} onChange={e => setTFromState(e.target.value)}>
              {states.map(s => <SelectItem key={s.key} value={s.key} text={s.label} />)}
            </Select>
            <Select id="t-to" labelText="To State" value={tToState} onChange={e => setTToState(e.target.value)}>
              {states.map(s => <SelectItem key={s.key} value={s.key} text={s.label} />)}
            </Select>
            <TextInput id="t-key" labelText="Transition Key" value={tKey} onChange={e => setTKey(e.target.value)} placeholder="e.g. activate" />
            <TextInput id="t-label" labelText="Label" value={tLabel} onChange={e => setTLabel(e.target.value)} placeholder="e.g. Activate Case" />
            <TextInput id="t-desc" labelText="Description (optional)" value={tDescription} onChange={e => setTDescription(e.target.value)} />
            <Select id="t-role" labelText="Required Role" value={tRequiredRole} onChange={e => setTRequiredRole(e.target.value)}>
              <SelectItem value="" text="(none)" />
              {ROLES.map(r => <SelectItem key={r} value={r} text={r} />)}
            </Select>
            <div>
              <Toggle id="t-approval" labelText="Requires Approval" labelA="No" labelB="Yes" toggled={tRequiresApproval} onToggle={v => setTRequiresApproval(v)} />
            </div>
          </div>

          {/* Guards */}
          <div style={{ marginTop: '1.5rem' }}>
            <h5 style={{ marginBottom: '0.5rem' }}>Guards ({tGuards.length})</h5>
            {tGuards.map((g, i) => (
              <div key={i} style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', alignItems: 'flex-end' }}>
                <Select id={`g-type-${i}`} labelText="Type" value={g.type} onChange={e => updateGuard(i, 'type', e.target.value)} size="sm">
                  {GUARD_TYPES.map(gt => <SelectItem key={gt} value={gt} text={gt} />)}
                </Select>
                <TextInput id={`g-field-${i}`} labelText="Field" value={g.field || ''} onChange={e => updateGuard(i, 'field', e.target.value)} size="sm" />
                {(g.type === 'field_equals' || g.type === 'field_not_equals') && (
                  <TextInput id={`g-value-${i}`} labelText="Value" value={String(g.value || '')} onChange={e => updateGuard(i, 'value', e.target.value)} size="sm" />
                )}
                {(g.type === 'score_above' || g.type === 'score_below') && (
                  <NumberInput id={`g-threshold-${i}`} label="Threshold" value={g.threshold || 0} onChange={(_: unknown, state: { value: number }) => updateGuard(i, 'threshold', state.value)} size="sm" min={0} max={100} />
                )}
                <Button kind="danger--ghost" size="sm" renderIcon={TrashCan} iconDescription="Remove" hasIconOnly onClick={() => removeGuard(i)} />
              </div>
            ))}
            <Button kind="ghost" size="sm" renderIcon={Add} onClick={addGuard}>Add Guard</Button>
          </div>

          {/* Side Effects */}
          <div style={{ marginTop: '1.5rem' }}>
            <h5 style={{ marginBottom: '0.5rem' }}>Side Effects ({tSideEffects.length})</h5>
            {tSideEffects.map((se, i) => (
              <div key={i} style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', alignItems: 'flex-end' }}>
                <Select id={`se-type-${i}`} labelText="Type" value={se.type} onChange={e => updateSideEffect(i, 'type', e.target.value)} size="sm">
                  {SIDE_EFFECT_TYPES.map(st => <SelectItem key={st} value={st} text={st} />)}
                </Select>
                {(se.type === 'send_notification' || se.type === 'send_email' || se.type === 'send_mailbox') && (
                  <TextInput id={`se-template-${i}`} labelText="Template" value={se.template || ''} onChange={e => updateSideEffect(i, 'template', e.target.value)} size="sm" />
                )}
                {se.type === 'create_approval_queue_item' && (
                  <TextInput id={`se-priority-${i}`} labelText="Priority" value={se.priority || 'normal'} onChange={e => updateSideEffect(i, 'priority', e.target.value)} size="sm" />
                )}
                {se.type === 'custom' && (
                  <TextInput id={`se-function-${i}`} labelText="Function Name" value={se.function || ''} onChange={e => updateSideEffect(i, 'function', e.target.value)} size="sm" />
                )}
                <Button kind="danger--ghost" size="sm" renderIcon={TrashCan} iconDescription="Remove" hasIconOnly onClick={() => removeSideEffect(i)} />
              </div>
            ))}
            <Button kind="ghost" size="sm" renderIcon={Add} onClick={addSideEffect}>Add Side Effect</Button>
          </div>
        </Modal>

        {/* Preview Modal */}
        <Modal
          open={showPreview}
          modalHeading="State Machine Config — JSON Preview"
          passiveModal
          onRequestClose={() => setShowPreview(false)}
          size="lg"
        >
          <CodeSnippet type="multi" feedback="Copied">
            {getPreviewJSON()}
          </CodeSnippet>
        </Modal>
      </div>
    </Theme>
  );
}
