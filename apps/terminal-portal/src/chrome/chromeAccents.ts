// src/chrome/chromeAccents.ts

export const MODULE_ACCENT_COLORS: Record<string, string> = {
  'book-grid': '#f7e202',
  'position-detail': '#e8a020',
  'dashboard': '#f7e202',
  'approvals': '#33aa55',
  'playbooks': '#f7e202',
  'portfolio': '#8866cc',
  'users': '#666666',
  'system-config': '#666666',
};

export function getModuleAccentColor(moduleId: string | null): string {
  if (!moduleId) return '#333333';
  return MODULE_ACCENT_COLORS[moduleId] ?? '#f7e202';
}
