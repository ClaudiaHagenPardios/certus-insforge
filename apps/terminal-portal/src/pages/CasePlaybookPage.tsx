import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Tag,
  Button,
  Select,
  SelectItem,
  InlineNotification,
  Loading,
  Tile,
  ProgressIndicator,
  ProgressStep,
} from '@carbon/react';
import { Logout, ArrowLeft, PlayFilled, Checkmark } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { playbookSDK } from '../lib/sdk';
import type { Playbook, PlaybookWithSteps, AdvanceStepResult } from '../sdk/index';

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function CasePlaybookPage() {
  const navigate = useNavigate();
  const { caseId } = useParams<{ caseId: string }>();
  const { user, signOut } = useAuth();

  const [availablePlaybooks, setAvailablePlaybooks] = useState<Playbook[]>([]);
  const [selectedPlaybookId, setSelectedPlaybookId] = useState('');
  const [activePlaybook, setActivePlaybook] = useState<PlaybookWithSteps | null>(null);
  const [currentStep, setCurrentStep] = useState(1);
  const [status, setStatus] = useState<string>('active');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [actionLoading, setActionLoading] = useState(false);
  const [actionResult, setActionResult] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // ---------------------------------------------------------------------------
  // Fetch available playbooks
  // ---------------------------------------------------------------------------

  useEffect(() => {
    playbookSDK.list()
      .then((pbs) => {
        setAvailablePlaybooks(pbs);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load playbooks');
        setLoading(false);
      });
  }, []);

  // ---------------------------------------------------------------------------
  // Assign playbook
  // ---------------------------------------------------------------------------

  const handleAssign = async () => {
    if (!caseId || !selectedPlaybookId) return;
    setActionLoading(true);
    setActionResult(null);
    try {
      await playbookSDK.assignToCase(caseId, selectedPlaybookId);
      // Load the assigned playbook details
      const pb = await playbookSDK.get(selectedPlaybookId);
      setActivePlaybook(pb);
      setCurrentStep(1);
      setStatus('active');
      setActionResult({ kind: 'success', text: `Assigned "${pb.name}" to this case` });
    } catch (err) {
      setActionResult({ kind: 'error', text: err instanceof Error ? err.message : 'Assignment failed' });
    } finally {
      setActionLoading(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Advance step
  // ---------------------------------------------------------------------------

  const handleAdvance = async () => {
    if (!caseId || !activePlaybook) return;
    setActionLoading(true);
    setActionResult(null);
    try {
      const result: AdvanceStepResult = await playbookSDK.advanceStep(caseId, activePlaybook.id);
      if (result.completed) {
        setStatus('completed');
        setActionResult({ kind: 'success', text: `Playbook completed. Last step: "${result.stepTitle}"` });
      } else {
        setCurrentStep(result.nextStep || currentStep + 1);
        const approvalNote = result.requiresApproval
          ? ' (queued for approval)'
          : '';
        setActionResult({
          kind: 'success',
          text: `Advanced past "${result.stepTitle}"${approvalNote}. Now on step ${result.nextStep}.`,
        });
      }
    } catch (err) {
      setActionResult({ kind: 'error', text: err instanceof Error ? err.message : 'Advance failed' });
    } finally {
      setActionLoading(false);
    }
  };

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const steps = activePlaybook?.steps || [];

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
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
          <Button
            kind="ghost"
            size="sm"
            renderIcon={ArrowLeft}
            onClick={() => navigate('/dashboard')}
          >
            Dashboard
          </Button>
          <h2 style={{ margin: 0 }}>
            Case Playbook
            {caseId && (
              <Tag type="blue" size="sm" style={{ marginLeft: '0.5rem' }}>
                {caseId}
              </Tag>
            )}
          </h2>
        </div>

        {actionResult && (
          <InlineNotification
            kind={actionResult.kind === 'success' ? 'success' : 'error'}
            title={actionResult.kind === 'success' ? 'Done' : 'Error'}
            subtitle={actionResult.text}
            lowContrast
            onCloseButtonClick={() => setActionResult(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            lowContrast
            style={{ marginBottom: '1rem' }}
          />
        )}

        {loading ? (
          <Loading withOverlay={false} description="Loading..." />
        ) : !activePlaybook ? (
          /* No active playbook — show assignment UI */
          <Tile style={{ padding: '2rem' }}>
            <h4 style={{ marginBottom: '1rem' }}>Assign a Playbook</h4>
            <p style={{ color: '#6f6f6f', marginBottom: '1.5rem' }}>
              No playbook is currently assigned to this case. Select one to begin.
            </p>
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end' }}>
              <Select
                id="assign-playbook"
                labelText="Available Playbooks"
                value={selectedPlaybookId}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setSelectedPlaybookId(e.target.value)}
              >
                <SelectItem value="" text="Select a playbook..." />
                {availablePlaybooks.map((pb) => (
                  <SelectItem
                    key={pb.id}
                    value={pb.id}
                    text={`${pb.name} (${pb.category} / ${pb.jurisdiction})`}
                  />
                ))}
              </Select>
              <Button
                kind="primary"
                size="md"
                onClick={handleAssign}
                disabled={!selectedPlaybookId || actionLoading}
              >
                Assign to Case
              </Button>
            </div>
          </Tile>
        ) : (
          /* Active playbook — show progress */
          <>
            <Tile style={{ marginBottom: '1.5rem', padding: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <h4>{activePlaybook.name}</h4>
                  <p style={{ color: '#6f6f6f', fontSize: '0.875rem' }}>
                    {activePlaybook.description}
                  </p>
                  <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem' }}>
                    <Tag type="blue" size="sm">{activePlaybook.category}</Tag>
                    <Tag type="gray" size="sm">{activePlaybook.jurisdiction}</Tag>
                    <Tag
                      type={status === 'completed' ? 'green' : 'teal'}
                      size="sm"
                    >
                      {status === 'completed' ? 'Completed' : `Step ${currentStep} of ${steps.length}`}
                    </Tag>
                  </div>
                </div>
                {status !== 'completed' && (
                  <Button
                    kind="primary"
                    size="md"
                    renderIcon={PlayFilled}
                    onClick={handleAdvance}
                    disabled={actionLoading}
                  >
                    Advance to Next Step
                  </Button>
                )}
              </div>
            </Tile>

            {/* Progress Indicator */}
            <Tile style={{ marginBottom: '1.5rem', padding: '1.5rem', overflowX: 'auto' }}>
              <ProgressIndicator
                currentIndex={currentStep - 1}
                spaceEqually
              >
                {steps.map((step) => (
                  <ProgressStep
                    key={step.id}
                    label={step.title}
                    description={step.action_type.replace(/_/g, ' ')}
                    secondaryLabel={`Day +${step.delay_days}`}
                  />
                ))}
              </ProgressIndicator>
            </Tile>

            {/* Step Details */}
            {steps.map((step, idx) => {
              const isCurrent = step.step_number === currentStep;
              const isComplete = step.step_number < currentStep;
              return (
                <Tile
                  key={step.id}
                  style={{
                    marginBottom: '0.75rem',
                    padding: '1rem',
                    borderLeft: `4px solid ${isCurrent ? '#0f62fe' : isComplete ? '#24a148' : '#e0e0e0'}`,
                    opacity: !isCurrent && !isComplete ? 0.6 : 1,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {isComplete && <Checkmark size={16} style={{ color: '#24a148' }} />}
                    <Tag type={isCurrent ? 'blue' : isComplete ? 'green' : 'gray'} size="sm">
                      Step {step.step_number}
                    </Tag>
                    <strong style={{ fontSize: '0.875rem' }}>{step.title}</strong>
                    <Tag type="outline" size="sm" style={{ marginLeft: '0.5rem' }}>
                      {step.action_type.replace(/_/g, ' ')}
                    </Tag>
                    {step.requires_approval && (
                      <Tag type="purple" size="sm">Approval Required</Tag>
                    )}
                    {step.is_optional && (
                      <Tag type="warm-gray" size="sm">Optional</Tag>
                    )}
                  </div>
                  {step.description && (
                    <p style={{ fontSize: '0.8125rem', color: '#525252', marginTop: '0.5rem', marginLeft: '1.5rem' }}>
                      {step.description}
                    </p>
                  )}
                  {isCurrent && (
                    <div style={{ marginTop: '0.5rem', marginLeft: '1.5rem', fontSize: '0.75rem', color: '#6f6f6f' }}>
                      Delay: {step.delay_days}d {step.delay_hours}h | Condition: {step.condition_type.replace(/_/g, ' ')}
                    </div>
                  )}
                </Tile>
              );
            })}
          </>
        )}
      </div>
    </Theme>
  );
}
