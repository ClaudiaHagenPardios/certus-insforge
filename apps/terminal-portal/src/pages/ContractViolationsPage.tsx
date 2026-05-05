/**
 * Contract Violations Dashboard — Terminal Portal
 * CS-PGE-TRM-CONTRACT-VIOLATIONS
 *
 * Shows API contract violation rates, coverage stats, top-failing endpoints.
 * Terminal-only (Rule 10).
 */

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  Button, Tag, InlineNotification, InlineLoading, Tile,
  DataTable, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, TableContainer,
  StructuredListWrapper, StructuredListHead, StructuredListRow, StructuredListCell, StructuredListBody,
  Tabs, TabList, Tab, TabPanels, TabPanel,
} from '@carbon/react';
import { Logout, ArrowLeft, Renew, Checkmark, Warning, ChartBar } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { dataContractSDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { ContractViolation, ContractCoverage } from '../sdk/index';

function severityTag(s: string) {
  const type = s === 'critical' ? 'red' : s === 'error' ? 'warm-gray' : s === 'warning' ? 'outline' : 'gray';
  return <Tag type={type as Parameters<typeof Tag>[0]['type']}>{s}</Tag>;
}

export default function ContractViolationsPage() {
  usePageTracking('contract-violations');
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [coverage, setCoverage] = useState<ContractCoverage | null>(null);
  const [violations, setViolations] = useState<ContractViolation[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [covRes, violRes] = await Promise.all([
        dataContractSDK.getCoverage(24),
        dataContractSDK.getViolations({ limit: 50, hours: 24 }),
      ]);
      setCoverage(covRes);
      setViolations(violRes.violations);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const covPct = coverage?.coverage.coverage_pct ?? 0;
  const totalViolations = coverage?.violations.total ?? 0;
  const errors24h = coverage?.violations.by_severity?.error ?? 0;
  const criticals24h = coverage?.violations.by_severity?.critical ?? 0;

  return (
    <Theme theme="g100">
      <Header aria-label="LAO Platform">
        <HeaderName prefix="Certus">API Contracts</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/admin')}><ArrowLeft size={20} /></HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Refresh" onClick={loadData}><Renew size={20} /></HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}><Logout size={20} /></HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ paddingTop: '3rem', padding: '3rem 1rem 1rem' }}>
        {error && <InlineNotification kind="error" title="Error" subtitle={error} onCloseButtonClick={() => setError(null)} style={{ marginBottom: '1rem' }} />}

        {loading ? <InlineLoading description="Loading contract data..." /> : (
          <Tabs>
            <TabList aria-label="Contract tabs">
              <Tab><ChartBar size={16} /> Overview</Tab>
              <Tab><Warning size={16} /> Violations (24h)</Tab>
            </TabList>
            <TabPanels>
              {/* Overview */}
              <TabPanel>
                <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
                  <Tile style={{ minWidth: 180 }}>
                    <p style={{ fontSize: 12, color: '#8d8d8d' }}>Schema Coverage</p>
                    <p style={{ fontSize: 28, fontWeight: 600, color: covPct >= 80 ? '#42be65' : covPct >= 50 ? '#f1c21b' : '#fa4d56' }}>{covPct}%</p>
                    <p style={{ fontSize: 12, color: '#6f6f6f' }}>{coverage?.coverage.with_request_schema ?? 0} / {coverage?.coverage.total_endpoints ?? 0} endpoints</p>
                  </Tile>
                  <Tile style={{ minWidth: 160 }}>
                    <p style={{ fontSize: 12, color: '#8d8d8d' }}>Violations (24h)</p>
                    <p style={{ fontSize: 28, fontWeight: 600, color: totalViolations > 0 ? '#f1c21b' : '#42be65' }}>{totalViolations}</p>
                  </Tile>
                  <Tile style={{ minWidth: 160 }}>
                    <p style={{ fontSize: 12, color: '#8d8d8d' }}>Errors</p>
                    <p style={{ fontSize: 28, fontWeight: 600, color: errors24h > 0 ? '#fa4d56' : '#42be65' }}>{errors24h}</p>
                  </Tile>
                  <Tile style={{ minWidth: 160 }}>
                    <p style={{ fontSize: 12, color: '#8d8d8d' }}>Critical</p>
                    <p style={{ fontSize: 28, fontWeight: 600, color: criticals24h > 0 ? '#fa4d56' : '#42be65' }}>{criticals24h}</p>
                  </Tile>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <Tile>
                    <h4 style={{ marginBottom: '0.5rem' }}>Top Violating Endpoints</h4>
                    {(coverage?.violations.top_violating_functions || []).length === 0
                      ? <p style={{ color: '#6f6f6f' }}>No violations in last 24h</p>
                      : <StructuredListWrapper ariaLabel="Top violators">
                          <StructuredListHead>
                            <StructuredListRow head>
                              <StructuredListCell head>Endpoint</StructuredListCell>
                              <StructuredListCell head>Violations</StructuredListCell>
                            </StructuredListRow>
                          </StructuredListHead>
                          <StructuredListBody>
                            {(coverage?.violations.top_violating_functions || []).map((f, i) => (
                              <StructuredListRow key={i}>
                                <StructuredListCell><code>{f.function_name}</code></StructuredListCell>
                                <StructuredListCell>{f.violations}</StructuredListCell>
                              </StructuredListRow>
                            ))}
                          </StructuredListBody>
                        </StructuredListWrapper>}
                  </Tile>
                  <Tile>
                    <h4 style={{ marginBottom: '0.5rem' }}>Top Violation Types</h4>
                    {(coverage?.violations.top_violation_types || []).length === 0
                      ? <p style={{ color: '#6f6f6f' }}>No violations</p>
                      : <StructuredListWrapper ariaLabel="Top types">
                          <StructuredListHead>
                            <StructuredListRow head>
                              <StructuredListCell head>Type</StructuredListCell>
                              <StructuredListCell head>Count</StructuredListCell>
                            </StructuredListRow>
                          </StructuredListHead>
                          <StructuredListBody>
                            {(coverage?.violations.top_violation_types || []).map((t, i) => (
                              <StructuredListRow key={i}>
                                <StructuredListCell><Tag type="outline">{t.type}</Tag></StructuredListCell>
                                <StructuredListCell>{t.count}</StructuredListCell>
                              </StructuredListRow>
                            ))}
                          </StructuredListBody>
                        </StructuredListWrapper>}
                  </Tile>
                </div>
              </TabPanel>

              {/* Violations Log */}
              <TabPanel>
                {violations.length === 0
                  ? <InlineNotification kind="success" title="Clean" subtitle="No contract violations in the last 24 hours." />
                  : <TableContainer title={`Violations (${violations.length})`} description="Last 24 hours, newest first">
                      <DataTable rows={violations.map(v => ({ id: v.id, ...v }))} headers={[
                        { key: 'function_name', header: 'Endpoint' },
                        { key: 'direction', header: 'Dir' },
                        { key: 'violation_type', header: 'Type' },
                        { key: 'schema_path', header: 'Path' },
                        { key: 'expected', header: 'Expected' },
                        { key: 'received', header: 'Received' },
                        { key: 'severity', header: 'Severity' },
                        { key: 'created_at', header: 'Time' },
                      ]}>
                        {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                          <Table {...getTableProps()} size="sm">
                            <TableHead>
                              <TableRow>
                                {headers.map(h => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {rows.map(row => (
                                <TableRow {...getRowProps({ row })} key={row.id}>
                                  {row.cells.map(cell => (
                                    <TableCell key={cell.id}>
                                      {cell.info.header === 'severity' ? severityTag(cell.value as string)
                                        : cell.info.header === 'created_at' ? new Date(cell.value as string).toLocaleTimeString()
                                        : cell.info.header === 'function_name' ? <code>{String(cell.value)}</code>
                                        : String(cell.value ?? '—').substring(0, 40)}
                                    </TableCell>
                                  ))}
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        )}
                      </DataTable>
                    </TableContainer>}
              </TabPanel>
            </TabPanels>
          </Tabs>
        )}
      </div>
    </Theme>
  );
}
