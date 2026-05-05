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
  NumberInput,
  Toggle,
  Tag,
  InlineNotification,
  InlineLoading,
  Tile,
  Modal,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Save,
  Add,
  TrashCan,
  Renew,
  Calculator,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { readinessSDK } from '../lib/sdk';
import type { ReadinessConfigDetail, ReadinessComponentConfig } from '../sdk/index';

const ENTITY_TYPES = ['case', 'company', 'annex', 'notice', 'document', 'custom'];
const CALC_TYPES = ['ratio', 'boolean', 'percentage', 'query', 'formula', 'fixed', 'external'];

interface ComponentForm {
  id?: string;
  component_key: string;
  name: string;
  description: string;
  weight: number;
  calc_type: string;
  calc_config: string;
  sort_order: number;
  color: string;
  icon: string;
  is_active: boolean;
}

function emptyComponent(sortOrder: number): ComponentForm {
  return {
    component_key: '',
    name: '',
    description: '',
    weight: 0,
    calc_type: 'ratio',
    calc_config: '{}',
    sort_order: sortOrder,
    color: '',
    icon: '',
    is_active: true,
  };
}

export default function ReadinessConfigEditorPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const { user, signOut } = useAuth();
  const isNew = id === 'new';

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string } | null>(null);

  // Config fields
  const [scoreKey, setScoreKey] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [entityType, setEntityType] = useState('case');
  const [jurisdiction, setJurisdiction] = useState('UK');
  const [isActive, setIsActive] = useState(true);
  const [version, setVersion] = useState(1);
  const [thresholdGreen, setThresholdGreen] = useState(80);
  const [thresholdYellow, setThresholdYellow] = useState(60);
  const [thresholdOrange, setThresholdOrange] = useState(40);
  const [thresholdRed, setThresholdRed] = useState(20);
  const [recalcEvents, setRecalcEvents] = useState('');
  const [recalcCron, setRecalcCron] = useState('');

  // Components
  const [components, setComponents] = useState<ComponentForm[]>([emptyComponent(0)]);

  // Test modal
  const [showTestModal, setShowTestModal] = useState(false);
  const [testEntityId, setTestEntityId] = useState('');
  const [testResult, setTestResult] = useState<string>('');
  const [testing, setTesting] = useState(false);

  const loadConfig = useCallback(async () => {
    if (isNew || !id) return;
    try {
      setLoading(true);
      const result: ReadinessConfigDetail = await readinessSDK.getConfig(id);
      const cfg = result.config;
      setScoreKey(cfg.score_key);
      setName(cfg.name);
      setDescription(cfg.description || '');
      setEntityType(cfg.entity_type);
      setJurisdiction(cfg.jurisdiction);
      setIsActive(cfg.is_active);
      setVersion(cfg.version);

      const t = typeof cfg.thresholds === 'string' ? JSON.parse(cfg.thresholds) : cfg.thresholds;
      setThresholdGreen(t.green ?? 80);
      setThresholdYellow(t.yellow ?? 60);
      setThresholdOrange(t.orange ?? 40);
      setThresholdRed(t.red ?? 20);

      const events = Array.isArray(cfg.recalc_on_events) ? cfg.recalc_on_events : [];
      setRecalcEvents(events.join(', '));
      setRecalcCron(cfg.recalc_cron || '');

      setComponents(
        result.components.map((c: ReadinessComponentConfig) => ({
          id: c.id,
          component_key: c.component_key,
          name: c.name,
          description: c.description || '',
          weight: c.weight,
          calc_type: c.calc_type,
          calc_config: JSON.stringify(c.calc_config, null, 2),
          sort_order: c.sort_order,
          color: c.color || '',
          icon: c.icon || '',
          is_active: c.is_active,
        })),
      );

      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load config');
    } finally {
      setLoading(false);
    }
  }, [id, isNew]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  // Weight calculations
  const activeComponents = components.filter(c => c.is_active);
  const weightsSum = activeComponents.reduce((sum, c) => sum + c.weight, 0);
  const weightsValid = Math.abs(weightsSum - 1.0) <= 0.001;

  const updateComponent = (idx: number, field: keyof ComponentForm, value: unknown) => {
    setComponents(prev => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], [field]: value };
      return updated;
    });
  };

  const addComponent = () => {
    setComponents(prev => [...prev, emptyComponent(prev.length)]);
  };

  const removeComponent = (idx: number) => {
    setComponents(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    if (!scoreKey.trim() || !name.trim()) {
      setError('Score Key and Name are required');
      return;
    }

    if (!weightsValid) {
      setError(`Cannot save: active component weights sum to ${weightsSum.toFixed(4)}, must be 1.000`);
      return;
    }

    // Validate all component calc_configs are valid JSON
    for (const comp of components) {
      try {
        JSON.parse(comp.calc_config);
      } catch {
        setError(`Invalid JSON in calc_config for component "${comp.component_key}"`);
        return;
      }
    }

    setSaving(true);
    try {
      const eventsArray = recalcEvents
        .split(',')
        .map(e => e.trim())
        .filter(e => e.length > 0);

      const result = await readinessSDK.saveConfig({
        config: {
          id: isNew ? undefined : id,
          score_key: scoreKey.trim(),
          name: name.trim(),
          description: description.trim() || undefined,
          entity_type: entityType,
          jurisdiction,
          thresholds: {
            green: thresholdGreen,
            yellow: thresholdYellow,
            orange: thresholdOrange,
            red: thresholdRed,
          },
          recalc_on_events: eventsArray,
          recalc_cron: recalcCron.trim() || undefined,
          is_active: isActive,
          version,
        },
        components: components.map(c => ({
          id: c.id,
          component_key: c.component_key.trim(),
          name: c.name.trim(),
          description: c.description.trim() || undefined,
          weight: c.weight,
          calc_type: c.calc_type,
          calc_config: JSON.parse(c.calc_config),
          sort_order: c.sort_order,
          color: c.color.trim() || undefined,
          icon: c.icon.trim() || undefined,
          is_active: c.is_active,
        })),
      });

      setToast({ kind: 'success', title: result.isUpdate ? 'Config updated successfully' : 'Config created successfully' });

      if (isNew && result.config_id) {
        navigate(`/admin/readiness-scores/${result.config_id}`, { replace: true });
      }
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Failed to save config' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (!testEntityId.trim()) return;
    setTesting(true);
    setTestResult('');
    try {
      const result = await readinessSDK.calculate(scoreKey, testEntityId.trim(), jurisdiction);
      setTestResult(JSON.stringify(result, null, 2));
    } catch (err) {
      setTestResult(`Error: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setTesting(false);
    }
  };

  return (
    <Theme theme="g100">
      <Header aria-label="Certus LAO Terminal">
        <HeaderName prefix="Certus">Readiness Config</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Sign out" onClick={handleSignOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem', maxWidth: '1200px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <Button
              kind="ghost"
              size="sm"
              renderIcon={ArrowLeft}
              onClick={() => navigate('/admin/readiness-scores')}
            >
              Back
            </Button>
            <h2 style={{ margin: 0, color: '#f4f4f4' }}>
              {isNew ? 'New Readiness Config' : `Edit: ${name}`}
            </h2>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {!isNew && (
              <Button
                kind="secondary"
                size="sm"
                renderIcon={Calculator}
                onClick={() => setShowTestModal(true)}
              >
                Test Calculate
              </Button>
            )}
            <Button
              renderIcon={Save}
              onClick={handleSave}
              disabled={saving || !weightsValid}
            >
              {saving ? 'Saving...' : 'Save Config'}
            </Button>
          </div>
        </div>

        {toast && (
          <InlineNotification
            kind={toast.kind}
            title={toast.title}
            onClose={() => setToast(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            onClose={() => setError('')}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {loading ? (
          <InlineLoading description="Loading config..." />
        ) : (
          <>
            {/* Config Details */}
            <Tile style={{ marginBottom: '1.5rem', padding: '1.5rem' }}>
              <h4 style={{ color: '#f4f4f4', marginBottom: '1rem' }}>Configuration</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <TextInput
                  id="score-key"
                  labelText="Score Key"
                  value={scoreKey}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setScoreKey(e.target.value)}
                  disabled={!isNew}
                  placeholder="e.g., apa_readiness"
                />
                <TextInput
                  id="name"
                  labelText="Name"
                  value={name}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value)}
                  placeholder="e.g., APA Readiness Score"
                />
                <Select
                  id="entity-type"
                  labelText="Entity Type"
                  value={entityType}
                  onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setEntityType(e.target.value)}
                >
                  {ENTITY_TYPES.map(t => (
                    <SelectItem key={t} value={t} text={t} />
                  ))}
                </Select>
                <TextInput
                  id="jurisdiction"
                  labelText="Jurisdiction"
                  value={jurisdiction}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setJurisdiction(e.target.value)}
                  placeholder="UK"
                />
                <div style={{ gridColumn: '1 / -1' }}>
                  <TextArea
                    id="description"
                    labelText="Description"
                    value={description}
                    onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setDescription(e.target.value)}
                    rows={2}
                  />
                </div>
                <Toggle
                  id="is-active"
                  labelText="Active"
                  toggled={isActive}
                  onToggle={(val: boolean) => setIsActive(val)}
                  labelA="Inactive"
                  labelB="Active"
                />
              </div>
            </Tile>

            {/* Thresholds */}
            <Tile style={{ marginBottom: '1.5rem', padding: '1.5rem' }}>
              <h4 style={{ color: '#f4f4f4', marginBottom: '1rem' }}>Score Thresholds (from DB)</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '1rem' }}>
                <NumberInput
                  id="threshold-green"
                  label="Green (On Track)"
                  value={thresholdGreen}
                  min={0}
                  max={100}
                  onChange={(_e: unknown, state: { value: number }) => setThresholdGreen(state.value)}
                />
                <NumberInput
                  id="threshold-yellow"
                  label="Yellow (Needs Attention)"
                  value={thresholdYellow}
                  min={0}
                  max={100}
                  onChange={(_e: unknown, state: { value: number }) => setThresholdYellow(state.value)}
                />
                <NumberInput
                  id="threshold-orange"
                  label="Orange (At Risk)"
                  value={thresholdOrange}
                  min={0}
                  max={100}
                  onChange={(_e: unknown, state: { value: number }) => setThresholdOrange(state.value)}
                />
                <NumberInput
                  id="threshold-red"
                  label="Red (Critical)"
                  value={thresholdRed}
                  min={0}
                  max={100}
                  onChange={(_e: unknown, state: { value: number }) => setThresholdRed(state.value)}
                />
              </div>
            </Tile>

            {/* Recalculation Triggers */}
            <Tile style={{ marginBottom: '1.5rem', padding: '1.5rem' }}>
              <h4 style={{ color: '#f4f4f4', marginBottom: '1rem' }}>Recalculation Triggers</h4>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem' }}>
                <TextInput
                  id="recalc-events"
                  labelText="Events (comma-separated)"
                  value={recalcEvents}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRecalcEvents(e.target.value)}
                  placeholder="annex_uploaded, notice_responded"
                />
                <TextInput
                  id="recalc-cron"
                  labelText="Cron Schedule (optional)"
                  value={recalcCron}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRecalcCron(e.target.value)}
                  placeholder="0 */6 * * *"
                />
              </div>
            </Tile>

            {/* Components */}
            <Tile style={{ padding: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h4 style={{ color: '#f4f4f4', margin: 0 }}>Components</h4>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <Tag
                    type={weightsValid ? 'green' : 'red'}
                    size="md"
                  >
                    Weight Sum: {weightsSum.toFixed(3)} {weightsValid ? '' : '(MUST be 1.000)'}
                  </Tag>
                  <Button
                    kind="ghost"
                    size="sm"
                    renderIcon={Add}
                    onClick={addComponent}
                  >
                    Add Component
                  </Button>
                </div>
              </div>

              {components.map((comp, idx) => (
                <div
                  key={idx}
                  style={{
                    border: '1px solid #525252',
                    borderRadius: '4px',
                    padding: '1rem',
                    marginBottom: '1rem',
                    backgroundColor: comp.is_active ? 'transparent' : 'rgba(82,82,82,0.3)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span style={{ color: '#c6c6c6', fontWeight: 600 }}>#{idx + 1}</span>
                      <Tag size="sm" type={comp.is_active ? 'green' : 'gray'}>
                        {comp.is_active ? 'Active' : 'Inactive'}
                      </Tag>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <Toggle
                        id={`comp-active-${idx}`}
                        labelText=""
                        toggled={comp.is_active}
                        onToggle={(val: boolean) => updateComponent(idx, 'is_active', val)}
                        size="sm"
                        labelA=""
                        labelB=""
                        hideLabel
                      />
                      <Button
                        kind="danger--ghost"
                        size="sm"
                        renderIcon={TrashCan}
                        iconDescription="Remove"
                        hasIconOnly
                        onClick={() => removeComponent(idx)}
                        disabled={components.length <= 1}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: '0.75rem' }}>
                    <TextInput
                      id={`comp-key-${idx}`}
                      labelText="Component Key"
                      value={comp.component_key}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateComponent(idx, 'component_key', e.target.value)}
                      size="sm"
                      placeholder="e.g., annexes"
                    />
                    <TextInput
                      id={`comp-name-${idx}`}
                      labelText="Name"
                      value={comp.name}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateComponent(idx, 'name', e.target.value)}
                      size="sm"
                    />
                    <Select
                      id={`comp-calc-${idx}`}
                      labelText="Calc Type"
                      value={comp.calc_type}
                      onChange={(e: React.ChangeEvent<HTMLSelectElement>) => updateComponent(idx, 'calc_type', e.target.value)}
                      size="sm"
                    >
                      {CALC_TYPES.map(t => (
                        <SelectItem key={t} value={t} text={t} />
                      ))}
                    </Select>
                    <NumberInput
                      id={`comp-weight-${idx}`}
                      label="Weight"
                      value={comp.weight}
                      min={0}
                      max={1}
                      step={0.01}
                      size="sm"
                      onChange={(_e: unknown, state: { value: number }) => updateComponent(idx, 'weight', state.value)}
                    />
                  </div>

                  <div style={{ marginTop: '0.75rem' }}>
                    <TextArea
                      id={`comp-config-${idx}`}
                      labelText="Calc Config (JSON)"
                      value={comp.calc_config}
                      onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => updateComponent(idx, 'calc_config', e.target.value)}
                      rows={3}
                      style={{ fontFamily: 'monospace', fontSize: '12px' }}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginTop: '0.75rem' }}>
                    <TextInput
                      id={`comp-desc-${idx}`}
                      labelText="Description"
                      value={comp.description}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => updateComponent(idx, 'description', e.target.value)}
                      size="sm"
                    />
                    <NumberInput
                      id={`comp-sort-${idx}`}
                      label="Sort Order"
                      value={comp.sort_order}
                      min={0}
                      size="sm"
                      onChange={(_e: unknown, state: { value: number }) => updateComponent(idx, 'sort_order', state.value)}
                    />
                  </div>
                </div>
              ))}
            </Tile>
          </>
        )}
      </div>

      {/* Test Calculate Modal */}
      <Modal
        open={showTestModal}
        modalHeading="Test Score Calculation"
        primaryButtonText={testing ? 'Calculating...' : 'Calculate'}
        secondaryButtonText="Close"
        onRequestClose={() => { setShowTestModal(false); setTestResult(''); }}
        onRequestSubmit={handleTest}
        primaryButtonDisabled={testing || !testEntityId.trim()}
      >
        <TextInput
          id="test-entity-id"
          labelText="Entity ID"
          value={testEntityId}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTestEntityId(e.target.value)}
          placeholder="Enter entity ID to test calculation"
          style={{ marginBottom: '1rem' }}
        />
        {testing && <InlineLoading description="Running calculation..." />}
        {testResult && (
          <pre style={{
            backgroundColor: '#262626',
            padding: '1rem',
            borderRadius: '4px',
            fontSize: '12px',
            maxHeight: '400px',
            overflow: 'auto',
            whiteSpace: 'pre-wrap',
            color: '#c6c6c6',
          }}>
            {testResult}
          </pre>
        )}
      </Modal>
    </Theme>
  );
}
