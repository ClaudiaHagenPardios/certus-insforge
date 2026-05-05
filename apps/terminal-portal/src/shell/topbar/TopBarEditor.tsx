import { useState } from 'react';
import { useTopBarStore } from './topbarStore';
import { getAllWidgets } from './widgetRegistry';
import type { WidgetConfig, RowConfig, FunctionBarConfig } from './types';
import { Close, Draggable, Add, Reset, Locked } from '@carbon/icons-react';
import './TopBarEditor.scss';

const ROW_TABS = [
  { id: 'system', label: 'Row 1: System' },
  { id: 'context', label: 'Row 2: Context' },
  { id: 'function-amber', label: 'Row 3: Function (Amber)' },
  { id: 'function-red', label: 'Row 3: Function (Red)' },
];

function getWidgetsForTab(config: ReturnType<typeof useTopBarStore.getState>['config'], tabId: string): WidgetConfig[] {
  if (tabId === 'function-amber') {
    const fn = config.rows[2] as FunctionBarConfig;
    return fn.amber.widgets;
  }
  if (tabId === 'function-red') {
    const fn = config.rows[2] as FunctionBarConfig;
    return fn.red.widgets;
  }
  const row = config.rows.find((r) => r.id === tabId) as RowConfig | undefined;
  return row?.widgets || [];
}

function getRowIdForTab(tabId: string): string {
  if (tabId === 'function-amber' || tabId === 'function-red') return 'function';
  return tabId;
}

