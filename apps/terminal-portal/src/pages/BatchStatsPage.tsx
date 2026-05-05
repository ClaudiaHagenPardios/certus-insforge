import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Breadcrumb,
  BreadcrumbItem,
  DataTable,
  Table,
  TableHead,
  TableRow,
  TableHeader,
  TableBody,
  TableCell,
  TableToolbar,
  TableToolbarContent,
  TableContainer,
  Button,
  Tag,
  Tile,
  Grid,
  Column,
  InlineLoading,
  InlineNotification,
  Modal,
  TextInput,
  TextArea,
  NumberInput,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Renew,
  Settings,
  BatchJob,
  Time,
  Activity,
  ErrorFilled,
  Checkmark,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { batchSDK } from '../lib/sdk';
import type { BatchStats, BatchConfigItem } from '../sdk/index';

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function BatchStatsPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const [stats, setStats] = useState<BatchStats | null>(null);
  const [configs, setConfigs] = useState<BatchConfigItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Config edit modal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editKey, setEditKey] = useState('');
  const [editValue, setEditValue] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsResult, configResult] = await Promise.all([
        batchSDK.getBatchStats(),
        batchSDK.getBatchConfig(),
      ]);
      setStats(statsResult);
      setConfigs(configResult.configs || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleEditConfig = (config: BatchConfigItem) => {
    setEditKey(config.config_key);
    setEditValue(typeof config.config_value === 'string' ? config.config_value : JSON.stringify(config.config_value));
    setEditDescription(config.description || '');
    setEditModalOpen(true);
  };

  const handleSaveConfig = async () => {
    setSaving(true);
    try {
      await batchSDK.saveBatchConfig(editKey, editValue, editDescription || undefined);
      setEditModalOpen(false);
      await fetchData();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const configHeaders = [
    { key: 'config_key', header: 'Config Key' },
    { key: 'config_value', header: 'Value' },
    { key: 'tenant_id', header: 'Tenant' },
    { key: 'description', header: 'Description' },
    { key: 'actions', header: 'Actions' },
  ];

  const configRows = configs.map(c => ({
    id: c.id,
    config_key: c.config_key,
    config_value: typeof c.config_value === 'string' ? c.config_value : JSON.stringify(c.config_value),
    tenant_id: c.tenant_id,
    description: c.description || '-',
    actions: c,
  }));

  return (
    <Theme theme="g100">
      <Header aria-label="Batch API">
        <HeaderName prefix="LAO">Batch API</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Refresh" onClick={fetchData}>
            <Renew size={20} />
          </HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem' }}>
        <Breadcrumb noTrailingSlash>
          <BreadcrumbItem onClick={() => navigate('/')}>Dashboard</BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Batch API</BreadcrumbItem>
        </Breadcrumb>

        <h1 style={{ margin: '1rem 0 2rem', fontSize: '1.75rem', fontWeight: 600 }}>
          Batch API Management
        </h1>

        {error && (
          <InlineNotification
            kind="error"
            title="Error"
            subtitle={error}
            onCloseButtonClick={() => setError(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {loading ? (
          <InlineLoading description="Loading batch statistics..." />
        ) : (
          <Tabs>
            <TabList aria-label="Batch API tabs">
              <Tab>Statistics (24h)</Tab>
              <Tab>Configuration</Tab>
            </TabList>
            <TabPanels>
              {/* ---- Stats Tab ---- */}
              <TabPanel>
                <Grid narrow style={{ marginTop: '1rem' }}>
                  <Column lg={4} md={4} sm={4}>
                    <Tile style={{ marginBottom: '1rem' }}>
                      <p style={{ fontSize: '0.75rem', color: '#c6c6c6', marginBottom: '0.25rem' }}>
                        Total Batches (24h)
                      </p>
                      <p style={{ fontSize: '2rem', fontWeight: 600 }}>
                        {stats?.totalBatches24h ?? 0}
                      </p>
                    </Tile>
                  </Column>
                  <Column lg={4} md={4} sm={4}>
                    <Tile style={{ marginBottom: '1rem' }}>
                      <p style={{ fontSize: '0.75rem', color: '#c6c6c6', marginBottom: '0.25rem' }}>
                        Avg Batch Size
                      </p>
                      <p style={{ fontSize: '2rem', fontWeight: 600 }}>
                        {stats?.avgBatchSize ?? 0}
                      </p>
                    </Tile>
                  </Column>
                  <Column lg={4} md={4} sm={4}>
                    <Tile style={{ marginBottom: '1rem' }}>
                      <p style={{ fontSize: '0.75rem', color: '#c6c6c6', marginBottom: '0.25rem' }}>
                        Avg Duration
                      </p>
                      <p style={{ fontSize: '2rem', fontWeight: 600 }}>
                        {stats?.avgDurationMs ?? 0}ms
                      </p>
                    </Tile>
                  </Column>
                  <Column lg={4} md={4} sm={4}>
                    <Tile style={{ marginBottom: '1rem' }}>
                      <p style={{ fontSize: '0.75rem', color: '#c6c6c6', marginBottom: '0.25rem' }}>
                        Error Rate
                      </p>
                      <p style={{ fontSize: '2rem', fontWeight: 600, color: (stats?.errorRate ?? 0) > 5 ? '#da1e28' : '#198038' }}>
                        {stats?.errorRate ?? 0}%
                      </p>
                    </Tile>
                  </Column>
                </Grid>

                <Grid narrow style={{ marginTop: '1rem' }}>
                  <Column lg={8} md={8} sm={4}>
                    <Tile style={{ marginBottom: '1rem' }}>
                      <h4 style={{ marginBottom: '0.5rem' }}>Top Users by Batch Count</h4>
                      {(stats?.topUsers ?? []).length === 0 ? (
                        <p style={{ color: '#c6c6c6' }}>No batch activity in last 24 hours</p>
                      ) : (
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                          <thead>
                            <tr>
                              <th style={{ textAlign: 'left', padding: '0.5rem', borderBottom: '1px solid #393939' }}>User ID</th>
                              <th style={{ textAlign: 'right', padding: '0.5rem', borderBottom: '1px solid #393939' }}>Batches</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(stats?.topUsers ?? []).map(u => (
                              <tr key={u.userId}>
                                <td style={{ padding: '0.5rem', borderBottom: '1px solid #262626' }}>{u.userId}</td>
                                <td style={{ padding: '0.5rem', borderBottom: '1px solid #262626', textAlign: 'right' }}>{u.count}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </Tile>
                  </Column>
                  <Column lg={8} md={8} sm={4}>
                    <Tile style={{ marginBottom: '1rem' }}>
                      <h4 style={{ marginBottom: '0.5rem' }}>Summary</h4>
                      <p style={{ marginBottom: '0.25rem' }}>Total Requests: <strong>{stats?.totalRequests24h ?? 0}</strong></p>
                      <p style={{ marginBottom: '0.25rem' }}>Successful: <strong style={{ color: '#198038' }}>{stats?.totalSuccess24h ?? 0}</strong></p>
                      <p style={{ marginBottom: '0.25rem' }}>Failed: <strong style={{ color: '#da1e28' }}>{stats?.totalErrors24h ?? 0}</strong></p>
                    </Tile>
                  </Column>
                </Grid>
              </TabPanel>

              {/* ---- Config Tab ---- */}
              <TabPanel>
                <DataTable rows={configRows} headers={configHeaders}>
                  {({ rows, headers, getHeaderProps, getRowProps, getTableProps, getTableContainerProps }) => (
                    <TableContainer
                      title="Batch Configuration"
                      description="All batch API configuration values. Tenant-specific overrides take priority over defaults."
                      {...getTableContainerProps()}
                    >
                      <TableToolbar>
                        <TableToolbarContent>
                          <Button size="sm" kind="ghost" renderIcon={Renew} onClick={fetchData}>
                            Refresh
                          </Button>
                        </TableToolbarContent>
                      </TableToolbar>
                      <Table {...getTableProps()}>
                        <TableHead>
                          <TableRow>
                            {headers.map(header => (
                              <TableHeader key={header.key} {...getHeaderProps({ header })}>
                                {header.header}
                              </TableHeader>
                            ))}
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {rows.map(row => (
                            <TableRow key={row.id} {...getRowProps({ row })}>
                              {row.cells.map(cell => (
                                <TableCell key={cell.id}>
                                  {cell.info.header === 'actions' ? (
                                    <Button
                                      size="sm"
                                      kind="ghost"
                                      renderIcon={Settings}
                                      onClick={() => handleEditConfig(cell.value as BatchConfigItem)}
                                    >
                                      Edit
                                    </Button>
                                  ) : cell.info.header === 'config_key' ? (
                                    <Tag type="blue">{String(cell.value)}</Tag>
                                  ) : (
                                    String(cell.value)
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
              </TabPanel>
            </TabPanels>
          </Tabs>
        )}

        {/* Edit Config Modal */}
        <Modal
          open={editModalOpen}
          onRequestClose={() => setEditModalOpen(false)}
          onRequestSubmit={handleSaveConfig}
          modalHeading={`Edit: ${editKey}`}
          primaryButtonText={saving ? 'Saving...' : 'Save'}
          secondaryButtonText="Cancel"
          primaryButtonDisabled={saving}
        >
          <div style={{ marginBottom: '1rem' }}>
            <TextInput
              id="config-key"
              labelText="Config Key"
              value={editKey}
              disabled
            />
          </div>
          <div style={{ marginBottom: '1rem' }}>
            {editKey === 'blocked_functions' ? (
              <TextArea
                id="config-value"
                labelText="Value (JSON array)"
                value={editValue}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditValue(e.target.value)}
                rows={4}
              />
            ) : (
              <TextInput
                id="config-value"
                labelText="Value"
                value={editValue}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditValue(e.target.value)}
              />
            )}
          </div>
          <div>
            <TextInput
              id="config-description"
              labelText="Description"
              value={editDescription}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditDescription(e.target.value)}
            />
          </div>
        </Modal>
      </div>
    </Theme>
  );
}
