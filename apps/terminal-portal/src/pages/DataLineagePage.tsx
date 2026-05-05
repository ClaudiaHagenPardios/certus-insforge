import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  DataTable, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, TableContainer,
  Button, Tag, InlineNotification, InlineLoading, Tile,
  Tabs, TabList, Tab, TabPanels, TabPanel,
  StructuredListWrapper, StructuredListHead, StructuredListRow, StructuredListCell, StructuredListBody,
  TextInput,
} from '@carbon/react';
import { Logout, ArrowLeft, Renew, DataBase, Flow, Security, ChartBar, Search } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { dataLineageSDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { DataSource, LineageDefinition, IsolationPolicy, QualityScore } from '../sdk/index';

export default function DataLineagePage() {
  usePageTracking('data-lineage');
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sources, setSources] = useState<DataSource[]>([]);
  const [lineage, setLineage] = useState<LineageDefinition[]>([]);
  const [policies, setPolicies] = useState<IsolationPolicy[]>([]);
  const [qualityReport, setQualityReport] = useState<QualityScore[]>([]);
  const [qualitySummary, setQualitySummary] = useState<{ total_tables: number; stale_tables: number; avg_quality_score: number } | null>(null);

  const [searchTable, setSearchTable] = useState('');
  const [tableLineage, setTableLineage] = useState<{ upstream: LineageDefinition[]; downstream: LineageDefinition[] } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [srcRes, linRes, polRes, qualRes] = await Promise.all([
        dataLineageSDK.getSources().catch(() => ({ data: [] })),
        dataLineageSDK.getLineageGraph().catch(() => ({ data: [] })),
        dataLineageSDK.getIsolationPolicies().catch(() => ({ data: [] })),
        dataLineageSDK.getQualityReport().catch(() => ({ tables: [], summary: null })),
      ]);
      setSources((srcRes.data || []) as DataSource[]);
      setLineage((linRes.data || []) as LineageDefinition[]);
      setPolicies((polRes.data || []) as IsolationPolicy[]);
      setQualityReport((qualRes.tables || []) as QualityScore[]);
      setQualitySummary(qualRes.summary || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleSearchLineage = async () => {
    if (!searchTable.trim()) return;
    try {
      const res = await dataLineageSDK.getLineageForTable(searchTable.trim());
      setTableLineage({ upstream: (res.upstream || []) as LineageDefinition[], downstream: (res.downstream || []) as LineageDefinition[] });
    } catch { setTableLineage(null); }
  };

  const activeCount = sources.filter(s => s.status === 'active').length;
  const portalSources = sources.filter(s => s.source_type === 'portal').length;
  const computedSources = sources.filter(s => s.source_type === 'computed').length;

  return (
    <Theme theme="g100">
      <Header aria-label="Data Lineage">
        <HeaderName prefix="">Data Lineage & Quality</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/dashboard')}><ArrowLeft size={20} /></HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}><Logout size={20} /></HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem 2rem', maxWidth: 1400, margin: '0 auto' }}>
        {error && <InlineNotification kind="error" title="Error" subtitle={error} onClose={() => setError(null)} style={{ marginBottom: '1rem' }} />}

        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
          <Button kind="ghost" size="sm" renderIcon={Renew} onClick={loadData} disabled={loading}>Refresh</Button>
        </div>

        {loading ? <InlineLoading description="Loading lineage data..." /> : (
          <>
            {/* Summary */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
              <Tile>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Data Sources</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{activeCount}</div>
                <div style={{ fontSize: '0.7rem', opacity: 0.5 }}>{portalSources} portal, {computedSources} computed</div>
              </Tile>
              <Tile>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Lineage Edges</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{lineage.length}</div>
              </Tile>
              <Tile>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Isolation Policies</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{policies.length}</div>
              </Tile>
              {qualitySummary && (
                <>
                  <Tile>
                    <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Avg Quality Score</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{qualitySummary.avg_quality_score}</div>
                  </Tile>
                  <Tile style={{ borderLeft: qualitySummary.stale_tables > 0 ? '4px solid #da1e28' : undefined }}>
                    <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Stale Tables</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 600, color: qualitySummary.stale_tables > 0 ? '#da1e28' : 'inherit' }}>{qualitySummary.stale_tables}</div>
                  </Tile>
                </>
              )}
            </div>

            <Tabs>
              <TabList aria-label="Lineage tabs">
                <Tab renderIcon={DataBase}>Data Sources ({sources.length})</Tab>
                <Tab renderIcon={Flow}>Lineage Graph ({lineage.length})</Tab>
                <Tab renderIcon={Security}>Isolation Policies</Tab>
                <Tab renderIcon={ChartBar}>Quality Report</Tab>
                <Tab renderIcon={Search}>Table Lookup</Tab>
              </TabList>
              <TabPanels>
                {/* Data Sources */}
                <TabPanel>
                  <DataTable
                    rows={sources.map(s => ({ ...s, id: s.id }))}
                    headers={[
                      { key: 'source_key', header: 'Key' },
                      { key: 'name', header: 'Name' },
                      { key: 'source_type', header: 'Type' },
                      { key: 'source_portal', header: 'Portal' },
                      { key: 'source_system', header: 'System' },
                      { key: 'ingestion_method', header: 'Ingestion' },
                      { key: 'ingestion_frequency', header: 'Frequency' },
                      { key: 'status', header: 'Status' },
                      { key: 'health_status', header: 'Health' },
                    ]}
                    isSortable size="sm"
                  >
                    {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                      <TableContainer>
                        <Table {...getTableProps()}>
                          <TableHead>
                            <TableRow>{headers.map(h => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}</TableRow>
                          </TableHead>
                          <TableBody>
                            {rows.map(row => (
                              <TableRow {...getRowProps({ row })} key={row.id}>
                                {row.cells.map(cell => (
                                  <TableCell key={cell.id}>
                                    {cell.info.header === 'source_type' ? <Tag size="sm" type="teal">{cell.value}</Tag> :
                                     cell.info.header === 'source_portal' ? (cell.value ? <Tag size="sm" type="blue">{cell.value}</Tag> : '—') :
                                     cell.info.header === 'status' ? <Tag size="sm" type={cell.value === 'active' ? 'green' : cell.value === 'planned' ? 'cool-gray' : 'warm-gray'}>{cell.value}</Tag> :
                                     cell.info.header === 'health_status' ? <Tag size="sm" type={cell.value === 'healthy' ? 'green' : cell.value === 'degraded' ? 'warm-gray' : 'cool-gray'}>{cell.value}</Tag> :
                                     cell.value ?? '—'}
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

                {/* Lineage Graph */}
                <TabPanel>
                  <DataTable
                    rows={lineage.map((l, i) => ({ ...l, id: l.id || `edge_${i}` }))}
                    headers={[
                      { key: 'source_table', header: 'Source Table' },
                      { key: 'destination_table', header: 'Destination Table' },
                      { key: 'transformation_type', header: 'Transform' },
                      { key: 'edge_function_name', header: 'Function' },
                      { key: 'trigger_type', header: 'Trigger' },
                      { key: 'freshness_sla_minutes', header: 'SLA (min)' },
                    ]}
                    isSortable size="sm"
                  >
                    {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                      <TableContainer>
                        <Table {...getTableProps()}>
                          <TableHead>
                            <TableRow>{headers.map(h => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}</TableRow>
                          </TableHead>
                          <TableBody>
                            {rows.map(row => (
                              <TableRow {...getRowProps({ row })} key={row.id}>
                                {row.cells.map(cell => (
                                  <TableCell key={cell.id}>
                                    {cell.info.header === 'transformation_type' ? <Tag size="sm" type="purple">{cell.value}</Tag> :
                                     cell.info.header === 'source_table' || cell.info.header === 'destination_table' ? <code style={{ fontSize: '0.75rem' }}>{cell.value}</code> :
                                     cell.info.header === 'edge_function_name' ? (cell.value ? <Tag size="sm" type="cool-gray">{cell.value}</Tag> : '—') :
                                     cell.value ?? '—'}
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

                {/* Isolation Policies */}
                <TabPanel>
                  <StructuredListWrapper>
                    <StructuredListHead>
                      <StructuredListRow head>
                        <StructuredListCell head>Source Portal</StructuredListCell>
                        <StructuredListCell head>Visible To</StructuredListCell>
                        <StructuredListCell head>Level</StructuredListCell>
                        <StructuredListCell head>Description</StructuredListCell>
                      </StructuredListRow>
                    </StructuredListHead>
                    <StructuredListBody>
                      {policies.map(p => (
                        <StructuredListRow key={p.id}>
                          <StructuredListCell><Tag size="sm" type="blue">{p.source_portal}</Tag></StructuredListCell>
                          <StructuredListCell>{p.visibility_portals.map(vp => <Tag key={vp} size="sm" type="teal" style={{ marginRight: 4 }}>{vp}</Tag>)}</StructuredListCell>
                          <StructuredListCell><Tag size="sm" type={p.isolation_level === 'strict' ? 'red' : 'warm-gray'}>{p.isolation_level}</Tag></StructuredListCell>
                          <StructuredListCell style={{ fontSize: '0.8rem' }}>{p.description}</StructuredListCell>
                        </StructuredListRow>
                      ))}
                    </StructuredListBody>
                  </StructuredListWrapper>
                </TabPanel>

                {/* Quality Report */}
                <TabPanel>
                  {qualityReport.length === 0 ? (
                    <Tile><p style={{ opacity: 0.6 }}>No quality data yet. Run the quality compute cron to generate reports.</p></Tile>
                  ) : (
                    <DataTable
                      rows={qualityReport.map(q => ({ ...q, id: q.id }))}
                      headers={[
                        { key: 'table_name', header: 'Table' },
                        { key: 'total_rows', header: 'Rows' },
                        { key: 'null_rate_pct', header: 'Null %' },
                        { key: 'freshness_lag_minutes', header: 'Lag (min)' },
                        { key: 'is_fresh', header: 'Fresh' },
                        { key: 'quality_score', header: 'Score' },
                        { key: 'quality_grade', header: 'Grade' },
                      ]}
                      isSortable size="sm"
                    >
                      {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                        <TableContainer>
                          <Table {...getTableProps()}>
                            <TableHead>
                              <TableRow>{headers.map(h => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}</TableRow>
                            </TableHead>
                            <TableBody>
                              {rows.map(row => (
                                <TableRow {...getRowProps({ row })} key={row.id}>
                                  {row.cells.map(cell => (
                                    <TableCell key={cell.id}>
                                      {cell.info.header === 'table_name' ? <code style={{ fontSize: '0.75rem' }}>{cell.value}</code> :
                                       cell.info.header === 'is_fresh' ? <Tag size="sm" type={cell.value ? 'green' : 'red'}>{cell.value ? 'Fresh' : 'Stale'}</Tag> :
                                       cell.info.header === 'quality_grade' ? <Tag size="sm" type={cell.value === 'A' ? 'green' : cell.value === 'B' ? 'blue' : 'warm-gray'}>{cell.value}</Tag> :
                                       cell.value ?? '—'}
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
                </TabPanel>

                {/* Table Lookup */}
                <TabPanel>
                  <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', alignItems: 'flex-end' }}>
                    <TextInput id="search-table" labelText="Table Name" value={searchTable}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchTable(e.target.value)}
                      placeholder="e.g. dw_daily_metrics" size="sm" />
                    <Button kind="primary" size="sm" renderIcon={Search} onClick={handleSearchLineage}>Lookup</Button>
                  </div>
                  {tableLineage && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                      <Tile>
                        <h4 style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: 8 }}>Upstream (feeds into {searchTable})</h4>
                        {tableLineage.upstream.length === 0 ? <p style={{ opacity: 0.5, fontSize: '0.8rem' }}>No upstream sources found</p> :
                          tableLineage.upstream.map((e, i) => (
                            <div key={i} style={{ padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.1)', fontSize: '0.8rem' }}>
                              <code>{e.source_table}</code> → <Tag size="sm" type="purple">{e.transformation_type}</Tag> → <code>{e.destination_table}</code>
                              {e.edge_function_name && <div style={{ opacity: 0.5, marginTop: 2 }}>via {e.edge_function_name}</div>}
                            </div>
                          ))
                        }
                      </Tile>
                      <Tile>
                        <h4 style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: 8 }}>Downstream (produced from {searchTable})</h4>
                        {tableLineage.downstream.length === 0 ? <p style={{ opacity: 0.5, fontSize: '0.8rem' }}>No downstream consumers found</p> :
                          tableLineage.downstream.map((e, i) => (
                            <div key={i} style={{ padding: '8px 0', borderBottom: '1px solid rgba(255,255,255,0.1)', fontSize: '0.8rem' }}>
                              <code>{e.source_table}</code> → <Tag size="sm" type="purple">{e.transformation_type}</Tag> → <code>{e.destination_table}</code>
                              {e.edge_function_name && <div style={{ opacity: 0.5, marginTop: 2 }}>via {e.edge_function_name}</div>}
                            </div>
                          ))
                        }
                      </Tile>
                    </div>
                  )}
                </TabPanel>
              </TabPanels>
            </Tabs>
          </>
        )}
      </div>
    </Theme>
  );
}
