import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  Button, Tag, InlineNotification, InlineLoading, Tile,
  Tabs, TabList, Tab, TabPanels, TabPanel,
  DataTable, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, TableContainer,
  ProgressBar,
} from '@carbon/react';
import { Logout, ArrowLeft, Renew, Document, Code, ChartBar } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { openAPISDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { OpenAPISpec } from '../sdk/index';

export default function APIDocsPage() {
  usePageTracking('api-docs');
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [specs, setSpecs] = useState<OpenAPISpec[]>([]);
  const [coverage, setCoverage] = useState<{ total_functions: number; documented: number; undocumented: number; coverage_pct: number } | null>(null);

  const functionsUrl = import.meta.env.VITE_SUPABASE_URL?.replace('xezuzdrmtkgvypxnpavo.supabase.co/functions/v1') || '';
  const specUrl = `${functionsUrl}/v1/openapi-spec`;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [specRes, covRes] = await Promise.all([
        openAPISDK.listSpecs().catch(() => ({ specs: [], total: 0 })),
        openAPISDK.getCoverage().catch(() => null),
      ]);
      setSpecs(specRes.specs as OpenAPISpec[]);
      setCoverage(covRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const groups = [...new Set(specs.map(s => s.function_group))].sort();

  return (
    <Theme theme="g100">
      <Header aria-label="API Docs">
        <HeaderName prefix="">API Documentation</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/dashboard')}><ArrowLeft size={20} /></HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}><Logout size={20} /></HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem 2rem', maxWidth: 1400, margin: '0 auto' }}>
        {error && <InlineNotification kind="error" title="Error" subtitle={error} onClose={() => setError(null)} style={{ marginBottom: '1rem' }} />}

        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
          <Button kind="ghost" size="sm" renderIcon={Renew} onClick={loadData} disabled={loading}>Refresh</Button>
          {specUrl && (
            <Button kind="tertiary" size="sm" renderIcon={Code} onClick={() => window.open(specUrl, '_blank')}>
              View Raw OpenAPI JSON
            </Button>
          )}
        </div>

        {loading ? <InlineLoading description="Loading API docs..." /> : (
          <>
            {/* Coverage Summary */}
            {coverage && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
                <Tile>
                  <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Total Functions</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{coverage.total_functions}</div>
                </Tile>
                <Tile>
                  <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Documented</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 600, color: '#42be65' }}>{coverage.documented}</div>
                </Tile>
                <Tile>
                  <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Undocumented</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 600, color: coverage.undocumented > 0 ? '#f1c21b' : 'inherit' }}>{coverage.undocumented}</div>
                </Tile>
                <Tile>
                  <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Coverage</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{coverage.coverage_pct}%</div>
                  <ProgressBar value={coverage.coverage_pct} max={100} size="small" />
                </Tile>
              </div>
            )}

            <Tabs>
              <TabList aria-label="API docs tabs">
                <Tab renderIcon={Document}>Endpoint Specs ({specs.length})</Tab>
                <Tab renderIcon={ChartBar}>By Group</Tab>
              </TabList>
              <TabPanels>
                {/* All Specs */}
                <TabPanel>
                  <DataTable
                    rows={specs.map(s => ({ ...s, id: s.id }))}
                    headers={[
                      { key: 'function_name', header: 'Endpoint' },
                      { key: 'function_group', header: 'Group' },
                      { key: 'summary', header: 'Summary' },
                      { key: 'tags', header: 'Tags' },
                      { key: 'version', header: 'Version' },
                      { key: 'deprecated', header: 'Status' },
                    ]}
                    isSortable size="sm"
                  >
                    {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                      <TableContainer>
                        <Table {...getTableProps()}>
                          <TableHead><TableRow>{headers.map(h => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}</TableRow></TableHead>
                          <TableBody>
                            {rows.map(row => (
                              <TableRow {...getRowProps({ row })} key={row.id}>
                                {row.cells.map(cell => (
                                  <TableCell key={cell.id}>
                                    {cell.info.header === 'function_name' ? <code style={{ color: '#78a9ff' }}>{cell.value}</code> :
                                     cell.info.header === 'function_group' ? <Tag size="sm" type="teal">{cell.value}</Tag> :
                                     cell.info.header === 'tags' ? (Array.isArray(cell.value) ? cell.value.map((t: string) => <Tag key={t} size="sm" type="cool-gray" style={{ marginRight: 2 }}>{t}</Tag>) : '—') :
                                     cell.info.header === 'deprecated' ? (cell.value ? <Tag size="sm" type="red">Deprecated</Tag> : <Tag size="sm" type="green">Active</Tag>) :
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

                {/* By Group */}
                <TabPanel>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '1rem' }}>
                    {groups.map(group => {
                      const groupSpecs = specs.filter(s => s.function_group === group);
                      return (
                        <Tile key={group}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                            <h4 style={{ fontSize: '0.9rem', fontWeight: 600 }}>{group}</h4>
                            <Tag size="sm" type="blue">{groupSpecs.length}</Tag>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                            {groupSpecs.map(s => (
                              <div key={s.id} style={{ fontSize: '0.75rem', display: 'flex', justifyContent: 'space-between' }}>
                                <code style={{ color: '#78a9ff' }}>{s.function_name}</code>
                                {s.deprecated && <Tag size="sm" type="red">deprecated</Tag>}
                              </div>
                            ))}
                          </div>
                        </Tile>
                      );
                    })}
                  </div>
                </TabPanel>
              </TabPanels>
            </Tabs>
          </>
        )}
      </div>
    </Theme>
  );
}
