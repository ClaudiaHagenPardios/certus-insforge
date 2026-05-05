import type { ComponentType } from 'react';

export type WidgetSettings = Record<string, unknown>;

export interface WidgetConfig {
  id: string;
  type: string;
  anchor?: boolean;
  settings: WidgetSettings;
}

export interface RowConfig {
  id: string;
  label: string;
  height: number;
  background: string;
  variant?: 'system' | 'context' | 'function-amber' | 'function-red';
  widgets: WidgetConfig[];
}

export interface FunctionBarConfig {
  id: 'function';
  label: string;
  height: number;
  amber: { background: string; widgets: WidgetConfig[]; };
  red: { background: string; widgets: WidgetConfig[]; };
}

export interface TopBarConfig {
  rows: [RowConfig, RowConfig, FunctionBarConfig];
}

export interface WidgetProps {
  config: WidgetConfig;
}

export interface WidgetRegistryEntry {
  type: string;
  component: ComponentType<WidgetProps>;
  label: string;
  category: string;
  defaultSettings: WidgetSettings;
}
