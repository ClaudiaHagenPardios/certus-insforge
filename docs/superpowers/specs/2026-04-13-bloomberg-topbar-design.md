# Bloomberg-Style Modular TopBar — Design Spec

**Date:** 2026-04-13
**Status:** Approved

## Summary

Replace the current fixed TopBar + TickerBar with a fully modular, Bloomberg Terminal-style 3-row header system. Each row is independently configurable via a widget system. Users can customize their TopBar from team templates and save/share their own configurations. All config persisted in Supabase PostgreSQL.

---

## 1. Architecture: 3-Row Header System

### Row 1 — System Bar (dark, #111, 32px)
The main navigation and status row. Always present.

**Default widgets (left to right):**
- CERTUS Logo (anchor — cannot be removed)
- Desk Buttons (configurable: ENF, XFER, EVD, PORT, CTRL, WAR or team-specific)
- Command Bar (universal search, flex: 1)
- F-Key Strip (F1-F12, mapped to modules, configurable)
- KPI Chips (e.g., 142 POS, 3 CRIT, 7 HIGH — configurable metrics)
- Connection Status (RT indicator)
- Notification Bell + badge count
- User initials + dropdown
- Clock (HH:MM:SS UTC)

### Row 2 — Context Bar (black, #0d0d0d, 26px)
Entity metadata WITHOUT the entity name. Shows supporting details about the active entity.

**Default widgets (left to right):**
- Jurisdiction (e.g., UK)
- Industry/Vertical (e.g., Marketing)
- Status Badge (e.g., STD)
- Assigned Analyst (e.g., M. Richter)
- Score Chips (GW 72, DPS 58, RDY 65 — color-coded)
- Heat Indicator (HOT — red)
- Spacer
- Director Count (2 DIR)
- Document Count (12/18 DOCS)

**Styling:** font-size 12px, font-weight 700, color #e0e0e0, -webkit-font-smoothing antialiased.

### Row 3 — Function Bar (amber|red gradient, 28px)
The iconic Bloomberg split bar. Entity name + actions on amber left, filters + function name on red right.

**Left half — Amber gradient (#e09020 → #c47800):**
- Navigation arrows (prev/next entity)
- Entity badge (e.g., NOVA) — pill with dark background
- Entity ID (e.g., LAO-UK-241)
- Entity name (e.g., Nova Marketing Ltd)
- Separator "|"
- Numbered actions: 96) Scores, 97) Settings, 98) Actions

