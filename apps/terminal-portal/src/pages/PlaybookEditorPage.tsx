import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  TextInput,
  TextArea,
  Select,
  SelectItem,
  Button,
  Tag,
  Toggle,
  InlineNotification,
  Loading,
  Tile,
  NumberInput,
  Checkbox,
} from '@carbon/react';
import { Logout, ArrowLeft, Add, TrashCan, ArrowUp, ArrowDown, Save } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { playbookSDK } from '../lib/sdk';
import type { PlaybookStep, PlaybookWithSteps } from '../sdk/index';

// ---------------------------------------------------------------------------
// Step form type
// ---------------------------------------------------------------------------

interface StepForm {
  id?: string;
  step_number: number;
  title: string;
  description: string;
  action_type: string;
  action_config: string; // JSON string
  delay_days: number;
  delay_hours: number;
  condition_type: string;
  condition_config: string; // JSON string
  is_optional: boolean;
  requires_approval: boolean;
  delivery_offset_days: number;
  delivery_time: string; // HH:MM format, e.g. "09:00"
}

const ACTION_TYPES = [
  'send_notice',
  'send_email',
  'create_deadline',
  'activate_deemed_admission',
  'send_mailbox',
  'generate_forensic',
  'escalate',
  'custom',
  'wait',
  'check_condition',
];

const CONDITION_TYPES = [
  'always',
  'if_no_response',
  'if_overdue',
  'if_score_below',
  'if_breach',
  'custom',
];

const CATEGORIES = [
  'enforcement',
  'onboarding',
  'escalation',
  'communication',
  'deadline',
  'custom',
];

