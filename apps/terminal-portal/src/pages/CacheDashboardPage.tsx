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
  TableContainer,
  Button,
  Tag,
  Modal,
  TextInput,
  NumberInput,
  InlineNotification,
  InlineLoading,
  Tile,
  ClickableTile,
} from '@carbon/react';
import {
  Logout,
  ArrowLeft,
  Renew,
  TrashCan,
  DataBase,
  ChartBar,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { cacheSDK } from '../lib/sdk';
import type { CacheStats, CacheConfigItem } from '../sdk/index';

export default function CacheDashboardPage() {
  const navigate = useNavigate();
  const { logout, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<CacheStats | null>(null);
  const [configs, setConfigs] = useState<CacheConfigItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Edit TTL modal
  const [editOpen, setEditOpen] = useState(false);
  const [editItem, setEditItem] = useState<CacheConfigItem | null>(null);
  const [editTTL, setEditTTL] = useState(0);
  const [editSaving, setEditSaving] = useState(false);

  // Invalidate modal
  const [invalidateOpen, setInvalidateOpen] = useState(false);
  const [invalidatePattern, setInvalidatePattern] = useState('');
  const [invalidating, setInvalidating] = useState(false);

  // Flush modal
  const [flushOpen, setFlushOpen] = useState(false);
  const [flushing, setFlushing] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsResult, configResult] = await Promise.all([
        cacheSDK.getStats(),
        cacheSDK.listConfig(),
      ]);
      setStats(statsResult);
      setConfigs(configResult.configs || []);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load cache data';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleEditTTL = (item: CacheConfigItem) => {
    setEditItem(item);
    setEditTTL(item.ttl_seconds);
    setEditOpen(true);
  };

  const handleSaveTTL = async () => {
    if (!editItem) return;
    setEditSaving(true);
    try {
      await cacheSDK.saveConfig(editItem.cache_type, editTTL, editItem.description || undefined);
      setSuccess(`TTL for ${editItem.cache_type} updated to ${editTTL}s`);
      setEditOpen(false);
      await loadData();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save';
      setError(message);
    } finally {
      setEditSaving(false);
    }
  };

  const handleInvalidate = async () => {
    if (!invalidatePattern.trim()) return;
    setInvalidating(true);
    try {
      const result = await cacheSDK.invalidatePattern(invalidatePattern.trim());
      setSuccess(`Invalidated ${result.keysRemoved} keys matching "${invalidatePattern}"`);
      setInvalidateOpen(false);
      setInvalidatePattern('');
      await loadData();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to invalidate';
      setError(message);
    } finally {
      setInvalidating(false);
    }
  };

  const handleFlush = async () => {
    setFlushing(true);
    try {
      const result = await cacheSDK.flushAll();
      setSuccess(`Flushed ${result.keysRemoved} keys from cache`);
      setFlushOpen(false);
      await loadData();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to flush cache';
      setError(message);
    } finally {
      setFlushing(false);
    }
  };

  const formatTTL = (seconds: number): string => {
    if (seconds < 60) return `${seconds}s`;
    if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
    return `${(seconds / 3600).toFixed(1)}h`;
  };

  const configHeaders = [
    { key: 'cache_type', header: 'Cache Type' },
    { key: 'ttl_seconds', header: 'TTL' },
    { key: 'description', header: 'Description' },
    { key: 'is_active', header: 'Active' },
    { key: 'actions', header: 'Actions' },
  ];

  const configRows = configs.map((c) => ({
    id: c.id,
    cache_type: c.cache_type,
    ttl_seconds: formatTTL(c.ttl_seconds),
    description: c.description || '-',
    is_active: c.is_active,
    actions: c,
  }));

  return (
    <Theme theme="g100">
      <div style={{ minHeight: '100vh', background: '#161616' }}>
        <Header aria-label="LAO Platform">
          <HeaderName prefix="">
            Cache Dashboard
          </HeaderName>
          <HeaderGlobalBar>
            <HeaderGlobalAction
              aria-label="Back"
              onClick={() => navigate('/dashboard')}
            >
              <ArrowLeft size={20} />
            </HeaderGlobalAction>
            <HeaderGlobalAction
              aria-label="Logout"
              onClick={logout}
            >
              <Logout size={20} />
            </HeaderGlobalAction>
          </HeaderGlobalBar>
        </Header>

        <div style={{ padding: '4rem 2rem 2rem' }}>
          {error && (
            <InlineNotification
              kind="error"
              title="Error"
              subtitle={error}
              onClose={() => setError(null)}
              style={{ marginBottom: '1rem' }}
            />
          )}

          {success && (
            <InlineNotification
              kind="success"
              title="Success"
              subtitle={success}
              onClose={() => setSuccess(null)}
              style={{ marginBottom: '1rem' }}
            />
          )}

          {loading ? (
            <InlineLoading description="Loading cache statistics..." />
          ) : (
            <>
              {/* Stats Tiles */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
                <Tile style={{ background: '#262626' }}>
                  <p style={{ color: '#c6c6c6', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Total Keys</p>
                  <p style={{ color: '#f4f4f4', fontSize: '2rem', fontWeight: 600 }}>{stats?.totalKeys ?? '-'}</p>
                </Tile>
                <Tile style={{ background: '#262626' }}>
                  <p style={{ color: '#c6c6c6', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Memory Used</p>
                  <p style={{ color: '#f4f4f4', fontSize: '2rem', fontWeight: 600 }}>{stats?.memoryUsed ?? '-'}</p>
                </Tile>
                <Tile style={{ background: '#262626' }}>
                  <p style={{ color: '#c6c6c6', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Hit Rate</p>
                  <p style={{ color: stats && stats.hitRate > 80 ? '#42be65' : stats && stats.hitRate > 50 ? '#f1c21b' : '#fa4d56', fontSize: '2rem', fontWeight: 600 }}>
                    {stats?.hitRate !== undefined ? `${stats.hitRate}%` : '-'}
                  </p>
                </Tile>
                <Tile style={{ background: '#262626' }}>
                  <p style={{ color: '#c6c6c6', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Hits / Misses</p>
                  <p style={{ color: '#f4f4f4', fontSize: '1.25rem', fontWeight: 600 }}>
                    {stats ? `${stats.hits.toLocaleString()} / ${stats.misses.toLocaleString()}` : '-'}
                  </p>
                </Tile>
                <Tile style={{ background: '#262626' }}>
                  <p style={{ color: '#c6c6c6', fontSize: '0.75rem', marginBottom: '0.25rem' }}>Redis Status</p>
                  <p style={{ fontSize: '1.25rem' }}>
                    {stats?.available ? (
                      <Tag type="green" size="sm">Connected</Tag>
                    ) : (
                      <Tag type="red" size="sm">Unavailable</Tag>
                    )}
                  </p>
                </Tile>
              </div>

              {/* Namespace Breakdown */}
              {stats?.namespaceCounts && Object.keys(stats.namespaceCounts).length > 0 && (
                <div style={{ marginBottom: '2rem' }}>
                  <h4 style={{ color: '#f4f4f4', marginBottom: '0.5rem' }}>Keys by Namespace</h4>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    {Object.entries(stats.namespaceCounts)
                      .sort(([, a], [, b]) => b - a)
                      .map(([ns, count]) => (
                        <ClickableTile
                          key={ns}
                          style={{ background: '#262626', padding: '0.5rem 1rem', minWidth: 'auto' }}
                          onClick={() => {
                            setInvalidatePattern(`${ns}:*`);
                            setInvalidateOpen(true);
                          }}
                        >
                          <span style={{ color: '#78a9ff', fontWeight: 500 }}>{ns}</span>
                          <span style={{ color: '#c6c6c6', marginLeft: '0.5rem' }}>{count}</span>
                        </ClickableTile>
                      ))}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
                <Button
                  kind="secondary"
                  size="sm"
                  renderIcon={Renew}
                  onClick={loadData}
                >
                  Refresh
                </Button>
                <Button
                  kind="tertiary"
                  size="sm"
                  renderIcon={DataBase}
                  onClick={() => setInvalidateOpen(true)}
                >
                  Invalidate Pattern
                </Button>
                {user?.role === 'platform_admin' && (
                  <Button
                    kind="danger--tertiary"
                    size="sm"
                    renderIcon={TrashCan}
                    onClick={() => setFlushOpen(true)}
                  >
                    Flush All
                  </Button>
                )}
              </div>

              {/* Config DataTable */}
              <DataTable rows={configRows} headers={configHeaders}>
                {({ rows, headers, getTableProps, getHeaderProps, getRowProps }: {
                  rows: Array<{ id: string; cells: Array<{ id: string; value: unknown; info: { header: string } }> }>;
                  headers: Array<{ key: string; header: string }>;
                  getTableProps: () => Record<string, unknown>;
                  getHeaderProps: (opts: { header: { key: string; header: string } }) => Record<string, unknown>;
                  getRowProps: (opts: { row: { id: string } }) => Record<string, unknown>;
                }) => (
                  <TableContainer title="Cache TTL Configuration" description="TTL values from cache_config table. Click Edit to change.">
                    <Table {...getTableProps()} size="lg">
                      <TableHead>
                        <TableRow>
                          {headers.map((header) => (
                            <TableHeader key={header.key} {...getHeaderProps({ header })}>
                              {header.header}
                            </TableHeader>
                          ))}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {rows.map((row) => (
                          <TableRow key={row.id} {...getRowProps({ row })}>
                            {row.cells.map((cell) => (
                              <TableCell key={cell.id}>
                                {cell.info.header === 'is_active' ? (
                                  cell.value ? (
                                    <Tag type="green" size="sm">Active</Tag>
                                  ) : (
                                    <Tag type="gray" size="sm">Inactive</Tag>
                                  )
                                ) : cell.info.header === 'actions' ? (
                                  <Button
                                    kind="ghost"
                                    size="sm"
                                    onClick={() => handleEditTTL(cell.value as CacheConfigItem)}
                                  >
                                    Edit TTL
                                  </Button>
                                ) : (
                                  String(cell.value ?? '-')
                                )}
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </DataTable>
            </>
          )}
        </div>

        {/* Edit TTL Modal */}
        <Modal
          open={editOpen}
          onRequestClose={() => setEditOpen(false)}
          onRequestSubmit={handleSaveTTL}
          modalHeading={`Edit TTL — ${editItem?.cache_type || ''}`}
          primaryButtonText={editSaving ? 'Saving...' : 'Save'}
          primaryButtonDisabled={editSaving}
          secondaryButtonText="Cancel"
        >
          <p style={{ marginBottom: '1rem', color: '#c6c6c6' }}>
            {editItem?.description || 'No description available.'}
          </p>
          <NumberInput
            id="edit-ttl"
            label="TTL (seconds)"
            value={editTTL}
            min={0}
            max={86400}
            step={10}
            onChange={(_e: unknown, state: { value: number }) => setEditTTL(state.value)}
          />
          <p style={{ marginTop: '0.5rem', color: '#a8a8a8', fontSize: '0.75rem' }}>
            Current: {editItem ? formatTTL(editItem.ttl_seconds) : '-'} | New: {formatTTL(editTTL)}
          </p>
        </Modal>

        {/* Invalidate Pattern Modal */}
        <Modal
          open={invalidateOpen}
          onRequestClose={() => { setInvalidateOpen(false); setInvalidatePattern(''); }}
          onRequestSubmit={handleInvalidate}
          modalHeading="Invalidate Cache Pattern"
          primaryButtonText={invalidating ? 'Invalidating...' : 'Invalidate'}
          primaryButtonDisabled={invalidating || !invalidatePattern.trim()}
          secondaryButtonText="Cancel"
        >
          <p style={{ marginBottom: '1rem', color: '#c6c6c6' }}>
            Enter a Redis key pattern. Examples: perm:tnt_default:*, i18n:*, ff:tnt_default:my_flag:*
          </p>
          <TextInput
            id="invalidate-pattern"
            labelText="Pattern"
            placeholder="namespace:tenant:*"
            value={invalidatePattern}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setInvalidatePattern(e.target.value)}
          />
        </Modal>

        {/* Flush All Modal */}
        <Modal
          open={flushOpen}
          onRequestClose={() => setFlushOpen(false)}
          onRequestSubmit={handleFlush}
          modalHeading="Flush Entire Cache"
          primaryButtonText={flushing ? 'Flushing...' : 'Flush All Keys'}
          primaryButtonDisabled={flushing}
          secondaryButtonText="Cancel"
          danger
        >
          <p style={{ color: '#fa4d56', marginBottom: '1rem' }}>
            This will remove ALL cached data from Redis. All subsequent requests will hit the database until the cache is rebuilt.
          </p>
          <p style={{ color: '#c6c6c6' }}>
            This action is irreversible. Only use this if you suspect cache corruption or need to force a full reload.
          </p>
        </Modal>
      </div>
    </Theme>
  );
}
