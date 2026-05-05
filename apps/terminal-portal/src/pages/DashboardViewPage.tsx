import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Theme, Header, HeaderName, HeaderGlobalBar, HeaderGlobalAction,
  Button, Tag, InlineNotification, InlineLoading, Tile, Modal, TextInput, Dropdown,
} from '@carbon/react';
import { Logout, ArrowLeft, Renew, Add, Edit, Settings, TrashCan } from '@carbon/icons-react';
import { useAuth } from '../lib/AuthContext';
import { dashboardBuilderSDK } from '../lib/sdk';
import { usePageTracking } from '../lib/useTracking';
import type { CustomDashboard, DashboardWidget, WidgetTypeDefinition } from '../sdk/index';

function WidgetRenderer({ widget, data }: { widget: DashboardWidget; data: unknown }) {
  const d = data as Record<string, unknown> | null;
  const style: React.CSSProperties = {
    gridColumn: `${widget.grid_x + 1} / span ${widget.grid_w}`,
    gridRow: `${widget.grid_y + 1} / span ${widget.grid_h}`,
    padding: 16,
    overflow: 'hidden',
  };

  if (widget.widget_type === 'kpi_card') {
    let value: string | number = '—';
    if (d) {
      if (typeof d.total_events === 'number') value = d.total_events.toLocaleString();
      else if (typeof d.unique_users === 'number') value = d.unique_users.toLocaleString();
      else if (typeof d.brs_avg === 'number') value = (d.brs_avg as number).toFixed(1);
      else if (typeof d.rate === 'number') value = `${d.rate}%`;
      else if (typeof d.count === 'number') value = d.count;
      else if (typeof d.total === 'number') value = d.total;
      else if (typeof d.critical === 'number') value = d.critical;
    }
    return (
      <Tile style={style}>
        {widget.show_title && <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>{widget.title}</div>}
        <div style={{ fontSize: '1.8rem', fontWeight: 700 }}>{value}</div>
      </Tile>
    );
  }

  if (widget.widget_type === 'chart_bar' || widget.widget_type === 'chart_line' || widget.widget_type === 'chart_area') {
    const series = d && Array.isArray((d as { series?: unknown[] }).series) ? (d as { series: { metric_date: string; total_events: number }[] }).series : [];
    return (
      <Tile style={style}>
        {widget.show_title && <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 8 }}>{widget.title}</div>}
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 'calc(100% - 30px)' }}>
          {series.slice(-30).map((s, i) => {
            const max = Math.max(...series.map(x => x.total_events || 1));
            const pct = max > 0 ? ((s.total_events || 0) / max) * 100 : 0;
            return <div key={i} style={{ flex: 1, background: '#0f62fe', height: `${pct}%`, minHeight: 2, borderRadius: 2 }} title={`${s.metric_date}: ${s.total_events}`} />;
          })}
        </div>
      </Tile>
    );
  }

  if (widget.widget_type === 'chart_pie') {
    const dist = d && typeof (d as { distribution?: unknown }).distribution === 'object' ? (d as { distribution: Record<string, number> }).distribution : {};
    const total = Object.values(dist).reduce((s, v) => s + v, 0);
    const colors = ['#0f62fe', '#198038', '#a56eff', '#ee5396', '#009d9a', '#f1c21b'];
    return (
      <Tile style={style}>
        {widget.show_title && <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 8 }}>{widget.title}</div>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {Object.entries(dist).map(([key, val], i) => (
            <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 12, height: 12, borderRadius: '50%', background: colors[i % colors.length], flexShrink: 0 }} />
              <span style={{ flex: 1, fontSize: '0.8rem' }}>{key}</span>
              <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{total > 0 ? Math.round((val / total) * 100) : 0}%</span>
            </div>
          ))}
        </div>
      </Tile>
    );
  }

  if (widget.widget_type === 'leaderboard') {
    const list = d && Array.isArray((d as { leaderboard?: unknown[] }).leaderboard) ? (d as { leaderboard: { user_id: string; brs_score: number; brs_grade: string }[] }).leaderboard : [];
    return (
      <Tile style={style}>
        {widget.show_title && <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 8 }}>{widget.title}</div>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, overflow: 'auto', maxHeight: 'calc(100% - 24px)' }}>
          {list.slice(0, 10).map((item, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem' }}>
              <span style={{ fontWeight: 600, width: 20 }}>#{i + 1}</span>
              <span style={{ flex: 1, fontFamily: 'monospace', fontSize: '0.7rem' }}>{item.user_id?.substring(0, 12)}...</span>
              <Tag size="sm" type={item.brs_grade === 'A' ? 'green' : item.brs_grade === 'B' ? 'blue' : 'warm-gray'}>{item.brs_grade}</Tag>
              <span style={{ fontWeight: 600 }}>{item.brs_score?.toFixed(1)}</span>
            </div>
          ))}
        </div>
      </Tile>
    );
  }

  if (widget.widget_type === 'text_block') {
    return (
      <Tile style={style}>
        {widget.show_title && <h4 style={{ fontSize: '0.9rem', fontWeight: 600, marginBottom: 8 }}>{widget.title}</h4>}
        <p style={{ fontSize: '0.8rem', opacity: 0.8 }}>{(widget.widget_config as { text?: string })?.text || 'Empty text block'}</p>
      </Tile>
    );
  }

  if (widget.widget_type === 'prediction_card') {
    const preds = d && Array.isArray((d as { predictions?: unknown[] }).predictions) ? (d as { predictions: { entity_id: string; predicted_label: string; probability: number }[] }).predictions : [];
    return (
      <Tile style={style}>
        {widget.show_title && <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 8 }}>{widget.title}</div>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {preds.slice(0, 5).map((p, i) => (
            <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem' }}>
              <span style={{ fontFamily: 'monospace', fontSize: '0.7rem' }}>{p.entity_id?.substring(0, 12)}...</span>
              <Tag size="sm" type={p.predicted_label === 'high_risk' ? 'red' : 'warm-gray'}>{p.predicted_label}</Tag>
            </div>
          ))}
        </div>
      </Tile>
    );
  }

  // Default: unknown widget
  return (
    <Tile style={style}>
      {widget.show_title && <div style={{ opacity: 0.7, fontSize: '0.75rem', marginBottom: 4 }}>{widget.title}</div>}
      <div style={{ fontSize: '0.8rem', opacity: 0.5 }}>{widget.widget_type}</div>
    </Tile>
  );
}

