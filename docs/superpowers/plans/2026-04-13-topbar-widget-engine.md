# TopBar Widget Engine — Implementation Plan (Phase 1)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace hardcoded TopBar/ContextBar/FunctionBar with a config-driven widget rendering engine that reads a JSONB config and renders the appropriate widgets.

**Architecture:** A widget registry maps widget `type` strings to React components. A `WidgetRow` component reads config and renders widgets in order. The existing 3 bars (TopBar, ContextBar, FunctionBar) become thin wrappers around `WidgetRow` with their row-specific styling. Default configs are defined in code for now; DB persistence comes in Phase 3.

**Tech Stack:** React 18, TypeScript, Zustand, SCSS (BEM), Carbon Icons

**Spec:** `docs/superpowers/specs/2026-04-13-bloomberg-topbar-design.md`

---

## File Structure

```
src/shell/topbar/
├── types.ts                    — Widget config types (WidgetConfig, RowConfig, TopBarConfig)
├── widgetRegistry.ts           — Maps widget type → React component
├── WidgetRow.tsx               — Renders a row of widgets from config
├── WidgetRow.scss              — Base row styling (height, flex, borders)
├── defaultConfig.ts            — Default TopBar configs (enforcement, sales, hr, ops)
├── topbarStore.ts              — Zustand store for topbar config state
├── widgets/
│   ├── LogoWidget.tsx          — CERTUS logo (anchor widget)
│   ├── DeskButtonsWidget.tsx   — Configurable desk buttons
│   ├── CommandBarWidget.tsx    — Wraps existing CommandBar
│   ├── FKeyStripWidget.tsx     — F-key buttons from registry
│   ├── KpiChipsWidget.tsx      — Configurable KPI display
│   ├── ConnectionWidget.tsx    — RT status indicator
│   ├── NotificationsWidget.tsx — Bell + badge
│   ├── UserMenuWidget.tsx      — User initials + dropdown
│   ├── ClockWidget.tsx         — UTC/local clock
│   ├── SeparatorWidget.tsx     — Visual divider
│   ├── SpacerWidget.tsx        — Flex spacer
│   ├── ContextLabelWidget.tsx  — Generic label (UK, Marketing, etc.)
│   ├── ContextBadgeWidget.tsx  — Status badge (STD)
│   ├── ContextScoresWidget.tsx — Score chips (GW 72, DPS 58)
│   ├── ContextHeatWidget.tsx   — HOT/WARM/COLD indicator
│   ├── ContextCountWidget.tsx  — Dir/doc counts (2 DIR, 12/18 DOCS)
│   ├── EntityNavWidget.tsx     — ◀ ▶ navigation arrows
│   ├── EntityBadgeWidget.tsx   — NOVA badge + ID + name
│   ├── NumberedActionsWidget.tsx — 96) Scores 97) Settings etc.
│   ├── FilterDropdownWidget.tsx — Jurisdiction [UK ▾] etc.
│   ├── FunctionNameWidget.tsx  — ENFORCEMENT label (right-aligned)
│   └── widgets.scss            — Shared widget styles
├── ModularTopBar.tsx           — Orchestrator: renders 3 WidgetRows
└── ModularTopBar.scss          — Container styling for the 3-row block
```

**Files to modify:**
- `src/shell/TerminalShell.tsx` — Replace TopBar+ContextBar+FunctionBar with ModularTopBar
- `src/stores/terminalStore.ts` — No changes in Phase 1

**Files preserved (not deleted):**
- `src/shell/TopBar.tsx` — Kept as fallback, not rendered
- `src/shell/ContextBar.tsx` — Kept as fallback, not rendered
- `src/shell/FunctionBar.tsx` — Kept as fallback, not rendered

---

### Task 1: Widget Config Types

**Files:**
- Create: `src/shell/topbar/types.ts`

- [ ] **Step 1: Create the type definitions file**

```typescript
// src/shell/topbar/types.ts

import type { ComponentType } from 'react';

/** Settings passed to individual widget components */
export type WidgetSettings = Record<string, unknown>;

/** A single widget instance in a row */
export interface WidgetConfig {
  /** Unique ID within the row (e.g., "logo", "desk-buttons-1") */
  id: string;
  /** Widget type key — maps to a component in the registry */
  type: string;
  /** If true, widget cannot be removed by the user */
  anchor?: boolean;
  /** Widget-specific settings */
  settings: WidgetSettings;
}

/** Configuration for one row of the TopBar */
export interface RowConfig {
  /** Row identifier (system, context, function) */
  id: string;
  /** Display label for the editor */
  label: string;
  /** Row height in px */
  height: number;
  /** CSS background value (color, gradient, etc.) */
  background: string;
  /** Optional CSS class suffix for row-specific styling */
  variant?: 'system' | 'context' | 'function-amber' | 'function-red';
  /** Ordered list of widgets in this row */
  widgets: WidgetConfig[];
}

/** Special config for the Function Bar which has two halves */
export interface FunctionBarConfig {
  id: 'function';
  label: string;
  height: number;
  amber: {
    background: string;
    widgets: WidgetConfig[];
  };
  red: {
    background: string;
    widgets: WidgetConfig[];
  };
}

/** Complete TopBar configuration */
export interface TopBarConfig {
  rows: [RowConfig, RowConfig, FunctionBarConfig];
}

/** Props every widget component receives */
export interface WidgetProps {
  config: WidgetConfig;
}

/** Widget registration entry */
export interface WidgetRegistryEntry {
  type: string;
  component: ComponentType<WidgetProps>;
  label: string;
  category: string;
  /** Default settings when adding this widget */
  defaultSettings: WidgetSettings;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/shell/topbar/types.ts
git commit -m "feat(topbar): add widget config type definitions"
```