export function TopBarEditor() {
  const config = useTopBarStore((s) => s.config);
  const moveWidget = useTopBarStore((s) => s.moveWidget);
  const removeWidget = useTopBarStore((s) => s.removeWidget);
  const addWidget = useTopBarStore((s) => s.addWidget);
  const resetToDefault = useTopBarStore((s) => s.resetToDefault);
  const setRowWidgets = useTopBarStore((s) => s.setRowWidgets);
  const setFunctionAmberWidgets = useTopBarStore((s) => s.setFunctionAmberWidgets);
  const setFunctionRedWidgets = useTopBarStore((s) => s.setFunctionRedWidgets);

  const [activeTab, setActiveTab] = useState('system');
  const [showCatalog, setShowCatalog] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const widgets = getWidgetsForTab(config, activeTab);
  const allRegistered = getAllWidgets();

  const handleDragStart = (index: number) => {
    setDragIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (dragIndex === null || dragIndex === index) return;

    if (activeTab === 'function-amber') {
      const fn = config.rows[2] as FunctionBarConfig;
      const newWidgets = [...fn.amber.widgets];
      const [moved] = newWidgets.splice(dragIndex, 1);
      if (moved) newWidgets.splice(index, 0, moved);
      setFunctionAmberWidgets(newWidgets);
    } else if (activeTab === 'function-red') {
      const fn = config.rows[2] as FunctionBarConfig;
      const newWidgets = [...fn.red.widgets];
      const [moved] = newWidgets.splice(dragIndex, 1);
      if (moved) newWidgets.splice(index, 0, moved);
      setFunctionRedWidgets(newWidgets);
    } else {
      moveWidget(activeTab, dragIndex, index);
    }
    setDragIndex(index);
  };

  const handleDragEnd = () => {
    setDragIndex(null);
  };

  const handleRemove = (widgetId: string) => {
    const rowId = getRowIdForTab(activeTab);
    if (activeTab === 'function-amber') {
      const fn = config.rows[2] as FunctionBarConfig;
      setFunctionAmberWidgets(fn.amber.widgets.filter((w) => w.id !== widgetId));
    } else if (activeTab === 'function-red') {
      const fn = config.rows[2] as FunctionBarConfig;
      setFunctionRedWidgets(fn.red.widgets.filter((w) => w.id !== widgetId));
    } else {
      removeWidget(rowId, widgetId);
    }
  };

  const handleAddWidget = (type: string) => {
    const entry = allRegistered.find((e) => e.type === type);
    if (!entry) return;
    const newWidget: WidgetConfig = {
      id: `${type}-${Date.now()}`,
      type,
      settings: { ...entry.defaultSettings },
    };

    if (activeTab === 'function-amber') {
      const fn = config.rows[2] as FunctionBarConfig;
      setFunctionAmberWidgets([...fn.amber.widgets, newWidget]);
    } else if (activeTab === 'function-red') {
      const fn = config.rows[2] as FunctionBarConfig;
      setFunctionRedWidgets([...fn.red.widgets, newWidget]);
    } else {
      addWidget(activeTab, newWidget);
    }
    setShowCatalog(false);
  };

  // Group catalog by category
  const categories = new Map<string, typeof allRegistered>();
  for (const entry of allRegistered) {
    const list = categories.get(entry.category) || [];
    list.push(entry);
    categories.set(entry.category, list);
  }

  const registryLabelMap = new Map(allRegistered.map((e) => [e.type, e.label]));

  return (
    <div className="topbar-editor">
      <div className="topbar-editor__header">
        <span className="topbar-editor__title">TopBar Editor</span>
        <button className="topbar-editor__header-btn" onClick={resetToDefault} title="Reset to default">
          <Reset size={14} /> Reset
        </button>
      </div>

      {/* Row Tabs */}
      <div className="topbar-editor__tabs">
        {ROW_TABS.map((tab) => (
          <button
            key={tab.id}
            className={`topbar-editor__tab ${activeTab === tab.id ? 'topbar-editor__tab--active' : ''}`}
            onClick={() => { setActiveTab(tab.id); setShowCatalog(false); }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Active Widgets */}
      <div className="topbar-editor__section-label">Active Widgets</div>
      <div className="topbar-editor__widget-list">
        {widgets.map((w, i) => (
          <div
            key={w.id}
            className={`topbar-editor__widget-item ${dragIndex === i ? 'topbar-editor__widget-item--dragging' : ''}`}
            draggable={!w.anchor}
            onDragStart={() => handleDragStart(i)}
            onDragOver={(e) => handleDragOver(e, i)}
            onDragEnd={handleDragEnd}
          >
            <span className="topbar-editor__drag-handle">
              {w.anchor ? <Locked size={14} /> : <Draggable size={14} />}
            </span>
            <span className="topbar-editor__widget-name">
              {registryLabelMap.get(w.type) || w.type}
            </span>
            <span className="topbar-editor__widget-preview">
              {getWidgetPreview(w)}
            </span>
            {!w.anchor && (
              <button className="topbar-editor__widget-remove" onClick={() => handleRemove(w.id)} title="Remove">
                <Close size={14} />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Add Widget */}
      <button className="topbar-editor__add-btn" onClick={() => setShowCatalog(!showCatalog)}>
        <Add size={14} /> {showCatalog ? 'Close Catalog' : 'Add Widget'}
      </button>

      {/* Widget Catalog */}
      {showCatalog && (
        <div className="topbar-editor__catalog">
          {Array.from(categories.entries()).map(([cat, entries]) => (
            <div key={cat} className="topbar-editor__catalog-group">
              <div className="topbar-editor__catalog-category">{cat}</div>
              {entries.map((entry) => (
                <button
                  key={entry.type}
                  className="topbar-editor__catalog-item"
                  onClick={() => handleAddWidget(entry.type)}
                >
                  {entry.label}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function getWidgetPreview(w: WidgetConfig): string {
  switch (w.type) {
    case 'desk-buttons': return ((w.settings.desks as string[]) || []).join(' ');
    case 'kpi-chips': {
      const m = w.settings.metrics as Array<{ value: number | string; label: string }> | undefined;
      return m ? m.map((x) => `${x.value}${x.label}`).join(' ') : '';
    }
    case 'context-label': return (w.settings.text as string) || '';
    case 'context-badge': return (w.settings.text as string) || '';
    case 'context-heat': return (w.settings.heat as string) || '';
    case 'context-count': return (w.settings.text as string) || '';
    case 'entity-badge': return `${w.settings.ticker} ${w.settings.entityId}`;
    case 'function-name': return (w.settings.name as string) || '';
    case 'clock': return 'UTC';
    case 'user-menu': return (w.settings.initials as string) || '';
    case 'fkey-strip': return 'F1-F5';
    default: return '';
  }
}