function emptyStep(num: number): StepForm {
  return {
    step_number: num,
    title: '',
    description: '',
    action_type: 'send_notice',
    action_config: '{}',
    delay_days: 0,
    delay_hours: 0,
    condition_type: 'always',
    condition_config: '{}',
    is_optional: false,
    requires_approval: true,
    delivery_offset_days: 0,
    delivery_time: '09:00',
  };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function PlaybookEditorPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const isNew = id === 'new';
  const { user, signOut } = useAuth();

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionResult, setActionResult] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Playbook fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('enforcement');
  const [jurisdiction, setJurisdiction] = useState('UK');
  const [language, setLanguage] = useState('en');
  const [isTemplate, setIsTemplate] = useState(false);
  const [tags, setTags] = useState('');

  // Steps
  const [steps, setSteps] = useState<StepForm[]>([emptyStep(1)]);

  // ---------------------------------------------------------------------------
  // Load existing playbook
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (isNew) return;
    if (!id) return;
    setLoading(true);
    playbookSDK.get(id)
      .then((pb) => {
        setName(pb.name);
        setDescription(pb.description || '');
        setCategory(pb.category);
        setJurisdiction(pb.jurisdiction);
        setLanguage(pb.language);
        setIsTemplate(pb.is_template);
        setTags(Array.isArray(pb.tags) ? pb.tags.join(', ') : '');
        if (pb.steps && pb.steps.length > 0) {
          setSteps(pb.steps.map((s) => ({
            id: s.id,
            step_number: s.step_number,
            title: s.title,
            description: s.description || '',
            action_type: s.action_type,
            action_config: JSON.stringify(s.action_config, null, 2),
            delay_days: s.delay_days,
            delay_hours: s.delay_hours,
            condition_type: s.condition_type,
            condition_config: JSON.stringify(s.condition_config, null, 2),
            is_optional: s.is_optional,
            requires_approval: s.requires_approval,
            delivery_offset_days: s.delivery_offset_days || 0,
            delivery_time: s.delivery_time || '09:00',
          })));
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load playbook'))
      .finally(() => setLoading(false));
  }, [id, isNew]);

  // ---------------------------------------------------------------------------
  // Step management
  // ---------------------------------------------------------------------------

  const addStep = () => {
    setSteps((prev) => [...prev, emptyStep(prev.length + 1)]);
  };

  const removeStep = (index: number) => {
    setSteps((prev) => {
      const next = prev.filter((_, i) => i !== index);
      return next.map((s, i) => ({ ...s, step_number: i + 1 }));
    });
  };

  const moveStep = (index: number, direction: 'up' | 'down') => {
    setSteps((prev) => {
      const next = [...prev];
      const targetIdx = direction === 'up' ? index - 1 : index + 1;
      if (targetIdx < 0 || targetIdx >= next.length) return prev;
      [next[index], next[targetIdx]] = [next[targetIdx], next[index]];
      return next.map((s, i) => ({ ...s, step_number: i + 1 }));
    });
  };

  const updateStep = (index: number, field: keyof StepForm, value: any) => {
    setSteps((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  // ---------------------------------------------------------------------------
  // Save
  // ---------------------------------------------------------------------------

  const handleSave = async () => {
    if (!name.trim() || !category) {
      setActionResult({ kind: 'error', text: 'Name and category are required' });
      return;
    }

    setSaving(true);
    setActionResult(null);
    try {
      const parsedTags = tags.split(',').map((t) => t.trim()).filter(Boolean);
      const parsedSteps = steps.map((s) => ({
        id: s.id,
        step_number: s.step_number,
        title: s.title,
        description: s.description || undefined,
        action_type: s.action_type,
        action_config: JSON.parse(s.action_config || '{}'),
        delay_days: s.delay_days,
        delay_hours: s.delay_hours,
        condition_type: s.condition_type,
        condition_config: JSON.parse(s.condition_config || '{}'),
        is_optional: s.is_optional,
        requires_approval: s.requires_approval,
        delivery_offset_days: s.delivery_offset_days || 0,
        delivery_time: s.delivery_time || '09:00',
      }));

      const result = await playbookSDK.save({
        id: isNew ? undefined : id,
        name,
        description: description || undefined,
        category,
        jurisdiction,
        language,
        is_template: isTemplate,
        tags: parsedTags,
        steps: parsedSteps,
      });

      setActionResult({ kind: 'success', text: `Playbook ${result.action || 'saved'} successfully` });

      if (isNew && result.playbookId) {
        navigate(`/playbooks/${result.playbookId}`, { replace: true });
      }
    } catch (err) {
      setActionResult({ kind: 'error', text: err instanceof Error ? err.message : 'Save failed' });
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  if (loading) {
    return (
      <Theme theme="white">
        <Header aria-label="Certus Terminal">
          <HeaderName href="/dashboard" prefix="Certus">Terminal</HeaderName>
        </Header>
        <div style={{ paddingTop: '6rem', textAlign: 'center' }}>
          <Loading withOverlay={false} description="Loading playbook..." />
        </div>
      </Theme>
    );
  }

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
            onClick={() => navigate('/playbooks')}
          >
            All Playbooks
          </Button>
          <h2 style={{ margin: 0 }}>{isNew ? 'Create Playbook' : 'Edit Playbook'}</h2>
          <div style={{ marginLeft: 'auto' }}>
            <Button
              kind="primary"
              size="sm"
              renderIcon={Save}
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Save Playbook'}
            </Button>
          </div>
        </div>

        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            lowContrast
            style={{ marginBottom: '1rem' }}
          />
        )}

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

        {/* Playbook Details */}
        <Tile style={{ marginBottom: '1.5rem', padding: '1.5rem' }}>
          <h4 style={{ marginBottom: '1rem' }}>Playbook Details</h4>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <TextInput
              id="pb-name"
              labelText="Name"
              value={name}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value)}
              placeholder="e.g. UK Standard Enforcement"
            />
            <Select
              id="pb-category"
              labelText="Category"
              value={category}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setCategory(e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <SelectItem key={c} value={c} text={c.charAt(0).toUpperCase() + c.slice(1)} />
              ))}
            </Select>
            <Select
              id="pb-jurisdiction"
              labelText="Jurisdiction"
              value={jurisdiction}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setJurisdiction(e.target.value)}
            >
              <SelectItem value="UK" text="UK" />
              <SelectItem value="DE" text="Germany (DACH)" />
              <SelectItem value="US" text="United States" />
              <SelectItem value="CH" text="Switzerland" />
            </Select>
            <Select
              id="pb-language"
              labelText="Language"
              value={language}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setLanguage(e.target.value)}
            >
              <SelectItem value="en" text="English" />
              <SelectItem value="de" text="German" />
              <SelectItem value="fr" text="French" />
            </Select>
            <TextInput
              id="pb-tags"
              labelText="Tags (comma-separated)"
              value={tags}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTags(e.target.value)}
              placeholder="uk, enforcement, standard"
            />
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <Toggle
                id="pb-template"
                labelText="Save as Template"
                labelA="No"
                labelB="Yes"
                toggled={isTemplate}
                onToggle={(checked: boolean) => setIsTemplate(checked)}
                size="sm"
              />
            </div>
          </div>
          <div style={{ marginTop: '1rem' }}>
            <TextArea
              id="pb-description"
              labelText="Description"
              value={description}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setDescription(e.target.value)}
              placeholder="Describe the purpose and use case of this playbook"
              rows={2}
            />
          </div>
        </Tile>

        {/* Steps */}
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '1rem' }}>
          <h4 style={{ margin: 0 }}>Steps ({steps.length})</h4>
          <Button
            kind="ghost"
            size="sm"
            renderIcon={Add}
            onClick={addStep}
            style={{ marginLeft: 'auto' }}
          >
            Add Step
          </Button>
        </div>

        {steps.map((step, idx) => (
          <Tile
            key={idx}
            style={{
              marginBottom: '1rem',
              padding: '1rem',
              border: '1px solid #e0e0e0',
              borderLeft: '4px solid #0f62fe',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
              <Tag type="blue" size="sm">Step {step.step_number}</Tag>
              <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>{step.title || '(untitled)'}</span>
              <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.25rem' }}>
                <Button
                  kind="ghost"
                  size="sm"
                  renderIcon={ArrowUp}
                  iconDescription="Move Up"
                  hasIconOnly
                  disabled={idx === 0}
                  onClick={() => moveStep(idx, 'up')}
                />
                <Button
                  kind="ghost"
                  size="sm"
                  renderIcon={ArrowDown}
                  iconDescription="Move Down"
                  hasIconOnly
                  disabled={idx === steps.length - 1}
                  onClick={() => moveStep(idx, 'down')}
                />
                <Button
                  kind="danger--ghost"
                  size="sm"
                  renderIcon={TrashCan}
                  iconDescription="Remove Step"
                  hasIconOnly
                  disabled={steps.length <= 1}
                  onClick={() => removeStep(idx)}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              <TextInput
                id={`step-${idx}-title`}
                labelText="Title"
                value={step.title}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateStep(idx, 'title', e.target.value)}
                size="sm"
              />
              <Select
                id={`step-${idx}-action`}
                labelText="Action Type"
                value={step.action_type}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => updateStep(idx, 'action_type', e.target.value)}
                size="sm"
              >
                {ACTION_TYPES.map((at) => (
                  <SelectItem key={at} value={at} text={at.replace(/_/g, ' ')} />
                ))}
              </Select>
              <NumberInput
                id={`step-${idx}-delay-days`}
                label="Delay (days)"
                value={step.delay_days}
                min={0}
                max={365}
                onChange={(_e: any, state: { value: number }) => updateStep(idx, 'delay_days', state.value)}
                size="sm"
              />
              <NumberInput
                id={`step-${idx}-delay-hours`}
                label="Delay (hours)"
                value={step.delay_hours}
                min={0}
                max={720}
                onChange={(_e: any, state: { value: number }) => updateStep(idx, 'delay_hours', state.value)}
                size="sm"
              />
              <NumberInput
                id={`step-${idx}-delivery-offset`}
                label="Delivery Offset (days from case start)"
                value={step.delivery_offset_days}
                min={0}
                max={365}
                onChange={(_e: any, state: { value: number }) => updateStep(idx, 'delivery_offset_days', state.value)}
                size="sm"
              />
              <TextInput
                id={`step-${idx}-delivery-time`}
                labelText="Delivery Time (HH:MM)"
                value={step.delivery_time}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateStep(idx, 'delivery_time', e.target.value)}
                size="sm"
                placeholder="09:00"
              />
              <Select
                id={`step-${idx}-condition`}
                labelText="Condition"
                value={step.condition_type}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => updateStep(idx, 'condition_type', e.target.value)}
                size="sm"
              >
                {CONDITION_TYPES.map((ct) => (
                  <SelectItem key={ct} value={ct} text={ct.replace(/_/g, ' ')} />
                ))}
              </Select>
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end' }}>
                <Checkbox
                  id={`step-${idx}-optional`}
                  labelText="Optional"
                  checked={step.is_optional}
                  onChange={(_e: any, { checked }: { checked: boolean }) => updateStep(idx, 'is_optional', checked)}
                />
                <Checkbox
                  id={`step-${idx}-approval`}
                  labelText="Requires Approval"
                  checked={step.requires_approval}
                  onChange={(_e: any, { checked }: { checked: boolean }) => updateStep(idx, 'requires_approval', checked)}
                />
              </div>
            </div>

            <div style={{ marginTop: '0.75rem' }}>
              <TextArea
                id={`step-${idx}-desc`}
                labelText="Description"
                value={step.description}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => updateStep(idx, 'description', e.target.value)}
                rows={1}
                size="sm" as any
              />
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <TextArea
                id={`step-${idx}-config`}
                labelText="Action Config (JSON)"
                value={step.action_config}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => updateStep(idx, 'action_config', e.target.value)}
                rows={2}
                style={{ fontFamily: 'monospace', fontSize: '0.8125rem' }}
              />
            </div>
          </Tile>
        ))}

        {/* Timeline Preview */}
        <Tile style={{ marginTop: '1.5rem', padding: '1.5rem' }}>
          <h4 style={{ marginBottom: '1rem' }}>Timeline Preview</h4>
          <div style={{ position: 'relative', paddingLeft: '2rem' }}>
            {steps.map((step, idx) => {
              const totalDelay = steps.slice(0, idx + 1).reduce((sum, s) => sum + s.delay_days, 0);
              return (
                <div
                  key={idx}
                  style={{
                    position: 'relative',
                    paddingBottom: idx < steps.length - 1 ? '1.5rem' : 0,
                    borderLeft: idx < steps.length - 1 ? '2px solid #e0e0e0' : 'none',
                    paddingLeft: '1.5rem',
                    marginLeft: '-2rem',
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      left: '-2rem',
                      top: '0.25rem',
                      width: '12px',
                      height: '12px',
                      borderRadius: '50%',
                      background: step.requires_approval ? '#0f62fe' : '#a8a8a8',
                      border: '2px solid white',
                      boxShadow: '0 0 0 1px #e0e0e0',
                      marginLeft: '-5px',
                    }}
                  />
                  <div style={{ fontSize: '0.8125rem' }}>
                    <strong>Day {totalDelay}</strong> — {step.title || `Step ${step.step_number}`}
                    <span style={{ color: '#6f6f6f', marginLeft: '0.5rem' }}>
                      ({step.action_type.replace(/_/g, ' ')})
                    </span>
                    {step.requires_approval && (
                      <Tag type="blue" size="sm" style={{ marginLeft: '0.5rem' }}>Approval</Tag>
                    )}
                    {step.is_optional && (
                      <Tag type="gray" size="sm" style={{ marginLeft: '0.25rem' }}>Optional</Tag>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Tile>
      </div>
    </Theme>
  );
}
