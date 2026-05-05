// 4-Level Theme Inheritance Engine
// Level 1: System Default -> Level 2: Tenant -> Level 3: User -> Level 4: Panel Override

import { SYSTEM_THEMES } from './themes';

export function resolveTheme(
  systemThemeId: string,
  tenantThemeId: string | null,
  userThemeId: string | null,
  panelAccents: Record<number, string>
): Record<string, string> {
  const systemTheme = SYSTEM_THEMES.find((t) => t.id === systemThemeId) ?? SYSTEM_THEMES[0]!;
  const tenantTheme = tenantThemeId ? SYSTEM_THEMES.find((t) => t.id === tenantThemeId) : null;
  const userTheme = userThemeId ? SYSTEM_THEMES.find((t) => t.id === userThemeId) : null;

  const resolved = { ...systemTheme.vars };

  if (tenantTheme) {
    Object.assign(resolved, tenantTheme.vars);
  }
  if (userTheme) {
    Object.assign(resolved, userTheme.vars);
  }

  for (const [panelId, color] of Object.entries(panelAccents)) {
    resolved[`--panel-${panelId}-accent`] = color;
  }

  return resolved;
}

export function applyThemeToDOM(vars: Record<string, string>): void {
  const root = document.documentElement;
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }
}