---

### Task 2: Widget Components (System Bar widgets)

**Files:**
- Create: `src/shell/topbar/widgets/LogoWidget.tsx`
- Create: `src/shell/topbar/widgets/DeskButtonsWidget.tsx`
- Create: `src/shell/topbar/widgets/CommandBarWidget.tsx`
- Create: `src/shell/topbar/widgets/FKeyStripWidget.tsx`
- Create: `src/shell/topbar/widgets/KpiChipsWidget.tsx`
- Create: `src/shell/topbar/widgets/ConnectionWidget.tsx`
- Create: `src/shell/topbar/widgets/NotificationsWidget.tsx`
- Create: `src/shell/topbar/widgets/UserMenuWidget.tsx`
- Create: `src/shell/topbar/widgets/ClockWidget.tsx`
- Create: `src/shell/topbar/widgets/SeparatorWidget.tsx`
- Create: `src/shell/topbar/widgets/SpacerWidget.tsx`
- Create: `src/shell/topbar/widgets/widgets.scss`

Each widget extracts its rendering logic from the current hardcoded TopBar.tsx. They receive `WidgetProps` and read their specific settings from `config.settings`.

- [ ] **Step 1: Create LogoWidget**

```typescript
// src/shell/topbar/widgets/LogoWidget.tsx
import type { WidgetProps } from '../types';

export function LogoWidget({ config }: WidgetProps) {
  const label = (config.settings.label as string) || 'CERTUS';
  return <div className="widget-logo">{label}</div>;
}
```

- [ ] **Step 2: Create DeskButtonsWidget**

```typescript
// src/shell/topbar/widgets/DeskButtonsWidget.tsx
import { useState } from 'react';
import type { WidgetProps } from '../types';

export function DeskButtonsWidget({ config }: WidgetProps) {
  const desks = (config.settings.desks as string[]) || ['ENF', 'XFER', 'EVD', 'PORT', 'CTRL', 'WAR'];
  const labels = (config.settings.labels as Record<string, string>) || {};
  const [activeDesk, setActiveDesk] = useState<string>(desks[0] || '');

  return (
    <div className="widget-desks">
      {desks.map((desk) => (
        <button
          key={desk}
          className={`widget-desks__btn ${activeDesk === desk ? 'widget-desks__btn--active' : ''}`}
          onClick={() => setActiveDesk(desk)}
        >
          {labels[desk] || desk}
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Create CommandBarWidget**

```typescript
// src/shell/topbar/widgets/CommandBarWidget.tsx
import { CommandBar } from '../../CommandBar';
import type { WidgetProps } from '../types';

export function CommandBarWidget(_props: WidgetProps) {
  return <CommandBar />;
}
```

- [ ] **Step 4: Create FKeyStripWidget**

```typescript
// src/shell/topbar/widgets/FKeyStripWidget.tsx
import { useTerminalStore } from '../../../stores/terminalStore';
import type { WidgetProps } from '../types';