export default function DashboardViewPage() {
  usePageTracking('dashboard-view');
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { id: dashboardId } = useParams<{ id: string }>();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<CustomDashboard | null>(null);
  const [widgets, setWidgets] = useState<DashboardWidget[]>([]);
  const [widgetData, setWidgetData] = useState<Record<string, unknown>>({});
  const [widgetTypes, setWidgetTypes] = useState<WidgetTypeDefinition[]>([]);

  const [showAddWidget, setShowAddWidget] = useState(false);
  const [selectedWidgetType, setSelectedWidgetType] = useState<WidgetTypeDefinition | null>(null);
  const [newWidgetTitle, setNewWidgetTitle] = useState('');

  const loadDashboard = useCallback(async () => {
    if (!dashboardId) return;
    setLoading(true);
    try {
      const [dashRes, typesRes] = await Promise.all([
        dashboardBuilderSDK.getDashboard(dashboardId),
        dashboardBuilderSDK.listWidgetTypes().catch(() => ({ widgetTypes: [] })),
      ]);
      setDashboard(dashRes.dashboard);
      setWidgets(dashRes.widgets || []);
      setWidgetTypes(typesRes.widgetTypes);

      // Fetch data for all widgets
      const dataMap: Record<string, unknown> = {};
      await Promise.all((dashRes.widgets || []).map(async (w: DashboardWidget) => {
        try {
          const res = await dashboardBuilderSDK.getWidgetData(w.data_source, w.data_config);
          dataMap[w.id] = res.data;
        } catch { dataMap[w.id] = null; }
      }));
      setWidgetData(dataMap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [dashboardId]);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  const handleAddWidget = async () => {
    if (!selectedWidgetType || !dashboardId) return;
    try {
      const maxY = widgets.reduce((max, w) => Math.max(max, w.grid_y + w.grid_h), 0);
      await dashboardBuilderSDK.saveWidget({
        dashboard_id: dashboardId,
        widget_type: selectedWidgetType.type_key,
        title: newWidgetTitle || selectedWidgetType.name,
        grid_x: 0,
        grid_y: maxY,
        grid_w: selectedWidgetType.default_w,
        grid_h: selectedWidgetType.default_h,
        data_source: selectedWidgetType.supported_sources[0] || 'warehouse',
        data_config: {},
      });
      setShowAddWidget(false);
      setNewWidgetTitle('');
      loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Add widget failed');
    }
  };

  const handleDeleteWidget = async (widgetId: string) => {
    try {
      await dashboardBuilderSDK.deleteWidget(widgetId);
      setWidgets(prev => prev.filter(w => w.id !== widgetId));
    } catch { /* ignore */ }
  };

  const maxRow = widgets.reduce((max, w) => Math.max(max, w.grid_y + w.grid_h), 4);

  return (
    <Theme theme="g100">
      <Header aria-label="Dashboard View">
        <HeaderName prefix="">{dashboard?.name || 'Dashboard'}</HeaderName>
        <HeaderGlobalBar>
          <HeaderGlobalAction aria-label="Back" onClick={() => navigate('/admin/dashboards')}><ArrowLeft size={20} /></HeaderGlobalAction>
          <HeaderGlobalAction aria-label="Logout" onClick={logout}><Logout size={20} /></HeaderGlobalAction>
        </HeaderGlobalBar>
      </Header>

      <div style={{ padding: '4rem 2rem 2rem 2rem', maxWidth: 1600, margin: '0 auto' }}>
        {error && <InlineNotification kind="error" title="Error" subtitle={error} onClose={() => setError(null)} style={{ marginBottom: '1rem' }} />}

        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', alignItems: 'center' }}>
          {dashboard?.description && <span style={{ opacity: 0.6, fontSize: '0.8rem' }}>{dashboard.description}</span>}
          <div style={{ flex: 1 }} />
          <Button kind="tertiary" size="sm" renderIcon={Add} onClick={() => setShowAddWidget(true)}>Add Widget</Button>
          <Button kind="ghost" size="sm" renderIcon={Renew} onClick={loadDashboard} disabled={loading}>Refresh</Button>
        </div>

        {loading ? <InlineLoading description="Loading dashboard..." /> : (
          <div style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${dashboard?.columns || 12}, 1fr)`,
            gridAutoRows: `${dashboard?.row_height || 80}px`,
            gap: `${dashboard?.gap || 16}px`,
            minHeight: maxRow * (dashboard?.row_height || 80),
          }}>
            {widgets.filter(w => w.is_visible).map(w => (
              <div key={w.id} style={{ position: 'relative' }}>
                <WidgetRenderer widget={w} data={widgetData[w.id]} />
                <Button kind="ghost" size="sm" hasIconOnly renderIcon={TrashCan} iconDescription="Delete widget"
                  onClick={() => handleDeleteWidget(w.id)}
                  style={{ position: 'absolute', top: 4, right: 4, opacity: 0.3 }} />
              </div>
            ))}
          </div>
        )}

        {/* Add Widget Modal */}
        <Modal open={showAddWidget} onRequestClose={() => setShowAddWidget(false)} modalHeading="Add Widget"
          primaryButtonText="Add" secondaryButtonText="Cancel" onRequestSubmit={handleAddWidget}
          primaryButtonDisabled={!selectedWidgetType} size="lg">
          <TextInput id="widget-title" labelText="Widget Title" value={newWidgetTitle}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewWidgetTitle(e.target.value)}
            placeholder="Leave empty for default" style={{ marginBottom: 16 }} />
          <p style={{ fontSize: '0.75rem', opacity: 0.7, marginBottom: 8 }}>Select widget type:</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '0.5rem', maxHeight: 400, overflow: 'auto' }}>
            {widgetTypes.map(wt => (
              <Tile key={wt.id}
                style={{ cursor: 'pointer', border: selectedWidgetType?.id === wt.id ? '2px solid #0f62fe' : '2px solid transparent', padding: 12 }}
                onClick={() => setSelectedWidgetType(wt)}>
                <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{wt.name}</div>
                <div style={{ fontSize: '0.7rem', opacity: 0.6 }}>{wt.description}</div>
                <div style={{ marginTop: 4 }}>
                  <Tag size="sm" type="cool-gray">{wt.category}</Tag>
                  <span style={{ fontSize: '0.65rem', opacity: 0.5, marginLeft: 4 }}>{wt.default_w}x{wt.default_h}</span>
                </div>
              </Tile>
            ))}
          </div>
        </Modal>
      </div>
    </Theme>
  );
}
