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
  TextInput,
  TextArea,
  NumberInput,
  Dropdown,
  InlineLoading,
  InlineNotification,
} from '@carbon/react';
import { Logout, Add, Renew } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { portfolioSDK } from '../lib/sdk';
import type { PortfolioSynergy } from '../sdk/index';

const TYPE_LABELS: Record<string, string> = {
  cross_sell: 'Cross-Sell',
  shared_service_savings: 'Shared Service Savings',
  bulk_purchasing: 'Bulk Purchasing',
  talent_sharing: 'Talent Sharing',
  knowledge_transfer: 'Knowledge Transfer',
  technology_sharing: 'Technology Sharing',
  customer_referral: 'Customer Referral',
};

const STATUS_TAG: Record<string, 'blue' | 'green' | 'cyan' | 'gray' | 'warm-gray'> = {
  identified: 'blue',
  in_progress: 'cyan',
  realized: 'green',
  measured: 'green',
  cancelled: 'warm-gray',
};

const SYN_HEADERS = [
  { key: 'type', header: 'Type' },
  { key: 'title', header: 'Title' },
  { key: 'source', header: 'Source' },
  { key: 'target', header: 'Target' },
  { key: 'estimated', header: 'Estimated' },
  { key: 'actual', header: 'Actual' },
  { key: 'status', header: 'Status' },
  { key: 'created', header: 'Created' },
];

const SYNERGY_TYPES = Object.entries(TYPE_LABELS).map(([key, label]) => ({ id: key, label }));
const SYNERGY_STATUSES = [
  { id: 'identified', label: 'Identified' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'realized', label: 'Realized' },
  { id: 'measured', label: 'Measured' },
  { id: 'cancelled', label: 'Cancelled' },
];

function formatCurrency(value: number | null, currency: string): string {
  if (value === null || value === undefined) return '-';
  return `${currency} ${value.toLocaleString()}`;
}

