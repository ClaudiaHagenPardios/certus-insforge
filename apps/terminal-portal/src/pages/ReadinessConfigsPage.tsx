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
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Add,
  Edit,
  Analytics,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { readinessSDK } from '../lib/sdk';
import type { ReadinessConfigSummary } from '../sdk/index';

const HEADERS = [
  { key: 'score_key', header: 'Score Key' },
  { key: 'name', header: 'Name' },
  { key: 'entity_type', header: 'Entity Type' },
  { key: 'jurisdiction', header: 'Jurisdiction' },
  { key: 'components', header: 'Components' },
  { key: 'weights', header: 'Weights' },
  { key: 'status', header: 'Status' },
  { key: 'actions', header: '' },
];

const ENTITY_TAG_KIND: Record<string, 'green' | 'blue' | 'magenta' | 'cyan' | 'purple' | 'gray'> = {
  case: 'blue',
  company: 'purple',
  annex: 'cyan',
  notice: 'magenta',
  document: 'green',
  custom: 'gray',
};

export default function ReadinessConfigsPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [configs, setConfigs] = useState<ReadinessConfigSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const loadConfigs = useCallback(async () => {
    try {
      setLoading(true);
      const result = await readinessSDK.listConfigs();
      setConfigs(result.configs);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load readiness configs');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfigs();
  }, [loadConfigs]);

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const filtered = configs.filter(c => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      c.score_key.toLowerCase().includes(term) ||
      c.name.toLowerCase().includes(term) ||
      c.entity_type.toLowerCase().includes(term)
    );
  });

  const rows = filtered.map(c => ({
    id: c.id,
    score_key: c.score_key,
    name: c.name,
    entity_type: c.entity_type,
    jurisdiction: c.jurisdiction,
    components: `${c.active_component_count} / ${c.component_count}`,
    weights: c.weights_sum,
    weights_valid: c.weights_valid,
    status: c.is_active,
    config: c,
  }));

  return (
    <Theme theme="g100">
      <Header aria-label="Certus LAO Terminal">
        <HeaderName prefix="Certus">Readiness Scores</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Sign out" onClick={handleSignOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <Button
              kind="ghost"
              size="sm"
              renderIcon={ArrowLeft}
              onClick={() => navigate('/dashboard')}
            >
              Dashboard
            </Button>
            <h2 style={{ margin: 0, color: '#f4f4f4' }}>Readiness Score Configurations</h2>
          </div>
          <Button
            renderIcon={Add}
            onClick={() => navigate('/admin/readiness-scores/new')}
          >
            New Config
          </Button>
        </div>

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
          <InlineLoading description="Loading configs..." />
        ) : (
          <DataTable rows={rows} headers={HEADERS}>
            {({ rows: tableRows, headers, getTableProps, getHeaderProps, getRowProps }) => (
              <TableContainer>
                <TableToolbar>
                  <TableToolbarContent>
                    <TableToolbarSearch
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
                      placeholder="Search by key, name, or entity type..."
                    />
                  </TableToolbarContent>
                </TableToolbar>
                <Table {...getTableProps()}>
                  <TableHead>
                    <TableRow>
                      {headers.map(header => (
                        <TableHeader {...getHeaderProps({ header })} key={header.key}>
                          {header.header}
                        </TableHeader>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {tableRows.map(row => {
                      const configData = filtered.find(c => c.id === row.id);
                      return (
                        <TableRow {...getRowProps({ row })} key={row.id}>
                          {row.cells.map(cell => {
                            if (cell.info.header === 'entity_type') {
                              const kind = ENTITY_TAG_KIND[cell.value] || 'gray';
                              return (
                                <TableCell key={cell.id}>
                                  <Tag type={kind} size="sm">{cell.value}</Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'weights') {
                              const isValid = configData?.weights_valid;
                              return (
                                <TableCell key={cell.id}>
                                  <Tag
                                    type={isValid ? 'green' : 'red'}
                                    size="sm"
                                  >
                                    {Number(cell.value).toFixed(3)} {isValid ? '' : '(INVALID)'}
                                  </Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'status') {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag type={cell.value ? 'green' : 'gray'} size="sm">
                                    {cell.value ? 'Active' : 'Inactive'}
                                  </Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'actions') {
                              return (
                                <TableCell key={cell.id}>
                                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    <Button
                                      kind="ghost"
                                      size="sm"
                                      renderIcon={Edit}
                                      iconDescription="Edit"
                                      hasIconOnly
                                      onClick={() => navigate(`/admin/readiness-scores/${row.id}`)}
                                    />
                                    <Button
                                      kind="ghost"
                                      size="sm"
                                      renderIcon={Analytics}
                                      iconDescription="View Scores"
                                      hasIconOnly
                                      onClick={() => navigate(`/scores/${configData?.score_key}`)}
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
              </TableContainer>
            )}
          </DataTable>
        )}

        {!loading && filtered.length === 0 && (
          <div style={{ textAlign: 'center', padding: '3rem', color: '#c6c6c6' }}>
            No readiness configs found. Create one to get started.
          </div>
        )}
      </div>
    </Theme>
  );
}
