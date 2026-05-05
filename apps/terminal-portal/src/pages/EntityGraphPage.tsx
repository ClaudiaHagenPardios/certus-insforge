/**
 * Entity Graph — Terminal Portal
 * CS-PGE-TRM-ENTITY-GRAPH
 *
 * Visualizes entity relationships (directors, shareholders, beneficial owners)
 * for a company or case. Subgraph rendering, ownership chains, conflict detection.
 * Terminal-only — Rule 10.
 */

import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  Button, Tag, InlineNotification, InlineLoading, Tile, TextInput, Select, SelectItem,
  DataTable, Table, TableHead, TableRow, TableHeader, TableBody, TableCell, TableContainer,
  Modal,
  Tabs, TabList, Tab, TabPanels, TabPanel,
  StructuredListWrapper, StructuredListHead, StructuredListRow, StructuredListCell, StructuredListBody,
} from '@carbon/react';
import {
  Logout, ArrowLeft, Renew, Search, Warning, Checkmark, Network_3,
  UserMultiple, Enterprise, ChartRelationship,
} from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { graphSDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { GraphNode, GraphEdge, SubgraphResult, OwnershipEntry, ConflictResult } from '../sdk/index';

const NODE_TYPE_COLORS: Record<string, string> = {
  company: 'blue',
  person: 'teal',
  fund: 'purple',
  trust: 'magenta',
  government: 'cyan',
  unknown: 'gray',
};

const REL_TYPE_LABELS: Record<string, string> = {
  owns: 'Owns',
  directs: 'Director of',
  controls: 'Controls',
  beneficial_owner_of: 'Beneficial Owner of',
  creditor_of: 'Creditor of',
  debtor_of: 'Debtor of',
  related_to: 'Related to',
  affiliated_with: 'Affiliated with',
  former_director_of: 'Former Director of',
};

function nodeTypeTag(type: string) {
  return <Tag type={(NODE_TYPE_COLORS[type] ?? 'gray') as Parameters<typeof Tag>[0]['type']}>{type}</Tag>;
}

export default function EntityGraphPage() {
  usePageTracking('entity-graph');
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchType, setSearchType] = useState('');
  const [searchResults, setSearchResults] = useState<GraphNode[]>([]);
  const [searching, setSearching] = useState(false);

  // Selected node
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [subgraph, setSubgraph] = useState<SubgraphResult | null>(null);
  const [ownershipChain, setOwnershipChain] = useState<OwnershipEntry[]>([]);
  const [ubos, setUbos] = useState<OwnershipEntry[]>([]);

  // Conflict detection
  const [conflictNodeA, setConflictNodeA] = useState('');
  const [conflictNodeB, setConflictNodeB] = useState('');
  const [conflicts, setConflicts] = useState<ConflictResult[]>([]);
  const [detectingConflicts, setDetectingConflicts] = useState(false);

  // Import modal
  const [showImport, setShowImport] = useState(false);
  const [importEnrichmentId, setImportEnrichmentId] = useState('');
  const [importEntityId, setImportEntityId] = useState('');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<Record<string, unknown> | null>(null);

  const handleSearch = useCallback(async () => {
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    setError(null);
    try {
      const res = await graphSDK.searchNodes(searchQuery, searchType || undefined);
      setSearchResults(res.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setSearching(false);
    }
  }, [searchQuery, searchType]);

  const handleSelectNode = useCallback(async (node: GraphNode) => {
    setSelectedNode(node);
    setLoading(true);
    setError(null);
    try {
      const [subRes, ownerRes] = await Promise.all([
        graphSDK.getSubgraph(node.id, 2),
        node.node_type === 'company'
          ? graphSDK.getOwnershipChain(node.id)
          : Promise.resolve(null),
      ]);
      setSubgraph(subRes);
      if (ownerRes) {
        setOwnershipChain(ownerRes.ownership_chain);
        setUbos(ownerRes.ultimate_beneficial_owners);
      } else {
        setOwnershipChain([]);
        setUbos([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load graph');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleDetectConflicts = async () => {
    if (!conflictNodeA || !conflictNodeB) return;
    setDetectingConflicts(true);
    setError(null);
    try {
      const res = await graphSDK.detectConflicts([conflictNodeA, conflictNodeB]);
      setConflicts(res.conflicts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conflict detection failed');
    } finally {
      setDetectingConflicts(false);
    }
  };

  const handleImport = async () => {
    if (!importEnrichmentId) return;
    setImporting(true);
    try {
      const res = await graphSDK.importEnrichment(importEnrichmentId, 'company', importEntityId || undefined);
      setImportResult(res as unknown as Record<string, unknown>);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  return (
    <Theme theme="g100">
      <Header aria-label="LAO Platform">
        <HeaderName prefix="Certus">Entity Graph</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/admin')}>
            <ArrowLeft size={20} />
          </HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}>
            <Logout size={20} />
          </HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ paddingTop: '3rem', padding: '3rem 1rem 1rem' }}>
        {error && (
          <InlineNotification kind="error" title="Error" subtitle={error}
            onCloseButtonClick={() => setError(null)} style={{ marginBottom: '1rem' }} />
        )}

        <Tabs>
          <TabList aria-label="Graph tabs">
            <Tab><Network_3 size={16} /> Search & Explore</Tab>
            <Tab><ChartRelationship size={16} /> Conflict Detection</Tab>
            <Tab><Enterprise size={16} /> Import Enrichment</Tab>
          </TabList>

          <TabPanels>
            {/* ── Search & Explore Tab ──────────────────────────────────── */}
            <TabPanel>
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', alignItems: 'flex-end' }}>
                <TextInput
                  id="graph-search"
                  labelText="Search entities"
                  placeholder="Name or external ID..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleSearch()}
                  style={{ flex: 1 }}
                />
                <Select id="graph-type-filter" labelText="Type" value={searchType}
                  onChange={e => setSearchType(e.target.value)} style={{ width: 160 }}>
                  <SelectItem value="" text="All types" />
                  <SelectItem value="company" text="Company" />
                  <SelectItem value="person" text="Person" />
                  <SelectItem value="fund" text="Fund" />
                  <SelectItem value="trust" text="Trust" />
                </Select>
                <Button renderIcon={Search} onClick={handleSearch} disabled={searching || searchQuery.length < 2}>
                  {searching ? 'Searching...' : 'Search'}
                </Button>
              </div>

              {/* Search Results */}
              {searchResults.length > 0 && (
                <div style={{ marginBottom: '1.5rem' }}>
                  <h4 style={{ marginBottom: '0.5rem' }}>Search Results ({searchResults.length})</h4>
                  <StructuredListWrapper ariaLabel="Search results">
                    <StructuredListHead>
                      <StructuredListRow head>
                        <StructuredListCell head>Name</StructuredListCell>
                        <StructuredListCell head>Type</StructuredListCell>
                        <StructuredListCell head>External ID</StructuredListCell>
                        <StructuredListCell head>Verified</StructuredListCell>
                        <StructuredListCell head>Actions</StructuredListCell>
                      </StructuredListRow>
                    </StructuredListHead>
                    <StructuredListBody>
                      {searchResults.map(node => (
                        <StructuredListRow key={node.id}>
                          <StructuredListCell><strong>{node.name}</strong></StructuredListCell>
                          <StructuredListCell>{nodeTypeTag(node.node_type)}</StructuredListCell>
                          <StructuredListCell>{node.external_id || '—'}</StructuredListCell>
                          <StructuredListCell>
                            {node.verified ? <Tag type="green"><Checkmark size={12} /> Yes</Tag> : <Tag type="gray">No</Tag>}
                          </StructuredListCell>
                          <StructuredListCell>
                            <Button size="sm" kind="ghost" onClick={() => handleSelectNode(node)}>
                              View Graph
                            </Button>
                          </StructuredListCell>
                        </StructuredListRow>
                      ))}
                    </StructuredListBody>
                  </StructuredListWrapper>
                </div>
              )}

              {/* Selected Node Subgraph */}
              {loading && <InlineLoading description="Loading subgraph..." />}

              {selectedNode && subgraph && !loading && (
                <div>
                  {/* Node Info */}
                  <Tile style={{ marginBottom: '1rem' }}>
                    <div style={{ display: 'flex', gap: '2rem', alignItems: 'center' }}>
                      <div>
                        <h3>{selectedNode.name}</h3>
                        <p style={{ color: '#8d8d8d' }}>{nodeTypeTag(selectedNode.node_type)} {selectedNode.external_id || ''}</p>
                      </div>
                      <div>
                        <p style={{ fontSize: 12, color: '#8d8d8d' }}>Connected Nodes</p>
                        <p style={{ fontSize: 28, fontWeight: 600 }}>{subgraph.node_count}</p>
                      </div>
                      <div>
                        <p style={{ fontSize: 12, color: '#8d8d8d' }}>Relationships</p>
                        <p style={{ fontSize: 28, fontWeight: 600 }}>{subgraph.edge_count}</p>
                      </div>
                      {ubos.length > 0 && (
                        <div>
                          <p style={{ fontSize: 12, color: '#8d8d8d' }}>UBOs ({'>'}25%)</p>
                          <p style={{ fontSize: 28, fontWeight: 600, color: '#f1c21b' }}>{ubos.length}</p>
                        </div>
                      )}
                    </div>
                  </Tile>

                  {/* Subgraph Visualization (Nodes + Edges Tables) */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                    <Tile>
                      <h4 style={{ marginBottom: '0.5rem' }}><UserMultiple size={16} /> Nodes ({subgraph.node_count})</h4>
                      {subgraph.nodes.slice(0, 20).map(n => (
                        <div key={n.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid #393939' }}>
                          <span>
                            {nodeTypeTag(n.node_type)} {n.name}
                            {n.verified && <Checkmark size={12} style={{ color: '#42be65', marginLeft: 4 }} />}
                          </span>
                          <Button size="sm" kind="ghost" onClick={() => handleSelectNode(n as GraphNode)}>→</Button>
                        </div>
                      ))}
                      {subgraph.node_count > 20 && <p style={{ color: '#6f6f6f', marginTop: 8 }}>+{subgraph.node_count - 20} more</p>}
                    </Tile>

                    <Tile>
                      <h4 style={{ marginBottom: '0.5rem' }}><ChartRelationship size={16} /> Edges ({subgraph.edge_count})</h4>
                      {subgraph.edges.slice(0, 20).map(e => {
                        const sourceNode = subgraph.nodes.find(n => n.id === e.source_node_id);
                        const targetNode = subgraph.nodes.find(n => n.id === e.target_node_id);
                        return (
                          <div key={e.id} style={{ padding: '4px 0', borderBottom: '1px solid #393939', fontSize: 13 }}>
                            <strong>{sourceNode?.name || '?'}</strong>
                            {' → '}
                            <Tag type="outline" size="sm">{REL_TYPE_LABELS[e.relationship_type] || e.relationship_type}</Tag>
                            {' → '}
                            <strong>{targetNode?.name || '?'}</strong>
                            {e.ownership_pct != null && <span style={{ color: '#78a9ff' }}> ({e.ownership_pct}%)</span>}
                          </div>
                        );
                      })}
                    </Tile>
                  </div>

                  {/* Ownership Chain (for companies) */}
                  {ownershipChain.length > 0 && (
                    <Tile style={{ marginBottom: '1rem' }}>
                      <h4 style={{ marginBottom: '0.5rem' }}>Ownership Chain</h4>
                      <StructuredListWrapper ariaLabel="Ownership chain">
                        <StructuredListHead>
                          <StructuredListRow head>
                            <StructuredListCell head>Owner</StructuredListCell>
                            <StructuredListCell head>Type</StructuredListCell>
                            <StructuredListCell head>Direct %</StructuredListCell>
                            <StructuredListCell head>Effective %</StructuredListCell>
                            <StructuredListCell head>Hops</StructuredListCell>
                            <StructuredListCell head>UBO</StructuredListCell>
                          </StructuredListRow>
                        </StructuredListHead>
                        <StructuredListBody>
                          {ownershipChain.map((o, i) => (
                            <StructuredListRow key={i}>
                              <StructuredListCell><strong>{o.name}</strong></StructuredListCell>
                              <StructuredListCell>{nodeTypeTag(o.node_type)}</StructuredListCell>
                              <StructuredListCell>{o.direct_pct?.toFixed(1) ?? '—'}%</StructuredListCell>
                              <StructuredListCell style={{ fontWeight: 600 }}>{o.effective_pct?.toFixed(1) ?? '—'}%</StructuredListCell>
                              <StructuredListCell>{o.depth}</StructuredListCell>
                              <StructuredListCell>
                                {o.is_ubo ? <Tag type="red">UBO</Tag> : o.has_significant_control ? <Tag type="warm-gray">Control</Tag> : '—'}
                              </StructuredListCell>
                            </StructuredListRow>
                          ))}
                        </StructuredListBody>
                      </StructuredListWrapper>
                    </Tile>
                  )}
                </div>
              )}
            </TabPanel>

            {/* ── Conflict Detection Tab ────────────────────────────────── */}
            <TabPanel>
              <Tile style={{ marginBottom: '1rem' }}>
                <h4 style={{ marginBottom: '1rem' }}>Detect Shared Relationships Between Entities</h4>
                <p style={{ color: '#c6c6c6', marginBottom: '1rem', fontSize: 13 }}>
                  Enter two node IDs to find undisclosed shared directors, shareholders, or related parties.
                  Useful for ICC enforcement: "Does Director X have undeclared connections to the counterparty?"
                </p>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end' }}>
                  <TextInput id="conflict-a" labelText="Entity A (Node ID)" placeholder="gn_..."
                    value={conflictNodeA} onChange={e => setConflictNodeA(e.target.value)} style={{ flex: 1 }} />
                  <TextInput id="conflict-b" labelText="Entity B (Node ID)" placeholder="gn_..."
                    value={conflictNodeB} onChange={e => setConflictNodeB(e.target.value)} style={{ flex: 1 }} />
                  <Button renderIcon={Warning} kind="danger--tertiary" onClick={handleDetectConflicts}
                    disabled={detectingConflicts || !conflictNodeA || !conflictNodeB}>
                    {detectingConflicts ? 'Detecting...' : 'Detect Conflicts'}
                  </Button>
                </div>
              </Tile>

              {conflicts.length > 0 && (
                <Tile>
                  <h4 style={{ marginBottom: '0.5rem', color: '#fa4d56' }}>
                    <Warning size={16} /> {conflicts.length} Conflict(s) Found
                  </h4>
                  {conflicts.map((c, i) => (
                    <div key={i} style={{ padding: '8px 0', borderBottom: '1px solid #393939' }}>
                      <Tag type={c.severity === 'high' ? 'red' : 'warm-gray'}>{c.conflict_type}</Tag>
                      <span style={{ marginLeft: 8 }}>
                        Shared entity: <strong>{c.shared_node.name}</strong> ({c.shared_node.node_type})
                        — found between nodes {c.found_between.join(' and ')}
                      </span>
                    </div>
                  ))}
                </Tile>
              )}
              {conflicts.length === 0 && conflictNodeA && conflictNodeB && !detectingConflicts && (
                <InlineNotification kind="success" title="No conflicts found"
                  subtitle="No shared directors, shareholders, or related parties detected between these entities." />
              )}
            </TabPanel>

            {/* ── Import Enrichment Tab ─────────────────────────────────── */}
            <TabPanel>
              <Tile>
                <h4 style={{ marginBottom: '1rem' }}>Import Enrichment Data into Graph</h4>
                <p style={{ color: '#c6c6c6', marginBottom: '1rem', fontSize: 13 }}>
                  Parse directors, shareholders, and PSCs from enrichment results
                  (Companies House, D&B, etc.) into normalized graph nodes and edges.
                </p>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end', marginBottom: '1rem' }}>
                  <TextInput id="import-er-id" labelText="Enrichment Result ID" placeholder="er_..."
                    value={importEnrichmentId} onChange={e => setImportEnrichmentId(e.target.value)} style={{ flex: 1 }} />
                  <TextInput id="import-entity-id" labelText="Company Entity ID (optional)" placeholder="comp_..."
                    value={importEntityId} onChange={e => setImportEntityId(e.target.value)} style={{ flex: 1 }} />
                  <Button onClick={handleImport} disabled={importing || !importEnrichmentId}>
                    {importing ? 'Importing...' : 'Import to Graph'}
                  </Button>
                </div>

                {importResult && (
                  <InlineNotification kind="success" title="Import Complete"
                    subtitle={`Nodes created: ${importResult.nodes_created}, Edges created: ${importResult.edges_created}, Directors: ${importResult.directors_processed}, Shareholders: ${importResult.shareholders_processed}`}
                    style={{ marginTop: '1rem' }} />
                )}
              </Tile>
            </TabPanel>
          </TabPanels>
        </Tabs>
      </div>
    </Theme>
  );
}
