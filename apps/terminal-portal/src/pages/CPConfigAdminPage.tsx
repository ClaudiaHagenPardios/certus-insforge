import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  DataTable, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, TableContainer,
  Button, Tag, InlineNotification, InlineLoading, Tile, Modal, TextInput, TextArea,
  Tabs, TabList, Tab, TabPanels, TabPanel, Toggle,
} from '@carbon/react';
import { Logout, ArrowLeft, Renew, Add, Checkmark, Settings } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { cpDeliveryRulesSDK, cpCorrectionAdminSDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { AllowedFileType, CPCorrectionRequest } from '../sdk/index';

export default function CPConfigAdminPage() {
  usePageTracking('cp-config-admin');
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fileTypes, setFileTypes] = useState<AllowedFileType[]>([]);
  const [corrections, setCorrections] = useState<CPCorrectionRequest[]>([]);
  const [totalCorrections, setTotalCorrections] = useState(0);
  const [holidays, setHolidays] = useState<unknown[]>([]);

  // Create correction modal
  const [showCreateCorrection, setShowCreateCorrection] = useState(false);
  const [corrCaseId, setCorrCaseId] = useState('');
  const [corrType, setCorrType] = useState('resubmit_document');
  const [corrReason, setCorrReason] = useState('');
  const [corrInstructions, setCorrInstructions] = useState('');
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [ftRes, corrRes, calRes] = await Promise.all([
        cpDeliveryRulesSDK.listFileTypes().catch(() => ({ fileTypes: [] })),
        cpCorrectionAdminSDK.list({ status: 'pending' }).catch(() => ({ requests: [], total: 0 })),
        cpDeliveryRulesSDK.listCalendar('UK', 2026).catch(() => ({ holidays: [] })),
      ]);
      setFileTypes(ftRes.fileTypes as AllowedFileType[]);
      setCorrections(corrRes.requests as CPCorrectionRequest[]);
      setTotalCorrections(corrRes.total);
      setHolidays(calRes.holidays);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleCreateCorrection = async () => {
    if (!corrCaseId || !corrReason) return;
    setCreating(true);
    try {
      await cpCorrectionAdminSDK.create({
        caseId: corrCaseId, requestType: corrType, reason: corrReason,
        instructions: corrInstructions || undefined,
      });
      setShowCreateCorrection(false);
      setCorrCaseId(''); setCorrReason(''); setCorrInstructions('');
      loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
    } finally {
      setCreating(false);
    }
  };

  const handleResolveCorrection = async (id: string) => {
    await cpCorrectionAdminSDK.resolve(id);
    setCorrections(prev => prev.filter(c => c.id !== id));
  };

  const categories = [...new Set(fileTypes.map(ft => ft.category))].sort();

  return (
    <Theme theme="g100">
      <Header aria-label="CP Config Admin">
        <HeaderName prefix="">CP Portal Configuration</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/dashboard')}><ArrowLeft size={20} /></HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}><Logout size={20} /></HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem 2rem', maxWidth: 1400, margin: '0 auto' }}>
        {error && <InlineNotification kind="error" title="Error" subtitle={error} onClose={() => setError(null)} style={{ marginBottom: '1rem' }} />}

        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
          <Button kind="primary" size="sm" renderIcon={Add} onClick={() => setShowCreateCorrection(true)}>Create Correction Request</Button>
          <Button kind="ghost" size="sm" renderIcon={Renew} onClick={loadData} disabled={loading}>Refresh</Button>
        </div>

        {loading ? <InlineLoading description="Loading CP config..." /> : (
          <>
            {/* Summary */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
              <Tile><div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>File Types</div><div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{fileTypes.length}</div></Tile>
              <Tile><div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Categories</div><div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{categories.length}</div></Tile>
              <Tile style={{ borderLeft: totalCorrections > 0 ? '4px solid #ff832b' : undefined }}>
                <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>Pending Corrections</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{totalCorrections}</div>
              </Tile>
              <Tile><div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>UK Holidays 2026</div><div style={{ fontSize: '1.5rem', fontWeight: 600 }}>{holidays.length}</div></Tile>
            </div>

            <Tabs>
              <TabList aria-label="CP Config tabs">
                <Tab>Allowed File Types ({fileTypes.length})</Tab>
                <Tab>Pending Corrections ({totalCorrections})</Tab>
                <Tab>Delivery Calendar</Tab>
              </TabList>
              <TabPanels>
                {/* File Types */}
                <TabPanel>
                  <DataTable
                    rows={fileTypes.map(ft => ({ ...ft, id: ft.id }))}
                    headers={[
                      { key: 'extension', header: 'Extension' },
                      { key: 'display_name', header: 'Name' },
                      { key: 'mime_type', header: 'MIME Type' },
                      { key: 'category', header: 'Category' },
                      { key: 'max_file_size_mb', header: 'Max Size (MB)' },
                      { key: 'allowed_portals', header: 'Portals' },
                      { key: 'is_active', header: 'Active' },
                    ]}
                    isSortable size="sm"
                  >
                    {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                      <TableContainer><Table {...getTableProps()}>
                        <TableHead><TableRow>{headers.map(h => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}</TableRow></TableHead>
                        <TableBody>{rows.map(row => (
                          <TableRow {...getRowProps({ row })} key={row.id}>
                            {row.cells.map(cell => (
                              <TableCell key={cell.id}>
                                {cell.info.header === 'extension' ? <code style={{ fontWeight: 600 }}>{cell.value}</code> :
                                 cell.info.header === 'category' ? <Tag size="sm" type="teal">{cell.value}</Tag> :
                                 cell.info.header === 'allowed_portals' ? (Array.isArray(cell.value) ? cell.value.map((p: string) => <Tag key={p} size="sm" type="blue" style={{ marginRight: 2 }}>{p}</Tag>) : '—') :
                                 cell.info.header === 'is_active' ? <Tag size="sm" type={cell.value ? 'green' : 'warm-gray'}>{cell.value ? 'Active' : 'Inactive'}</Tag> :
                                 cell.info.header === 'mime_type' ? <span style={{ fontSize: '0.7rem', fontFamily: 'monospace' }}>{cell.value}</span> :
                                 cell.value ?? '—'}
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}</TableBody>
                      </Table></TableContainer>
                    )}
                  </DataTable>
                </TabPanel>

                {/* Corrections */}
                <TabPanel>
                  {corrections.length === 0 ? <Tile><p style={{ opacity: 0.6 }}>No pending correction requests.</p></Tile> : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {corrections.map(c => (
                        <Tile key={c.id} style={{ borderLeft: '4px solid #ff832b' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <div>
                              <div style={{ display: 'flex', gap: 8, marginBottom: 4 }}>
                                <Tag size="sm" type="warm-gray">{c.request_type}</Tag>
                                <Tag size="sm" type="red">{c.status}</Tag>
                                <span style={{ fontSize: '0.7rem', fontFamily: 'monospace', opacity: 0.5 }}>Case: {c.cp_case_id?.substring(0, 12)}...</span>
                              </div>
                              <p style={{ fontSize: '0.85rem', fontWeight: 600 }}>{c.reason}</p>
                              <div style={{ fontSize: '0.7rem', opacity: 0.5, marginTop: 4 }}>Created: {new Date(c.created_at).toLocaleString()}</div>
                            </div>
                            <Button kind="ghost" size="sm" renderIcon={Checkmark} onClick={() => handleResolveCorrection(c.id)}>Resolve</Button>
                          </div>
                        </Tile>
                      ))}
                    </div>
                  )}
                </TabPanel>

                {/* Calendar */}
                <TabPanel>
                  {holidays.length === 0 ? <Tile><p style={{ opacity: 0.6 }}>No holidays configured.</p></Tile> : (
                    <DataTable
                      rows={(holidays as { id: string; calendar_date: string; holiday_name: string; holiday_type: string }[]).map(h => ({ ...h, id: h.id }))}
                      headers={[
                        { key: 'calendar_date', header: 'Date' },
                        { key: 'holiday_name', header: 'Holiday' },
                        { key: 'holiday_type', header: 'Type' },
                      ]}
                      isSortable size="sm"
                    >
                      {({ rows, headers, getTableProps, getHeaderProps, getRowProps }) => (
                        <TableContainer><Table {...getTableProps()}>
                          <TableHead><TableRow>{headers.map(h => <TableHeader {...getHeaderProps({ header: h })} key={h.key}>{h.header}</TableHeader>)}</TableRow></TableHead>
                          <TableBody>{rows.map(row => (
                            <TableRow {...getRowProps({ row })} key={row.id}>
                              {row.cells.map(cell => (
                                <TableCell key={cell.id}>
                                  {cell.info.header === 'holiday_type' ? <Tag size="sm" type="cool-gray">{cell.value}</Tag> :
                                   cell.value ?? '—'}
                                </TableCell>
                              ))}
                            </TableRow>
                          ))}</TableBody>
                        </Table></TableContainer>
                      )}
                    </DataTable>
                  )}
                </TabPanel>
              </TabPanels>
            </Tabs>
          </>
        )}

        {/* Create Correction Modal */}
        <Modal open={showCreateCorrection} onRequestClose={() => setShowCreateCorrection(false)}
          modalHeading="Create Correction Request" primaryButtonText={creating ? 'Creating...' : 'Create'}
          secondaryButtonText="Cancel" onRequestSubmit={handleCreateCorrection}
          primaryButtonDisabled={creating || !corrCaseId || !corrReason}>
          <TextInput id="corr-case" labelText="Case ID" value={corrCaseId}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCorrCaseId(e.target.value)} placeholder="cp_case_..." />
          <div style={{ marginTop: 16, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {['resubmit_document', 'correct_data', 'provide_missing', 'clarify_discrepancy'].map(t => (
              <Button key={t} kind={corrType === t ? 'primary' : 'tertiary'} size="sm" onClick={() => setCorrType(t)}>{t.replace(/_/g, ' ')}</Button>
            ))}
          </div>
          <TextArea id="corr-reason" labelText="Reason" value={corrReason}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setCorrReason(e.target.value)}
            placeholder="Describe what needs to be corrected..." rows={3} style={{ marginTop: 16 }} />
          <TextArea id="corr-instructions" labelText="Instructions for Director (optional)" value={corrInstructions}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setCorrInstructions(e.target.value)}
            placeholder="Step-by-step instructions..." rows={3} style={{ marginTop: 16 }} />
        </Modal>
      </div>
    </Theme>
  );
}
