import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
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
  TableToolbar,
  TableToolbarContent,
  TableToolbarSearch,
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
  Dropdown,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  Edit,
  Policy,
  Locked,
  WarningAlt,
  View,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { policySDK } from '../lib/sdk';
import type { Policy as PolicyType, PolicyInput, PolicyListResponse } from '../sdk/index';

const CATEGORY_TAG_KIND: Record<string, 'green' | 'blue' | 'magenta' | 'cyan' | 'purple' | 'gray' | 'red' | 'teal'> = {
  security: 'red',
  compliance: 'magenta',
  business: 'blue',
  data: 'cyan',
  access: 'purple',
  financial: 'green',
  legal: 'teal',
  custom: 'gray',
};

const ENFORCEMENT_TAG_KIND: Record<string, 'red' | 'green' | 'blue' | 'gray'> = {
  block: 'red',
  warn: 'green',
  log: 'blue',
  audit_only: 'gray',
};

const SEVERITY_TAG_KIND: Record<string, 'red' | 'green' | 'blue' | 'gray'> = {
  critical: 'red',
  high: 'red',
  medium: 'green',
  low: 'gray',
};

const CATEGORIES = ['security', 'compliance', 'business', 'data', 'access', 'financial', 'legal', 'custom'];
const ENFORCEMENTS = ['block', 'warn', 'log', 'audit_only'];
const SEVERITIES = ['low', 'medium', 'high', 'critical'];
const PORTALS = ['terminal', 'counterparty', 'company', 'customer'];

const HEADERS = [
  { key: 'policy_key', header: 'Policy Key' },
  { key: 'name', header: 'Name' },
  { key: 'category', header: 'Category' },
  { key: 'enforcement', header: 'Enforcement' },
  { key: 'severity', header: 'Severity' },
  { key: 'rules_count', header: 'Rules' },
  { key: 'violations_24h', header: 'Violations (24h)' },
  { key: 'active', header: 'Active' },
  { key: 'system', header: 'System' },
  { key: 'actions', header: '' },
];

