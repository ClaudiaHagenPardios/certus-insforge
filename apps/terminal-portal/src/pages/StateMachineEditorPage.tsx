import { useState, useEffect } from 'react';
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
  FlowData,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { stateMachineSDK } from '../lib/sdk';
import type { StateMachineConfig, StateMachineTransition } from '../sdk/index';

interface ConfigRow extends StateMachineConfig {
  transitionsCount: number;
}

const HEADERS = [
  { key: 'machineKey', header: 'Machine Key' },
  { key: 'name', header: 'Name' },
  { key: 'entityType', header: 'Entity Type' },
  { key: 'statesCount', header: 'States' },
  { key: 'transitionsCount', header: 'Transitions' },
  { key: 'jurisdiction', header: 'Jurisdiction' },
  { key: 'version', header: 'Version' },
  { key: 'isActive', header: 'Active' },
  { key: 'actions', header: '' },
];

const ENTITY_TYPE_COLORS: Record<string, 'blue' | 'green' | 'magenta' | 'red' | 'teal' | 'purple' | 'cyan'> = {
  case: 'blue',
  notice: 'red',
  annex: 'teal',
  apa: 'green',
  signing_event: 'magenta',
  playbook_step: 'purple',
  document_assignment: 'cyan',
  custom: 'teal',
};

const MACHINE_KEYS = ['case', 'notice', 'annex', 'apa', 'signing'];

export default function StateMachineEditorPage() {
  const navigate = useNavigate();
  const { signOut } = useAuth();

  const [configs, setConfigs] = useState<ConfigRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    loadConfigs();
  }, []);

  async function loadConfigs() {
    setLoading(true);
    setError('');
    try {
      const results: ConfigRow[] = [];

      for (const key of MACHINE_KEYS) {
        try {
          const result = await stateMachineSDK.getConfig(key);
          results.push({
            ...result.config,
            transitionsCount: result.transitions.length,
          });
        } catch {
          // Config not found for this key — skip
        }
      }

      setConfigs(results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load state machine configs');
    } finally {
      setLoading(false);
    }
  }

  const rows = configs.map(c => ({
    id: c.id,
    machineKey: c.machineKey,
    name: c.name,
    entityType: c.entityType,
    statesCount: c.states.length,
    transitionsCount: c.transitionsCount,
    jurisdiction: c.jurisdiction,
    version: c.version,
    isActive: c.isActive,
  }));

  return (
    <Theme theme="g100">
      <Header aria-label="Terminal">
        <HeaderName prefix="Certus">State Machines</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/dashboard')}>
            <ArrowLeft size={20} />
          </HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Sign out" onClick={signOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem' }}>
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
          <InlineLoading description="Loading state machine configs..." />
        ) : (
          <DataTable rows={rows} headers={HEADERS}>
            {({ rows: tableRows, headers, getHeaderProps, getRowProps, getTableProps, onInputChange }) => (
              <TableContainer
                title="State Machine Configurations"
                description="JSON-config-driven state machines for all entity types. Add, edit, or review state machines and their transitions."
              >
                <TableToolbar>
                  <TableToolbarContent>
                    <TableToolbarSearch onChange={onInputChange} />
                    <Button
                      kind="primary"
                      renderIcon={Add}
                      onClick={() => navigate('/admin/state-machines/new')}
                    >
                      New State Machine
                    </Button>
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
                    {tableRows.map(row => (
                      <TableRow {...getRowProps({ row })} key={row.id}>
                        {row.cells.map(cell => (
                          <TableCell key={cell.id}>
                            {cell.info.header === 'entityType' ? (
                              <Tag type={ENTITY_TYPE_COLORS[cell.value] || 'gray'}>
                                {cell.value}
                              </Tag>
                            ) : cell.info.header === 'isActive' ? (
                              <Tag type={cell.value ? 'green' : 'gray'}>
                                {cell.value ? 'Active' : 'Inactive'}
                              </Tag>
                            ) : cell.info.header === 'actions' ? (
                              <div style={{ display: 'flex', gap: '0.5rem' }}>
                                <Button
                                  kind="ghost"
                                  size="sm"
                                  renderIcon={Edit}
                                  iconDescription="Edit"
                                  onClick={() => navigate(`/admin/state-machines/${row.id}`)}
                                >
                                  Edit
                                </Button>
                                <Button
                                  kind="ghost"
                                  size="sm"
                                  renderIcon={FlowData}
                                  iconDescription="View Instances"
                                  onClick={() => navigate(`/admin/state-machines/${row.id}/instances`)}
                                >
                                  Instances
                                </Button>
                              </div>
                            ) : (
                              cell.value
                            )}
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
      </div>
    </Theme>
  );
}
