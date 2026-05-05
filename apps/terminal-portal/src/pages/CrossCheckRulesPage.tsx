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
  Tag,
  Button,
  Modal,
  TextInput,
  TextArea,
  Select,
  SelectItem,
  Toggle,
  InlineNotification,
  Loading,
} from '@carbon/react';
import { Logout, ArrowLeft, Add, Edit, TrashCan } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { crossCheckSDK } from '../lib/sdk';
import type { CrossCheckRule, CrossCheckRuleInput } from '../sdk/index';

const severityTagType: Record<string, 'red' | 'magenta' | 'warm-gray' | 'gray'> = {
  critical: 'red',
  high: 'magenta',
  medium: 'warm-gray',
  low: 'gray',
};

const headers = [
  { key: 'field_key', header: 'Field Key' },
  { key: 'rule_name', header: 'Rule Name' },
  { key: 'check_type', header: 'Check Type' },
  { key: 'severity', header: 'Severity' },
  { key: 'auto_notice', header: 'Auto-Notice' },
  { key: 'is_active', header: 'Active' },
  { key: 'actions', header: 'Actions' },
];

const EMPTY_RULE: CrossCheckRuleInput = {
  field_key: '',
  rule_name: '',
  description: '',
  check_type: 'exact_match',
  tolerance_config: {},
  severity: 'high',
  auto_generate_notice: false,
  applies_to_templates: [],
  applies_to_jurisdictions: ['*'],
  is_active: true,
};

