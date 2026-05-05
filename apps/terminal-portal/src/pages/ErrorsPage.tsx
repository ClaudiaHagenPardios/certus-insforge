import { useState, useEffect, useCallback } from 'react';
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
  Modal,
  TextArea,
  Select,
  SelectItem,
  TextInput,
  InlineLoading,
  Tile,
  Grid,
  Column,
  ToastNotification,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Renew,
  CheckmarkFilled,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { observabilitySDK } from '../lib/sdk';
import type { ErrorEntry, ErrorListResponse } from '../sdk/index';

function SeverityTag({ severity }: { severity: string }) {
  const map: Record<string, 'warm-gray' | 'red' | 'magenta' | 'high-contrast'> = {
    warning: 'warm-gray',
    error: 'red',
    critical: 'magenta',
    fatal: 'high-contrast',
  };
  return <Tag type={map[severity] || 'gray'} size="sm">{severity}</Tag>;
}

function formatTime(iso: string | null): string {
  if (!iso) return 'N/A';
  const d = new Date(iso);
  return d.toLocaleString();
}

export default function ErrorsPage() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const [errorsData, setErrorsData] = useState<ErrorListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<{ kind: 'success' | 'error'; title: string; subtitle: string } | null>(null);

  // Filters
  const [filterSeverity, setFilterSeverity] = useState<string>('');
  const [filterSource, setFilterSource] = useState<string>('');
  const [filterResolved, setFilterResolved] = useState<string>('false');
  const [searchTerm, setSearchTerm] = useState('');

  // Resolve modal
  const [resolveModal, setResolveModal] = useState<{ errorId: string; message: string } | null>(null);
  const [resolveNotes, setResolveNotes] = useState('');
  const [resolving, setResolving] = useState(false);

  // Batch resolve
  const [batchResolveOpen, setBatchResolveOpen] = useState(false);
  const [batchNotes, setBatchNotes] = useState('');
  const [batchResolving, setBatchResolving] = useState(false);

  const loadData = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const filters: Record<string, unknown> = { limit: 200 };
      if (filterSeverity) filters.severity = filterSeverity;
      if (filterSource) filters.source = filterSource;
      if (filterResolved !== '') filters.resolved = filterResolved === 'true';

      const data = await observabilitySDK.listErrors(filters as any);
      setErrorsData(data);
    } catch {
      setToast({ kind: 'error', title: 'Load Failed', subtitle: 'Could not load errors.' });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filterSeverity, filterSource, filterResolved]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleResolve = async () => {
    if (!resolveModal || !resolveNotes.trim()) return;
    setResolving(true);
    try {
      await observabilitySDK.resolveError(resolveModal.errorId, resolveNotes.trim());
      setToast({ kind: 'success', title: 'Error Resolved', subtitle: 'Error has been marked as resolved.' });
      setResolveModal(null);
      setResolveNotes('');
      loadData(true);
    } catch {
      setToast({ kind: 'error', title: 'Failed', subtitle: 'Could not resolve error.' });
    } finally {
      setResolving(false);
    }
  };

  const handleBatchResolve = async () => {
    if (!batchNotes.trim() || !errorsData) return;
    setBatchResolving(true);
    try {
      const unresolvedIds = errorsData.errors.filter((e) => !e.resolved).map((e) => e.id);
      if (unresolvedIds.length === 0) {
        setToast({ kind: 'error', title: 'No Errors', subtitle: 'No unresolved errors to resolve.' });
        setBatchResolveOpen(false);
        setBatchResolving(false);
        return;
      }
      await observabilitySDK.resolveErrors(unresolvedIds, batchNotes.trim());
      setToast({ kind: 'success', title: 'Batch Resolved', subtitle: `${unresolvedIds.length} error(s) resolved.` });
      setBatchResolveOpen(false);
      setBatchNotes('');
      loadData(true);
    } catch {
      setToast({ kind: 'error', title: 'Failed', subtitle: 'Could not batch resolve errors.' });
    } finally {
      setBatchResolving(false);
    }
  };

  if (!user) return null;

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const headers = [
    { key: 'occurred_at', header: 'Time' },
    { key: 'error_type', header: 'Type' },
    { key: 'severity', header: 'Severity' },
    { key: 'source', header: 'Source' },
    { key: 'source_function', header: 'Function' },
    { key: 'error_message', header: 'Message' },
    { key: 'portal', header: 'Portal' },
    { key: 'resolved', header: 'Resolved' },
    { key: 'actions', header: '' },
  ];

  const allErrors = errorsData?.errors || [];
  const filteredErrors = searchTerm
    ? allErrors.filter((e) =>
      e.error_message.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.source.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.error_type.toLowerCase().includes(searchTerm.toLowerCase()),
    )
    : allErrors;

  const rows = filteredErrors.map((e: ErrorEntry) => ({
    id: e.id,
    occurred_at: formatTime(e.occurred_at),
    error_type: e.error_type,
    severity: e.severity,
    source: e.source,
    source_function: e.source_function || '--',
    error_message: e.error_message.length > 80 ? e.error_message.substring(0, 80) + '...' : e.error_message,
    portal: e.portal || '--',
    resolved: e.resolved ? 'Yes' : 'No',
    _raw: e,
  }));

  const unresolvedCount = errorsData?.summary?.unresolved || 0;

  return (
    <Theme theme="g100">
      <Header aria-label="Certus Terminal">
        <HeaderName href="/dashboard" prefix="Certus">
          Terminal
        </HeaderName>
        <HeaderGlobalBar>
          <span style={{ color: '#c6c6c6', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginRight: '1rem' }}>
            <Tag size="sm" type="gray">{user.role}</Tag>
            {user.email}
          </span>
          <HeaderGlobalAction aria-label="Sign Out" onClick={handleSignOut}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem 2rem', minHeight: '100vh', backgroundColor: '#161616' }}>
        {toast && (
          <ToastNotification
            kind={toast.kind}
            title={toast.title}
            subtitle={toast.subtitle}
            lowContrast
            onCloseButtonClick={() => setToast(null)}
            style={{ position: 'fixed', top: '1rem', right: '1rem', zIndex: 9999 }}
          />
        )}

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <Button kind="ghost" size="sm" renderIcon={ArrowLeft} onClick={() => navigate('/admin/system-health')}>
              System Health
            </Button>
            <h2 style={{ color: '#f4f4f4', margin: 0, fontSize: '1.25rem' }}>Error Log</h2>
            {unresolvedCount > 0 && (
              <Tag type="red" size="sm">{unresolvedCount} unresolved</Tag>
            )}
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button kind="danger--ghost" size="sm" onClick={() => setBatchResolveOpen(true)} disabled={unresolvedCount === 0}>
              Resolve All
            </Button>
            <Button kind="ghost" size="sm" renderIcon={Renew} onClick={() => loadData(true)} disabled={refreshing}>
              {refreshing ? 'Refreshing...' : 'Refresh'}
            </Button>
          </div>
        </div>

        {/* Summary by severity */}
        {errorsData && (
          <Grid narrow style={{ marginBottom: '1rem' }}>
            {(['warning', 'error', 'critical', 'fatal'] as const).map((sev) => (
              <Column key={sev} sm={4} md={2} lg={2}>
                <Tile style={{ backgroundColor: '#262626', textAlign: 'center', padding: '0.5rem', cursor: 'pointer' }}
                  onClick={() => setFilterSeverity(filterSeverity === sev ? '' : sev)}
                >
                  <div style={{
                    color: sev === 'warning' ? '#f1c21b' : sev === 'critical' ? '#a56eff' : sev === 'fatal' ? '#f4f4f4' : '#da1e28',
                    fontSize: '1.25rem',
                    fontWeight: 600,
                  }}>
                    {errorsData.summary.bySeverity[sev] || 0}
                  </div>
                  <div style={{ color: '#8d8d8d', fontSize: '0.75rem', textTransform: 'capitalize' }}>{sev}</div>
                </Tile>
              </Column>
            ))}
          </Grid>
        )}

        {/* Filters */}
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
          <Select
            id="filter-severity"
            labelText=""
            size="sm"
            value={filterSeverity}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFilterSeverity(e.target.value)}
            style={{ minWidth: '140px' }}
          >
            <SelectItem value="" text="All Severities" />
            <SelectItem value="warning" text="Warning" />
            <SelectItem value="error" text="Error" />
            <SelectItem value="critical" text="Critical" />
            <SelectItem value="fatal" text="Fatal" />
          </Select>
          <TextInput
            id="filter-source"
            labelText=""
            size="sm"
            placeholder="Filter by source..."
            value={filterSource}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFilterSource(e.target.value)}
            style={{ minWidth: '160px' }}
          />
          <Select
            id="filter-resolved"
            labelText=""
            size="sm"
            value={filterResolved}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFilterResolved(e.target.value)}
            style={{ minWidth: '140px' }}
          >
            <SelectItem value="" text="All Statuses" />
            <SelectItem value="false" text="Unresolved" />
            <SelectItem value="true" text="Resolved" />
          </Select>
        </div>

        {loading ? (
          <InlineLoading description="Loading errors..." />
        ) : rows.length === 0 ? (
          <Tile style={{ backgroundColor: '#262626', textAlign: 'center', padding: '2rem' }}>
            <CheckmarkFilled size={32} style={{ color: '#24a148' }} />
            <p style={{ color: '#c6c6c6', marginTop: '0.5rem' }}>No errors found</p>
          </Tile>
        ) : (
          <DataTable rows={rows} headers={headers} isSortable>
            {({ rows: tRows, headers: tHeaders, getTableProps, getHeaderProps, getRowProps, onInputChange }: any) => (
              <TableContainer>
                <TableToolbar>
                  <TableToolbarContent>
                    <TableToolbarSearch
                      onChange={(e: any) => {
                        onInputChange(e);
                        setSearchTerm(e.target?.value || '');
                      }}
                      placeholder="Search errors..."
                    />
                  </TableToolbarContent>
                </TableToolbar>
                <Table {...getTableProps()} size="sm">
                  <TableHead>
                    <TableRow>
                      {tHeaders.map((header: any) => (
                        <TableHeader key={header.key} {...getHeaderProps({ header })}>
                          {header.header}
                        </TableHeader>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {tRows.map((row: any) => {
                      const rawError = filteredErrors.find((e) => e.id === row.id);
                      return (
                        <TableRow key={row.id} {...getRowProps({ row })}>
                          {row.cells.map((cell: any) => {
                            if (cell.info.header === 'severity') {
                              return (
                                <TableCell key={cell.id}>
                                  <SeverityTag severity={cell.value} />
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'resolved') {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag type={cell.value === 'Yes' ? 'green' : 'red'} size="sm">
                                    {cell.value}
                                  </Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'actions') {
                              return (
                                <TableCell key={cell.id}>
                                  {rawError && !rawError.resolved && (
                                    <Button
                                      kind="ghost"
                                      size="sm"
                                      onClick={() => setResolveModal({ errorId: row.id, message: rawError.error_message })}
                                    >
                                      Resolve
                                    </Button>
                                  )}
                                </TableCell>
                              );
                            }
                            return <TableCell key={cell.id}>{cell.value}</TableCell>;
                          })}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </DataTable>
        )}

        {/* Resolve Modal */}
        <Modal
          open={!!resolveModal}
          onRequestClose={() => { setResolveModal(null); setResolveNotes(''); }}
          onRequestSubmit={handleResolve}
          modalHeading="Resolve Error"
          primaryButtonText={resolving ? 'Resolving...' : 'Resolve'}
          primaryButtonDisabled={!resolveNotes.trim() || resolving}
          secondaryButtonText="Cancel"
        >
          <p style={{ color: '#c6c6c6', fontSize: '0.875rem', marginBottom: '1rem' }}>
            {resolveModal?.message}
          </p>
          <TextArea
            id="resolve-notes"
            labelText="Resolution Notes"
            placeholder="Describe the resolution..."
            value={resolveNotes}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setResolveNotes(e.target.value)}
            rows={3}
          />
        </Modal>

        {/* Batch Resolve Modal */}
        <Modal
          open={batchResolveOpen}
          onRequestClose={() => { setBatchResolveOpen(false); setBatchNotes(''); }}
          onRequestSubmit={handleBatchResolve}
          modalHeading="Resolve All Unresolved Errors"
          primaryButtonText={batchResolving ? 'Resolving...' : `Resolve ${unresolvedCount} Error(s)`}
          primaryButtonDisabled={!batchNotes.trim() || batchResolving}
          secondaryButtonText="Cancel"
          danger
        >
          <p style={{ color: '#c6c6c6', fontSize: '0.875rem', marginBottom: '1rem' }}>
            This will mark all {unresolvedCount} unresolved errors as resolved.
          </p>
          <TextArea
            id="batch-notes"
            labelText="Resolution Notes"
            placeholder="Describe the batch resolution..."
            value={batchNotes}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setBatchNotes(e.target.value)}
            rows={3}
          />
        </Modal>
      </div>
    </Theme>
  );
}
