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
  Select,
  SelectItem,
  InlineNotification,
  Loading,
} from '@carbon/react';
import { Logout, ArrowLeft, Add, Copy, Edit } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { playbookSDK } from '../lib/sdk';
import type { Playbook } from '../sdk/index';

// ---------------------------------------------------------------------------
// Category tag mapping
// ---------------------------------------------------------------------------

const categoryTagType: Record<string, 'blue' | 'red' | 'teal' | 'purple' | 'cyan' | 'gray'> = {
  enforcement: 'red',
  escalation: 'magenta' as any,
  communication: 'teal',
  onboarding: 'blue',
  deadline: 'purple',
  custom: 'gray',
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function PlaybooksPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [playbooks, setPlaybooks] = useState<Playbook[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('');

  const [actionResult, setActionResult] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // ---------------------------------------------------------------------------
  // Fetch
  // ---------------------------------------------------------------------------

  const fetchPlaybooks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const filters: Record<string, string> = {};
      if (categoryFilter) filters.category = categoryFilter;
      if (jurisdictionFilter) filters.jurisdiction = jurisdictionFilter;
      const result = await playbookSDK.list(filters);
      setPlaybooks(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load playbooks');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, jurisdictionFilter]);

  useEffect(() => {
    fetchPlaybooks();
  }, [fetchPlaybooks]);

  // ---------------------------------------------------------------------------
  // Duplicate
  // ---------------------------------------------------------------------------

  const handleDuplicate = async (pb: Playbook) => {
    setActionLoading(true);
    setActionResult(null);
    try {
      const original = await playbookSDK.get(pb.id);
      const newSteps = original.steps.map((s, idx) => ({
        id: undefined as any,
        step_number: idx + 1,
        title: s.title,
        description: s.description,
        action_type: s.action_type,
        action_config: s.action_config,
        delay_days: s.delay_days,
        delay_hours: s.delay_hours,
        condition_type: s.condition_type,
        condition_config: s.condition_config,
        is_optional: s.is_optional,
        requires_approval: s.requires_approval,
      }));

      const result = await playbookSDK.save({
        name: `${original.name} (Copy)`,
        description: original.description || undefined,
        category: original.category,
        jurisdiction: original.jurisdiction,
        language: original.language,
        is_template: false,
        tags: original.tags,
        steps: newSteps,
      });

      setActionResult({ kind: 'success', text: `Duplicated playbook as "${original.name} (Copy)"` });
      fetchPlaybooks();
    } catch (err) {
      setActionResult({ kind: 'error', text: err instanceof Error ? err.message : 'Duplicate failed' });
    } finally {
      setActionLoading(false);
    }
  };

  // ---------------------------------------------------------------------------
  // Table
  // ---------------------------------------------------------------------------

  const headers = [
    { key: 'name', header: 'Name' },
    { key: 'category', header: 'Category' },
    { key: 'jurisdiction', header: 'Jurisdiction' },
    { key: 'stepCount', header: 'Steps' },
    { key: 'is_template', header: 'Template' },
    { key: 'version', header: 'Version' },
    { key: 'actions', header: 'Actions' },
  ];

  const rows = playbooks.map((pb) => ({
    id: pb.id,
    name: pb.name,
    category: pb.category,
    jurisdiction: pb.jurisdiction,
    stepCount: pb.stepCount ?? 0,
    is_template: pb.is_template,
    version: pb.version,
    actions: pb,
  }));

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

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
          <h2 style={{ margin: 0 }}>Playbooks</h2>
          <div style={{ marginLeft: 'auto' }}>
            <Button
              kind="primary"
              size="sm"
              renderIcon={Add}
              onClick={() => navigate('/playbooks/new')}
            >
              Create Playbook
            </Button>
          </div>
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

        {/* Filters */}
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
          <Select
            id="category-filter"
            labelText="Category"
            value={categoryFilter}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setCategoryFilter(e.target.value)}
            size="sm"
          >
            <SelectItem value="" text="All Categories" />
            <SelectItem value="enforcement" text="Enforcement" />
            <SelectItem value="escalation" text="Escalation" />
            <SelectItem value="communication" text="Communication" />
            <SelectItem value="onboarding" text="Onboarding" />
            <SelectItem value="deadline" text="Deadline" />
            <SelectItem value="custom" text="Custom" />
          </Select>
          <Select
            id="jurisdiction-filter"
            labelText="Jurisdiction"
            value={jurisdictionFilter}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setJurisdictionFilter(e.target.value)}
            size="sm"
          >
            <SelectItem value="" text="All Jurisdictions" />
            <SelectItem value="UK" text="UK" />
            <SelectItem value="DE" text="Germany (DACH)" />
          </Select>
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

        {loading ? (
          <Loading withOverlay={false} description="Loading playbooks..." />
        ) : (
          <DataTable rows={rows} headers={headers}>
            {({ rows: tableRows, headers: tableHeaders, getHeaderProps, getRowProps }) => (
              <Table>
                <TableHead>
                  <TableRow>
                    {tableHeaders.map((header) => {
                      const { key: _hk, ...headerProps } = getHeaderProps({ header });
                      return (
                        <TableHeader key={header.key} {...headerProps}>
                          {header.header}
                        </TableHeader>
                      );
                    })}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {tableRows.map((row) => {
                    const pb = playbooks.find((p) => p.id === row.id)!;
                    const { key: _rk, ...rowProps } = getRowProps({ row });
                    return (
                      <TableRow key={row.id} {...rowProps}>
                        {row.cells.map((cell) => {
                          if (cell.info.header === 'category') {
                            return (
                              <TableCell key={cell.id}>
                                <Tag type={categoryTagType[cell.value] || 'gray'} size="sm">
                                  {cell.value}
                                </Tag>
                              </TableCell>
                            );
                          }
                          if (cell.info.header === 'is_template') {
                            return (
                              <TableCell key={cell.id}>
                                {cell.value ? <Tag type="purple" size="sm">Template</Tag> : <span>-</span>}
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
                                    iconDescription="Edit"
                                    hasIconOnly
                                    onClick={() => navigate(`/playbooks/${pb.id}`)}
                                  />
                                  <Button
                                    kind="ghost"
                                    size="sm"
                                    renderIcon={Copy}
                                    iconDescription="Duplicate"
                                    hasIconOnly
                                    disabled={actionLoading}
                                    onClick={() => handleDuplicate(pb)}
                                  />
                                </div>
                              </TableCell>
                            );
                          }
                          return <TableCell key={cell.id}>{cell.value}</TableCell>;
                        })}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </DataTable>
        )}

        {!loading && playbooks.length === 0 && (
          <p style={{ textAlign: 'center', color: '#6f6f6f', marginTop: '2rem' }}>
            No playbooks found. Create one to get started.
          </p>
        )}
      </div>
    </Theme>
  );
}