export default function CrossCheckRulesPage() {
  const navigate = useNavigate();
  const { signOut } = useAuth();

  const [rules, setRules] = useState<CrossCheckRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionResult, setActionResult] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editRule, setEditRule] = useState<CrossCheckRuleInput>(EMPTY_RULE);
  const [saving, setSaving] = useState(false);

  // Delete confirm
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Filters
  const [severityFilter, setSeverityFilter] = useState('');

  const fetchRules = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const filters: Record<string, unknown> = {};
      if (severityFilter) filters.severity = severityFilter;
      const data = await crossCheckSDK.listRules(filters as { severity?: string });
      setRules(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load rules');
    } finally {
      setLoading(false);
    }
  }, [severityFilter]);

  useEffect(() => {
    fetchRules();
  }, [fetchRules]);

  const handleSave = async () => {
    setSaving(true);
    setActionResult(null);
    try {
      await crossCheckSDK.saveRule(editRule);
      setActionResult({ kind: 'success', text: editRule.id ? 'Rule updated' : 'Rule created' });
      setModalOpen(false);
      setEditRule(EMPTY_RULE);
      fetchRules();
    } catch (err) {
      setActionResult({ kind: 'error', text: err instanceof Error ? err.message : 'Failed to save rule' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setActionResult(null);
    try {
      await crossCheckSDK.deleteRule(deleteId);
      setActionResult({ kind: 'success', text: 'Rule deactivated' });
      setDeleteOpen(false);
      setDeleteId(null);
      fetchRules();
    } catch (err) {
      setActionResult({ kind: 'error', text: err instanceof Error ? err.message : 'Failed to delete rule' });
    }
  };

  const openEdit = (rule: CrossCheckRule) => {
    setEditRule({
      id: rule.id,
      field_key: rule.field_key,
      rule_name: rule.rule_name,
      description: rule.description || '',
      check_type: rule.check_type,
      tolerance_config: rule.tolerance_config || {},
      severity: rule.severity,
      auto_generate_notice: rule.auto_generate_notice,
      applies_to_templates: rule.applies_to_templates || [],
      applies_to_jurisdictions: rule.applies_to_jurisdictions || ['*'],
      is_active: rule.is_active,
    });
    setModalOpen(true);
  };

  const rows = rules.map((r) => ({
    id: r.id,
    field_key: r.field_key,
    rule_name: r.rule_name,
    check_type: r.check_type.replace(/_/g, ' '),
    severity: r.severity,
    auto_notice: r.auto_generate_notice ? 'Yes' : 'No',
    is_active: r.is_active ? 'Active' : 'Inactive',
    actions: r.id,
  }));

  return (
    <Theme theme="g100">
      <Header aria-label="Certus Terminal">
        <HeaderName prefix="Certus">Terminal Portal</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Logout" onClick={signOut}>
            <Logout />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
          <Button kind="ghost" size="sm" renderIcon={ArrowLeft} onClick={() => navigate('/dashboard')}>
            Back
          </Button>
          <h2 style={{ margin: 0 }}>Cross-Check Rules</h2>
          <div style={{ flex: 1 }} />
          <Button
            size="sm"
            renderIcon={Add}
            onClick={() => {
              setEditRule(EMPTY_RULE);
              setModalOpen(true);
            }}
          >
            New Rule
          </Button>
        </div>

        {actionResult && (
          <InlineNotification
            kind={actionResult.kind === 'success' ? 'success' : 'error'}
            title={actionResult.kind === 'success' ? 'Success' : 'Error'}
            subtitle={actionResult.text}
            lowContrast
            onCloseButtonClick={() => setActionResult(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}

        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
          <Select
            id="severity-filter"
            labelText="Severity"
            value={severityFilter}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setSeverityFilter(e.target.value)}
            size="sm"
          >
            <SelectItem value="" text="All severities" />
            <SelectItem value="critical" text="Critical" />
            <SelectItem value="high" text="High" />
            <SelectItem value="medium" text="Medium" />
            <SelectItem value="low" text="Low" />
          </Select>
        </div>

        {error && (
          <InlineNotification kind="error" title="Error" subtitle={error} lowContrast style={{ marginBottom: '1rem' }} />
        )}

        {loading ? (
          <Loading withOverlay={false} description="Loading rules..." />
        ) : (
          <DataTable rows={rows} headers={headers}>
            {({ rows: tableRows, headers: tableHeaders, getTableProps, getHeaderProps, getRowProps }) => (
              <Table {...getTableProps()}>
                <TableHead>
                  <TableRow>
                    {tableHeaders.map((header) => (
                      <TableHeader {...getHeaderProps({ header })} key={header.key}>
                        {header.header}
                      </TableHeader>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {tableRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={headers.length} style={{ textAlign: 'center', padding: '2rem' }}>
                        No cross-check rules configured
                      </TableCell>
                    </TableRow>
                  ) : (
                    tableRows.map((row) => {
                      const rawRule = rules.find((r) => r.id === row.id);
                      return (
                        <TableRow {...getRowProps({ row })} key={row.id}>
                          {row.cells.map((cell) => {
                            if (cell.info.header === 'severity') {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag type={severityTagType[cell.value] || 'gray'} size="sm">
                                    {cell.value.toUpperCase()}
                                  </Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'is_active') {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag type={cell.value === 'Active' ? 'green' : 'gray'} size="sm">
                                    {cell.value}
                                  </Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'actions') {
                              return (
                                <TableCell key={cell.id}>
                                  <div style={{ display: 'flex', gap: '0.25rem' }}>
                                    <Button
                                      kind="ghost"
                                      size="sm"
                                      renderIcon={Edit}
                                      hasIconOnly
                                      iconDescription="Edit"
                                      onClick={() => rawRule && openEdit(rawRule)}
                                    />
                                    <Button
                                      kind="ghost"
                                      size="sm"
                                      renderIcon={TrashCan}
                                      hasIconOnly
                                      iconDescription="Delete"
                                      onClick={() => {
                                        setDeleteId(row.id);
                                        setDeleteOpen(true);
                                      }}
                                    />
                                  </div>
                                </TableCell>
                              );
                            }
                            return <TableCell key={cell.id}>{cell.value}</TableCell>;
                          })}
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            )}
          </DataTable>
        )}

        {!loading && rules.length > 0 && (
          <div style={{ marginTop: '1rem', fontSize: '0.875rem', color: '#c6c6c6' }}>
            {rules.length} rule{rules.length !== 1 ? 's' : ''} configured
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      <Modal
        open={modalOpen}
        onRequestClose={() => {
          setModalOpen(false);
          setEditRule(EMPTY_RULE);
        }}
        modalHeading={editRule.id ? 'Edit Cross-Check Rule' : 'New Cross-Check Rule'}
        primaryButtonText={saving ? 'Saving...' : 'Save'}
        secondaryButtonText="Cancel"
        onRequestSubmit={handleSave}
        primaryButtonDisabled={saving || !editRule.field_key || !editRule.rule_name}
        size="lg"
      >
        <div style={{ display: 'grid', gap: '1rem', padding: '1rem 0' }}>
          <TextInput
            id="field-key"
            labelText="Field Key"
            placeholder="e.g. bank_sort_code"
            value={editRule.field_key}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setEditRule((prev) => ({ ...prev, field_key: e.target.value }))
            }
          />
          <TextInput
            id="rule-name"
            labelText="Rule Name"
            placeholder="e.g. Bank Sort Code Must Match"
            value={editRule.rule_name}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setEditRule((prev) => ({ ...prev, rule_name: e.target.value }))
            }
          />
          <TextArea
            id="description"
            labelText="Description"
            placeholder="Describe what this rule checks..."
            value={editRule.description || ''}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
              setEditRule((prev) => ({ ...prev, description: e.target.value }))
            }
            rows={2}
          />
          <Select
            id="check-type"
            labelText="Check Type"
            value={editRule.check_type || 'exact_match'}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
              setEditRule((prev) => ({ ...prev, check_type: e.target.value }))
            }
          >
            <SelectItem value="exact_match" text="Exact Match" />
            <SelectItem value="numeric_tolerance" text="Numeric Tolerance" />
            <SelectItem value="date_tolerance" text="Date Tolerance" />
            <SelectItem value="semantic_similarity" text="Semantic Similarity (AI)" />
            <SelectItem value="always_flag" text="Always Flag" />
          </Select>
          <Select
            id="severity"
            labelText="Severity"
            value={editRule.severity || 'high'}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
              setEditRule((prev) => ({ ...prev, severity: e.target.value }))
            }
          >
            <SelectItem value="low" text="Low" />
            <SelectItem value="medium" text="Medium" />
            <SelectItem value="high" text="High" />
            <SelectItem value="critical" text="Critical" />
          </Select>
          {(editRule.check_type === 'numeric_tolerance' ||
            editRule.check_type === 'date_tolerance' ||
            editRule.check_type === 'semantic_similarity') && (
            <TextArea
              id="tolerance-config"
              labelText="Tolerance Config (JSON)"
              placeholder='e.g. {"tolerance_pct": 5} or {"tolerance_days": 7} or {"similarity_threshold": 0.8}'
              value={JSON.stringify(editRule.tolerance_config || {}, null, 2)}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
                try {
                  const parsed = JSON.parse(e.target.value);
                  setEditRule((prev) => ({ ...prev, tolerance_config: parsed }));
                } catch {
                  // Allow invalid JSON while typing
                }
              }}
              rows={3}
            />
          )}
          <Toggle
            id="auto-notice"
            labelText="Auto-Generate Notice"
            labelA="No"
            labelB="Yes"
            toggled={editRule.auto_generate_notice || false}
            onToggle={(checked: boolean) =>
              setEditRule((prev) => ({ ...prev, auto_generate_notice: checked }))
            }
          />
          <Toggle
            id="is-active"
            labelText="Active"
            labelA="Inactive"
            labelB="Active"
            toggled={editRule.is_active !== false}
            onToggle={(checked: boolean) =>
              setEditRule((prev) => ({ ...prev, is_active: checked }))
            }
          />
        </div>
      </Modal>

      {/* Delete Confirmation */}
      <Modal
        open={deleteOpen}
        onRequestClose={() => {
          setDeleteOpen(false);
          setDeleteId(null);
        }}
        modalHeading="Deactivate Rule"
        primaryButtonText="Deactivate"
        secondaryButtonText="Cancel"
        onRequestSubmit={handleDelete}
        danger
        size="sm"
      >
        <p style={{ padding: '1rem 0' }}>
          This will deactivate the rule. It can be reactivated later.
        </p>
      </Modal>
    </Theme>
  );
}