export default function PoliciesPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [data, setData] = useState<PolicyListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [filterEnforcement, setFilterEnforcement] = useState<string>('');

  const [showModal, setShowModal] = useState(false);
  const [editPolicy, setEditPolicy] = useState<PolicyType | null>(null);
  const [saving, setSaving] = useState(false);

  const [togglingPolicies, setTogglingPolicies] = useState<Set<string>>(new Set());

  // Form fields
  const [formKey, setFormKey] = useState('');
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formCategory, setFormCategory] = useState('business');
  const [formEnforcement, setFormEnforcement] = useState('block');
  const [formSeverity, setFormSeverity] = useState('high');
  const [formEntity, setFormEntity] = useState('');
  const [formAction, setFormAction] = useState('');
  const [formViolationMessage, setFormViolationMessage] = useState('');
  const [formViolationMessageInternal, setFormViolationMessageInternal] = useState('');
  const [formJurisdiction, setFormJurisdiction] = useState('UK');
  const [formPortals, setFormPortals] = useState<string[]>([...PORTALS]);

  const loadPolicies = useCallback(async () => {
    try {
      setLoading(true);
      const filters: { category?: string; enforcement?: string } = {};
      if (filterCategory) filters.category = filterCategory;
      if (filterEnforcement) filters.enforcement = filterEnforcement;
      const result = await policySDK.list(filters);
      setData(result);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load policies');
    } finally {
      setLoading(false);
    }
  }, [filterCategory, filterEnforcement]);

  useEffect(() => {
    loadPolicies();
  }, [loadPolicies]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const openCreate = () => {
    setEditPolicy(null);
    setFormKey('');
    setFormName('');
    setFormDescription('');
    setFormCategory('business');
    setFormEnforcement('block');
    setFormSeverity('high');
    setFormEntity('');
    setFormAction('');
    setFormViolationMessage('');
    setFormViolationMessageInternal('');
    setFormJurisdiction('UK');
    setFormPortals([...PORTALS]);
    setShowModal(true);
  };

  const openEdit = (policy: PolicyType) => {
    if (policy.is_system) {
      navigate(`/admin/policies/${policy.id}`);
      return;
    }
    setEditPolicy(policy);
    setFormKey(policy.policy_key);
    setFormName(policy.name);
    setFormDescription(policy.description || '');
    setFormCategory(policy.category);
    setFormEnforcement(policy.enforcement);
    setFormSeverity(policy.severity || 'high');
    setFormEntity(policy.applies_to_entity || '');
    setFormAction(policy.applies_to_action || '');
    setFormViolationMessage(policy.violation_message);
    setFormViolationMessageInternal(policy.violation_message_internal || '');
    setFormJurisdiction(policy.jurisdiction || 'UK');
    setFormPortals(policy.applies_to_portals || [...PORTALS]);
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!formKey.trim() || !formName.trim() || !formViolationMessage.trim()) return;

    setSaving(true);
    try {
      const input: PolicyInput = {
        policyKey: formKey.trim(),
        name: formName.trim(),
        description: formDescription.trim() || undefined,
        category: formCategory,
        enforcement: formEnforcement,
        severity: formSeverity,
        appliesToEntity: formEntity.trim() || undefined,
        appliesToAction: formAction.trim() || undefined,
        appliesToPortals: formPortals,
        violationMessage: formViolationMessage.trim(),
        violationMessageInternal: formViolationMessageInternal.trim() || undefined,
        jurisdiction: formJurisdiction,
      };
      if (editPolicy) {
        input.id = editPolicy.id;
      }
      await policySDK.save(input);
      setToast({ kind: 'success', title: editPolicy ? 'Policy updated successfully' : 'Policy created successfully' });
      setShowModal(false);
      await loadPolicies();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Failed to save policy' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (policy: PolicyType) => {
    const key = policy.policy_key;
    setTogglingPolicies((prev) => new Set(prev).add(key));
    try {
      await policySDK.toggle(key, !policy.is_active);
      setToast({ kind: 'success', title: `${policy.name} ${policy.is_active ? 'disabled' : 'enabled'}` });
      await loadPolicies();
    } catch (err) {
      setToast({ kind: 'error', title: err instanceof Error ? err.message : 'Toggle failed' });
    } finally {
      setTogglingPolicies((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  };

  const policies = data?.policies || [];
  const filteredPolicies = policies.filter((p) => {
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        p.policy_key.toLowerCase().includes(term) ||
        p.name.toLowerCase().includes(term) ||
        (p.description || '').toLowerCase().includes(term)
      );
    }
    return true;
  });

  const rows = filteredPolicies.map((p) => ({
    id: p.id,
    policy_key: p.policy_key,
    name: p.name,
    category: p.category,
    enforcement: p.enforcement,
    severity: p.severity,
    rules_count: p.rules_count || 0,
    violations_24h: p.violations_24h || 0,
    active: p.is_active,
    system: p.is_system,
    actions: '',
    _raw: p,
  }));

  const renderCell = (cellId: string, value: unknown, row: (typeof rows)[0]) => {
    const key = cellId.split(':')[1];
    const policy = row._raw;

    if (key === 'category') {
      return (
        <Tag type={CATEGORY_TAG_KIND[value as string] || 'gray'} size="sm">
          {(value as string).toUpperCase()}
        </Tag>
      );
    }

    if (key === 'enforcement') {
      return (
        <Tag type={ENFORCEMENT_TAG_KIND[value as string] || 'gray'} size="sm">
          {(value as string).toUpperCase()}
        </Tag>
      );
    }

    if (key === 'severity') {
      return (
        <Tag type={SEVERITY_TAG_KIND[value as string] || 'gray'} size="sm">
          {(value as string).toUpperCase()}
        </Tag>
      );
    }

    if (key === 'violations_24h') {
      const count = value as number;
      if (count > 0) {
        return <Tag type="red" size="sm">{count}</Tag>;
      }
      return <span style={{ color: '#8d8d8d' }}>0</span>;
    }

    if (key === 'active') {
      return policy.is_active ? (
        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#198038', display: 'inline-block' }} />
          Active
        </span>
      ) : (
        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#8d8d8d', display: 'inline-block' }} />
          Inactive
        </span>
      );
    }

    if (key === 'system') {
      return policy.is_system ? (
        <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          <Locked size={16} />
          System
        </span>
      ) : (
        <span style={{ color: '#8d8d8d' }}>Custom</span>
      );
    }

    if (key === 'actions') {
      return (
        <div style={{ display: 'flex', gap: '0.25rem' }}>
          <Toggle
            id={`toggle-${policy.id}`}
            size="sm"
            toggled={policy.is_active}
            disabled={togglingPolicies.has(policy.policy_key)}
            onToggle={() => handleToggle(policy)}
            hideLabel
            labelA=""
            labelB=""
          />
          <Button
            kind="ghost"
            size="sm"
            hasIconOnly
            renderIcon={View}
            iconDescription="View Details"
            onClick={() => navigate(`/admin/policies/${policy.id}`)}
          />
          {!policy.is_system && (
            <Button
              kind="ghost"
              size="sm"
              hasIconOnly
              renderIcon={Edit}
              iconDescription="Edit"
              onClick={() => openEdit(policy)}
            />
          )}
        </div>
      );
    }

    return value as string;
  };

  return (
    <Theme theme="g100">
      <div style={{ minHeight: '100vh', background: '#161616' }}>
        <Header aria-label="Policy Engine">
          <HeaderName prefix="">
            <span
              style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              onClick={() => navigate('/dashboard')}
            >
              <ArrowLeft size={16} />
              Policy Engine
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

          {/* Summary Cards */}
          {data && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
              <div style={{ background: '#262626', padding: '1rem', borderLeft: '3px solid #0f62fe' }}>
                <div style={{ color: '#c6c6c6', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Total Policies</div>
                <div style={{ color: '#f4f4f4', fontSize: '1.75rem', fontWeight: 600 }}>{data.total}</div>
              </div>
              <div style={{ background: '#262626', padding: '1rem', borderLeft: '3px solid #da1e28' }}>
                <div style={{ color: '#c6c6c6', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Violations (24h)</div>
                <div style={{ color: data.totalViolations24h > 0 ? '#fa4d56' : '#f4f4f4', fontSize: '1.75rem', fontWeight: 600 }}>{data.totalViolations24h}</div>
              </div>
              {Object.entries(data.categories).map(([cat, count]) => (
                <div key={cat} style={{ background: '#262626', padding: '1rem', borderLeft: '3px solid #8d8d8d' }}>
                  <div style={{ color: '#c6c6c6', fontSize: '0.75rem', marginBottom: '0.25rem' }}>{cat.charAt(0).toUpperCase() + cat.slice(1)}</div>
                  <div style={{ color: '#f4f4f4', fontSize: '1.75rem', fontWeight: 600 }}>{count}</div>
                </div>
              ))}
            </div>
          )}

          {/* Navigation */}
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
            <Button kind="ghost" size="sm" renderIcon={WarningAlt} onClick={() => navigate('/admin/policy-violations')}>
              Violations Log
            </Button>
          </div>

          {loading ? (
            <InlineLoading description="Loading policies..." />
          ) : error ? (
            <InlineNotification kind="error" title={error} />
          ) : (
            <DataTable rows={rows} headers={HEADERS} isSortable>
              {({ rows: tableRows, headers, getTableProps, getHeaderProps, getRowProps, onInputChange }) => (
                <TableContainer>
                  <TableToolbar>
                    <TableToolbarContent>
                      <TableToolbarSearch onChange={(e: React.ChangeEvent<HTMLInputElement>) => { onInputChange(e); setSearchTerm(e.target.value); }} placeholder="Search policies..." />
                      <Dropdown
                        id="filter-category"
                        titleText=""
                        label="All Categories"
                        items={['', ...CATEGORIES]}
                        itemToString={(item: string) => item ? item.charAt(0).toUpperCase() + item.slice(1) : 'All Categories'}
                        selectedItem={filterCategory}
                        onChange={({ selectedItem }: { selectedItem: string }) => setFilterCategory(selectedItem || '')}
                        size="sm"
                        style={{ minWidth: '160px' }}
                      />
                      <Dropdown
                        id="filter-enforcement"
                        titleText=""
                        label="All Enforcements"
                        items={['', ...ENFORCEMENTS]}
                        itemToString={(item: string) => item ? item.toUpperCase() : 'All Enforcements'}
                        selectedItem={filterEnforcement}
                        onChange={({ selectedItem }: { selectedItem: string }) => setFilterEnforcement(selectedItem || '')}
                        size="sm"
                        style={{ minWidth: '160px' }}
                      />
                      <Button kind="primary" size="sm" renderIcon={Add} onClick={openCreate}>
                        Create Policy
                      </Button>
                    </TableToolbarContent>
                  </TableToolbar>
                  <Table {...getTableProps()}>
                    <TableHead>
                      <TableRow>
                        {headers.map((header) => (
                          <TableHeader {...getHeaderProps({ header })} key={header.key}>
                            {header.header}
                          </TableHeader>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {tableRows.map((row) => {
                        const rawRow = rows.find((r) => r.id === row.id)!;
                        return (
                          <TableRow {...getRowProps({ row })} key={row.id}>
                            {row.cells.map((cell) => (
                              <TableCell key={cell.id}>
                                {renderCell(cell.id, cell.value, rawRow)}
                              </TableCell>
                            ))}
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </DataTable>
          )}

          {/* Create/Edit Modal */}
          <Modal
            open={showModal}
            modalHeading={editPolicy ? 'Edit Policy' : 'Create Policy'}
            primaryButtonText={saving ? 'Saving...' : 'Save'}
            secondaryButtonText="Cancel"
            onRequestSubmit={handleSave}
            onRequestClose={() => setShowModal(false)}
            primaryButtonDisabled={saving || !formKey.trim() || !formName.trim() || !formViolationMessage.trim()}
            size="lg"
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <TextInput
                id="pol-key"
                labelText="Policy Key"
                value={formKey}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormKey(e.target.value)}
                placeholder="e.g. no_weekend_uploads"
                disabled={!!editPolicy?.is_system}
              />
              <TextInput
                id="pol-name"
                labelText="Name"
                value={formName}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormName(e.target.value)}
                placeholder="Descriptive policy name"
              />
              <Select
                id="pol-category"
                labelText="Category"
                value={formCategory}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormCategory(e.target.value)}
              >
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c} text={c.charAt(0).toUpperCase() + c.slice(1)} />
                ))}
              </Select>
              <Select
                id="pol-enforcement"
                labelText="Enforcement"
                value={formEnforcement}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormEnforcement(e.target.value)}
              >
                {ENFORCEMENTS.map((e) => (
                  <SelectItem key={e} value={e} text={e.toUpperCase()} />
                ))}
              </Select>
              <Select
                id="pol-severity"
                labelText="Severity"
                value={formSeverity}
                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormSeverity(e.target.value)}
              >
                {SEVERITIES.map((s) => (
                  <SelectItem key={s} value={s} text={s.charAt(0).toUpperCase() + s.slice(1)} />
                ))}
              </Select>
              <TextInput
                id="pol-jurisdiction"
                labelText="Jurisdiction"
                value={formJurisdiction}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormJurisdiction(e.target.value)}
                placeholder="UK"
              />
              <TextInput
                id="pol-entity"
                labelText="Applies to Entity (optional)"
                value={formEntity}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormEntity(e.target.value)}
                placeholder="e.g. document, case, user"
              />
              <TextInput
                id="pol-action"
                labelText="Applies to Action (optional)"
                value={formAction}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormAction(e.target.value)}
                placeholder="e.g. delete, view, send"
              />
            </div>
            <div style={{ marginTop: '1rem' }}>
              <TextArea
                id="pol-violation-msg"
                labelText="Violation Message (user-facing)"
                value={formViolationMessage}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormViolationMessage(e.target.value)}
                placeholder="Message shown to users when policy is violated"
                rows={2}
              />
            </div>
            <div style={{ marginTop: '1rem' }}>
              <TextArea
                id="pol-violation-msg-internal"
                labelText="Internal Message (staff only)"
                value={formViolationMessageInternal}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormViolationMessageInternal(e.target.value)}
                placeholder="Internal documentation for this policy"
                rows={2}
              />
            </div>
            <div style={{ marginTop: '1rem' }}>
              <TextInput
                id="pol-description"
                labelText="Description"
                value={formDescription}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormDescription(e.target.value)}
                placeholder="Brief description of what this policy does"
              />
            </div>
          </Modal>
        </div>
      </div>
    </Theme>
  );
}
