import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Button,
  Tag,
  Modal,
  TextInput,
  InlineNotification,
  InlineLoading,
  StructuredListWrapper,
  StructuredListHead,
  StructuredListRow,
  StructuredListCell,
  StructuredListBody,
  Tile,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  ArrowRight,
  Checkmark,
  WarningAlt,
  Time,
  UserAvatar,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { stateMachineSDK } from '../lib/sdk';
import type {
  StateMachineInstance,
  TransitionHistoryEntry,
  TransitionResult,
} from '../sdk/index';

export default function EntityStatePage() {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { entityType, entityId } = useParams<{ entityType: string; entityId: string }>();
  const [searchParams] = useSearchParams();

  const [loading, setLoading] = useState(true);
  const [instance, setInstance] = useState<StateMachineInstance | null>(null);
  const [history, setHistory] = useState<TransitionHistoryEntry[]>([]);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ kind: 'success' | 'error' | 'warning'; title: string } | null>(null);

  // Transition modal
  const [showTransitionModal, setShowTransitionModal] = useState(false);
  const [selectedTransition, setSelectedTransition] = useState<{
    transitionKey: string;
    label: string;
    toState: string;
    toStateLabel: string;
    requiresApproval: boolean;
    guards: unknown[];
  } | null>(null);
  const [transitioning, setTransitioning] = useState(false);
  const [contextFields, setContextFields] = useState<Record<string, string>>({});

  const loadState = useCallback(async () => {
    if (!entityType || !entityId) return;
    setLoading(true);
    try {
      const inst = await stateMachineSDK.getInstance(entityType, entityId);
      setInstance(inst);

      // Load history
      try {
        const hist = await stateMachineSDK.getHistory(entityType, entityId);
        setHistory(hist.history);
      } catch {
        // No history yet
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load entity state');
    } finally {
      setLoading(false);
    }
  }, [entityType, entityId]);

  useEffect(() => {
    loadState();
  }, [loadState]);

  function openTransitionModal(transition: StateMachineInstance['availableTransitions'][0]) {
    setSelectedTransition(transition);
    setContextFields({});
    setShowTransitionModal(true);
  }

  async function executeTransition() {
    if (!selectedTransition || !entityType || !entityId) return;

    setTransitioning(true);
    try {
      const result: TransitionResult = await stateMachineSDK.transition(
        entityType,
        entityId,
        selectedTransition.transitionKey,
        Object.keys(contextFields).length > 0 ? contextFields : undefined,
      );

      if (result.success) {
        setToast({
          kind: 'success',
          title: `Transitioned to "${result.newStateLabel}" (${result.newState})`,
        });
        setShowTransitionModal(false);
        loadState();
      } else if (result.requiresApproval) {
        setToast({
          kind: 'warning',
          title: `Transition requires approval. Queued (${result.queueId}).`,
        });
        setShowTransitionModal(false);
      } else if (result.guardFailure) {
        const reasons = result.failures?.map(f => f.reason).join('; ') || 'Unknown guard failure';
        setToast({ kind: 'error', title: `Guard check failed: ${reasons}` });
      } else {
        setToast({ kind: 'error', title: 'Transition failed' });
      }
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Transition failed' });
    } finally {
      setTransitioning(false);
    }
  }

  if (loading) {
    return (
      <Theme theme="g100">
        <Header aria-label="Terminal"><HeaderName prefix="Certus">Entity State</HeaderName></Header>
        <div style={{ padding: '4rem 2rem' }}><InlineLoading description="Loading state..." /></div>
      </Theme>
    );
  }

  return (
    <Theme theme="g100">
      <Header aria-label="Terminal">
        <HeaderName prefix="Certus">
          {entityType} / {entityId}
        </HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate(-1)}>
            <ArrowLeft size={20} />
          </HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Sign out" onClick={signOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem', maxWidth: '1000px' }}>
        {error && <InlineNotification kind="error" title={error} onClose={() => setError('')} style={{ marginBottom: '1rem' }} />}
        {toast && <InlineNotification kind={toast.kind} title={toast.title} onClose={() => setToast(null)} style={{ marginBottom: '1rem' }} />}

        {instance && (
          <>
            {/* Current State */}
            <Tile style={{ marginBottom: '2rem', padding: '1.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
                <div style={{
                  width: '16px', height: '16px', borderRadius: '50%',
                  backgroundColor: instance.currentStateColor,
                }} />
                <h3 style={{ color: '#f4f4f4', margin: 0 }}>
                  {instance.currentStateLabel}
                </h3>
                <Tag type={instance.isTerminal ? 'red' : 'blue'}>
                  {instance.isTerminal ? 'Terminal State' : instance.currentState}
                </Tag>
                {instance.machineKey && (
                  <Tag type="outline">{instance.machineName || instance.machineKey}</Tag>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', color: '#c6c6c6', fontSize: '0.875rem' }}>
                <div>
                  <span style={{ color: '#8d8d8d' }}>Previous State: </span>
                  {instance.previousState || 'None'}
                </div>
                <div>
                  <span style={{ color: '#8d8d8d' }}>Transitions: </span>
                  {instance.transitionCount}
                </div>
                <div>
                  <span style={{ color: '#8d8d8d' }}>Last Transition: </span>
                  {instance.lastTransitionAt ? new Date(instance.lastTransitionAt).toLocaleString() : 'Never'}
                </div>
              </div>
            </Tile>

            {/* All States */}
            {instance.allStates && instance.allStates.length > 0 && (
              <div style={{ marginBottom: '2rem' }}>
                <h4 style={{ color: '#f4f4f4', marginBottom: '0.75rem' }}>All States</h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {instance.allStates.map(s => (
                    <div key={s.key} style={{
                      display: 'flex', alignItems: 'center', gap: '0.5rem',
                      padding: '0.25rem 0.75rem', borderRadius: '4px',
                      border: s.key === instance.currentState ? `2px solid ${s.color}` : '1px solid #525252',
                      background: s.key === instance.currentState ? `${s.color}22` : 'transparent',
                      opacity: s.key === instance.currentState ? 1 : 0.7,
                    }}>
                      <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: s.color }} />
                      <span style={{ color: '#f4f4f4', fontSize: '0.75rem' }}>{s.label}</span>
                      {instance.terminalStates?.includes(s.key) && (
                        <span style={{ color: '#da1e28', fontSize: '0.625rem' }}>(terminal)</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Available Transitions */}
            {!instance.isTerminal && instance.availableTransitions.length > 0 && (
              <div style={{ marginBottom: '2rem' }}>
                <h4 style={{ color: '#f4f4f4', marginBottom: '0.75rem' }}>Available Transitions</h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                  {instance.availableTransitions.map((t, i) => (
                    <Button
                      key={i}
                      kind={t.requiresApproval ? 'secondary' : 'primary'}
                      size="md"
                      renderIcon={ArrowRight}
                      onClick={() => openTransitionModal(t)}
                    >
                      {t.label}
                      {t.requiresApproval ? ' (approval required)' : ''}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {instance.isTerminal && (
              <InlineNotification
                kind="info"
                title="This entity is in a terminal state. No further transitions available."
                hideCloseButton
                style={{ marginBottom: '2rem' }}
              />
            )}

            {/* Transition History */}
            {history.length > 0 && (
              <div>
                <h4 style={{ color: '#f4f4f4', marginBottom: '0.75rem' }}>Transition History</h4>
                <StructuredListWrapper isCondensed>
                  <StructuredListHead>
                    <StructuredListRow head>
                      <StructuredListCell head>Time</StructuredListCell>
                      <StructuredListCell head>From</StructuredListCell>
                      <StructuredListCell head>To</StructuredListCell>
                      <StructuredListCell head>Transition</StructuredListCell>
                      <StructuredListCell head>By</StructuredListCell>
                      <StructuredListCell head>Guards</StructuredListCell>
                      <StructuredListCell head>Approval</StructuredListCell>
                    </StructuredListRow>
                  </StructuredListHead>
                  <StructuredListBody>
                    {history.map(h => (
                      <StructuredListRow key={h.id}>
                        <StructuredListCell>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <Time size={14} />
                            {new Date(h.createdAt).toLocaleString()}
                          </div>
                        </StructuredListCell>
                        <StructuredListCell>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: h.fromStateColor }} />
                            {h.fromStateLabel}
                          </div>
                        </StructuredListCell>
                        <StructuredListCell>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: h.toStateColor }} />
                            {h.toStateLabel}
                          </div>
                        </StructuredListCell>
                        <StructuredListCell>{h.transitionKey}</StructuredListCell>
                        <StructuredListCell>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <UserAvatar size={14} />
                            {h.triggeredBy} ({h.triggeredByType})
                          </div>
                        </StructuredListCell>
                        <StructuredListCell>
                          {h.guardsPassed ? (
                            <Tag type="green"><Checkmark size={12} /> Passed</Tag>
                          ) : (
                            <Tag type="red"><WarningAlt size={12} /> Failed</Tag>
                          )}
                        </StructuredListCell>
                        <StructuredListCell>
                          {h.requiredApproval ? (
                            h.approvedBy ? (
                              <Tag type="green">Approved by {h.approvedBy}</Tag>
                            ) : (
                              <Tag type="yellow">Pending</Tag>
                            )
                          ) : '-'}
                        </StructuredListCell>
                      </StructuredListRow>
                    ))}
                  </StructuredListBody>
                </StructuredListWrapper>
              </div>
            )}
          </>
        )}

        {/* Transition Confirmation Modal */}
        <Modal
          open={showTransitionModal}
          modalHeading={`Transition: ${selectedTransition?.label || ''}`}
          primaryButtonText={transitioning ? 'Executing...' : 'Execute Transition'}
          secondaryButtonText="Cancel"
          primaryButtonDisabled={transitioning}
          onRequestSubmit={executeTransition}
          onRequestClose={() => setShowTransitionModal(false)}
        >
          {selectedTransition && (
            <div style={{ marginTop: '1rem' }}>
              <p style={{ marginBottom: '1rem' }}>
                Transition from <strong>{instance?.currentStateLabel}</strong> to{' '}
                <strong>{selectedTransition.toStateLabel}</strong>
              </p>

              {selectedTransition.requiresApproval && (
                <InlineNotification
                  kind="warning"
                  title="This transition requires approval and will be queued for review."
                  hideCloseButton
                  style={{ marginBottom: '1rem' }}
                />
              )}

              {selectedTransition.guards.length > 0 && (
                <div style={{ marginBottom: '1rem' }}>
                  <h5 style={{ marginBottom: '0.5rem' }}>Guards ({selectedTransition.guards.length})</h5>
                  <ul style={{ paddingLeft: '1.5rem', color: '#c6c6c6', fontSize: '0.875rem' }}>
                    {(selectedTransition.guards as Array<{ type: string; field?: string }>).map((g, i) => (
                      <li key={i}>{g.type}{g.field ? `: ${g.field}` : ''}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div style={{ marginTop: '1rem' }}>
                <h5 style={{ marginBottom: '0.5rem' }}>Additional Context (optional)</h5>
                <TextInput
                  id="context-key"
                  labelText="Context Key"
                  placeholder="e.g. approval_id, notes"
                  size="sm"
                  style={{ marginBottom: '0.5rem' }}
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      const input = e.currentTarget;
                      if (input.value) {
                        setContextFields({ ...contextFields, [input.value]: '' });
                        input.value = '';
                      }
                    }
                  }}
                />
                {Object.entries(contextFields).map(([key, val]) => (
                  <TextInput
                    key={key}
                    id={`ctx-${key}`}
                    labelText={key}
                    value={val}
                    onChange={e => setContextFields({ ...contextFields, [key]: e.target.value })}
                    size="sm"
                    style={{ marginBottom: '0.5rem' }}
                  />
                ))}
              </div>
            </div>
          )}
        </Modal>
      </div>
    </Theme>
  );
}
