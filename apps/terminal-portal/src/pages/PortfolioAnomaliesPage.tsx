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
  TableToolbarSearch,
  TableContainer,
  Button,
  Tag,
  Tile,
  Grid,
  Column,
  Modal,
  TextArea,
  Dropdown,
  InlineLoading,
  InlineNotification,
} from '@carbon/react';
import { Logout, Renew, WarningAlt } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { portfolioSDK } from '../lib/sdk';
import type { PortfolioAnomaly } from '../sdk/index';

const SEVERITY_TAG: Record<string, 'red' | 'magenta' | 'orange' | 'gray' | 'warm-gray'> = {
  critical: 'red',
  high: 'magenta',
  medium: 'orange',
  low: 'gray',
};

const SCOPE_LABEL: Record<string, string> = {
  single_company: 'Single Company',
  industry_group: 'Industry Group',
  region: 'Region',
  portfolio_wide: 'Portfolio-Wide',
};

const STATUS_TAG: Record<string, 'blue' | 'green' | 'gray' | 'cyan' | 'warm-gray'> = {
  detected: 'blue',
  reviewing: 'cyan',
  acknowledged: 'green',
  resolved: 'green',
  dismissed: 'warm-gray',
};

const ANOM_HEADERS = [
  { key: 'severity', header: 'Severity' },
  { key: 'scope', header: 'Scope' },
  { key: 'type', header: 'Type' },
  { key: 'title', header: 'Title' },
  { key: 'affected', header: 'Affected' },
  { key: 'status', header: 'Status' },
  { key: 'detected', header: 'Detected' },
  { key: 'actions', header: '' },
];

