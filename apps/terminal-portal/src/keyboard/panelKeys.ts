// src/keyboard/panelKeys.ts
// Layer 2: Panel-internal navigation when a panel is focused

export function handlePanelKey(e: KeyboardEvent, _focusedPanelWindowId: string): boolean {
  const key = e.key;

  // / → search within panel
  if (key === '/') {
    e.preventDefault();
    const focusedPanel = document.querySelector('[data-panel-focused="true"]');
    const searchInput = focusedPanel?.querySelector('input[type="search"], input[type="text"]') as HTMLInputElement | null;
    searchInput?.focus();
    return true;
  }

  // Alt+Left → panel history back
  if (e.altKey && key === 'ArrowLeft') {
    e.preventDefault();
    // Dispatched as custom event — modules can listen
    window.dispatchEvent(new CustomEvent('panel-history-back'));
    return true;
  }

  // Alt+Right → panel history forward
  if (e.altKey && key === 'ArrowRight') {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent('panel-history-forward'));
    return true;
  }

  // Arrow keys → dispatched to active panel as custom events
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(key) && !e.altKey) {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent('panel-navigate', { detail: { key } }));
    return true;
  }

  // Enter → primary action
  if (key === 'Enter') {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent('panel-action', { detail: { type: 'primary' } }));
    return true;
  }

  // Space → secondary action
  if (key === ' ') {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent('panel-action', { detail: { type: 'secondary' } }));
    return true;
  }

  // Quick keys: S, A, D, R, X, G, J, K
  const quickKeys: Record<string, string> = {
    s: 'sort', a: 'select-all', d: 'details', r: 'refresh', x: 'export', g: 'goto', j: 'down', k: 'up',
  };
  const lower = key.toLowerCase();
  if (quickKeys[lower] && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent('panel-quick-key', { detail: { action: quickKeys[lower] } }));
    return true;
  }

  return false;
}
