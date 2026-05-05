import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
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
  Tag,
  Button,
  TextInput,
  Select,
  SelectItem,
  InlineNotification,
  Loading,
} from '@carbon/react';
import { Logout, ArrowLeft } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { fieldAuditSDK } from '../lib/sdk';
import type { FieldAuditEntry } from '../sdk/index';

const actionTagType: Record<string, 'green' | 'blue' | 'red'> = {
  set: 'green',
  changed: 'blue',
  cleared: 'red',
};

const headers = [
  { key: 'field_key', header: 'Field' },
  { key: 'action', header: 'Action' },
  { key: 'before_value', header: 'Old Value' },
  { key: 'after_value', header: 'New Value' },
  { key: 'changed_by', header: 'Changed By' },
  { key: 'changed_at', header: 'When' },
  { key: 'ip_address', header: 'IP' },
];

export default function FieldAuditPage() {
  const navigate = useNavigate();
  const { caseId } = useParams<{ caseId: string }>();
  const { signOut } = useAuth();

  const [entries, setEntries] = useState<FieldAuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [fieldKeyFilter, setFieldKeyFilter] = useState('');
  const [submissionFilter, setSubmissionFilter] = useState('');

  const fetchAudit = useCallback(async () => {
    if (!caseId) return;
    setLoading(true);
    setError(null);
    try {
      const filters: Record<string, string> = {};
      if (fieldKeyFilter) filters.fieldKey = fieldKeyFilter;
      if (submissionFilter) filters.submissionId = submissionFilter;
      const data = await fieldAuditSDK.getFieldAudit(caseId, filters);
      setEntries(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load audit trail');
    } finally {
      setLoading(false);
    }
  }, [caseId, fieldKeyFilter, submissionFilter]);

  useEffect(() => {
    fetchAudit();
  }, [fetchAudit]);

  const truncate = (val: string | null, maxLen = 60): string => {
    if (!val) return '-';
    return val.length > maxLen ? val.substring(0, maxLen) + '...' : val;
  };

  const isDiscrepancy = (entry: FieldAuditEntry): boolean => {
    return entry.action === 'changed' && entry.before_value !== null && entry.before_value !== '';
  };

  const rows = entries.map((e) => ({
    id: e.id,
    field_key: e.field_key,
    action: e.action,
    before_value: truncate(e.before_value),
    after_value: truncate(e.after_value),
    changed_by: e.changed_by ? e.changed_by.substring(0, 16) + '...' : '-',
    changed_at: new Date(e.changed_at).toLocaleString(),
    ip_address: e.ip_address || '-',
    _raw: e,
  }));

  // Compute unique field keys for summary
  const uniqueFields = [...new Set(entries.map((e) => e.field_key))];
  const discrepancyCount = entries.filter(isDiscrepancy).length;

  return (
    <Theme theme="g100">
      <Header aria-label="Certus Terminal">
        <HeaderName prefix="Certus">Terminal Portal</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Logout" onClick={signOut}>
            <Logout />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
          <Button kind="ghost" size="sm" renderIcon={ArrowLeft} onClick={() => navigate(-1)}>
            Back
          </Button>
          <h2 style={{ margin: 0 }}>
            Field Audit Trail {caseId ? `- Case ${caseId.substring(0, 12)}...` : ''}
          </h2>
        </div>

        {/* Summary */}
        {!loading && entries.length > 0 && (
          <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
            <Tag type="blue" size="sm">
              {entries.length} change{entries.length !== 1 ? 's' : ''}
            </Tag>
            <Tag type="teal" size="sm">
              {uniqueFields.length} field{uniqueFields.length !== 1 ? 's' : ''}
            </Tag>
            {discrepancyCount > 0 && (
              <Tag type="red" size="sm">
                {discrepancyCount} value change{discrepancyCount !== 1 ? 's' : ''}
              </Tag>
            )}
          </div>
        )}

        {/* Filters */}
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
          <TextInput
            id="field-key-filter"
            labelText="Filter by Field Key"
            placeholder="e.g. bank_sort_code"
            value={fieldKeyFilter}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFieldKeyFilter(e.target.value)}
            size="sm"
          />
          <TextInput
            id="submission-filter"
            labelText="Filter by Submission ID"
            placeholder="e.g. dsub_..."
            value={submissionFilter}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSubmissionFilter(e.target.value)}
            size="sm"
          />
          <Button kind="tertiary" size="sm" onClick={fetchAudit} style={{ alignSelf: 'flex-end' }}>
            Apply
          </Button>
        </div>

        {error && (
          <InlineNotification kind="error" title="Error" subtitle={error} lowContrast style={{ marginBottom: '1rem' }} />
        )}

        {loading ? (
          <Loading withOverlay={false} description="Loading audit trail..." />
        ) : (
          <DataTable rows={rows} headers={headers}>
            {({ rows: tableRows, headers: tableHeaders, getTableProps, getHeaderProps, getRowProps }) => (
              <Table {...getTableProps()}>
                <TableHead>
                  <TableRow>
                    {tableHeaders.map((header) => (
                      <TableHeader {...getHeaderProps({ header })} key={header.key}>
                        {header.header}
                      </TableHeader>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {tableRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={headers.length} style={{ textAlign: 'center', padding: '2rem' }}>
                        No field audit entries found
                      </TableCell>
                    </TableRow>
                  ) : (
                    tableRows.map((row) => {
                      const rawEntry = entries.find((e) => e.id === row.id);
                      const highlight = rawEntry ? isDiscrepancy(rawEntry) : false;
                      return (
                        <TableRow
                          {...getRowProps({ row })}
                          key={row.id}
                          style={highlight ? { backgroundColor: 'rgba(218, 30, 40, 0.1)' } : undefined}
                        >
                          {row.cells.map((cell) => {
                            if (cell.info.header === 'action') {
                              return (
                                <TableCell key={cell.id}>
                                  <Tag type={actionTagType[cell.value] || 'gray'} size="sm">
                                    {cell.value}
                                  </Tag>
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'before_value' && highlight) {
                              return (
                                <TableCell key={cell.id} style={{ color: '#fa4d56' }}>
                                  {cell.value}
                                </TableCell>
                              );
                            }
                            if (cell.info.header === 'after_value' && highlight) {
                              return (
                                <TableCell key={cell.id} style={{ color: '#42be65' }}>
                                  {cell.value}
                                </TableCell>
                              );
                            }
                            return <TableCell key={cell.id}>{cell.value}</TableCell>;
                          })}
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            )}
          </DataTable>
        )}
      </div>
    </Theme>
  );
}
