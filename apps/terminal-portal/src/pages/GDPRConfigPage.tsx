import { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  Breadcrumb, BreadcrumbItem,
  DataTable, Table, TableHead, TableRow, TableHeader, TableBody, TableCell,
  TableContainer, TableToolbar, TableToolbarContent,
  Button, Tag, Tile, Tabs, TabList, Tab, TabPanels, TabPanel,
  InlineLoading, InlineNotification,
  Modal, TextInput, TextArea, Toggle,
} from '@carbon/react';
import { Logout, Renew, Edit, Add } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { gdprSDK } from '../lib/sdk';
import type { GDPRConfigItem } from '../sdk/index';

const CONFIG_HEADERS = [
  { key: 'config_key', header: 'Config Key' },
  { key: 'config_value', header: 'Value' },
  { key: 'description', header: 'Description' },
  { key: 'tenant_id', header: 'Source' },
  { key: 'is_active', header: 'Active' },
  { key: 'actions', header: '' },
];

export default function GDPRConfigPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [configs, setConfigs] = useState<GDPRConfigItem[]>([]);
  const [jurisdictions, setJurisdictions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [editId, setEditId] = useState<string | undefined>();
  const [editKey, setEditKey] = useState('');
  const [editJurisdiction, setEditJurisdiction] = useState('UK');
  const [editValue, setEditValue] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editActive, setEditActive] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await gdprSDK.getConfig();
      setConfigs(res.configs);
      setJurisdictions(res.jurisdictions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load config');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (!user) return null;
  const handleSignOut = async () => { await signOut(); navigate('/'); };

  const openEdit = (item?: GDPRConfigItem, jur?: string) => {
    if (item) {
      setEditId(item.id);
      setEditKey(item.config_key);
      setEditJurisdiction(item.jurisdiction);
      setEditValue(typeof item.config_value === 'string' ? item.config_value : JSON.stringify(item.config_value));
      setEditDescription(item.description || '');
      setEditActive(item.is_active);
    } else {
      setEditId(undefined);
      setEditKey('');
      setEditJurisdiction(jur || 'UK');
      setEditValue('');
      setEditDescription('');
      setEditActive(true);
    }
    setEditOpen(true);
  };

  const handleSave = async () => {
    if (!editKey || !editValue) return;
    setEditLoading(true);
    try {
      let parsedValue: unknown = editValue;
      try { parsedValue = JSON.parse(editValue); } catch { /* use as string */ }
      await gdprSDK.saveConfig({
        id: editId,
        configKey: editKey,
        jurisdiction: editJurisdiction,
        configValue: parsedValue,
        description: editDescription || undefined,
        isActive: editActive,
      });
      setEditOpen(false);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save config');
    } finally {
      setEditLoading(false);
    }
  };

  const formatValue = (val: unknown): string => {
    if (typeof val === 'string') return val;
    return JSON.stringify(val);
  };

  const allJurisdictions = jurisdictions.length > 0 ? jurisdictions : ['UK'];

  return (
    <Theme theme="white">
      <Header aria-label="Certus Terminal">
        <HeaderName href="/dashboard" prefix="Certus">Terminal</HeaderName>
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

      <div className="shell-content" style={{ paddingTop: '4rem' }}>
        <Breadcrumb noTrailingSlash style={{ marginBottom: '1rem' }}>
          <BreadcrumbItem><Link to="/dashboard">Dashboard</Link></BreadcrumbItem>
          <BreadcrumbItem><Link to="/admin/gdpr">GDPR Compliance</Link></BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Configuration</BreadcrumbItem>
        </Breadcrumb>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h2 style={{ margin: 0 }}>GDPR Configuration</h2>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button kind="ghost" size="sm" renderIcon={Renew} onClick={load} disabled={loading}>Refresh</Button>
            <Button kind="primary" size="sm" renderIcon={Add} onClick={() => openEdit()}>Add Config</Button>
          </div>
        </div>

        {error && (
          <InlineNotification kind="error" title="Error" subtitle={error} lowContrast
            onCloseButtonClick={() => setError(null)} style={{ marginBottom: '1rem' }} />
        )}

        {loading ? (
          <InlineLoading description="Loading config..." />
        ) : (
          <Tabs>
            <TabList aria-label="Jurisdictions">
              {allJurisdictions.map(jur => (
                <Tab key={jur}>{jur}</Tab>
              ))}
            </TabList>
            <TabPanels>
              {allJurisdictions.map(jur => {
                const jurConfigs = configs.filter(c => c.jurisdiction === jur);
                const rows = jurConfigs.map(c => ({ ...c, id: c.id }));
                return (
                  <TabPanel key={jur}>
                    <DataTable rows={rows} headers={CONFIG_HEADERS}>
                      {({ rows: tableRows, headers, getHeaderProps, getRowProps, getTableProps }) => (
                        <TableContainer>
                          <Table {...getTableProps()} size="lg">
                            <TableHead>
                              <TableRow>
                                {headers.map(header => (
                                  <TableHeader key={header.key} {...getHeaderProps({ header })}>{header.header}</TableHeader>
                                ))}
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {tableRows.map(row => {
                                const item = jurConfigs.find(c => c.id === row.id);
                                return (
                                  <TableRow key={row.id} {...getRowProps({ row })}>
                                    {row.cells.map(cell => {
                                      if (cell.info.header === 'config_value') {
                                        return (
                                          <TableCell key={cell.id}>
                                            <code style={{ fontSize: '0.8rem' }}>{formatValue(cell.value)}</code>
                                          </TableCell>
                                        );
                                      }
                                      if (cell.info.header === 'tenant_id') {
                                        return (
                                          <TableCell key={cell.id}>
                                            <Tag size="sm" type={cell.value === 'tnt_default' ? 'gray' : 'blue'}>
                                              {cell.value === 'tnt_default' ? 'Default' : 'Tenant'}
                                            </Tag>
                                          </TableCell>
                                        );
                                      }
                                      if (cell.info.header === 'is_active') {
                                        return (
                                          <TableCell key={cell.id}>
                                            <Tag size="sm" type={cell.value ? 'green' : 'warm-gray'}>
                                              {cell.value ? 'Active' : 'Disabled'}
                                            </Tag>
                                          </TableCell>
                                        );
                                      }
                                      if (cell.info.header === 'actions') {
                                        return (
                                          <TableCell key={cell.id}>
                                            <Button kind="ghost" size="sm" renderIcon={Edit} hasIconOnly iconDescription="Edit"
                                              onClick={() => item && openEdit(item)} />
                                          </TableCell>
                                        );
                                      }
                                      return <TableCell key={cell.id}>{cell.value || '-'}</TableCell>;
                                    })}
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </TableContainer>
                      )}
                    </DataTable>
                    <Button kind="ghost" size="sm" renderIcon={Add} onClick={() => openEdit(undefined, jur)}
                      style={{ marginTop: '0.5rem' }}>
                      Add config for {jur}
                    </Button>
                  </TabPanel>
                );
              })}
            </TabPanels>
          </Tabs>
        )}

        <Modal
          open={editOpen}
          onRequestClose={() => setEditOpen(false)}
          onRequestSubmit={handleSave}
          primaryButtonText={editLoading ? 'Saving...' : 'Save'}
          secondaryButtonText="Cancel"
          primaryButtonDisabled={editLoading || !editKey || !editValue}
          modalHeading={editId ? 'Edit GDPR Config' : 'Add GDPR Config'}
          size="sm"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', paddingTop: '0.5rem' }}>
            <TextInput id="edit-key" labelText="Config Key" required value={editKey}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditKey(e.target.value)} />
            <TextInput id="edit-jurisdiction" labelText="Jurisdiction" required value={editJurisdiction}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditJurisdiction(e.target.value)} />
            <TextArea id="edit-value" labelText="Value (JSON or string)" required value={editValue}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditValue(e.target.value)} rows={3} />
            <TextInput id="edit-description" labelText="Description" value={editDescription}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditDescription(e.target.value)} />
            <Toggle id="edit-active" labelText="Active" toggled={editActive}
              onToggle={(checked: boolean) => setEditActive(checked)} />
          </div>
        </Modal>
      </div>
    </Theme>
  );
}
