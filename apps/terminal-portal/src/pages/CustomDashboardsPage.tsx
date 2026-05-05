import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  Button, Tag, InlineNotification, InlineLoading, Tile, Modal, TextInput, TextArea, Dropdown,
} from '@carbon/react';
import { Logout, ArrowLeft, Add, Renew, Star, StarFilled, TrashCan, View, Template } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { dashboardBuilderSDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { CustomDashboard, DashboardTemplate } from '../sdk/index';

const CATEGORY_OPTIONS = [
  { id: 'general', text: 'General' },
  { id: 'case', text: 'Case Management' },
  { id: 'behavioral', text: 'Behavioral' },
  { id: 'financial', text: 'Financial' },
  { id: 'operational', text: 'Operational' },
  { id: 'custom', text: 'Custom' },
];

export default function CustomDashboardsPage() {
  usePageTracking('custom-dashboards');
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dashboards, setDashboards] = useState<CustomDashboard[]>([]);
  const [templates, setTemplates] = useState<DashboardTemplate[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);

  const [showCreate, setShowCreate] = useState(false);
  const [showTemplates, setShowTemplates] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState(CATEGORY_OPTIONS[0]);
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dashRes, tplRes, favRes] = await Promise.all([
        dashboardBuilderSDK.listDashboards().catch(() => ({ dashboards: [] })),
        dashboardBuilderSDK.listTemplates().catch(() => ({ templates: [] })),
        dashboardBuilderSDK.listFavorites().catch(() => ({ favorites: [] })),
      ]);
      setDashboards(dashRes.dashboards);
      setTemplates(tplRes.templates);
      setFavorites(favRes.favorites);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const handleCreate = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const result = await dashboardBuilderSDK.createDashboard({ name: newName, description: newDesc, category: newCategory.id });
      if (result.success) {
        setShowCreate(false);
        setNewName(''); setNewDesc('');
        navigate(`/admin/dashboards/${result.dashboard.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Create failed');
    } finally {
      setCreating(false);
    }
  };

  const handleCloneTemplate = async (templateId: string) => {
    try {
      const result = await dashboardBuilderSDK.cloneTemplate(templateId);
      if (result.success) navigate(`/admin/dashboards/${result.dashboardId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Clone failed');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await dashboardBuilderSDK.deleteDashboard(id);
      setDashboards(prev => prev.filter(d => d.id !== id));
    } catch { /* ignore */ }
  };

  const handleToggleFavorite = async (id: string) => {
    if (favorites.includes(id)) {
      await dashboardBuilderSDK.unfavoriteDashboard(id);
      setFavorites(prev => prev.filter(f => f !== id));
    } else {
      await dashboardBuilderSDK.favoriteDashboard(id);
      setFavorites(prev => [...prev, id]);
    }
  };

  const sortedDashboards = [...dashboards].sort((a, b) => {
    const aFav = favorites.includes(a.id) ? 0 : 1;
    const bFav = favorites.includes(b.id) ? 0 : 1;
    if (aFav !== bFav) return aFav - bFav;
    return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
  });

  return (
    <Theme theme="g100">
      <Header aria-label="Custom Dashboards">
        <HeaderName prefix="">Custom Dashboards</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/dashboard')}><ArrowLeft size={20} /></HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}><Logout size={20} /></HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem 2rem', maxWidth: 1400, margin: '0 auto' }}>
        {error && <InlineNotification kind="error" title="Error" subtitle={error} onClose={() => setError(null)} style={{ marginBottom: '1rem' }} />}

        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
          <Button kind="primary" size="sm" renderIcon={Add} onClick={() => setShowCreate(true)}>New Dashboard</Button>
          <Button kind="tertiary" size="sm" renderIcon={Template} onClick={() => setShowTemplates(true)}>From Template</Button>
          <Button kind="ghost" size="sm" renderIcon={Renew} onClick={loadData} disabled={loading}>Refresh</Button>
        </div>

        {loading ? <InlineLoading description="Loading dashboards..." /> : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1rem' }}>
            {sortedDashboards.map(d => (
              <Tile key={d.id} style={{ cursor: 'pointer', position: 'relative' }} onClick={() => navigate(`/admin/dashboards/${d.id}`)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <h4 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: 4 }}>{d.name}</h4>
                    {d.description && <p style={{ fontSize: '0.8rem', opacity: 0.7, marginBottom: 8 }}>{d.description}</p>}
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      <Tag size="sm" type="teal">{d.category}</Tag>
                      <Tag size="sm" type="cool-gray">{d.visibility}</Tag>
                      {d.view_count > 0 && <Tag size="sm" type="warm-gray">{d.view_count} views</Tag>}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 4 }} onClick={e => e.stopPropagation()}>
                    <Button kind="ghost" size="sm" hasIconOnly renderIcon={favorites.includes(d.id) ? StarFilled : Star}
                      iconDescription="Favorite" onClick={() => handleToggleFavorite(d.id)} />
                    <Button kind="ghost" size="sm" hasIconOnly renderIcon={TrashCan}
                      iconDescription="Delete" onClick={() => handleDelete(d.id)} />
                  </div>
                </div>
                <div style={{ fontSize: '0.7rem', opacity: 0.5, marginTop: 8 }}>
                  Updated {new Date(d.updated_at).toLocaleDateString()}
                </div>
              </Tile>
            ))}
            {sortedDashboards.length === 0 && (
              <Tile><p style={{ opacity: 0.6 }}>No dashboards yet. Create one or start from a template.</p></Tile>
            )}
          </div>
        )}

        {/* Create Modal */}
        <Modal open={showCreate} onRequestClose={() => setShowCreate(false)} modalHeading="New Dashboard"
          primaryButtonText={creating ? 'Creating...' : 'Create'} secondaryButtonText="Cancel"
          onRequestSubmit={handleCreate} primaryButtonDisabled={!newName.trim() || creating}>
          <TextInput id="dash-name" labelText="Name" value={newName} onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewName(e.target.value)} />
          <TextArea id="dash-desc" labelText="Description (optional)" value={newDesc} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNewDesc(e.target.value)} style={{ marginTop: 16 }} />
          <Dropdown id="dash-category" titleText="Category" items={CATEGORY_OPTIONS}
            itemToString={(item: typeof CATEGORY_OPTIONS[0]) => item?.text || ''} selectedItem={newCategory}
            onChange={({ selectedItem }: { selectedItem: typeof CATEGORY_OPTIONS[0] }) => selectedItem && setNewCategory(selectedItem)}
            style={{ marginTop: 16 }} />
        </Modal>

        {/* Templates Modal */}
        <Modal open={showTemplates} onRequestClose={() => setShowTemplates(false)} modalHeading="Dashboard Templates" passiveModal size="lg">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1rem' }}>
            {templates.map(t => (
              <Tile key={t.id}>
                <h4 style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: 4 }}>{t.name}</h4>
                <p style={{ fontSize: '0.8rem', opacity: 0.7, marginBottom: 8 }}>{t.description}</p>
                <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
                  <Tag size="sm" type="teal">{t.category}</Tag>
                  <Tag size="sm" type="cool-gray">{t.complexity}</Tag>
                  {t.use_count > 0 && <Tag size="sm" type="warm-gray">{t.use_count} uses</Tag>}
                </div>
                <Button kind="tertiary" size="sm" onClick={() => handleCloneTemplate(t.id)}>Use Template</Button>
              </Tile>
            ))}
          </div>
        </Modal>
      </div>
    </Theme>
  );
}
