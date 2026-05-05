import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Tile,
  Button,
  InlineLoading,
  ToastNotification,
  TextInput,
  TextArea,
  NumberInput,
  Toggle,
  Select,
  SelectItem,
  Tag,
  Breadcrumb,
  BreadcrumbItem,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  Modal,
} from '@carbon/react';
import {
  Logout,
  Add,
  Save,
  TrashCan,
  ArrowLeft,
  DragVertical,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { lifecycleSDK } from '../lib/sdk';
import type { LifecyclePhaseConfig, LifecycleChecklistItemInput } from '../sdk/index';

export default function LifecycleConfigPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [loading, setLoading] = useState(true);
  const [phases, setPhases] = useState<LifecyclePhaseConfig[]>([]);
  const [selectedTab, setSelectedTab] = useState(0);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string; subtitle: string } | null>(null);
  const [addItemModal, setAddItemModal] = useState(false);
  const [newItem, setNewItem] = useState<LifecycleChecklistItemInput>({
    itemKey: '',
    title: '',
    description: '',
    category: 'general',
    verificationType: 'manual',
    isRequired: true,
    isBlocking: false,
    sortOrder: 0,
  });

  const showToast = useCallback((kind: 'success' | 'error', title: string, subtitle: string) => {
    setToast({ kind, title, subtitle });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const loadConfig = useCallback(async () => {
    try {
      setLoading(true);
      const data = await lifecycleSDK.getPhaseConfig();
      setPhases(data.phases || []);
    } catch (err) {
      showToast('error', 'Load Error', err instanceof Error ? err.message : 'Failed to load config');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const currentPhase = phases[selectedTab] || null;

  const updatePhaseField = (field: string, value: unknown) => {
    setPhases((prev) => {
      const updated = [...prev];
      if (updated[selectedTab]) {
        (updated[selectedTab] as Record<string, unknown>)[field] = value;
      }
      return updated;
    });
  };

  const handleSavePhase = async () => {
    if (!currentPhase) return;
    try {
      setSaving(true);
      await lifecycleSDK.savePhaseConfig(
        {
          id: currentPhase.id,
          phaseKey: currentPhase.phaseKey,
          name: currentPhase.name,
          description: currentPhase.description,
          phaseOrder: currentPhase.phaseOrder,
          targetDays: currentPhase.targetDays,
          maxDays: currentPhase.maxDays,
          warningAfterDays: currentPhase.warningAfterDays,
          escalationAfterDays: currentPhase.escalationAfterDays,
          color: currentPhase.color,
          icon: currentPhase.icon,
          industry: currentPhase.industry,
          jurisdiction: currentPhase.jurisdiction,
          autoAdvance: currentPhase.autoAdvance,
          autoAdvanceWhen: currentPhase.autoAdvanceWhen,
          isActive: currentPhase.isActive,
        },
        currentPhase.checklistItems,
      );
      showToast('success', 'Saved', `Phase "${currentPhase.name}" configuration saved`);
      await loadConfig();
    } catch (err) {
      showToast('error', 'Save Error', err instanceof Error ? err.message : 'Failed to save phase');
    } finally {
      setSaving(false);
    }
  };

  const handleAddItem = () => {
    if (!currentPhase || !newItem.itemKey || !newItem.title) return;
    setPhases((prev) => {
      const updated = [...prev];
      const phase = updated[selectedTab];
      if (phase) {
        phase.checklistItems = [
          ...phase.checklistItems,
          {
            id: '',
            itemKey: newItem.itemKey,
            title: newItem.title,
            description: newItem.description || null,
            category: newItem.category || 'general',
            verificationType: newItem.verificationType || 'manual',
            verificationConfig: {},
            isRequired: newItem.isRequired ?? true,
            isBlocking: newItem.isBlocking ?? false,
            sortOrder: phase.checklistItems.length,
            industry: 'all',
          },
        ];
      }
      return updated;
    });
    setNewItem({
      itemKey: '',
      title: '',
      description: '',
      category: 'general',
      verificationType: 'manual',
      isRequired: true,
      isBlocking: false,
      sortOrder: 0,
    });
    setAddItemModal(false);
  };

  const handleRemoveItem = (index: number) => {
    setPhases((prev) => {
      const updated = [...prev];
      const phase = updated[selectedTab];
      if (phase) {
        phase.checklistItems = phase.checklistItems.filter((_, i) => i !== index);
      }
      return updated;
    });
  };

  return (
    <div>
      <Theme theme="g100">
        <Header aria-label="Terminal Portal">
          <HeaderName href="/dashboard" prefix="Certus">
            Terminal Portal
          </HeaderName>
          <HeaderGlobalBar>
            <span style={{ display: 'flex', alignItems: 'center', color: '#c6c6c6', fontSize: '0.875rem', paddingRight: '0.5rem' }}>
              {user.email}
            </span>
            <HeaderGlobalAction aria-label="Sign Out" onClick={handleSignOut}>
              <Logout size={20} />
            </HeaderGlobalAction>
          </HeaderGlobalBar>
        </Header>
      </Theme>

      <main style={{ padding: '4rem 2rem 2rem' }}>
        {toast && (
          <div style={{ position: 'fixed', top: '3.5rem', right: '1rem', zIndex: 9999 }}>
            <ToastNotification
              kind={toast.kind}
              title={toast.title}
              subtitle={toast.subtitle}
              timeout={5000}
              onClose={() => setToast(null)}
            />
          </div>
        )}

        <Breadcrumb style={{ marginBottom: '1rem' }}>
          <BreadcrumbItem href="/dashboard">Dashboard</BreadcrumbItem>
          <BreadcrumbItem href="/admin/lifecycle">Lifecycle</BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Configuration</BreadcrumbItem>
        </Breadcrumb>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Button kind="ghost" size="sm" renderIcon={ArrowLeft} onClick={() => navigate('/admin/lifecycle')}>
              Back
            </Button>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 600 }}>Lifecycle Phase Configuration</h1>
          </div>
          <Button
            kind="primary"
            size="sm"
            renderIcon={Save}
            onClick={handleSavePhase}
            disabled={saving || !currentPhase}
          >
            {saving ? 'Saving...' : 'Save Phase'}
          </Button>
        </div>

        {loading ? (
          <InlineLoading description="Loading lifecycle configuration..." />
        ) : phases.length === 0 ? (
          <Tile style={{ padding: '2rem', textAlign: 'center' }}>
            <p>No lifecycle phases configured. Seed data may not have been applied.</p>
          </Tile>
        ) : (
          <Tabs selectedIndex={selectedTab} onChange={({ selectedIndex }: { selectedIndex: number }) => setSelectedTab(selectedIndex)}>
            <TabList aria-label="Lifecycle phases">
              {phases.map((phase) => (
                <Tab key={phase.phaseKey}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <span
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        backgroundColor: phase.color,
                        display: 'inline-block',
                      }}
                    />
                    {phase.name}
                  </span>
                </Tab>
              ))}
            </TabList>
            <TabPanels>
              {phases.map((phase) => (
                <TabPanel key={phase.phaseKey}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1rem' }}>
                    {/* Phase Settings */}
                    <Tile style={{ padding: '1.5rem' }}>
                      <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>Phase Settings</h3>

                      <TextInput
                        id={`phase-name-${phase.phaseKey}`}
                        labelText="Phase Name"
                        value={phase.name}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => updatePhaseField('name', e.target.value)}
                        style={{ marginBottom: '1rem' }}
                      />
                      <TextArea
                        id={`phase-desc-${phase.phaseKey}`}
                        labelText="Description"
                        value={phase.description || ''}
                        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => updatePhaseField('description', e.target.value)}
                        rows={2}
                        style={{ marginBottom: '1rem' }}
                      />
                      <TextInput
                        id={`phase-color-${phase.phaseKey}`}
                        labelText="Color"
                        value={phase.color}
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => updatePhaseField('color', e.target.value)}
                        style={{ marginBottom: '1rem' }}
                      />

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                        <NumberInput
                          id={`phase-target-${phase.phaseKey}`}
                          label="Target Days"
                          value={phase.targetDays ?? 0}
                          onChange={(_: unknown, state: { value: number }) => updatePhaseField('targetDays', state.value || null)}
                          min={0}
                          max={999}
                        />
                        <NumberInput
                          id={`phase-max-${phase.phaseKey}`}
                          label="Max Days"
                          value={phase.maxDays ?? 0}
                          onChange={(_: unknown, state: { value: number }) => updatePhaseField('maxDays', state.value || null)}
                          min={0}
                          max={999}
                        />
                        <NumberInput
                          id={`phase-warn-${phase.phaseKey}`}
                          label="Warning After Days"
                          value={phase.warningAfterDays ?? 0}
                          onChange={(_: unknown, state: { value: number }) => updatePhaseField('warningAfterDays', state.value || null)}
                          min={0}
                          max={999}
                        />
                        <NumberInput
                          id={`phase-escal-${phase.phaseKey}`}
                          label="Escalation After Days"
                          value={phase.escalationAfterDays ?? 0}
                          onChange={(_: unknown, state: { value: number }) => updatePhaseField('escalationAfterDays', state.value || null)}
                          min={0}
                          max={999}
                        />
                      </div>

                      <Toggle
                        id={`phase-auto-${phase.phaseKey}`}
                        labelText="Auto-Advance"
                        labelA="Off"
                        labelB="On"
                        toggled={phase.autoAdvance}
                        onToggle={(checked: boolean) => updatePhaseField('autoAdvance', checked)}
                        style={{ marginBottom: '1rem' }}
                      />

                      {phase.autoAdvance && (
                        <Select
                          id={`phase-auto-when-${phase.phaseKey}`}
                          labelText="Auto-Advance When"
                          value={phase.autoAdvanceWhen}
                          onChange={(e: React.ChangeEvent<HTMLSelectElement>) => updatePhaseField('autoAdvanceWhen', e.target.value)}
                          style={{ marginBottom: '1rem' }}
                        >
                          <SelectItem value="all_checklist_complete" text="All Checklist Items Complete" />
                          <SelectItem value="kpi_targets_met" text="KPI Targets Met" />
                          <SelectItem value="manual_only" text="Manual Only" />
                          <SelectItem value="time_elapsed" text="Time Elapsed (target_days)" />
                        </Select>
                      )}
                    </Tile>

                    {/* Checklist Items */}
                    <Tile style={{ padding: '1.5rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                        <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>
                          Checklist Items ({phase.checklistItems.length})
                        </h3>
                        <Button
                          kind="ghost"
                          size="sm"
                          renderIcon={Add}
                          onClick={() => setAddItemModal(true)}
                        >
                          Add Item
                        </Button>
                      </div>
                      <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
                        {phase.checklistItems.map((item, idx) => (
                          <div
                            key={item.id || idx}
                            style={{
                              padding: '0.75rem',
                              border: '1px solid #e0e0e0',
                              borderRadius: '4px',
                              marginBottom: '0.5rem',
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <DragVertical size={16} style={{ color: '#c6c6c6' }} />
                                <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>{item.title}</span>
                              </div>
                              <Button
                                kind="ghost"
                                size="sm"
                                hasIconOnly
                                renderIcon={TrashCan}
                                iconDescription="Remove"
                                onClick={() => handleRemoveItem(idx)}
                              />
                            </div>
                            <div style={{ display: 'flex', gap: '0.25rem', marginTop: '0.25rem', marginLeft: '1.5rem' }}>
                              <Tag type="cool-gray" size="sm">{item.category}</Tag>
                              <Tag type="blue" size="sm">{item.verificationType}</Tag>
                              {item.isRequired && <Tag type="red" size="sm">Required</Tag>}
                              {item.isBlocking && <Tag type="magenta" size="sm">Blocking</Tag>}
                            </div>
                            {item.description && (
                              <p style={{ fontSize: '0.75rem', color: '#525252', marginTop: '0.25rem', marginLeft: '1.5rem' }}>
                                {item.description}
                              </p>
                            )}
                          </div>
                        ))}
                        {phase.checklistItems.length === 0 && (
                          <p style={{ color: '#525252', textAlign: 'center', padding: '1rem' }}>
                            No checklist items. Add items using the button above.
                          </p>
                        )}
                      </div>
                    </Tile>
                  </div>
                </TabPanel>
              ))}
            </TabPanels>
          </Tabs>
        )}

        {/* Add Item Modal */}
        <Modal
          open={addItemModal}
          modalHeading="Add Checklist Item"
          primaryButtonText="Add"
          secondaryButtonText="Cancel"
          onRequestSubmit={handleAddItem}
          onRequestClose={() => setAddItemModal(false)}
          primaryButtonDisabled={!newItem.itemKey || !newItem.title}
        >
          <TextInput
            id="new-item-key"
            labelText="Item Key"
            value={newItem.itemKey}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewItem((p) => ({ ...p, itemKey: e.target.value }))}
            placeholder="e.g. data_imported"
            style={{ marginBottom: '1rem' }}
          />
          <TextInput
            id="new-item-title"
            labelText="Title"
            value={newItem.title}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewItem((p) => ({ ...p, title: e.target.value }))}
            placeholder="e.g. Data Import Complete"
            style={{ marginBottom: '1rem' }}
          />
          <TextArea
            id="new-item-desc"
            labelText="Description"
            value={newItem.description || ''}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNewItem((p) => ({ ...p, description: e.target.value }))}
            rows={2}
            style={{ marginBottom: '1rem' }}
          />
          <Select
            id="new-item-category"
            labelText="Category"
            value={newItem.category || 'general'}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setNewItem((p) => ({ ...p, category: e.target.value }))}
            style={{ marginBottom: '1rem' }}
          >
            <SelectItem value="general" text="General" />
            <SelectItem value="infrastructure" text="Infrastructure" />
            <SelectItem value="users" text="Users" />
            <SelectItem value="modules" text="Modules" />
            <SelectItem value="data" text="Data" />
            <SelectItem value="branding" text="Branding" />
            <SelectItem value="adoption" text="Adoption" />
            <SelectItem value="training" text="Training" />
            <SelectItem value="compliance" text="Compliance" />
            <SelectItem value="health" text="Health" />
            <SelectItem value="revenue" text="Revenue" />
            <SelectItem value="customer" text="Customer" />
          </Select>
          <Select
            id="new-item-verify"
            labelText="Verification Type"
            value={newItem.verificationType || 'manual'}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setNewItem((p) => ({ ...p, verificationType: e.target.value }))}
            style={{ marginBottom: '1rem' }}
          >
            <SelectItem value="manual" text="Manual" />
            <SelectItem value="auto_query" text="Auto Query (SQL)" />
            <SelectItem value="module_active" text="Module Active" />
            <SelectItem value="score_above" text="Score Above" />
            <SelectItem value="field_set" text="Field Set" />
            <SelectItem value="custom" text="Custom" />
          </Select>
          <Toggle
            id="new-item-required"
            labelText="Required"
            labelA="No"
            labelB="Yes"
            toggled={newItem.isRequired ?? true}
            onToggle={(checked: boolean) => setNewItem((p) => ({ ...p, isRequired: checked }))}
            style={{ marginBottom: '1rem' }}
          />
          <Toggle
            id="new-item-blocking"
            labelText="Blocking"
            labelA="No"
            labelB="Yes"
            toggled={newItem.isBlocking ?? false}
            onToggle={(checked: boolean) => setNewItem((p) => ({ ...p, isBlocking: checked }))}
          />
        </Modal>
      </main>
    </div>
  );
}
