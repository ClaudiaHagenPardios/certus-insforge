import type { WidgetRegistryEntry } from './types';
import { LogoWidget } from './widgets/LogoWidget';
import { DeskButtonsWidget } from './widgets/DeskButtonsWidget';
import { CommandBarWidget } from './widgets/CommandBarWidget';
import { FKeyStripWidget } from './widgets/FKeyStripWidget';
import { KpiChipsWidget } from './widgets/KpiChipsWidget';
import { ConnectionWidget } from './widgets/ConnectionWidget';
import { NotificationsWidget } from './widgets/NotificationsWidget';
import { UserMenuWidget } from './widgets/UserMenuWidget';
import { ClockWidget } from './widgets/ClockWidget';
import { SeparatorWidget } from './widgets/SeparatorWidget';
import { SpacerWidget } from './widgets/SpacerWidget';
import { ContextLabelWidget } from './widgets/ContextLabelWidget';
import { ContextBadgeWidget } from './widgets/ContextBadgeWidget';
import { ContextScoresWidget } from './widgets/ContextScoresWidget';
import { ContextHeatWidget } from './widgets/ContextHeatWidget';
import { ContextCountWidget } from './widgets/ContextCountWidget';
import { EntityNavWidget } from './widgets/EntityNavWidget';
import { EntityBadgeWidget } from './widgets/EntityBadgeWidget';
import { NumberedActionsWidget } from './widgets/NumberedActionsWidget';
import { FilterDropdownWidget } from './widgets/FilterDropdownWidget';
import { FunctionNameWidget } from './widgets/FunctionNameWidget';

const ENTRIES: WidgetRegistryEntry[] = [
  { type: 'logo', component: LogoWidget, label: 'CERTUS Logo', category: 'navigation', defaultSettings: { label: 'CERTUS' } },
  { type: 'desk-buttons', component: DeskButtonsWidget, label: 'Desk Buttons', category: 'navigation', defaultSettings: { desks: ['ENF', 'XFER', 'EVD', 'PORT', 'CTRL', 'WAR'] } },
  { type: 'command-bar', component: CommandBarWidget, label: 'Command Bar', category: 'search', defaultSettings: {} },
  { type: 'fkey-strip', component: FKeyStripWidget, label: 'F-Key Strip', category: 'quick-launch', defaultSettings: {} },
  { type: 'kpi-chips', component: KpiChipsWidget, label: 'KPI Chips', category: 'kpis', defaultSettings: { metrics: [] } },
  { type: 'connection-status', component: ConnectionWidget, label: 'Connection Status', category: 'status', defaultSettings: {} },
  { type: 'notifications', component: NotificationsWidget, label: 'Notifications', category: 'communication', defaultSettings: {} },
  { type: 'user-menu', component: UserMenuWidget, label: 'User Menu', category: 'status', defaultSettings: { initials: 'M.R' } },
  { type: 'clock', component: ClockWidget, label: 'Clock', category: 'status', defaultSettings: { timezone: 'UTC' } },
  { type: 'separator', component: SeparatorWidget, label: 'Separator', category: 'layout', defaultSettings: {} },
  { type: 'spacer', component: SpacerWidget, label: 'Spacer', category: 'layout', defaultSettings: {} },
  { type: 'context-label', component: ContextLabelWidget, label: 'Context Label', category: 'context', defaultSettings: { text: '' } },
  { type: 'context-badge', component: ContextBadgeWidget, label: 'Context Badge', category: 'context', defaultSettings: { text: '', color: '#d4a017' } },
  { type: 'context-scores', component: ContextScoresWidget, label: 'Score Chips', category: 'context', defaultSettings: { scores: [] } },
  { type: 'context-heat', component: ContextHeatWidget, label: 'Heat Indicator', category: 'context', defaultSettings: { heat: 'HOT' } },
  { type: 'context-count', component: ContextCountWidget, label: 'Count Label', category: 'context', defaultSettings: { text: '' } },
  { type: 'entity-nav', component: EntityNavWidget, label: 'Entity Navigation', category: 'navigation', defaultSettings: {} },
  { type: 'entity-badge', component: EntityBadgeWidget, label: 'Entity Badge', category: 'context', defaultSettings: { ticker: 'NOVA', entityId: 'LAO-UK-241', name: 'Nova Marketing Ltd' } },
  { type: 'numbered-actions', component: NumberedActionsWidget, label: 'Numbered Actions', category: 'quick-launch', defaultSettings: { actions: [] } },
  { type: 'filter-dropdown', component: FilterDropdownWidget, label: 'Filter Dropdowns', category: 'context', defaultSettings: { filters: [] } },
  { type: 'function-name', component: FunctionNameWidget, label: 'Function Name', category: 'context', defaultSettings: { name: 'ENFORCEMENT' } },
];

export const WIDGET_REGISTRY = new Map<string, WidgetRegistryEntry>(ENTRIES.map((e) => [e.type, e]));
export function getWidget(type: string): WidgetRegistryEntry | undefined { return WIDGET_REGISTRY.get(type); }
export function getAllWidgets(): WidgetRegistryEntry[] { return ENTRIES; }
export function getWidgetsByCategory(category: string): WidgetRegistryEntry[] { return ENTRIES.filter((e) => e.category === category); }
