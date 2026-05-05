import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  DataTable, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, TableContainer,
  Button, Tag, InlineNotification, InlineLoading, Tile,
  Tabs, TabList, Tab, TabPanels, TabPanel, Modal, TextInput,
  StructuredListWrapper, StructuredListHead, StructuredListRow, StructuredListCell, StructuredListBody,
} from '@carbon/react';
import { Logout, ArrowLeft, Renew, Search, Catalog, Book, Connect, DataBase } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { dataCatalogSDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { CatalogTable, CatalogGlossaryTerm, IntegrationRegistryEntry } from '../sdk/index';

export default function DataCatalogPage() {
  usePageTracking('data-catalog');
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tables, setTables] = useState<CatalogTable[]>([]);
  const [glossary, setGlossary] = useState<CatalogGlossaryTerm[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationRegistryEntry[]>([]);
  const [integrationSummary, setIntegrationSummary] = useState<{ total: number; active: number; configured: number; planned: number } | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<{ tables: unknown[]; columns: unknown[]; glossary: unknown[] } | null>(null);

  const [selectedTable, setSelectedTable] = useState<{ table: CatalogTable; columns: unknown[]; lineage: { upstream: unknown[]; downstream: unknown[] } } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [tabRes, glRes, intRes] = await Promise.all([
        dataCatalogSDK.listTables({ page: 1, pageSize: 200 }).catch(() => ({ data: [] })),
        dataCatalogSDK.getGlossary().catch(() => ({ data: [] })),
        dataCatalogSDK.getIntegrations().catch(() => ({ data: [], summary: { total: 0, active: 0, configured: 0, planned: 0 } })),
      ]);
      setTables((tabRes.data || []) as CatalogTable[]);
      setGlossary((glRes.data || []) as CatalogGlossaryTerm[]);
      setIntegrations((intRes.data || []) as IntegrationRegistryEntry[]);
      setIntegrationSummary(intRes.summary || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleSearch = async () => {
    if (!searchTerm.trim()) return;
    try {
      const res = await dataCatalogSDK.search(searchTerm);
      setSearchResults(res.results);
    } catch { setSearchResults(null); }
  };

  const handleTableClick = async (tableName: string) => {
    try {
      const res = await dataCatalogSDK.getTable(tableName);
      setSelectedTable(res as typeof selectedTable);
    } catch { /* ignore */ }
  };

  return (
    <Theme theme="g100">
      <Header aria-label="Data Catalog">
        <HeaderName prefix="">Data Catalog</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/dashboard')}><ArrowLeft size={20} /></HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}><Logout size={20} /></HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem 2rem', maxWidth: 1400, margin: '0 auto' }}>
        {error && <InlineNotification kind="error" title="Error" subtitle={error} onClose={() => setError(null)} style={{ marginBottom: '1rem' }} />}

        {/* Search bar */}
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem', alignItems: 'flex-end' }}>
          <div style={{ flex: 1 }}>
            <TextInput id="catalog-search" labelText="Search Catalog" value={searchTerm}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
              onKeyDown={(e: React.KeyboardEvent) => e.key === 'Enter' && handleSearch()}
              placeholder="Search tables, columns, glossary terms..." size="sm" />
          </div>
          <Button kind="primary" size="sm" renderIcon={Search} onClick={handleSearch}>Search</Button>
          <Button kind="ghost" size="sm" renderIcon={Renew} onClick={loadData} disabled={loading}>Refresh</Button>
        </div>

        {/* Search Results */}
        {searchResults && (
          <Tile style={{ marginBottom: '1.5rem' }}>
            <h4 style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: 8 }}>Search Results for "{searchTerm}"</h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
              <div>
                <h5 style={{ fontSize: '0.8rem', opacity: 0.7 }}>Tables ({searchResults.tables.length})</h5>
                {searchResults.tables.map((t: unknown, i: number) => {
                  const tbl = t as { table_name: string; description: string | null; category: string };
                  return <div key={i} style={{ fontSize: '0.8rem', padding: '4px 0', cursor: 'pointer', color: '#78a9ff' }} onClick={() => handleTableClick(tbl.table_name)}><code>{tbl.table_name}</code></div>;
                })}
              </div>
              <div>
                <h5 style={{ fontSize: '0.8rem', opacity: 0.7 }}>Columns ({searchResults.columns.length})</h5>
                {searchResults.columns.map((c: unknown, i: number) => {
                  const col = c as { column_name: string; business_meaning: string | null };
                  return <div key={i} style={{ fontSize: '0.8rem', padding: '4px 0' }}><code>{col.column_name}</code> {col.business_meaning && <span style={{ opacity: 0.5 }}>— {col.business_meaning}</span>}</div>;
                })}
              </div>
              <div>
                <h5 style={{ fontSize: '0.8rem', opacity: 0.7 }}>Glossary ({searchResults.glossary.length})</h5>
                {searchResults.glossary.map((g: unknown, i: number) => {
                  const gl = g as { term: string; definition: string };
                  return <div key={i} style={{ fontSize: '0.8rem', padding: '4px 0' }}><strong>{gl.term}</strong>: {gl.definition.substring(0, 80)}...</div>;
                })}
              </div>
            </div>
          </Tile>
        )}

        {loading ? <InlineLoading description="Loading catalog..." /> : (
          <>
            {/* Summary */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
              <Tile><div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Cataloged Tables</div><div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{tables.length}</div></Tile>
              <Tile><div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Glossary Terms</div><div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{glossary.length}</div></Tile>
              {integrationSummary && <>
                <Tile><div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Integrations</div><div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{integrationSummary.total}</div></Tile>
                <Tile><div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Active</div><div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#42be65' }}>{integrationSummary.active}</div></Tile>
                <Tile><div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Planned</div><div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{integrationSummary.planned}</div></Tile>
              </>}
            </div>

            <Tabs>
              <TabList aria-label="Catalog tabs">
                <Tab renderIcon={DataBase}>Tables ({tables.length})</Tab>
                <Tab renderIcon={Book}>Glossary ({glossary.length})</Tab>
                <Tab renderIcon={Connect}>Integrations ({integrations.length})</Tab>
              </TabList>
              <TabPanels>
                {/* Tables */}
                <TabPanel>
                  <DataTable
                    rows={tables.map(t => ({ ...t, id: t.id }))}
                    headers={[
                      { key: 'table_name', header: 'Table' },
                      { key: 'category', header: 'Category' },
                      { key: 'data_domain', header: 'Domain' },
                      { key: 'owner_team', header: 'Owner' },
                      { key: 'is_pii', header: 'PII' },
                      { key: 'rls_enabled', header: 'RLS' },
                      { key: 'tags', header: 'Tags' },
                    ]}
                    isSortable size="sm"
                  >
                    {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                      <TableContainer>
                        <Table {...getTableProps()}>
                          <TableHead><TableRow>{headers.map(h => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}</TableRow></TableHead>
                          <TableBody>
                            {rows.map(row => {
                              const tbl = tables.find(t => t.id === row.id);
                              return (
                                <TableRow {...getRowProps({ row })} key={row.id} style={{ cursor: 'pointer' }} onClick={() => tbl && handleTableClick(tbl.table_name)}>
                                  {row.cells.map(cell => (
                                    <TableCell key={cell.id}>
                                      {cell.info.header === 'table_name' ? <code style={{ color: '#78a9ff' }}>{cell.value}</code> :
                                       cell.info.header === 'category' ? <Tag size="sm" type="teal">{cell.value}</Tag> :
                                       cell.info.header === 'is_pii' ? (cell.value ? <Tag size="sm" type="red">PII</Tag> : '—') :
                                       cell.info.header === 'rls_enabled' ? (cell.value ? <Tag size="sm" type="green">Yes</Tag> : <Tag size="sm" type="warm-gray">No</Tag>) :
                                       cell.info.header === 'tags' ? (Array.isArray(cell.value) ? cell.value.slice(0, 3).map((t: string) => <Tag key={t} size="sm" type="cool-gray" style={{ marginRight: 2 }}>{t}</Tag>) : '—') :
                                       cell.value ?? '—'}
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
                </TabPanel>

                {/* Glossary */}
                <TabPanel>
                  <StructuredListWrapper>
                    <StructuredListHead>
                      <StructuredListRow head>
                        <StructuredListCell head>Term</StructuredListCell>
                        <StructuredListCell head>Domain</StructuredListCell>
                        <StructuredListCell head>Definition</StructuredListCell>
                      </StructuredListRow>
                    </StructuredListHead>
                    <StructuredListBody>
                      {glossary.map(g => (
                        <StructuredListRow key={g.id}>
                          <StructuredListCell><strong>{g.term}</strong>{g.synonyms && g.synonyms.length > 0 && <div style={{ fontSize: '0.7rem', opacity: 0.5 }}>aka: {g.synonyms.join(', ')}</div>}</StructuredListCell>
                          <StructuredListCell><Tag size="sm" type="purple">{g.domain}</Tag></StructuredListCell>
                          <StructuredListCell style={{ fontSize: '0.85rem' }}>{g.definition}</StructuredListCell>
                        </StructuredListRow>
                      ))}
                    </StructuredListBody>
                  </StructuredListWrapper>
                </TabPanel>

                {/* Integrations */}
                <TabPanel>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1rem' }}>
                    {integrations.map(i => (
                      <Tile key={i.id} style={{ borderLeft: `4px solid ${i.status === 'active' ? '#42be65' : i.status === 'configured' ? '#0f62fe' : '#525252'}` }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <h4 style={{ fontSize: '0.9rem', fontWeight: 600 }}>{i.name}</h4>
                          <Tag size="sm" type={i.status === 'active' ? 'green' : i.status === 'configured' ? 'blue' : 'cool-gray'}>{i.status}</Tag>
                        </div>
                        <p style={{ fontSize: '0.75rem', opacity: 0.7, marginBottom: 8 }}>{i.description}</p>
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                          <Tag size="sm" type="teal">{i.integration_type}</Tag>
                          {i.category && <Tag size="sm" type="warm-gray">{i.category}</Tag>}
                          {i.auth_type && <Tag size="sm" type="cool-gray">{i.auth_type}</Tag>}
                          {i.pricing_model && <Tag size="sm" type="purple">{i.pricing_model}</Tag>}
                        </div>
                      </Tile>
                    ))}
                  </div>
                </TabPanel>
              </TabPanels>
            </Tabs>
          </>
        )}

        {/* Table Detail Modal */}
        <Modal open={!!selectedTable} onRequestClose={() => setSelectedTable(null)}
          modalHeading={selectedTable ? `Table: ${selectedTable.table.table_name}` : ''} passiveModal size="lg">
          {selectedTable && (
            <div>
              <p style={{ marginBottom: 16 }}>{selectedTable.table.description}</p>
              {selectedTable.table.business_purpose && <p style={{ fontSize: '0.85rem', opacity: 0.8, marginBottom: 16 }}><strong>Purpose:</strong> {selectedTable.table.business_purpose}</p>}
              <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
                <Tag type="teal">{selectedTable.table.category}</Tag>
                {selectedTable.table.data_domain && <Tag type="purple">{selectedTable.table.data_domain}</Tag>}
                {selectedTable.table.is_pii && <Tag type="red">PII</Tag>}
                {selectedTable.table.rls_enabled && <Tag type="green">RLS</Tag>}
              </div>

              {Array.isArray(selectedTable.columns) && selectedTable.columns.length > 0 && (
                <>
                  <h5 style={{ marginBottom: 8 }}>Columns ({selectedTable.columns.length})</h5>
                  <div style={{ maxHeight: 300, overflow: 'auto', marginBottom: 16 }}>
                    {selectedTable.columns.map((c: unknown) => {
                      const col = c as { column_name: string; data_type: string; description: string | null; is_pii: boolean; is_primary_key: boolean };
                      return (
                        <div key={col.column_name} style={{ padding: '6px 0', borderBottom: '1px solid rgba(255,255,255,0.1)', fontSize: '0.8rem', display: 'flex', gap: 8, alignItems: 'center' }}>
                          <code style={{ minWidth: 180 }}>{col.column_name}</code>
                          <Tag size="sm" type="cool-gray">{col.data_type}</Tag>
                          {col.is_primary_key && <Tag size="sm" type="blue">PK</Tag>}
                          {col.is_pii && <Tag size="sm" type="red">PII</Tag>}
                          <span style={{ opacity: 0.6 }}>{col.description}</span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {selectedTable.lineage && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div>
                    <h5 style={{ marginBottom: 4, fontSize: '0.85rem' }}>Upstream ({selectedTable.lineage.upstream.length})</h5>
                    {selectedTable.lineage.upstream.map((e: unknown, i: number) => {
                      const edge = e as { source_table: string; transformation_type: string };
                      return <div key={i} style={{ fontSize: '0.75rem', padding: 4 }}><code>{edge.source_table}</code> → <Tag size="sm" type="purple">{edge.transformation_type}</Tag></div>;
                    })}
                    {selectedTable.lineage.upstream.length === 0 && <span style={{ opacity: 0.5, fontSize: '0.8rem' }}>No upstream</span>}
                  </div>
                  <div>
                    <h5 style={{ marginBottom: 4, fontSize: '0.85rem' }}>Downstream ({selectedTable.lineage.downstream.length})</h5>
                    {selectedTable.lineage.downstream.map((e: unknown, i: number) => {
                      const edge = e as { destination_table: string; transformation_type: string };
                      return <div key={i} style={{ fontSize: '0.75rem', padding: 4 }}><Tag size="sm" type="purple">{edge.transformation_type}</Tag> → <code>{edge.destination_table}</code></div>;
                    })}
                    {selectedTable.lineage.downstream.length === 0 && <span style={{ opacity: 0.5, fontSize: '0.8rem' }}>No downstream</span>}
                  </div>
                </div>
              )}
            </div>
          )}
        </Modal>
      </div>
    </Theme>
  );
}
