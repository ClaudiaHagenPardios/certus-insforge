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
  InlineNotification,
  InlineLoading,
  Dropdown,
  DatePicker,
  DatePickerInput,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Renew,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { policySDK } from '../lib/sdk';
import type { PolicyViolationListResponse, PolicyEvaluation } from '../sdk/index';

const HEADERS = [
  { key: 'evaluated_at', header: 'Time' },
  { key: 'policy_key', header: 'Policy' },
  { key: 'entity_type', header: 'Entity' },
  { key: 'action', header: 'Action' },
  { key: 'actor_role', header: 'Actor Role' },
  { key: 'actor_portal', header: 'Portal' },
  { key: 'result', header: 'Result' },
  { key: 'violation_message', header: 'Message' },
];

const RESULT_COLORS: Record<string, string> = {
  blocked: '#da1e28',
  warned: '#f1c21b',
  allowed: '#198038',
  logged: '#0f62fe',
};

const RESULT_FILTERS = ['', 'blocked', 'warned', 'logged', 'allowed'];

export default function PolicyViolationsPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [data, setData] = useState<PolicyViolationListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterResult, setFilterResult] = useState<string>('');

  const loadViolations = useCallback(async () => {
    try {
      setLoading(true);
      const filters: { result?: string; limit?: number } = { limit: 200 };
      if (filterResult) filters.result = filterResult;
      const result = await policySDK.listViolations(filters);
      setData(result);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load violations');
    } finally {
      setLoading(false);
    }
  }, [filterResult]);

  useEffect(() => {
    loadViolations();
  }, [loadViolations]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const violations = data?.violations || [];
  const filteredViolations = violations.filter((v: PolicyEvaluation) => {
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      return (
        v.policy_key.toLowerCase().includes(term) ||
        (v.action || '').toLowerCase().includes(term) ||
        (v.actor_role || '').toLowerCase().includes(term) ||
        (v.actor_portal || '').toLowerCase().includes(term) ||
        (v.violation_message || '').toLowerCase().includes(term)
      );
    }
    return true;
  });

  const rows = filteredViolations.map((v: PolicyEvaluation) => ({
    id: v.id,
    evaluated_at: new Date(v.evaluated_at).toLocaleString(),
    policy_key: v.policy_key,
    entity_type: v.entity_type || '-',
    action: v.action || '-',
    actor_role: v.actor_role || '-',
    actor_portal: v.actor_portal || '-',
    result: v.result,
    violation_message: v.violation_message || '-',
  }));

  const renderCell = (cellId: string, value: unknown) => {
    const key = cellId.split(':')[1];

    if (key === 'result') {
      const color = RESULT_COLORS[value as string] || '#f4f4f4';
      return (
        <Tag
          type={value === 'blocked' ? 'red' : value === 'warned' ? 'green' : value === 'allowed' ? 'green' : 'blue'}
          size="sm"
        >
          {(value as string).toUpperCase()}
        </Tag>
      );
    }

    if (key === 'policy_key') {
      return <code style={{ color: '#78a9ff', fontSize: '0.8125rem' }}>{value as string}</code>;
    }

    if (key === 'actor_portal') {
      return <Tag type="outline" size="sm">{value as string}</Tag>;
    }

    if (key === 'violation_message') {
      const msg = value as string;
      return (
        <span style={{ maxWidth: '300px', display: 'inline-block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {msg}
        </span>
      );
    }

    return value as string;
  };

  return (
    <Theme theme="g100">
      <div style={{ minHeight: '100vh', background: '#161616' }}>
        <Header aria-label="Policy Violations">
          <HeaderName prefix="">
            <span
              style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              onClick={() => navigate('/admin/policies')}
            >
              <ArrowLeft size={16} />
              Policy Violations
            </span>
          </HeaderName>
          <HeaderGlobalBar>
            <HeaderGlobalAction aria-label="Sign out" onClick={handleSignOut}>
              <Logout size={20} />
            </HeaderGlobalAction>
          </HeaderGlobalBar>
        </Header>

        <div style={{ padding: '3rem 2rem 2rem' }}>
          {/* Summary */}
          {data && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
              <div style={{ background: '#262626', padding: '1rem', borderLeft: '3px solid #0f62fe' }}>
                <div style={{ color: '#c6c6c6', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Total</div>
                <div style={{ color: '#f4f4f4', fontSize: '1.75rem', fontWeight: 600 }}>{data.total}</div>
              </div>
              <div style={{ background: '#262626', padding: '1rem', borderLeft: '3px solid #da1e28' }}>
                <div style={{ color: '#c6c6c6', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Blocked</div>
                <div style={{ color: '#fa4d56', fontSize: '1.75rem', fontWeight: 600 }}>{data.summary.blocked}</div>
              </div>
              <div style={{ background: '#262626', padding: '1rem', borderLeft: '3px solid #f1c21b' }}>
                <div style={{ color: '#c6c6c6', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Warned</div>
                <div style={{ color: '#f1c21b', fontSize: '1.75rem', fontWeight: 600 }}>{data.summary.warned}</div>
              </div>
              {data.summary.byPortal && Object.entries(data.summary.byPortal).map(([portal, count]) => (
                <div key={portal} style={{ background: '#262626', padding: '1rem', borderLeft: '3px solid #8d8d8d' }}>
                  <div style={{ color: '#c6c6c6', fontSize: '0.75rem', marginBottom: '0.25rem' }}>{portal}</div>
                  <div style={{ color: '#f4f4f4', fontSize: '1.75rem', fontWeight: 600 }}>{count}</div>
                </div>
              ))}
            </div>
          )}

          {loading ? (
            <InlineLoading description="Loading violations..." />
          ) : error ? (
            <InlineNotification kind="error" title={error} />
          ) : (
            <DataTable rows={rows} headers={HEADERS} isSortable>
              {({ rows: tableRows, headers, getTableProps, getHeaderProps, getRowProps, onInputChange }) => (
                <TableContainer>
                  <TableToolbar>
                    <TableToolbarContent>
                      <TableToolbarSearch
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => { onInputChange(e); setSearchTerm(e.target.value); }}
                        placeholder="Search violations..."
                      />
                      <Dropdown
                        id="filter-result"
                        titleText=""
                        label="All Results"
                        items={RESULT_FILTERS}
                        itemToString={(item: string) => item ? item.toUpperCase() : 'All Results'}
                        selectedItem={filterResult}
                        onChange={({ selectedItem }: { selectedItem: string }) => setFilterResult(selectedItem || '')}
                        size="sm"
                        style={{ minWidth: '160px' }}
                      />
                      <Button kind="ghost" size="sm" renderIcon={Renew} hasIconOnly iconDescription="Refresh" onClick={loadViolations} />
                    </TableToolbarContent>
                  </TableToolbar>
                  <Table {...getTableProps()} size="sm">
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
                      {tableRows.map((row) => (
                        <TableRow {...getRowProps({ row })} key={row.id}>
                          {row.cells.map((cell) => (
                            <TableCell key={cell.id}>
                              {renderCell(cell.id, cell.value)}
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

          {filteredViolations.length === 0 && !loading && !error && (
            <div style={{ textAlign: 'center', padding: '3rem', color: '#8d8d8d' }}>
              No violations found for the selected filters. All policies are passing.
            </div>
          )}
        </div>
      </div>
    </Theme>
  );
}
