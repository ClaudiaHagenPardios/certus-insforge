import { create } from 'zustand';
import type { TopBarConfig, WidgetConfig, RowConfig, FunctionBarConfig } from './types';
import { DEFAULT_ENFORCEMENT_CONFIG } from './defaultConfig';

interface TopBarStore {
  /** Current active config */
  config: TopBarConfig;

  /** Whether the editor panel is open */
  isEditorOpen: boolean;

  /** Open the editor */
  openEditor: () => void;

  /** Close the editor */
  closeEditor: () => void;

  /** Replace entire config */
  setConfig: (config: TopBarConfig) => void;

  /** Reset to default */
  resetToDefault: () => void;

  /** Update widgets in a standard row (system or context) */
  setRowWidgets: (rowId: string, widgets: WidgetConfig[]) => void;

  /** Update widgets in amber half of function bar */
  setFunctionAmberWidgets: (widgets: WidgetConfig[]) => void;

  /** Update widgets in red half of function bar */
  setFunctionRedWidgets: (widgets: WidgetConfig[]) => void;

  /** Add a widget to a row at a specific index */
  addWidget: (rowId: string, widget: WidgetConfig, index?: number) => void;

  /** Remove a widget from a row by widget id */
  removeWidget: (rowId: string, widgetId: string) => void;

  /** Move a widget within a row (reorder) */
  moveWidget: (rowId: string, fromIndex: number, toIndex: number) => void;

  /** Update settings for a specific widget */
  updateWidgetSettings: (rowId: string, widgetId: string, settings: Record<string, unknown>) => void;
}

export const useTopBarStore = create<TopBarStore>((set, get) => ({
  config: DEFAULT_ENFORCEMENT_CONFIG,
  isEditorOpen: false,

  openEditor: () => set({ isEditorOpen: true }),
  closeEditor: () => set({ isEditorOpen: false }),

  setConfig: (config) => set({ config }),

  resetToDefault: () => set({ config: DEFAULT_ENFORCEMENT_CONFIG }),

  setRowWidgets: (rowId, widgets) => set((state) => {
    const rows = state.config.rows.map((row) => {
      if (row.id === rowId && 'widgets' in row) {
        return { ...row, widgets } as RowConfig;
      }
      return row;
    });
    return { config: { ...state.config, rows: rows as TopBarConfig['rows'] } };
  }),

  setFunctionAmberWidgets: (widgets) => set((state) => {
    const rows = state.config.rows.map((row) => {
      if (row.id === 'function' && 'amber' in row) {
        return { ...row, amber: { ...(row as FunctionBarConfig).amber, widgets } };
      }
      return row;
    });
    return { config: { ...state.config, rows: rows as TopBarConfig['rows'] } };
  }),

  setFunctionRedWidgets: (widgets) => set((state) => {
    const rows = state.config.rows.map((row) => {
      if (row.id === 'function' && 'red' in row) {
        return { ...row, red: { ...(row as FunctionBarConfig).red, widgets } };
      }
      return row;
    });
    return { config: { ...state.config, rows: rows as TopBarConfig['rows'] } };
  }),

  addWidget: (rowId, widget, index) => set((state) => {
    const rows = state.config.rows.map((row) => {
      if (row.id === rowId && 'widgets' in row) {
        const widgets = [...(row as RowConfig).widgets];
        if (index !== undefined) {
          widgets.splice(index, 0, widget);
        } else {
          widgets.push(widget);
        }
        return { ...row, widgets };
      }
      return row;
    });
    return { config: { ...state.config, rows: rows as TopBarConfig['rows'] } };
  }),

  removeWidget: (rowId, widgetId) => set((state) => {
    const rows = state.config.rows.map((row) => {
      if (row.id === rowId && 'widgets' in row) {
        return { ...row, widgets: (row as RowConfig).widgets.filter((w) => w.id !== widgetId) };
      }
      if (row.id === 'function' && 'amber' in row) {
        const fn = row as FunctionBarConfig;
        return {
          ...fn,
          amber: { ...fn.amber, widgets: fn.amber.widgets.filter((w) => w.id !== widgetId) },
          red: { ...fn.red, widgets: fn.red.widgets.filter((w) => w.id !== widgetId) },
        };
      }
      return row;
    });
    return { config: { ...state.config, rows: rows as TopBarConfig['rows'] } };
  }),

  moveWidget: (rowId, fromIndex, toIndex) => set((state) => {
    const rows = state.config.rows.map((row) => {
      if (row.id === rowId && 'widgets' in row) {
        const widgets = [...(row as RowConfig).widgets];
        const [moved] = widgets.splice(fromIndex, 1);
        if (moved) widgets.splice(toIndex, 0, moved);
        return { ...row, widgets };
      }
      return row;
    });
    return { config: { ...state.config, rows: rows as TopBarConfig['rows'] } };
  }),

  updateWidgetSettings: (rowId, widgetId, settings) => set((state) => {
    const updateWidgets = (widgets: WidgetConfig[]) =>
      widgets.map((w) => w.id === widgetId ? { ...w, settings: { ...w.settings, ...settings } } : w);

    const rows = state.config.rows.map((row) => {
      if (row.id === rowId && 'widgets' in row) {
        return { ...row, widgets: updateWidgets((row as RowConfig).widgets) };
      }
      if (row.id === 'function' && 'amber' in row) {
        const fn = row as FunctionBarConfig;
        return {
          ...fn,
          amber: { ...fn.amber, widgets: updateWidgets(fn.amber.widgets) },
          red: { ...fn.red, widgets: updateWidgets(fn.red.widgets) },
        };
      }
      return row;
    });
    return { config: { ...state.config, rows: rows as TopBarConfig['rows'] } };
  }),
}));
