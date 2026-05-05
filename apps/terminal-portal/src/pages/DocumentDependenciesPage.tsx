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
  Tag,
  Button,
  Modal,
  Select,
  SelectItem,
  TextInput,
  TextArea,
  InlineNotification,
  Loading,
} from '@carbon/react';
import { Logout, ArrowLeft, Add, TrashCan } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { documentDependencySDK, documentSDK } from '../lib/sdk';
import type { DocumentDependency, DocumentDependencyInput, DocumentTemplate } from '../sdk/index';

const depTypeLabels: Record<string, string> = {
  must_complete: 'Must Complete',
  must_approve: 'Must Approve',
  must_exist: 'Must Exist',
};

const depTypeTagType: Record<string, 'red' | 'magenta' | 'blue'> = {
  must_complete: 'magenta',
  must_approve: 'red',
  must_exist: 'blue',
};

const headers = [
  { key: 'template_name', header: 'Template' },
  { key: 'depends_on_template_name', header: 'Depends On' },
  { key: 'dependency_type', header: 'Type' },
  { key: 'jurisdiction', header: 'Jurisdiction' },
  { key: 'description', header: 'Description' },
  { key: 'actions', header: 'Actions' },
];

export default function DocumentDependenciesPage() {
  const navigate = useNavigate();
  const { signOut } = useAuth();

  const [deps, setDeps] = useState<DocumentDependency[]>([]);
  const [templates, setTemplates] = useState<DocumentTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionResult, setActionResult] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editDep, setEditDep] = useState<DocumentDependencyInput>({
    template_id: '',
    depends_on_template_id: '',
    dependency_type: 'must_complete',
    description: '',
    jurisdiction: 'UK',
  });
  const [saving, setSaving] = useState(false);

  // Delete
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [depsData, templatesData] = await Promise.all([
        documentDependencySDK.listDependencies(),
        documentSDK.listTemplates().then((r) => r.templates),
      ]);
      setDeps(depsData);
      setTemplates(templatesData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSave = async () => {
    setSaving(true);
    setActionResult(null);
    try {
      if (editDep.template_id === editDep.depends_on_template_id) {
        setActionResult({ kind: 'error', text: 'A template cannot depend on itself' });
        setSaving(false);
        return;
      }
      await documentDependencySDK.saveDependency(editDep);
      setActionResult({ kind: 'success', text: editDep.id ? 'Dependency updated' : 'Dependency created' });
      setModalOpen(false);
      fetchData();
    } catch (err) {
      setActionResult({ kind: 'error', text: err instanceof Error ? err.message : 'Failed to save dependency' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setActionResult(null);
    try {
      await documentDependencySDK.deleteDependency(deleteId);
      setActionResult({ kind: 'success', text: 'Dependency removed' });
      setDeleteOpen(false);
      setDeleteId(null);
      fetchData();
    } catch (err) {
      setActionResult({ kind: 'error', text: err instanceof Error ? err.message : 'Failed to delete dependency' });
    }
  };

  const rows = deps.map((d) => ({
    id: d.id,
    template_name: d.template_name || d.template_key || 'Unknown',
    depends_on_template_name: d.depends_on_template_name || d.depends_on_template_key || 'Unknown',
    dependency_type: d.dependency_type,
    jurisdiction: d.jurisdiction || 'UK',
    description: d.description || '-',
    actions: d.id,
  }));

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
          <Button kind="ghost" size="sm" renderIcon={ArrowLeft} onClick={() => navigate('/dashboard')}>
            Back
          </Button>
          <h2 style={{ margin: 0 }}>Document Dependencies</h2>
          <div style={{ flex: 1 }} />
          <Button
            size="sm"
            renderIcon={Add}
            onClick={() => {
              setEditDep({
                template_id: '',
                depends_on_template_id: '',
                dependency_type: 'must_complete',
                description: '',
                jurisdiction: 'UK',
              });
              setModalOpen(true);
            }}
          >
            New Dependency
          </Button>
        </div>

        {actionResult && (
          <InlineNotification
            kind={actionResult.kind === 'success' ? 'success' : 'error'}
            title={actionResult.kind === 'success' ? 'Success' : 'Error'}
            subtitle={actionResult.text}
            lowContrast
            onCloseButtonClick={() => setActionResult(null)}
            style={{ marginBottom: '1rem' }}
          />
        )}

        {error && (
          <InlineNotification kind="error" title="Error" subtitle={error} lowContrast style={{ marginBottom: '1rem' }} />
        )}

        {loading ? (
          <Loading withOverlay={false} description="Loading dependencies..." />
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
                        No document dependencies configured
                      </TableCell>
                    </TableRow>
                  ) : (
                    tableRows.map((row) => (
                      <TableRow {...getRowProps({ row })} key={row.id}>
                        {row.cells.map((cell) => {
                          if (cell.info.header === 'dependency_type') {
                            return (
                              <TableCell key={cell.id}>
                                <Tag type={depTypeTagType[cell.value] || 'gray'} size="sm">
                                  {depTypeLabels[cell.value] || cell.value}
                                </Tag>
                              </TableCell>
                            );
                          }
                          if (cell.info.header === 'actions') {
                            return (
                              <TableCell key={cell.id}>
                                <Button
                                  kind="ghost"
                                  size="sm"
                                  renderIcon={TrashCan}
                                  hasIconOnly
                                  iconDescription="Delete"
                                  onClick={() => {
                                    setDeleteId(row.id);
                                    setDeleteOpen(true);
                                  }}
                                />
                              </TableCell>
                            );
                          }
                          return <TableCell key={cell.id}>{cell.value}</TableCell>;
                        })}
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            )}
          </DataTable>
        )}

        {!loading && deps.length > 0 && (
          <div style={{ marginTop: '1rem', fontSize: '0.875rem', color: '#c6c6c6' }}>
            {deps.length} dependenc{deps.length !== 1 ? 'ies' : 'y'} configured
          </div>
        )}
      </div>

      {/* Create Modal */}
      <Modal
        open={modalOpen}
        onRequestClose={() => setModalOpen(false)}
        modalHeading="New Document Dependency"
        primaryButtonText={saving ? 'Saving...' : 'Save'}
        secondaryButtonText="Cancel"
        onRequestSubmit={handleSave}
        primaryButtonDisabled={saving || !editDep.template_id || !editDep.depends_on_template_id}
        size="md"
      >
        <div style={{ display: 'grid', gap: '1rem', padding: '1rem 0' }}>
          <Select
            id="template-id"
            labelText="Template (requires...)"
            value={editDep.template_id}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
              setEditDep((prev) => ({ ...prev, template_id: e.target.value }))
            }
          >
            <SelectItem value="" text="Select template..." />
            {templates.map((t) => (
              <SelectItem key={t.id} value={t.id} text={`${t.template_name} (${t.template_key})`} />
            ))}
          </Select>
          <Select
            id="depends-on"
            labelText="Depends On"
            value={editDep.depends_on_template_id}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
              setEditDep((prev) => ({ ...prev, depends_on_template_id: e.target.value }))
            }
          >
            <SelectItem value="" text="Select dependency..." />
            {templates.map((t) => (
              <SelectItem key={t.id} value={t.id} text={`${t.template_name} (${t.template_key})`} />
            ))}
          </Select>
          <Select
            id="dep-type"
            labelText="Dependency Type"
            value={editDep.dependency_type || 'must_complete'}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
              setEditDep((prev) => ({ ...prev, dependency_type: e.target.value }))
            }
          >
            <SelectItem value="must_exist" text="Must Exist" />
            <SelectItem value="must_complete" text="Must Complete" />
            <SelectItem value="must_approve" text="Must Approve" />
          </Select>
          <TextInput
            id="jurisdiction"
            labelText="Jurisdiction"
            value={editDep.jurisdiction || 'UK'}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              setEditDep((prev) => ({ ...prev, jurisdiction: e.target.value }))
            }
          />
          <TextArea
            id="dep-description"
            labelText="Description"
            placeholder="Explain why this dependency exists..."
            value={editDep.description || ''}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
              setEditDep((prev) => ({ ...prev, description: e.target.value }))
            }
            rows={2}
          />
        </div>
      </Modal>

      {/* Delete Confirmation */}
      <Modal
        open={deleteOpen}
        onRequestClose={() => {
          setDeleteOpen(false);
          setDeleteId(null);
        }}
        modalHeading="Remove Dependency"
        primaryButtonText="Remove"
        secondaryButtonText="Cancel"
        onRequestSubmit={handleDelete}
        danger
        size="sm"
      >
        <p style={{ padding: '1rem 0' }}>
          This will deactivate this dependency relationship.
        </p>
      </Modal>
    </Theme>
  );
}