export function FKeyStripWidget(_props: WidgetProps) {
  const registry = useTerminalStore((s) => s.registry);
  const loadModule = useTerminalStore((s) => s.loadModule);
  const activePanelId = useTerminalStore((s) => s.activePanelId);

  const fkeyModules = Object.values(registry)
    .filter((m): m is typeof m & { fkey: string } => m.fkey !== null)
    .sort((a, b) => a.fkey.localeCompare(b.fkey));

  return (
    <div className="widget-fkeys">
      {fkeyModules.map((m) => (
        <button
          key={m.id}
          className="widget-fkeys__btn"
          onClick={() => loadModule(activePanelId, m.id, {})}
          title={`${m.fkey}: ${m.name}`}
        >
          {m.fkey}
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 5: Create KpiChipsWidget**

```typescript
// src/shell/topbar/widgets/KpiChipsWidget.tsx
import type { WidgetProps } from '../types';

interface KpiMetric {
  key: string;
  label: string;
  value: number | string;
  color: 'default' | 'critical' | 'warning' | 'ok';
}

const COLOR_MAP: Record<string, string> = {
  default: '#888',
  critical: '#ff4444',
  warning: '#d4a017',
  ok: '#4caf50',
};

export function KpiChipsWidget({ config }: WidgetProps) {
  const metrics = (config.settings.metrics as KpiMetric[]) || [
    { key: 'positions', label: 'POS', value: 142, color: 'default' },
    { key: 'critical', label: 'CRIT', value: 3, color: 'critical' },
    { key: 'high', label: 'HIGH', value: 7, color: 'warning' },
  ];

  return (
    <div className="widget-kpis">
      {metrics.map((m) => (
        <span key={m.key} className="widget-kpis__chip" style={{ color: COLOR_MAP[m.color] || '#888' }}>
          {m.value} {m.label}
        </span>
      ))}
    </div>
  );
}
```

- [ ] **Step 6: Create ConnectionWidget**

```typescript
// src/shell/topbar/widgets/ConnectionWidget.tsx
import { useRealtimeStore } from '../../../stores/realtimeStore';
import type { WidgetProps } from '../types';

export function ConnectionWidget(_props: WidgetProps) {
  const status = useRealtimeStore((s) => s.connectionStatus);
  const color = status === 'connected' ? '#4caf50'
    : status === 'connecting' ? '#d4a017' : '#ff4444';

  return (
    <div className="widget-connection" title={`Realtime: ${status}`}>
      <span style={{ color }}>{'\u25CF'}</span>
      <span className="widget-connection__label">RT</span>
    </div>
  );
}
```

- [ ] **Step 7: Create NotificationsWidget**

```typescript
// src/shell/topbar/widgets/NotificationsWidget.tsx
import { Notification } from '@carbon/icons-react';
import type { WidgetProps } from '../types';

export function NotificationsWidget({ config }: WidgetProps) {
  const count = (config.settings.mockCount as number) ?? 3;

  return (
    <button className="widget-notifications" title="Notifications">
      <Notification size={14} />
      {count > 0 && <span className="widget-notifications__badge">{count}</span>}
    </button>
  );
}
```

- [ ] **Step 8: Create UserMenuWidget**

```typescript
// src/shell/topbar/widgets/UserMenuWidget.tsx
import type { WidgetProps } from '../types';

export function UserMenuWidget({ config }: WidgetProps) {
  const initials = (config.settings.initials as string) || 'M.R';

  return (
    <button className="widget-user" title="User menu">
      <span className="widget-user__label">{initials}</span>
    </button>
  );
}
```

- [ ] **Step 9: Create ClockWidget**

```typescript
// src/shell/topbar/widgets/ClockWidget.tsx
import { useState, useEffect } from 'react';
import type { WidgetProps } from '../types';

export function ClockWidget(_props: WidgetProps) {
  const [clock, setClock] = useState('');

  useEffect(() => {
    const tick = () => setClock(new Date().toISOString().slice(11, 19) + ' UTC');
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  return <div className="widget-clock">{clock}</div>;
}
```

- [ ] **Step 10: Create SeparatorWidget and SpacerWidget**

```typescript
// src/shell/topbar/widgets/SeparatorWidget.tsx
import type { WidgetProps } from '../types';

export function SeparatorWidget(_props: WidgetProps) {
  return <span className="widget-separator" />;
}
```

```typescript
// src/shell/topbar/widgets/SpacerWidget.tsx
import type { WidgetProps } from '../types';

export function SpacerWidget(_props: WidgetProps) {
  return <span className="widget-spacer" />;
}
```

- [ ] **Step 11: Create shared widget styles**

```scss
// src/shell/topbar/widgets/widgets.scss

// Logo
.widget-logo {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: #e0e0e0;
  cursor: pointer;
  flex-shrink: 0;
  padding: 0 8px;
  background: #0f62fe;
  align-self: stretch;
  display: flex;
  align-items: center;
}

// Desk Buttons
.widget-desks {
  display: flex;
  gap: 1px;
  flex-shrink: 0;

  &__btn {
    padding: 2px 7px;
    background: transparent;
    border: none;
    color: #888;
    font-family: inherit;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;

    &:hover { color: #c0c0c0; background: #1e1e1e; }
    &--active { color: #c0c0c0; background: #1e1e1e; }
  }
}

// F-Key Strip
.widget-fkeys {
  display: flex;
  gap: 2px;
  flex-shrink: 0;

  &__btn {
    padding: 2px 7px;
    background: #1a1a1a;
    border: 1px solid #2a2a2a;
    color: #5a9fd4;
    font-family: inherit;
    font-size: 11px;
    font-weight: 600;
    cursor: pointer;

    &:hover { color: #c0c0c0; border-color: #5a9fd4; }
  }
}

// KPI Chips
.widget-kpis {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
  align-items: center;

  &__chip { font-size: 10px; }
}

// Connection Status
.widget-connection {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
  font-size: 10px;

  &__label { color: #888; }
}

// Notifications
.widget-notifications {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  color: #888;
  cursor: pointer;
  padding: 2px 6px;
  font-family: inherit;

  &:hover { color: #e0e0e0; }

  &__badge {
    position: absolute;
    top: -2px;
    right: 0;
    background: #ff4444;
    color: #fff;
    font-size: 8px;
    font-weight: 700;
    padding: 0 4px;
    border-radius: 8px;
    min-width: 12px;
    text-align: center;
    line-height: 14px;
  }
}

// User Menu
.widget-user {
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 0 6px;
  font-family: inherit;

  &__label { font-size: 10px; color: #888; }
  &:hover &__label { color: #e0e0e0; }
}

// Clock
.widget-clock {
  font-size: 10px;
  color: #888;
  flex-shrink: 0;
  padding: 0 8px;
}

// Separator
.widget-separator {
  width: 1px;
  height: 14px;
  background: #2a2a2a;
  flex-shrink: 0;
}

// Spacer
.widget-spacer {
  flex: 1;
}
```

- [ ] **Step 12: Commit**

```bash
git add src/shell/topbar/widgets/
git commit -m "feat(topbar): add system bar widget components"
```

---

### Task 3: Widget Components (Context Bar + Function Bar widgets)

**Files:**
- Create: `src/shell/topbar/widgets/ContextLabelWidget.tsx`
- Create: `src/shell/topbar/widgets/ContextBadgeWidget.tsx`
- Create: `src/shell/topbar/widgets/ContextScoresWidget.tsx`
- Create: `src/shell/topbar/widgets/ContextHeatWidget.tsx`
- Create: `src/shell/topbar/widgets/ContextCountWidget.tsx`
- Create: `src/shell/topbar/widgets/EntityNavWidget.tsx`
- Create: `src/shell/topbar/widgets/EntityBadgeWidget.tsx`
- Create: `src/shell/topbar/widgets/NumberedActionsWidget.tsx`
- Create: `src/shell/topbar/widgets/FilterDropdownWidget.tsx`
- Create: `src/shell/topbar/widgets/FunctionNameWidget.tsx`

- [ ] **Step 1: Create Context Bar widgets**

```typescript
// src/shell/topbar/widgets/ContextLabelWidget.tsx
import type { WidgetProps } from '../types';

export function ContextLabelWidget({ config }: WidgetProps) {
  const text = (config.settings.text as string) || '';
  const prefix = config.settings.prefix as string | undefined;
  return (
    <div className="widget-ctx-label">
      {prefix && <span className="widget-ctx-label__prefix">{prefix} </span>}
      <span className="widget-ctx-label__value">{text}</span>
    </div>
  );
}
```

```typescript
// src/shell/topbar/widgets/ContextBadgeWidget.tsx
import type { WidgetProps } from '../types';

export function ContextBadgeWidget({ config }: WidgetProps) {
  const text = (config.settings.text as string) || '';
  const color = (config.settings.color as string) || '#d4a017';
  return (
    <div className="widget-ctx-badge">
      <span className="widget-ctx-badge__pill" style={{ color }}>{text}</span>
    </div>
  );
}
```

```typescript
// src/shell/topbar/widgets/ContextScoresWidget.tsx
import type { WidgetProps } from '../types';

interface ScoreItem { label: string; value: number; color: string; }

export function ContextScoresWidget({ config }: WidgetProps) {
  const scores = (config.settings.scores as ScoreItem[]) || [
    { label: 'GW', value: 72, color: '#4caf50' },
    { label: 'DPS', value: 58, color: '#d4a017' },
    { label: 'RDY', value: 65, color: '#4caf50' },
  ];
  return (
    <div className="widget-ctx-scores">
      {scores.map((s, i) => (
        <span key={i} className="widget-ctx-scores__item">
          <span className="widget-ctx-scores__label">{s.label}</span>
          <span className="widget-ctx-scores__value" style={{ color: s.color }}>{s.value}</span>
        </span>
      ))}
    </div>
  );
}
```

```typescript
// src/shell/topbar/widgets/ContextHeatWidget.tsx
import type { WidgetProps } from '../types';

const HEAT_COLORS: Record<string, string> = { HOT: '#ff4444', WARM: '#d4a017', COLD: '#0f62fe' };

export function ContextHeatWidget({ config }: WidgetProps) {
  const heat = (config.settings.heat as string) || 'HOT';
  return (
    <div className="widget-ctx-heat" style={{ color: HEAT_COLORS[heat] || '#888' }}>
      {heat}
    </div>
  );
}
```

```typescript
// src/shell/topbar/widgets/ContextCountWidget.tsx
import type { WidgetProps } from '../types';

export function ContextCountWidget({ config }: WidgetProps) {
  const text = (config.settings.text as string) || '';
  return <div className="widget-ctx-count">{text}</div>;
}
```

- [ ] **Step 2: Create Function Bar widgets**

```typescript
// src/shell/topbar/widgets/EntityNavWidget.tsx
import type { WidgetProps } from '../types';

export function EntityNavWidget(_props: WidgetProps) {
  return (
    <div className="widget-entity-nav">
      <button className="widget-entity-nav__btn" title="Previous">{'\u25C0'}</button>
      <button className="widget-entity-nav__btn" title="Next">{'\u25B6'}</button>
    </div>
  );
}
```

```typescript
// src/shell/topbar/widgets/EntityBadgeWidget.tsx
import type { WidgetProps } from '../types';

export function EntityBadgeWidget({ config }: WidgetProps) {
  const ticker = (config.settings.ticker as string) || 'NOVA';
  const entityId = (config.settings.entityId as string) || 'LAO-UK-241';
  const name = (config.settings.name as string) || 'Nova Marketing Ltd';
  return (
    <div className="widget-entity-badge">
      <span className="widget-entity-badge__ticker">{ticker}</span>
      <span className="widget-entity-badge__id">{entityId}</span>
      <span className="widget-entity-badge__name">{name}</span>
    </div>
  );
}
```

```typescript
// src/shell/topbar/widgets/NumberedActionsWidget.tsx
import type { WidgetProps } from '../types';

interface ActionItem { number: number; label: string; hasDropdown?: boolean; }

export function NumberedActionsWidget({ config }: WidgetProps) {
  const actions = (config.settings.actions as ActionItem[]) || [
    { number: 96, label: 'Scores' },
    { number: 97, label: 'Settings' },
    { number: 98, label: 'Actions', hasDropdown: true },
  ];
  return (
    <div className="widget-actions">
      <span className="widget-actions__sep">|</span>
      {actions.map((a) => (
        <span key={a.number} className="widget-actions__item">
          {a.number}) {a.label}{a.hasDropdown ? ' \u25BE' : ''}
        </span>
      ))}
    </div>
  );
}
```

```typescript
// src/shell/topbar/widgets/FilterDropdownWidget.tsx
import type { WidgetProps } from '../types';

interface FilterItem { label: string; value: string; danger?: boolean; }

export function FilterDropdownWidget({ config }: WidgetProps) {
  const filters = (config.settings.filters as FilterItem[]) || [
    { label: 'Jurisdiction', value: 'UK' },
    { label: 'Stage', value: 'All' },
    { label: 'Priority', value: 'HOT', danger: true },
  ];
  return (
    <div className="widget-filters">
      {filters.map((f, i) => (
        <span key={i} className="widget-filters__item">
          <span className="widget-filters__label">{f.label}</span>
          <span className={`widget-filters__value ${f.danger ? 'widget-filters__value--danger' : ''}`}>
            {f.value} {'\u25BE'}
          </span>
        </span>
      ))}
    </div>
  );
}
```

```typescript
// src/shell/topbar/widgets/FunctionNameWidget.tsx
import type { WidgetProps } from '../types';

export function FunctionNameWidget({ config }: WidgetProps) {
  const name = (config.settings.name as string) || 'ENFORCEMENT';
  return <div className="widget-fn-name">{name}</div>;
}
```

- [ ] **Step 3: Add Context + Function Bar widget styles to widgets.scss**

Append to `src/shell/topbar/widgets/widgets.scss`:

```scss
// === Context Bar Widgets ===

.widget-ctx-label {
  display: flex; align-items: center; gap: 4px;
  &__prefix { color: #aaa; }
  &__value { color: #e0e0e0; }
}

.widget-ctx-badge {
  &__pill {
    background: #333;
    padding: 1px 6px;
    font-size: 9px;
    border-radius: 2px;
  }
}

.widget-ctx-scores {
  display: flex; gap: 8px;
  &__item { display: flex; gap: 2px; }
  &__label { color: #ccc; }
}

.widget-ctx-heat { font-weight: bold; }

.widget-ctx-count { color: #aaa; }

// === Function Bar Widgets ===

.widget-entity-nav {
  display: flex; gap: 2px;
  &__btn {
    background: none; border: none;
    color: #2a1500; font-size: 14px;
    cursor: pointer; padding: 0 6px;
    font-family: inherit; line-height: 1;
    &:hover { color: #000; }
  }
}

.widget-entity-badge {
  display: flex; align-items: center; gap: 6px;
  &__ticker {
    padding: 2px 10px;
    background: rgba(0,0,0,0.25);
    border-radius: 2px;
    color: #fff; font-size: 12px;
    letter-spacing: 0.5px;
  }
  &__id { color: #2a1500; }
  &__name { color: #000; }
}

.widget-actions {
  display: flex; align-items: center; gap: 12px;
  &__sep { color: #2a1500; margin: 0 4px; }
  &__item {
    font-size: 10px; cursor: pointer;
    &:hover { text-decoration: underline; }
  }
}

.widget-filters {
  display: flex; align-items: center; gap: 8px;
  &__label { color: #ccc; }
  &__value {
    background: #333; border: 1px solid #555;
    color: #fff; font-size: 9px;
    padding: 1px 6px; border-radius: 2px; cursor: pointer;
    &:hover { border-color: #888; }
    &--danger { color: #ff4444; }
  }
}

.widget-fn-name {
  font-weight: bold; font-size: 13px;
  color: #fff; letter-spacing: 1px;
}
```

- [ ] **Step 4: Commit**

```bash
git add src/shell/topbar/widgets/
git commit -m "feat(topbar): add context bar and function bar widget components"
```

---

### Task 4: Widget Registry

**Files:**
- Create: `src/shell/topbar/widgetRegistry.ts`

- [ ] **Step 1: Create widget registry mapping type → component**

```typescript
// src/shell/topbar/widgetRegistry.ts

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
  // Navigation
  { type: 'logo', component: LogoWidget, label: 'CERTUS Logo', category: 'navigation', defaultSettings: { label: 'CERTUS' } },
  { type: 'desk-buttons', component: DeskButtonsWidget, label: 'Desk Buttons', category: 'navigation', defaultSettings: { desks: ['ENF', 'XFER', 'EVD', 'PORT', 'CTRL', 'WAR'] } },

  // Search
  { type: 'command-bar', component: CommandBarWidget, label: 'Command Bar', category: 'search', defaultSettings: {} },

  // Quick Launch
  { type: 'fkey-strip', component: FKeyStripWidget, label: 'F-Key Strip', category: 'quick-launch', defaultSettings: {} },

  // KPIs
  { type: 'kpi-chips', component: KpiChipsWidget, label: 'KPI Chips', category: 'kpis', defaultSettings: { metrics: [] } },

  // Status
  { type: 'connection-status', component: ConnectionWidget, label: 'Connection Status', category: 'status', defaultSettings: {} },
  { type: 'notifications', component: NotificationsWidget, label: 'Notifications', category: 'communication', defaultSettings: {} },
  { type: 'user-menu', component: UserMenuWidget, label: 'User Menu', category: 'status', defaultSettings: { initials: 'M.R' } },
  { type: 'clock', component: ClockWidget, label: 'Clock', category: 'status', defaultSettings: { timezone: 'UTC' } },

  // Layout
  { type: 'separator', component: SeparatorWidget, label: 'Separator', category: 'layout', defaultSettings: {} },
  { type: 'spacer', component: SpacerWidget, label: 'Spacer', category: 'layout', defaultSettings: {} },

  // Context
  { type: 'context-label', component: ContextLabelWidget, label: 'Context Label', category: 'context', defaultSettings: { text: '' } },
  { type: 'context-badge', component: ContextBadgeWidget, label: 'Context Badge', category: 'context', defaultSettings: { text: '', color: '#d4a017' } },
  { type: 'context-scores', component: ContextScoresWidget, label: 'Score Chips', category: 'context', defaultSettings: { scores: [] } },
  { type: 'context-heat', component: ContextHeatWidget, label: 'Heat Indicator', category: 'context', defaultSettings: { heat: 'HOT' } },
  { type: 'context-count', component: ContextCountWidget, label: 'Count Label', category: 'context', defaultSettings: { text: '' } },

  // Function Bar
  { type: 'entity-nav', component: EntityNavWidget, label: 'Entity Navigation', category: 'navigation', defaultSettings: {} },
  { type: 'entity-badge', component: EntityBadgeWidget, label: 'Entity Badge', category: 'context', defaultSettings: { ticker: 'NOVA', entityId: 'LAO-UK-241', name: 'Nova Marketing Ltd' } },
  { type: 'numbered-actions', component: NumberedActionsWidget, label: 'Numbered Actions', category: 'quick-launch', defaultSettings: { actions: [] } },
  { type: 'filter-dropdown', component: FilterDropdownWidget, label: 'Filter Dropdowns', category: 'context', defaultSettings: { filters: [] } },
  { type: 'function-name', component: FunctionNameWidget, label: 'Function Name', category: 'context', defaultSettings: { name: 'ENFORCEMENT' } },
];

/** Widget registry — maps type string to component + metadata */
export const WIDGET_REGISTRY = new Map<string, WidgetRegistryEntry>(
  ENTRIES.map((e) => [e.type, e])
);

/** Get a widget entry by type, or undefined */
export function getWidget(type: string): WidgetRegistryEntry | undefined {
  return WIDGET_REGISTRY.get(type);
}

/** Get all registered widgets */
export function getAllWidgets(): WidgetRegistryEntry[] {
  return ENTRIES;
}

/** Get widgets by category */
export function getWidgetsByCategory(category: string): WidgetRegistryEntry[] {
  return ENTRIES.filter((e) => e.category === category);
}
```

- [ ] **Step 2: Commit**

```bash
git add src/shell/topbar/widgetRegistry.ts
git commit -m "feat(topbar): add widget registry with 21 widget types"
```

---

### Task 5: Default Config + WidgetRow Renderer + ModularTopBar

**Files:**
- Create: `src/shell/topbar/defaultConfig.ts`
- Create: `src/shell/topbar/WidgetRow.tsx`
- Create: `src/shell/topbar/WidgetRow.scss`
- Create: `src/shell/topbar/ModularTopBar.tsx`
- Create: `src/shell/topbar/ModularTopBar.scss`

- [ ] **Step 1: Create default enforcement config**

```typescript
// src/shell/topbar/defaultConfig.ts
import type { TopBarConfig } from './types';

export const DEFAULT_ENFORCEMENT_CONFIG: TopBarConfig = {
  rows: [
    {
      id: 'system',
      label: 'System Bar',
      height: 32,
      background: '#111',
      widgets: [
        { id: 'logo', type: 'logo', anchor: true, settings: { label: 'CERTUS' } },
        { id: 'desks', type: 'desk-buttons', settings: { desks: ['ENF', 'XFER', 'EVD', 'PORT', 'CTRL', 'WAR'] } },
        { id: 'search', type: 'command-bar', settings: {} },
        { id: 'fkeys', type: 'fkey-strip', settings: {} },
        { id: 'sep1', type: 'separator', settings: {} },
        { id: 'kpis', type: 'kpi-chips', settings: { metrics: [
          { key: 'positions', label: 'POS', value: 142, color: 'default' },
          { key: 'critical', label: 'CRIT', value: 3, color: 'critical' },
          { key: 'high', label: 'HIGH', value: 7, color: 'warning' },
        ] } },
        { id: 'sep2', type: 'separator', settings: {} },
        { id: 'rt', type: 'connection-status', settings: {} },
        { id: 'sep3', type: 'separator', settings: {} },
        { id: 'notif', type: 'notifications', settings: { mockCount: 3 } },
        { id: 'sep4', type: 'separator', settings: {} },
        { id: 'user', type: 'user-menu', settings: { initials: 'M.R' } },
        { id: 'clock', type: 'clock', settings: { timezone: 'UTC' } },
      ],
    },
    {
      id: 'context',
      label: 'Context Bar',
      height: 26,
      background: '#0d0d0d',
      widgets: [
        { id: 'jurisdiction', type: 'context-label', settings: { text: 'UK' } },
        { id: 'industry', type: 'context-label', settings: { text: 'Marketing' } },
        { id: 'status', type: 'context-badge', settings: { text: 'STD', color: '#d4a017' } },
        { id: 'analyst', type: 'context-label', settings: { prefix: 'Analyst:', text: 'M. Richter' } },
        { id: 'scores', type: 'context-scores', settings: { scores: [
          { label: 'GW', value: 72, color: '#4caf50' },
          { label: 'DPS', value: 58, color: '#d4a017' },
          { label: 'RDY', value: 65, color: '#4caf50' },
        ] } },
        { id: 'heat', type: 'context-heat', settings: { heat: 'HOT' } },
        { id: 'spacer', type: 'spacer', settings: {} },
        { id: 'dirs', type: 'context-count', settings: { text: '2 DIR' } },
        { id: 'docs', type: 'context-count', settings: { text: '12/18 DOCS' } },
      ],
    },
    {
      id: 'function',
      label: 'Function Bar',
      height: 28,
      amber: {
        background: 'linear-gradient(180deg, #e09020 0%, #c47800 100%)',
        widgets: [
          { id: 'nav', type: 'entity-nav', settings: {} },
          { id: 'entity', type: 'entity-badge', settings: { ticker: 'NOVA', entityId: 'LAO-UK-241', name: 'Nova Marketing Ltd' } },
          { id: 'actions', type: 'numbered-actions', settings: { actions: [
            { number: 96, label: 'Scores' },
            { number: 97, label: 'Settings' },
            { number: 98, label: 'Actions', hasDropdown: true },
          ] } },
        ],
      },
      red: {
        background: 'linear-gradient(180deg, #a52a2a 0%, #6b1515 100%)',
        widgets: [
          { id: 'filters', type: 'filter-dropdown', settings: { filters: [
            { label: 'Jurisdiction', value: 'UK' },
            { label: 'Stage', value: 'All' },
            { label: 'Priority', value: 'HOT', danger: true },
          ] } },
          { id: 'spacer', type: 'spacer', settings: {} },
          { id: 'fn-name', type: 'function-name', settings: { name: 'ENFORCEMENT' } },
        ],
      },
    },
  ],
};
```

- [ ] **Step 2: Create WidgetRow renderer**

```typescript
// src/shell/topbar/WidgetRow.tsx
import type { RowConfig, WidgetConfig } from './types';
import { getWidget } from './widgetRegistry';
import './WidgetRow.scss';

interface WidgetRowProps {
  config: RowConfig;
}

function RenderWidget({ config }: { config: WidgetConfig }) {
  const entry = getWidget(config.type);
  if (!entry) return null;
  const Component = entry.component;
  return <Component config={config} />;
}

export function WidgetRow({ config }: WidgetRowProps) {
  return (
    <div
      className={`widget-row widget-row--${config.id}`}
      style={{ height: config.height, minHeight: config.height, background: config.background }}
    >
      {config.widgets.map((w) => (
        <RenderWidget key={w.id} config={w} />
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Create WidgetRow styles**

```scss
// src/shell/topbar/WidgetRow.scss

.widget-row {
  display: flex;
  align-items: center;
  gap: 0;
  user-select: none;
  font-family: inherit;
  padding: 0 4px;

  &--system {
    border-bottom: 1px solid #282828;
    font-size: 11px;
    color: #ccc;
  }

  &--context {
    border-bottom: 1px solid #1a1a1a;
    font-size: 12px;
    font-weight: 700;
    color: #e0e0e0;
    letter-spacing: 0.3px;
    -webkit-font-smoothing: antialiased;

    // Add item borders for context row
    > * + * {
      border-left: 1px solid #1a1a1a;
      padding-left: 10px;
      margin-left: 0;
    }

    > * { padding: 0 10px; }
  }
}
```

- [ ] **Step 4: Create ModularTopBar orchestrator**

```typescript
// src/shell/topbar/ModularTopBar.tsx
import type { FunctionBarConfig, WidgetConfig } from './types';
import { getWidget } from './widgetRegistry';
import { WidgetRow } from './WidgetRow';
import { DEFAULT_ENFORCEMENT_CONFIG } from './defaultConfig';
import './ModularTopBar.scss';
import './widgets/widgets.scss';

function RenderWidget({ config }: { config: WidgetConfig }) {
  const entry = getWidget(config.type);
  if (!entry) return null;
  const Component = entry.component;
  return <Component config={config} />;
}

function FunctionBarRow({ config }: { config: FunctionBarConfig }) {
  return (
    <div className="function-bar-row" style={{ height: config.height, minHeight: config.height }}>
      <div className="function-bar-row__amber" style={{ background: config.amber.background }}>
        {config.amber.widgets.map((w) => (
          <RenderWidget key={w.id} config={w} />
        ))}
      </div>
      <div className="function-bar-row__red" style={{ background: config.red.background }}>
        {config.red.widgets.map((w) => (
          <RenderWidget key={w.id} config={w} />
        ))}
      </div>
    </div>
  );
}

export function ModularTopBar() {
  const config = DEFAULT_ENFORCEMENT_CONFIG;
  const [systemRow, contextRow, functionRow] = config.rows;

  return (
    <div className="modular-topbar">
      <WidgetRow config={systemRow} />
      <WidgetRow config={contextRow} />
      <FunctionBarRow config={functionRow} />
    </div>
  );
}
```

- [ ] **Step 5: Create ModularTopBar styles**

```scss
// src/shell/topbar/ModularTopBar.scss

.modular-topbar {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
}

.function-bar-row {
  display: flex;
  align-items: center;
  user-select: none;
  font-family: inherit;

  &__amber {
    display: flex;
    align-items: center;
    height: 100%;
    color: #000;
    font-weight: bold;
    padding: 0 10px;
    white-space: nowrap;
    gap: 6px;
  }

  &__red {
    display: flex;
    align-items: center;
    height: 100%;
    flex: 1;
    color: #ccc;
    padding: 0 12px;
    font-size: 10px;
    gap: 8px;
  }
}
```

- [ ] **Step 6: Commit**

```bash
git add src/shell/topbar/defaultConfig.ts src/shell/topbar/WidgetRow.tsx src/shell/topbar/WidgetRow.scss src/shell/topbar/ModularTopBar.tsx src/shell/topbar/ModularTopBar.scss
git commit -m "feat(topbar): add WidgetRow renderer, default config, and ModularTopBar orchestrator"
```

---

### Task 6: Wire ModularTopBar into TerminalShell

**Files:**
- Modify: `src/shell/TerminalShell.tsx`

- [ ] **Step 1: Replace TopBar+ContextBar+FunctionBar with ModularTopBar**

In `src/shell/TerminalShell.tsx`:

Replace imports:
```typescript
// Remove these imports:
import { TopBar } from './TopBar';
import { ContextBar } from './ContextBar';
import { FunctionBar } from './FunctionBar';

// Add this import:
import { ModularTopBar } from './topbar/ModularTopBar';
```

Replace JSX:
```typescript
// Remove:
<TopBar />
<ContextBar />
<FunctionBar />

// Replace with:
<ModularTopBar />
```

- [ ] **Step 2: Verify the app compiles and renders**

Run: `curl -s http://localhost:5174/ | head -5` or check the Electron window.

The 3-row TopBar should look identical to the current hardcoded version, but now it's driven by config.

- [ ] **Step 3: Commit**

```bash
git add src/shell/TerminalShell.tsx
git commit -m "feat(topbar): wire ModularTopBar into TerminalShell, replacing hardcoded bars"
```

---

### Task 7: Verify + Cleanup

- [ ] **Step 1: Restart Electron dev server and verify visually**

```bash
cd /Users/claudiahagen/Desktop/certus-insforge/apps/terminal-portal
npx electron-vite dev
```

Verify:
- Row 1 (System Bar) renders identically: CERTUS | Desks | Search | F-Keys | KPIs | RT | Notifications | User | Clock
- Row 2 (Context Bar) renders identically: UK | Marketing | STD | Analyst | Scores | HOT | 2 DIR | 12/18 DOCS
- Row 3 (Function Bar) renders identically: amber(nav + entity + actions) | red(filters + ENFORCEMENT)
- F-key buttons still load modules into panels
- Command Bar still opens on Ctrl+K
- No console errors

- [ ] **Step 2: Verify config-driven behavior by temporarily changing defaultConfig**

Temporarily change a desk button label in `defaultConfig.ts` to verify the widget reads from config:
```typescript
desks: ['PIPE', 'LEADS', 'CRM']
```
Confirm the TopBar updates to show PIPE, LEADS, CRM instead of ENF, XFER, EVD. Then revert.

- [ ] **Step 3: Commit final state**

```bash
git add -A
git commit -m "feat(topbar): Phase 1 complete — config-driven widget engine rendering 3-row Bloomberg TopBar"
```