**Right half — Dark red gradient (#a52a2a → #6b1515):**
- Filter dropdowns (Jurisdiction, Stage, Priority — configurable)
- Spacer
- Function name (e.g., ENFORCEMENT) — bold, white, right-aligned

---

## 2. Widget Catalog (~45 widgets in 8 categories)

### Navigation
- Desk Buttons — configurable desk names and count
- Quick Nav — breadcrumb trail
- Favorites Bar — pinned modules
- Recent Items — last 5 cases/docs
- History Back/Forward — navigation arrows
- Workspace Tabs — tab switcher

### Search & Commands
- Command Bar — universal search (Ctrl+K)
- Quick Command — mini input field
- Entity Lookup — case/person/company search
- Go-To Field — Bloomberg-style GO <entity>

### Quick Launch
- F-Key Strip — F1-F12 buttons, configurable module mapping
- Speed Dial — custom action buttons
- Action Buttons — New Case, Upload, etc.
- Macro Runner — saved command chains
- View Switcher — saved view presets

### KPIs & Metrics
- KPI Chips — configurable metric display (e.g., 142 POS, 3 CRIT)
- Sparkline — mini chart of a metric
- Progress Bar — pipeline/target progress
- Score Badge — GW 72, DPS 58 style
- Countdown — deadline timer
- Currency Ticker — live currency rates

### Communication
- Notifications — bell + badge count
- Messages — chat/MSG indicator
- Approvals Queue — pending approvals count
- Team Presence — who is online
- Activity Feed — live scroll mini-feed

### Status & System
- Connection Status — RT / WS / API status
- Clock — UTC / Local / Multi-timezone
- User Menu — avatar + name + role
- System Health — SYS OK / DEGRADED / DOWN
- Data Freshness — last sync indicator
- Zoom Control — 80% / 100% / 120%

### Context & Filter
- Entity Context — active case/deal/employee
- Filter Chips — active filters display
- Jurisdiction Badge — UK / DE / AU flag
- Role Indicator — Analyst / Counsel / Admin
- Tenant Switcher — multi-tenant dropdown

### Layout & Tools
- Layout Selector — grid presets
- Snap Toggle — SNAP ON/OFF
- Lock Toggle — workspace lock
- Undo/Redo — action history
- Density Toggle — compact/normal/comfortable
- Separator — visual divider line
- Spacer — flexible spacing

---

## 3. Customization System

### Editor Access (3 ways, all lead to same editor)
1. **Gear icon** (⚙) — in each row of the TopBar
2. **Right-click** on TopBar — context menu with "Customize TopBar..."
3. **Command Bar** — type `topbar edit` or `tb config`

### Editor UI (Panel Module in Workspace)
Opens as a standard panel module (`topbar-editor`), consistent with all other Terminal modules.

**Layout:**
- **Template selector** (top) — switch between team templates, create new
- **Row tabs** — Row 1 System | Row 2 Context | Row 3 Function
- **Active widgets list** — drag handle for reorder, gear for settings, x to remove
- **Widget settings** (expandable per widget) — e.g., Desk Buttons: which desks, custom labels
- **Add Widget button** — opens catalog picker
- **Bottom actions** — Reset to Template | Save as Template | Share | Apply

### Widget Configuration
Each widget has its own settings panel. Examples:
- **Desk Buttons:** which desks to show, custom names per desk
- **F-Key Strip:** which F-keys to show, module mapping per key
- **KPI Chips:** which metrics to display, thresholds for color-coding
- **Clock:** timezone selection (UTC, Local, multi-tz)
- **Filter Dropdowns:** which filter fields to show, default values
- **Numbered Actions:** which actions to show, custom labels

---

## 4. Template System

### Hierarchy
```
User Override → Team Default → System Default
```

### Rules
- **Any user** can save their current TopBar config as a template
- **Any user** can share templates with colleagues
- **Admins** (platform_admin, org_admin) can mark templates as "Team Default"
- **New users** automatically get the Team Default template for their role
- **User overrides** are stored separately and applied on top of the base template
- **Reset to Template** discards user overrides and returns to base template

### Template Properties
- Name, description
- Target roles (optional — suggest template to matching roles)
- is_team_default flag (admin-only)
- is_shared flag
- Created by (user_id)

---

## 5. Database Schema (Supabase PostgreSQL)

### topbar_templates
```sql
CREATE TABLE IF NOT EXISTS topbar_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  name TEXT NOT NULL,
  description TEXT,
  config JSONB NOT NULL,
  created_by UUID NOT NULL REFERENCES users(id),
  is_team_default BOOLEAN DEFAULT false,
  is_shared BOOLEAN DEFAULT false,
  target_roles TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  is_deleted BOOLEAN DEFAULT false,
  deleted_at TIMESTAMPTZ,
  deleted_by UUID
);

ALTER TABLE topbar_templates ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_topbar_templates_tenant ON topbar_templates(tenant_id);
CREATE INDEX idx_topbar_templates_created_by ON topbar_templates(created_by);
```

### topbar_user_configs
```sql
CREATE TABLE IF NOT EXISTS topbar_user_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  base_template_id UUID REFERENCES topbar_templates(id),
  overrides JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, tenant_id)
);

ALTER TABLE topbar_user_configs ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_topbar_user_configs_user ON topbar_user_configs(user_id);
CREATE INDEX idx_topbar_user_configs_tenant ON topbar_user_configs(tenant_id);
```

### Config JSONB Structure
```json
{
  "rows": [
    {
      "id": "system",
      "label": "System Bar",
      "height": 32,
      "background": "#111111",
      "widgets": [
        {
          "type": "logo",
          "anchor": true,
          "settings": {}
        },
        {
          "type": "desk-buttons",
          "settings": {
            "desks": ["ENF", "XFER", "EVD", "WAR"],
            "labels": { "ENF": "Enforcement", "XFER": "Transfer" }
          }
        },
        {
          "type": "command-bar",
          "settings": { "placeholder": "Search positions, panels, commands..." }
        },
        {
          "type": "fkey-strip",
          "settings": {
            "keys": ["F1", "F2", "F3", "F4", "F5"],
            "mappings": { "F1": "dashboard", "F2": "position-detail" }
          }
        },
        {
          "type": "kpi-chips",
          "settings": {
            "metrics": [
              { "key": "positions", "label": "POS", "color": "default" },
              { "key": "critical", "label": "CRIT", "color": "critical" },
              { "key": "high", "label": "HIGH", "color": "warning" }
            ]
          }
        },
        { "type": "connection-status", "settings": {} },
        { "type": "notifications", "settings": {} },
        { "type": "user-menu", "settings": {} },
        { "type": "clock", "settings": { "timezone": "UTC", "format": "HH:mm:ss" } }
      ]
    },
    {
      "id": "context",
      "label": "Context Bar",
      "height": 26,
      "background": "#0d0d0d",
      "widgets": [...]
    },
    {
      "id": "function",
      "label": "Function Bar",
      "height": 28,
      "background": "amber-red-gradient",
      "widgets": [...]
    }
  ]
}
```

---

## 6. Current Mockup State

The 3-row TopBar is already implemented as a visual mockup in the Terminal with hardcoded data:
- `src/shell/TopBar.tsx` — Row 1 (expanded with KPIs, notifications, user, clock)
- `src/shell/ContextBar.tsx` — Row 2 (hardcoded context metadata)
- `src/shell/FunctionBar.tsx` — Row 3 (amber|red split bar)
- `src/shell/ContextBar.scss` — Row 2 styles
- `src/shell/FunctionBar.scss` — Row 3 styles with gradients
- `src/shell/TerminalShell.tsx` — Updated to render new 3-row layout

The TickerBar is currently bypassed (not rendered) in favor of ContextBar + FunctionBar.

---

## 7. Implementation Scope

### Phase 1: Widget Engine (Foundation)
- Widget registry system (type → component mapping)
- Widget renderer (reads config, renders widgets)
- Config loading from DB with fallback chain (user → team → system default)
- Replace hardcoded TopBar/ContextBar/FunctionBar with config-driven rendering

### Phase 2: Editor Module
- TopBar Editor panel module
- Widget catalog browser
- Drag & Drop reorder
- Per-widget settings panels
- Apply / Reset / Save

### Phase 3: Template System
- Save as Template
- Share with colleagues
- Admin: Set Team Default
- New user auto-assignment
- Template CRUD API (Edge Functions + SDK)

### Phase 4: Advanced Widgets
- Sparklines, Progress Bars, Activity Feed
- Team Presence, Macro Runner
- Custom widget API for future extensibility
