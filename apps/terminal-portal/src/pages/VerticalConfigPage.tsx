import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme,
  Header,
  HeaderName,
  HeaderGlobalBar,
  HeaderGlobalAction,
  Grid,
  Column,
  Tile,
  ClickableTile,
  Tag,
  Button,
  Search,
  Modal,
  TextInput,
  TextArea,
  Toggle,
  Tabs,
  TabList,
  Tab,
  TabPanels,
  TabPanel,
  DataTable,
  Table,
  TableHead,
  TableRow,
  TableHeader,
  TableBody,
  TableCell,
  ToastNotification,
  InlineLoading,
  Breadcrumb,
  BreadcrumbItem,
  Select,
  SelectItem,
  NumberInput,
} from '@carbon/react';
import {
  Logout,
  Add,
  Edit,
  Checkmark,
  Close,
  ArrowRight,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { verticalSDK } from '../lib/sdk';
import type { VerticalConfig, VerticalKPI, ComplianceRule, ModuleBundle, ModuleBundleItem, VerticalDetailResponse } from '../sdk/index';

export default function VerticalConfigPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [loading, setLoading] = useState(true);
  const [verticals, setVerticals] = useState<VerticalConfig[]>([]);
  const [selectedVertical, setSelectedVertical] = useState<string | null>(null);
  const [detail, setDetail] = useState<VerticalDetailResponse | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string; subtitle: string } | null>(null);

  const showToast = useCallback((kind: 'success' | 'error', title: string, subtitle: string) => {
    setToast({ kind, title, subtitle });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const fetchVerticals = useCallback(async () => {
    try {
      setLoading(true);
      const result = await verticalSDK.list();
      setVerticals(result.verticals || []);
    } catch (err) {
      showToast('error', 'Load Failed', String(err));
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchVerticals();
  }, [fetchVerticals]);

  const fetchDetail = useCallback(async (verticalKey: string) => {
    try {
      setDetailLoading(true);
      const result = await verticalSDK.get(verticalKey);
      setDetail(result);
    } catch (err) {
      showToast('error', 'Load Failed', String(err));
    } finally {
      setDetailLoading(false);
    }
  }, [showToast]);

  const handleVerticalClick = useCallback((verticalKey: string) => {
    setSelectedVertical(verticalKey);
    fetchDetail(verticalKey);
  }, [fetchDetail]);

  const handleSaveVertical = useCallback(async () => {
    try {
      setSaving(true);
      await verticalSDK.save({
        vertical_key: editForm.vertical_key as string,
        name: editForm.name as string,
        description: editForm.description as string,
        icon: editForm.icon as string,
        color: editForm.color as string,
        sub_verticals: editForm.sub_verticals as string[],
        typical_company_size: editForm.typical_company_size as string,
        typical_revenue: editForm.typical_revenue as string,
        mobile_required: editForm.mobile_required as boolean,
        offline_required: editForm.offline_required as boolean,
        voice_enabled: editForm.voice_enabled as boolean,
        is_active: editForm.is_active !== false,
      });
      showToast('success', 'Saved', `Vertical "${editForm.name}" saved successfully.`);
      setShowCreateModal(false);
      setShowEditModal(false);
      fetchVerticals();
      if (selectedVertical) fetchDetail(selectedVertical);
    } catch (err) {
      showToast('error', 'Save Failed', String(err));
    } finally {
      setSaving(false);
    }
  }, [editForm, showToast, fetchVerticals, selectedVertical, fetchDetail]);

  const filteredVerticals = verticals.filter((v) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return v.name.toLowerCase().includes(q) || v.vertical_key.toLowerCase().includes(q) || (v.description || '').toLowerCase().includes(q);
  });

  const openCreateModal = useCallback(() => {
    setEditForm({ vertical_key: '', name: '', description: '', icon: '', color: '#0f62fe', typical_company_size: '10-50', typical_revenue: '0.5-5M', is_active: true });
    setShowCreateModal(true);
  }, []);

  const openEditModal = useCallback(() => {
    if (!detail?.vertical) return;
    const v = detail.vertical;
    setEditForm({
      vertical_key: v.vertical_key,
      name: v.name,
      description: v.description || '',
      icon: v.icon || '',
      color: v.color || '#0f62fe',
      sub_verticals: v.sub_verticals || [],
      typical_company_size: v.typical_company_size || '10-50',
      typical_revenue: v.typical_revenue || '0.5-5M',
      mobile_required: v.mobile_required,
      offline_required: v.offline_required,
      voice_enabled: v.voice_enabled,
      is_active: v.is_active,
    });
    setShowEditModal(true);
  }, [detail]);

  return (
    <Theme theme="g100">
      <Header aria-label="Terminal">
        <HeaderName prefix="Certus">Terminal</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Sign out" onClick={async () => { await signOut(); navigate('/'); }}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '3rem 2rem 2rem' }}>
        <Breadcrumb style={{ marginBottom: '1rem' }}>
          <BreadcrumbItem href="#/dashboard" onClick={(e: React.MouseEvent) => { e.preventDefault(); navigate('/dashboard'); }}>Dashboard</BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Industry Verticals</BreadcrumbItem>
        </Breadcrumb>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 600, color: '#f4f4f4', margin: 0 }}>Industry Verticals</h1>
            <p style={{ color: '#c6c6c6', marginTop: '.25rem' }}>{verticals.length} verticals configured</p>
          </div>
          <Button renderIcon={Add} onClick={openCreateModal}>Create Vertical</Button>
        </div>

        <Search
          labelText="Search verticals"
          placeholder="Search by name, key, or description..."
          value={searchQuery}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.target.value)}
          style={{ marginBottom: '1.5rem', maxWidth: '400px' }}
        />

        {loading ? (
          <InlineLoading description="Loading verticals..." />
        ) : (
          <Grid condensed>
            {/* Vertical Cards */}
            <Column lg={selectedVertical ? 8 : 16} md={8} sm={4}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
                {filteredVerticals.map((v) => (
                  <ClickableTile
                    key={v.vertical_key}
                    onClick={() => handleVerticalClick(v.vertical_key)}
                    style={{
                      borderLeft: `4px solid ${v.color}`,
                      background: selectedVertical === v.vertical_key ? '#393939' : '#262626',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '.5rem', marginBottom: '.25rem' }}>
                          <span style={{ fontSize: '1.25rem', color: v.color }}>{v.icon || 'App'}</span>
                          <h3 style={{ fontSize: '1rem', fontWeight: 600, color: '#f4f4f4', margin: 0 }}>{v.name}</h3>
                        </div>
                        <p style={{ fontSize: '.75rem', color: '#a8a8a8', margin: '.25rem 0' }}>{v.description || 'No description'}</p>
                      </div>
                      {v.is_active ? (
                        <Tag type="green" size="sm">Active</Tag>
                      ) : (
                        <Tag type="gray" size="sm">Inactive</Tag>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: '1rem', marginTop: '.5rem', fontSize: '.75rem', color: '#c6c6c6' }}>
                      <span>{v.module_count || 0} modules</span>
                      <span>{v.typical_company_size} employees</span>
                    </div>
                  </ClickableTile>
                ))}
              </div>
            </Column>

            {/* Detail Panel */}
            {selectedVertical && (
              <Column lg={8} md={8} sm={4}>
                {detailLoading ? (
                  <Tile style={{ background: '#262626' }}>
                    <InlineLoading description="Loading detail..." />
                  </Tile>
                ) : detail ? (
                  <Tile style={{ background: '#262626', padding: '1.5rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                      <h2 style={{ fontSize: '1.25rem', fontWeight: 600, color: '#f4f4f4', margin: 0 }}>{detail.vertical.name}</h2>
                      <div style={{ display: 'flex', gap: '.5rem' }}>
                        <Button kind="ghost" size="sm" renderIcon={Edit} onClick={openEditModal}>Edit</Button>
                        <Button kind="ghost" size="sm" renderIcon={Close} onClick={() => { setSelectedVertical(null); setDetail(null); }}>Close</Button>
                      </div>
                    </div>

                    <Tabs>
                      <TabList aria-label="Vertical detail tabs">
                        <Tab>General</Tab>
                        <Tab>Terminology ({Object.keys(detail.terminology || {}).length})</Tab>
                        <Tab>KPIs ({(detail.kpis || []).length})</Tab>
                        <Tab>Compliance ({(detail.compliance || []).length})</Tab>
                        <Tab>Bundle</Tab>
                      </TabList>
                      <TabPanels>
                        {/* GENERAL TAB */}
                        <TabPanel>
                          <div style={{ display: 'grid', gap: '.75rem', marginTop: '1rem' }}>
                            <div><span style={{ color: '#a8a8a8', fontSize: '.75rem' }}>Key:</span> <span style={{ color: '#f4f4f4' }}>{detail.vertical.vertical_key}</span></div>
                            <div><span style={{ color: '#a8a8a8', fontSize: '.75rem' }}>Description:</span> <span style={{ color: '#f4f4f4' }}>{detail.vertical.description || '-'}</span></div>
                            <div><span style={{ color: '#a8a8a8', fontSize: '.75rem' }}>Icon:</span> <span style={{ color: '#f4f4f4' }}>{detail.vertical.icon || '-'}</span></div>
                            <div><span style={{ color: '#a8a8a8', fontSize: '.75rem' }}>Colour:</span> <span style={{ color: detail.vertical.color, fontWeight: 600 }}>{detail.vertical.color}</span></div>
                            <div><span style={{ color: '#a8a8a8', fontSize: '.75rem' }}>Company Size:</span> <span style={{ color: '#f4f4f4' }}>{detail.vertical.typical_company_size}</span></div>
                            <div><span style={{ color: '#a8a8a8', fontSize: '.75rem' }}>Revenue:</span> <span style={{ color: '#f4f4f4' }}>{detail.vertical.typical_revenue}</span></div>
                            <div style={{ display: 'flex', gap: '1rem' }}>
                              <Tag type={detail.vertical.mobile_required ? 'green' : 'gray'} size="sm">Mobile</Tag>
                              <Tag type={detail.vertical.offline_required ? 'green' : 'gray'} size="sm">Offline</Tag>
                              <Tag type={detail.vertical.voice_enabled ? 'green' : 'gray'} size="sm">Voice</Tag>
                            </div>
                            <div><span style={{ color: '#a8a8a8', fontSize: '.75rem' }}>Sub-verticals:</span>
                              <div style={{ display: 'flex', gap: '.25rem', flexWrap: 'wrap', marginTop: '.25rem' }}>
                                {(detail.vertical.sub_verticals || []).map((sv: string) => (
                                  <Tag key={sv} size="sm" type="cool-gray">{sv}</Tag>
                                ))}
                              </div>
                            </div>
                          </div>
                        </TabPanel>

                        {/* TERMINOLOGY TAB */}
                        <TabPanel>
                          <div style={{ marginTop: '1rem' }}>
                            {Object.entries(detail.terminology || {}).length === 0 ? (
                              <p style={{ color: '#a8a8a8' }}>No terminology configured for this vertical.</p>
                            ) : (
                              <DataTable
                                rows={Object.entries(detail.terminology || {}).map(([key, entry]) => ({
                                  id: key,
                                  term_key: key,
                                  value: (entry as { value: string }).value,
                                  locale: (entry as { locale: string }).locale,
                                  context: (entry as { context: string | null }).context || '-',
                                }))}
                                headers={[
                                  { key: 'term_key', header: 'Term Key' },
                                  { key: 'value', header: 'Value' },
                                  { key: 'locale', header: 'Locale' },
                                  { key: 'context', header: 'Context' },
                                ]}
                              >
                                {({ rows, headers, getHeaderProps, getRowProps, getTableProps }) => (
                                  <Table {...getTableProps()} size="sm">
                                    <TableHead>
                                      <TableRow>
                                        {headers.map((header) => (
                                          <TableHeader {...getHeaderProps({ header })} key={header.key}>{header.header}</TableHeader>
                                        ))}
                                      </TableRow>
                                    </TableHead>
                                    <TableBody>
                                      {rows.map((row) => (
                                        <TableRow {...getRowProps({ row })} key={row.id}>
                                          {row.cells.map((cell) => (
                                            <TableCell key={cell.id}>{cell.value}</TableCell>
                                          ))}
                                        </TableRow>
                                      ))}
                                    </TableBody>
                                  </Table>
                                )}
                              </DataTable>
                            )}
                          </div>
                        </TabPanel>

                        {/* KPIs TAB */}
                        <TabPanel>
                          <div style={{ marginTop: '1rem' }}>
                            {(detail.kpis || []).length === 0 ? (
                              <p style={{ color: '#a8a8a8' }}>No KPIs configured for this vertical.</p>
                            ) : (
                              <DataTable
                                rows={(detail.kpis || []).map((kpi: VerticalKPI) => ({
                                  id: kpi.id,
                                  name: kpi.name,
                                  kpi_key: kpi.kpi_key,
                                  unit: kpi.unit,
                                  target: kpi.target_value != null ? String(kpi.target_value) : '-',
                                  warning: kpi.warning_threshold != null ? String(kpi.warning_threshold) : '-',
                                  direction: kpi.higher_is_better ? 'Higher is better' : 'Lower is better',
                                }))}
                                headers={[
                                  { key: 'name', header: 'Name' },
                                  { key: 'kpi_key', header: 'Key' },
                                  { key: 'unit', header: 'Unit' },
                                  { key: 'target', header: 'Target' },
                                  { key: 'warning', header: 'Warning' },
                                  { key: 'direction', header: 'Direction' },
                                ]}
                              >
                                {({ rows, headers, getHeaderProps, getRowProps, getTableProps }) => (
                                  <Table {...getTableProps()} size="sm">
                                    <TableHead>
                                      <TableRow>
                                        {headers.map((header) => (
                                          <TableHeader {...getHeaderProps({ header })} key={header.key}>{header.header}</TableHeader>
                                        ))}
                                      </TableRow>
                                    </TableHead>
                                    <TableBody>
                                      {rows.map((row) => (
                                        <TableRow {...getRowProps({ row })} key={row.id}>
                                          {row.cells.map((cell) => (
                                            <TableCell key={cell.id}>{cell.value}</TableCell>
                                          ))}
                                        </TableRow>
                                      ))}
                                    </TableBody>
                                  </Table>
                                )}
                              </DataTable>
                            )}
                          </div>
                        </TabPanel>

                        {/* COMPLIANCE TAB */}
                        <TabPanel>
                          <div style={{ marginTop: '1rem' }}>
                            {(detail.compliance || []).length === 0 ? (
                              <p style={{ color: '#a8a8a8' }}>No compliance rules configured for this vertical.</p>
                            ) : (
                              <DataTable
                                rows={(detail.compliance || []).map((rule: ComplianceRule) => ({
                                  id: rule.id,
                                  name: rule.name,
                                  jurisdiction: rule.jurisdiction,
                                  authority: rule.authority || '-',
                                  mandatory: rule.is_mandatory ? 'Yes' : 'No',
                                  description: rule.description || '-',
                                }))}
                                headers={[
                                  { key: 'name', header: 'Rule' },
                                  { key: 'jurisdiction', header: 'Jurisdiction' },
                                  { key: 'authority', header: 'Authority' },
                                  { key: 'mandatory', header: 'Mandatory' },
                                  { key: 'description', header: 'Description' },
                                ]}
                              >
                                {({ rows, headers, getHeaderProps, getRowProps, getTableProps }) => (
                                  <Table {...getTableProps()} size="sm">
                                    <TableHead>
                                      <TableRow>
                                        {headers.map((header) => (
                                          <TableHeader {...getHeaderProps({ header })} key={header.key}>{header.header}</TableHeader>
                                        ))}
                                      </TableRow>
                                    </TableHead>
                                    <TableBody>
                                      {rows.map((row) => (
                                        <TableRow {...getRowProps({ row })} key={row.id}>
                                          {row.cells.map((cell) => (
                                            <TableCell key={cell.id}>{cell.value}</TableCell>
                                          ))}
                                        </TableRow>
                                      ))}
                                    </TableBody>
                                  </Table>
                                )}
                              </DataTable>
                            )}
                          </div>
                        </TabPanel>

                        {/* BUNDLE TAB */}
                        <TabPanel>
                          <div style={{ marginTop: '1rem' }}>
                            {!detail.bundle ? (
                              <p style={{ color: '#a8a8a8' }}>No bundle configured for this vertical.</p>
                            ) : (
                              <div>
                                <h4 style={{ color: '#f4f4f4', marginBottom: '.5rem' }}>{detail.bundle.name}</h4>
                                <p style={{ color: '#a8a8a8', fontSize: '.875rem', marginBottom: '1rem' }}>{detail.bundle.description}</p>
                                <div style={{ display: 'flex', gap: '.5rem', marginBottom: '1rem' }}>
                                  <Tag type="blue" size="sm">{detail.bundle.price_type}</Tag>
                                  {detail.bundle.featured && <Tag type="purple" size="sm">Featured</Tag>}
                                </div>
                                <h5 style={{ color: '#c6c6c6', marginBottom: '.5rem' }}>Modules in Bundle ({(detail.bundle.items || []).length})</h5>
                                {(detail.bundle.items || []).map((item: ModuleBundleItem) => (
                                  <div key={item.module_key} style={{ display: 'flex', justifyContent: 'space-between', padding: '.5rem 0', borderBottom: '1px solid #393939' }}>
                                    <span style={{ color: '#f4f4f4' }}>{item.module_key}</span>
                                    <Tag type={item.is_required ? 'blue' : 'cool-gray'} size="sm">{item.is_required ? 'Required' : 'Optional'}</Tag>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </TabPanel>
                      </TabPanels>
                    </Tabs>
                  </Tile>
                ) : null}
              </Column>
            )}
          </Grid>
        )}

        {/* Create/Edit Modal */}
        <Modal
          open={showCreateModal || showEditModal}
          modalHeading={showCreateModal ? 'Create Vertical' : 'Edit Vertical'}
          primaryButtonText={saving ? 'Saving...' : 'Save'}
          secondaryButtonText="Cancel"
          onRequestClose={() => { setShowCreateModal(false); setShowEditModal(false); }}
          onRequestSubmit={handleSaveVertical}
          primaryButtonDisabled={saving || !editForm.vertical_key || !editForm.name}
        >
          <div style={{ display: 'grid', gap: '1rem', padding: '1rem 0' }}>
            <TextInput
              id="vertical_key"
              labelText="Vertical Key"
              value={(editForm.vertical_key as string) || ''}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, vertical_key: e.target.value })}
              disabled={showEditModal}
              placeholder="e.g., marketing, legal, saas"
            />
            <TextInput
              id="name"
              labelText="Name"
              value={(editForm.name as string) || ''}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, name: e.target.value })}
              placeholder="e.g., Marketing Agency"
            />
            <TextArea
              id="description"
              labelText="Description"
              value={(editForm.description as string) || ''}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setEditForm({ ...editForm, description: e.target.value })}
            />
            <TextInput
              id="icon"
              labelText="Icon (Carbon icon name)"
              value={(editForm.icon as string) || ''}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, icon: e.target.value })}
              placeholder="e.g., Campaign, Store, Hospital"
            />
            <TextInput
              id="color"
              labelText="Colour (hex)"
              value={(editForm.color as string) || '#0f62fe'}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, color: e.target.value })}
              placeholder="#0f62fe"
            />
            <TextInput
              id="typical_company_size"
              labelText="Typical Company Size"
              value={(editForm.typical_company_size as string) || ''}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, typical_company_size: e.target.value })}
              placeholder="e.g., 5-50"
            />
            <TextInput
              id="typical_revenue"
              labelText="Typical Revenue"
              value={(editForm.typical_revenue as string) || ''}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEditForm({ ...editForm, typical_revenue: e.target.value })}
              placeholder="e.g., 0.5-10M"
            />
            <Toggle
              id="is_active"
              labelText="Active"
              labelA="Inactive"
              labelB="Active"
              toggled={editForm.is_active !== false}
              onToggle={(checked: boolean) => setEditForm({ ...editForm, is_active: checked })}
            />
          </div>
        </Modal>

        {/* Toast */}
        {toast && (
          <div style={{ position: 'fixed', bottom: '1rem', right: '1rem', zIndex: 9999 }}>
            <ToastNotification
              kind={toast.kind}
              title={toast.title}
              subtitle={toast.subtitle}
              timeout={5000}
              onCloseButtonClick={() => setToast(null)}
            />
          </div>
        )}
      </div>
    </Theme>
  );
}