export default function PortfolioSynergiesPage() {
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const [synergies, setSynergies] = useState<PortfolioSynergy[]>([]);
  const [stats, setStats] = useState<Array<Record<string, unknown>>>([]);
  const [currency, setCurrency] = useState('GBP');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form state
  const [formType, setFormType] = useState('cross_sell');
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formEstimated, setFormEstimated] = useState<number>(0);
  const [formActual, setFormActual] = useState<number>(0);
  const [formStatus, setFormStatus] = useState('identified');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await portfolioSDK.listSynergies();
      setSynergies(result.synergies);
      setStats(result.stats);
      setCurrency(result.currency);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load synergies');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleCreate = async () => {
    if (!formTitle || !formType) return;
    setSaving(true);
    try {
      await portfolioSDK.saveSynergy({
        synergy_type: formType,
        title: formTitle,
        description: formDesc || undefined,
        estimated_value: formEstimated || undefined,
        actual_value: formActual || undefined,
        status: formStatus,
      });
      setCreateOpen(false);
      setFormTitle('');
      setFormDesc('');
      setFormEstimated(0);
      setFormActual(0);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create synergy');
    } finally {
      setSaving(false);
    }
  };

  const totalEstimated = synergies.reduce((s, sy) => s + (sy.estimated_value || 0), 0);
  const totalRealized = synergies.reduce((s, sy) => s + (sy.actual_value || 0), 0);

  const rows = synergies.map((s) => ({
    id: s.id,
    type: TYPE_LABELS[s.synergy_type] || s.synergy_type,
    title: s.title,
    source: s.source_company_name || '-',
    target: s.target_company_name || '-',
    estimated: formatCurrency(s.estimated_value, s.currency_code || currency),
    actual: formatCurrency(s.actual_value, s.currency_code || currency),
    status: s.status,
    created: new Date(s.created_at).toLocaleDateString(),
  }));

  return (
    <Theme theme="g100">
      <Header aria-label="Portfolio Synergies">
        <HeaderName prefix="Certus">Synergies</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Logout" onClick={signOut}><Logout size={20} /></HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '3rem 2rem 2rem' }}>
        <Breadcrumb style={{ marginBottom: '1rem' }}>
          <BreadcrumbItem href="#" onClick={(e: React.MouseEvent) => { e.preventDefault(); navigate('/dashboard'); }}>Dashboard</BreadcrumbItem>
          <BreadcrumbItem href="#" onClick={(e: React.MouseEvent) => { e.preventDefault(); navigate('/admin/portfolio'); }}>Portfolio</BreadcrumbItem>
          <BreadcrumbItem isCurrentPage>Synergies</BreadcrumbItem>
        </Breadcrumb>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 600 }}>Portfolio Synergies</h1>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Button kind="ghost" size="sm" renderIcon={Renew} onClick={load}>Refresh</Button>
            <Button size="sm" renderIcon={Add} onClick={() => setCreateOpen(true)}>Create Synergy</Button>
          </div>
        </div>

        {error && <InlineNotification kind="error" title="Error" subtitle={error} style={{ marginBottom: '1rem' }} />}

        {/* Stats */}
        <Grid style={{ marginBottom: '1.5rem' }}>
          <Column lg={4} md={4} sm={4}>
            <Tile>
              <p style={{ color: '#c6c6c6', fontSize: '0.875rem' }}>Total Estimated Value</p>
              <p style={{ fontSize: '1.5rem', fontWeight: 600 }}>{formatCurrency(totalEstimated, currency)}</p>
            </Tile>
          </Column>
          <Column lg={4} md={4} sm={4}>
            <Tile>
              <p style={{ color: '#c6c6c6', fontSize: '0.875rem' }}>Total Realized Value</p>
              <p style={{ fontSize: '1.5rem', fontWeight: 600, color: '#198038' }}>{formatCurrency(totalRealized, currency)}</p>
            </Tile>
          </Column>
          <Column lg={4} md={4} sm={4}>
            <Tile>
              <p style={{ color: '#c6c6c6', fontSize: '0.875rem' }}>Total Synergies</p>
              <p style={{ fontSize: '1.5rem', fontWeight: 600 }}>{synergies.length}</p>
            </Tile>
          </Column>
          <Column lg={4} md={4} sm={4}>
            <Tile>
              <p style={{ color: '#c6c6c6', fontSize: '0.875rem' }}>Realization Rate</p>
              <p style={{ fontSize: '1.5rem', fontWeight: 600 }}>
                {totalEstimated > 0 ? `${Math.round((totalRealized / totalEstimated) * 100)}%` : '0%'}
              </p>
            </Tile>
          </Column>
        </Grid>

        {/* Type breakdown */}
        {stats.length > 0 && (
          <Tile style={{ marginBottom: '1.5rem' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>By Type</h3>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
              {stats.map((s) => (
                <Tag key={s.synergy_type as string} type="blue" size="md">
                  {TYPE_LABELS[s.synergy_type as string] || s.synergy_type}: {s.type_count as number} ({formatCurrency(Number(s.type_value || 0), currency)})
                </Tag>
              ))}
            </div>
          </Tile>
        )}

        {loading ? <InlineLoading description="Loading synergies..." /> : (
          <DataTable rows={rows} headers={SYN_HEADERS}>
            {({ rows: tableRows, headers, getTableProps, getHeaderProps, getRowProps, onInputChange }) => (
              <TableContainer title="Synergy Entries">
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
                            {cell.info.header === 'status' ? (
                              <Tag size="sm" type={STATUS_TAG[cell.value as string] || 'gray'}>{cell.value}</Tag>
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

        {/* Create Modal */}
        <Modal
          open={createOpen}
          onRequestClose={() => setCreateOpen(false)}
          onRequestSubmit={handleCreate}
          modalHeading="Create Synergy"
          primaryButtonText={saving ? 'Saving...' : 'Create'}
          primaryButtonDisabled={!formTitle || !formType || saving}
          secondaryButtonText="Cancel"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <Dropdown
              id="syn-type"
              titleText="Synergy Type"
              label="Select type..."
              items={SYNERGY_TYPES}
              onChange={({ selectedItem }: { selectedItem: { id: string } | null }) => setFormType(selectedItem?.id || 'cross_sell')}
            />
            <TextInput id="syn-title" labelText="Title" value={formTitle} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormTitle(e.target.value)} />
            <TextArea id="syn-desc" labelText="Description" value={formDesc} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormDesc(e.target.value)} />
            <NumberInput id="syn-estimated" label="Estimated Value" value={formEstimated} onChange={(_e: unknown, { value }: { value: number }) => setFormEstimated(value)} min={0} />
            <NumberInput id="syn-actual" label="Actual Value" value={formActual} onChange={(_e: unknown, { value }: { value: number }) => setFormActual(value)} min={0} />
            <Dropdown
              id="syn-status"
              titleText="Status"
              label="Select status..."
              items={SYNERGY_STATUSES}
              onChange={({ selectedItem }: { selectedItem: { id: string } | null }) => setFormStatus(selectedItem?.id || 'identified')}
            />
          </div>
        </Modal>
      </div>
    </Theme>
  );
}
