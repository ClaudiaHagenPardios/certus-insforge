// Module System Types
// Spec: TERMINAL_WINDOW_SYSTEM_PART2 §9

import type { DensityMode, LayoutMode } from './terminal';

export type ModuleCategory = 'enforcement' | 'monitoring' | 'admin' | 'analysis' | 'intelligence';

export interface ModuleManifest {
  id: string;
  name: string;
  shortName: string;
  description: string;
  icon: string;
  category: ModuleCategory;
  commands: string[];
  fkey: string | null;
  requiredParams: string[];
  optionalParams: string[];
  dataSubscriptions: string[];
  requiredRoles: string[];
  supportedDensity: DensityMode[];
  supportsReplay: boolean;
  supportsSolo: boolean;
  minWidth: number;
  minHeight: number;
  getQuickStat: () => string;
}

export interface PanelDefinition {
  panelKey: string;
  title: string;
  shortTitle: string;
  description: string;
  defaultGridPosition?: { col: 1 | 2 | 3; row: 1 | 2; colSpan?: number; rowSpan?: number };
  minWidth: 'third' | 'half' | 'full';
  defaultHeight: 'compact' | 'standard' | 'tall';
  dataEndpoint: string;
  dataSubscription: string;
  refreshInterval: number | null;
  hasChart: boolean;
  hasTable: boolean;
  hasForm: boolean;
  isActionPanel: boolean;
  isReadOnly: boolean;
  docSection: string;
  requiredRoles: string[];
  getQuickStat: () => string;
}

export type MarketplaceCategory =
  | 'enforcement'
  | 'intelligence'
  | 'administration'
  | 'analysis'
  | 'monitoring'
  | 'operations';

export interface MultiPanelModuleManifest extends ModuleManifest {
  panels: PanelDefinition[];
  defaultLayout: LayoutMode;
  marketplace: {
    category: MarketplaceCategory;
    tags: string[];
    icon: string;
    color: string;
    isBuiltIn: boolean;
    isBeta: boolean;
    dependencies: string[];
    relatedModules: string[];
  };
}

export type ModuleRegistry = Record<string, ModuleManifest>;
