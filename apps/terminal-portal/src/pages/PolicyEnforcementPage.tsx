/**
 * Policy Enforcement Dashboard — Terminal Portal
 * CS-PGE-TRM-POLICY-ENFORCEMENT
 *
 * Shows policy enforcement log: who was blocked, warned, quarantined.
 * Terminal-only (Rule 10).
 */

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  Button, Tag, InlineNotification, InlineLoading, Tile, Select, SelectItem,
  DataTable, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, TableContainer,
  StructuredListWrapper, StructuredListHead, StructuredListRow, StructuredListCell, StructuredListBody,
  Tabs, TabList, Tab, TabPanels, TabPanel,
} from '@carbon/react';
import { Logout, ArrowLeft, Renew, Security, Warning, Locked } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { policyEnforcerSDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { PolicyEnforcementLog } from '../sdk/index';

function modeTag(mode: string) {
  const map: Record<string, string> = { blocked: 'red', warned: 'warm-gray', quarantined: 'purple', alerted: 'cyan', approval_required: 'teal', logged: 'gray', allowed: 'green' };
  return <Tag type={(map[mode] || 'gray') as Parameters<typeof Tag>[0]['type']}>{mode}</Tag>;
}

export default function PolicyEnforcementPage() {
  usePageTracking('policy-enforcement');
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [logs, setLogs] = useState<PolicyEnforcementLog[]>([]);
  const [totalBlocked, setTotalBlocked] = useState(0);
  const [byMode, setByMode] = useState<Record<string, number>>({});
  const [topPolicies, setTopPolicies] = useState<Array<{ policy_name: string; count: number }>>([]);
  const [filterMode, setFilterMode] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await policyEnforcerSDK.getViolations({
        hours: 24, limit: 100,
        enforcementMode: filterMode || undefined,
      });
      setLogs(res.violations);
      setTotalBlocked(res.total_blocked);
      setByMode(res.by_enforcement_mode);
      setTopPolicies(res.top_policies);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [filterMode]);

  useEffect(() => { loadData(); }, [loadData]);

  return (
    <Theme theme="g100">
      <Header aria-label="LAO Platform">
        <HeaderName prefix="Certus"><Security size={16} /> Policy Enforcement</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/admin')}><ArrowLeft size={20} /></HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Refresh" onClick={loadData}><Renew size={20} /></HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}><Logout size={20} /></HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ paddingTop: '3rem', padding: '3rem 1rem 1rem' }}>
        {error && <InlineNotification kind="error" title="Error" subtitle={error} onCloseButtonClick={() => setError(null)} style={{ marginBottom: '1rem' }} />}

        {loading ? <InlineLoading description="Loading enforcement data..." /> : (
          <>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
              <Tile style={{ minWidth: 160 }}>
                <p style={{ fontSize: 12, color: '#8d8d8d' }}>Total Events (24h)</p>
                <p style={{ fontSize: 28, fontWeight: 600 }}>{logs.length}</p>
              </Tile>
              <Tile style={{ minWidth: 160 }}>
                <p style={{ fontSize: 12, color: '#8d8d8d' }}><Locked size={14} /> Blocked</p>
                <p style={{ fontSize: 28, fontWeight: 600, color: totalBlocked > 0 ? '#fa4d56' : '#42be65' }}>{totalBlocked}</p>
              </Tile>
              <Tile style={{ minWidth: 160 }}>
                <p style={{ fontSize: 12, color: '#8d8d8d' }}><Warning size={14} /> Warned</p>
                <p style={{ fontSize: 28, fontWeight: 600, color: (byMode['warned'] || 0) > 0 ? '#f1c21b' : '#42be65' }}>{byMode['warned'] || 0}</p>
              </Tile>
              <Tile style={{ minWidth: 160 }}>
                <p style={{ fontSize: 12, color: '#8d8d8d' }}>Quarantined</p>
                <p style={{ fontSize: 28, fontWeight: 600, color: (byMode['quarantined'] || 0) > 0 ? '#a56eff' : '#42be65' }}>{byMode['quarantined'] || 0}</p>
              </Tile>
            </div>

            <Tabs>
              <TabList aria-label="Enforcement tabs">
                <Tab>Enforcement Log</Tab>
                <Tab>Top Policies</Tab>
              </TabList>
              <TabPanels>
                <TabPanel>
                  <div style={{ marginBottom: '1rem' }}>
                    <Select id="filter-mode" labelText="Filter by mode" value={filterMode}
                      onChange={e => setFilterMode(e.target.value)} style={{ width: 200 }}>
                      <SelectItem value="" text="All" />
                      <SelectItem value="blocked" text="Blocked" />
                      <SelectItem value="warned" text="Warned" />
                      <SelectItem value="quarantined" text="Quarantined" />
                      <SelectItem value="alerted" text="Alerted" />
                    </Select>
                  </div>
                  {logs.length === 0 ? <InlineNotification kind="success" title="Clean" subtitle="No policy enforcement events in the last 24 hours." /> : (
                    <TableContainer title={`Enforcement Events (${logs.length})`}>
                      <DataTable rows={logs.map(l => ({ id: l.id, ...l }))} headers={[
                        { key: 'enforcement_mode', header: 'Mode' },
                        { key: 'action_type', header: 'Action' },
                        { key: 'entity_type', header: 'Entity' },
                        { key: 'actor_portal', header: 'Portal' },
                        { key: 'policy_name', header: 'Policy' },
                        { key: 'severity', header: 'Severity' },
                        { key: 'created_at', header: 'Time' },
                      ]}>
                        {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                          <Table {...getTableProps()} size="sm">
                            <TableHead><TableRow>{headers.map(h => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}</TableRow></TableHead>
                            <TableBody>
                              {rows.map(row => (
                                <TableRow {...getRowProps({ row })} key={row.id}>
                                  {row.cells.map(cell => (
                                    <TableCell key={cell.id}>
                                      {cell.info.header === 'enforcement_mode' ? modeTag(cell.value as string)
                                        : cell.info.header === 'created_at' ? new Date(cell.value as string).toLocaleTimeString()
                                        : String(cell.value ?? '—').substring(0, 30)}
                                    </TableCell>
                                  ))}
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        )}
                      </DataTable>
                    </TableContainer>
                  )}
                </TabPanel>
                <TabPanel>
                  {topPolicies.length === 0 ? <p style={{ color: '#6f6f6f' }}>No policy violations</p> : (
                    <StructuredListWrapper ariaLabel="Top policies">
                      <StructuredListHead><StructuredListRow head><StructuredListCell head>Policy</StructuredListCell><StructuredListCell head>Violations</StructuredListCell></StructuredListRow></StructuredListHead>
                      <StructuredListBody>
                        {topPolicies.map((p, i) => (
                          <StructuredListRow key={i}><StructuredListCell><strong>{p.policy_name}</strong></StructuredListCell><StructuredListCell>{p.count}</StructuredListCell></StructuredListRow>
                        ))}
                      </StructuredListBody>
                    </StructuredListWrapper>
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