export default function PortfolioAnomaliesPage() {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const [anomalies, setAnomalies] = useState<PortfolioAnomaly[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedAnomaly, setSelectedAnomaly] = useState<PortfolioAnomaly | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [scanning, setScanning] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const dashboard = await portfolioSDK.getDashboard();
      setAnomalies(dashboard.recentAnomalies as unknown as PortfolioAnomaly[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load anomalies');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const runScan = useCallback(async () => {
    setScanning(true);
    try {
      const result = await portfolioSDK.detectAnomalies();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Scan failed');
    } finally {
      setScanning(false);
    }
  }, [load]);

  const rows = anomalies.map((a) => ({
    id: a.id,
    severity: a.severity,
    scope: SCOPE_LABEL[a.anomaly_scope] || a.anomaly_scope,
    type: a.anomaly_type?.replace(/_/g, ' '),
    title: a.title,
    affected: String(a.affected_count || 1),
    status: a.status,
    detected: new Date(a.detected_at).toLocaleDateString(),
    actions: 'view',
  }));

  return (
    <Theme theme="g100">
      <Header aria-label="Portfolio Anomalies">
        <HeaderName prefix="Certus">Anomalies</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Logout" onClick={signOut}><Logout size={20} /></HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '3rem 2rem 2rem' }}>
        <Breadcrumb style={{ marginBottom: '1rem' }}>
          <BreadcrumbItem href="#" onClick={(e: React.MouseEvent) => { e.preventDefault(); navigate('/dashboard'); }}>Dashboard</BreadcrumbItem>
          <BreadcrumbItem href="#" onClick={(e: React.MouseEvent) => { e.preventDefault(); navigate('/admin/portfolio'); }}>Portfolio</BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Anomalies</BreadcrumbItem>
        </Breadcrumb>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 600 }}>Portfolio Anomalies</h1>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button kind="ghost" size="sm" renderIcon={Renew} onClick={load}>Refresh</Button>
            <Button kind="secondary" size="sm" renderIcon={WarningAlt} onClick={runScan} disabled={scanning}>
              {scanning ? 'Scanning...' : 'Run Scan Now'}
            </Button>
          </div>
        </div>

        {error && <InlineNotification kind="error" title="Error" subtitle={error} style={{ marginBottom: '1rem' }} />}

        {/* Summary tiles */}
        <Grid style={{ marginBottom: '1.5rem' }}>
          <Column lg={4} md={4} sm={4}>
            <Tile>
              <p style={{ color: '#c6c6c6', fontSize: '0.875rem' }}>Total Active</p>
              <p style={{ fontSize: '1.5rem', fontWeight: 600 }}>{anomalies.filter(a => a.status === 'detected' || a.status === 'reviewing').length}</p>
            </Tile>
          </Column>
          <Column lg={4} md={4} sm={4}>
            <Tile>
              <p style={{ color: '#c6c6c6', fontSize: '0.875rem' }}>Critical</p>
              <p style={{ fontSize: '1.5rem', fontWeight: 600, color: '#da1e28' }}>{anomalies.filter(a => a.severity === 'critical').length}</p>
            </Tile>
          </Column>
          <Column lg={4} md={4} sm={4}>
            <Tile>
              <p style={{ color: '#c6c6c6', fontSize: '0.875rem' }}>High</p>
              <p style={{ fontSize: '1.5rem', fontWeight: 600, color: '#ff832b' }}>{anomalies.filter(a => a.severity === 'high').length}</p>
            </Tile>
          </Column>
          <Column lg={4} md={4} sm={4}>
            <Tile>
              <p style={{ color: '#c6c6c6', fontSize: '0.875rem' }}>Total Detected</p>
              <p style={{ fontSize: '1.5rem', fontWeight: 600 }}>{anomalies.length}</p>
            </Tile>
          </Column>
        </Grid>

        {loading ? <InlineLoading description="Loading anomalies..." /> : (
          <DataTable rows={rows} headers={ANOM_HEADERS}>
            {({ rows: tableRows, headers, getTableProps, getHeaderProps, getRowProps, onInputChange }) => (
              <TableContainer title="Detected Anomalies">
                <TableToolbar>
                  <TableToolbarContent>
                    <TableToolbarSearch onChange={onInputChange} />
                  </TableToolbarContent>
                </TableToolbar>
                <Table {...getTableProps()}>
                  <TableHead>
                    <TableRow>
                      {headers.map((header) => (
                        <TableHeader key={header.key} {...getHeaderProps({ header })}>{header.header}</TableHeader>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {tableRows.map((row) => (
                      <TableRow key={row.id} {...getRowProps({ row })}>
                        {row.cells.map((cell) => (
                          <TableCell key={cell.id}>
                            {cell.info.header === 'severity' ? (
                              <Tag size="sm" type={SEVERITY_TAG[cell.value as string] || 'gray'}>{cell.value}</Tag>
                            ) : cell.info.header === 'status' ? (
                              <Tag size="sm" type={STATUS_TAG[cell.value as string] || 'gray'}>{cell.value}</Tag>
                            ) : cell.info.header === 'actions' ? (
                              <Button
                                kind="ghost"
                                size="sm"
                                onClick={() => {
                                  const found = anomalies.find(a => a.id === row.id);
                                  if (found) { setSelectedAnomaly(found); setDetailOpen(true); }
                                }}
                              >
                                View
                              </Button>
                            ) : cell.value}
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

        {/* Detail Modal */}
        <Modal
          open={detailOpen}
          onRequestClose={() => setDetailOpen(false)}
          modalHeading={selectedAnomaly?.title || 'Anomaly Details'}
          passiveModal
          size="lg"
        >
          {selectedAnomaly && (
            <div>
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                <Tag type={SEVERITY_TAG[selectedAnomaly.severity] || 'gray'}>{selectedAnomaly.severity}</Tag>
                <Tag type="blue">{SCOPE_LABEL[selectedAnomaly.anomaly_scope] || selectedAnomaly.anomaly_scope}</Tag>
                <Tag type={STATUS_TAG[selectedAnomaly.status] || 'gray'}>{selectedAnomaly.status}</Tag>
              </div>

              <h4 style={{ marginBottom: '0.5rem' }}>Description</h4>
              <p style={{ marginBottom: '1rem' }}>{selectedAnomaly.description}</p>

              {selectedAnomaly.kpi_key && (
                <div style={{ marginBottom: '1rem' }}>
                  <h4 style={{ marginBottom: '0.5rem' }}>KPI Data</h4>
                  <p>KPI: {selectedAnomaly.kpi_key}</p>
                  {selectedAnomaly.expected_value != null && <p>Expected: {selectedAnomaly.expected_value}</p>}
                  {selectedAnomaly.actual_value != null && <p>Actual: {selectedAnomaly.actual_value}</p>}
                  {selectedAnomaly.deviation_pct != null && <p>Deviation: {selectedAnomaly.deviation_pct}%</p>}
                </div>
              )}

              {selectedAnomaly.ai_analysis && (
                <div style={{ marginBottom: '1rem', padding: '1rem', background: '#262626', borderRadius: '4px' }}>
                  <h4 style={{ marginBottom: '0.5rem' }}>AI Analysis</h4>
                  <p>{selectedAnomaly.ai_analysis}</p>
                  {selectedAnomaly.ai_confidence != null && (
                    <p style={{ fontSize: '0.75rem', color: '#c6c6c6', marginTop: '0.5rem' }}>Confidence: {(selectedAnomaly.ai_confidence * 100).toFixed(0)}%</p>
                  )}
                </div>
              )}

              {selectedAnomaly.ai_recommended_action && (
                <div style={{ marginBottom: '1rem', padding: '1rem', background: '#262626', borderRadius: '4px' }}>
                  <h4 style={{ marginBottom: '0.5rem' }}>Recommended Action</h4>
                  <p>{selectedAnomaly.ai_recommended_action}</p>
                </div>
              )}

              <p style={{ fontSize: '0.75rem', color: '#c6c6c6' }}>
                Detected: {new Date(selectedAnomaly.detected_at).toLocaleString()} | Affected companies: {selectedAnomaly.affected_count}
              </p>
            </div>
          )}
        </Modal>
      </div>
    </Theme>
  );
}
