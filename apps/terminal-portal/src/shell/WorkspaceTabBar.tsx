import { useState, useCallback, useEffect, useRef } from 'react';
import { useTerminalStore } from '../stores/terminalStore';
import { MODULE_REGISTRY } from '../modules/registry';
import { NotificationFilled, Save, Currency, Time, WifiSecure, UserAvatar, Keyboard, Maximize } from '@carbon/icons-react';
import './WorkspaceTabBar.scss';

function TabClock() {
  const [time, setTime] = useState('');
  const [tz, setTz] = useState<'UTC' | 'LON' | 'NYC' | 'HKG'>('UTC');

  useEffect(() => {
    const tzMap: Record<string, string> = { UTC: 'UTC', LON: 'Europe/London', NYC: 'America/New_York', HKG: 'Asia/Hong_Kong' };
    const tick = () => {
      const now = new Date();
      const formatted = now.toLocaleTimeString('en-GB', { timeZone: tzMap[tz], hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setTime(formatted);
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [tz]);

  return (
    <button className="workspace-tab-bar__clock" onClick={() => setTz((t) => {
      const order: Array<'UTC' | 'LON' | 'NYC' | 'HKG'> = ['UTC', 'LON', 'NYC', 'HKG'];
      return order[(order.indexOf(t) + 1) % order.length]!;
    })} title="Click to switch timezone">
      <Time size={14} />
      <span className="workspace-tab-bar__clock-time">{time}</span>
      <span className="workspace-tab-bar__clock-tz">{tz}</span>
    </button>
  );
}

export function WorkspaceTabBar() {
  const tabs = useTerminalStore((s) => s.workspaceTabs);
  const activeTabId = useTerminalStore((s) => s.activeTabId);
  const switchTab = useTerminalStore((s) => s.switchTab);
  const closeTab = useTerminalStore((s) => s.closeTab);
  const createTab = useTerminalStore((s) => s.createTab);
  const pinTab = useTerminalStore((s) => s.pinTab);
  const renameTab = useTerminalStore((s) => s.renameTab);
  const panelWindows = useTerminalStore((s) => s.panelWindows);
  const panels = useTerminalStore((s) => s.panels);

  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [contextMenu, setContextMenu] = useState<{ tabId: string; x: number; y: number } | null>(null);

  // Minimap preview state
  const [hoveredTabId, setHoveredTabId] = useState<string | null>(null);
  const [minimapPos, setMinimapPos] = useState({ x: 0, y: 0 });
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleTabMouseEnter = useCallback((tabId: string, e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => {
      setHoveredTabId(tabId);
      setMinimapPos({ x: rect.left, y: rect.bottom + 4 });
    }, 500);
  }, []);

  const handleTabMouseLeave = useCallback(() => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = null;
    setHoveredTabId(null);
  }, []);

  const pinnedTabs = tabs.filter((t) => t.isPinned);
  const normalTabs = tabs.filter((t) => !t.isPinned);

  const handleStartRename = useCallback((tabId: string, currentName: string) => {
    setEditingTabId(tabId);
    setEditValue(currentName);
  }, []);

  const handleFinishRename = useCallback(() => {
    if (editingTabId && editValue.trim()) {
      renameTab(editingTabId, editValue.trim());
    }
    setEditingTabId(null);
    setEditValue('');
  }, [editingTabId, editValue, renameTab]);

  const handleContextMenu = useCallback((e: React.MouseEvent, tabId: string) => {
    e.preventDefault();
    setContextMenu({ tabId, x: e.clientX, y: e.clientY });
  }, []);

  return (
    <div className="workspace-tab-bar">
      {/* Pinned tabs */}
      {pinnedTabs.map((tab) => (
        <button
          key={tab.id}
          className={`workspace-tab workspace-tab--pinned ${tab.id === activeTabId ? 'workspace-tab--active' : ''}`}
          onClick={() => switchTab(tab.id)}
          onContextMenu={(e) => handleContextMenu(e, tab.id)}
          onMouseEnter={(e) => handleTabMouseEnter(tab.id, e)}
          onMouseLeave={handleTabMouseLeave}
          title={tab.name}
          style={{ backgroundColor: tab.id === activeTabId ? tab.color + '30' : undefined }}
        >
          {tab.name.charAt(0)}
        </button>
      ))}

      {/* Normal tabs */}
      {normalTabs.map((tab) => (
        <div
          key={tab.id}
          className={`workspace-tab ${tab.id === activeTabId ? 'workspace-tab--active' : ''}`}
          onClick={() => switchTab(tab.id)}
          onContextMenu={(e) => handleContextMenu(e, tab.id)}
          onMouseEnter={(e) => handleTabMouseEnter(tab.id, e)}
          onMouseLeave={handleTabMouseLeave}
          style={{ backgroundColor: tab.id === activeTabId ? tab.color + '30' : undefined }}
        >
          {editingTabId === tab.id ? (
            <input
              className="workspace-tab__rename-input"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value.slice(0, 20))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleFinishRename();
                if (e.key === 'Escape') setEditingTabId(null);
              }}
              onBlur={handleFinishRename}
              autoFocus
              maxLength={20}
            />
          ) : (
            <span
              className="workspace-tab__name"
              onDoubleClick={() => handleStartRename(tab.id, tab.name)}
            >
              {tab.name}
            </span>
          )}
          {tab.criticalCount > 0 && (
            <span className="workspace-tab__badge workspace-tab__badge--critical">
              {tab.criticalCount}
            </span>
          )}
          {tab.highCount > 0 && tab.criticalCount === 0 && (
            <span className="workspace-tab__badge workspace-tab__badge--high">
              {'\u26A0'}
            </span>
          )}
          <button
            className="workspace-tab__close"
            onClick={(e) => { e.stopPropagation(); closeTab(tab.id); }}
            title="Close tab"
          >
            {'\u00D7'}
          </button>
        </div>
      ))}

      {/* New tab button */}
      <button className="workspace-tab-bar__new" onClick={() => createTab('blank')} title="New tab (Ctrl+T)">
        +
      </button>

      {/* Right-side utilities */}
      <div className="workspace-tab-bar__utils">
        <span className="workspace-tab-bar__stat">142 POS</span>
        <span className="workspace-tab-bar__stat workspace-tab-bar__stat--crit">3 CRIT</span>
        <span className="workspace-tab-bar__stat workspace-tab-bar__stat--high">7 HIGH</span>
        <span className="workspace-tab-bar__divider" />
        <button className="workspace-tab-bar__util" title="Connection Status">
          <WifiSecure size={14} />
          <span className="workspace-tab-bar__util-label workspace-tab-bar__util-label--ok">RT</span>
        </button>
        <button className="workspace-tab-bar__util" title="Save Workspace (Cmd+Shift+S)">
          <Save size={14} />
        </button>
        <button className="workspace-tab-bar__util" title="Currency">
          <Currency size={14} />
          <span className="workspace-tab-bar__util-label">GBP</span>
        </button>
        <button className="workspace-tab-bar__util workspace-tab-bar__util--bell" title="Notifications">
          <NotificationFilled size={14} />
          <span className="workspace-tab-bar__util-badge">3</span>
        </button>
        <button className="workspace-tab-bar__util" title="Keyboard Shortcuts (?)">
          <Keyboard size={14} />
        </button>
        <button className="workspace-tab-bar__util" title="Fullscreen" onClick={() => { if (document.fullscreenElement) { document.exitFullscreen(); } else { document.documentElement.requestFullscreen(); } }}>
          <Maximize size={14} />
        </button>
        <button className="workspace-tab-bar__util" title="User">
          <UserAvatar size={14} />
          <span className="workspace-tab-bar__util-label">M.R</span>
        </button>
        <TabClock />
      </div>

      {/* Context menu */}
      {contextMenu && (
        <>
          <div className="workspace-tab-bar__backdrop" onClick={() => setContextMenu(null)} />
          <div
            className="workspace-tab-bar__context-menu"
            style={{ left: contextMenu.x, top: contextMenu.y }}
          >
            <button onClick={() => { handleStartRename(contextMenu.tabId, tabs.find((t) => t.id === contextMenu.tabId)?.name ?? ''); setContextMenu(null); }}>
              Rename
            </button>
            <button onClick={() => { pinTab(contextMenu.tabId); setContextMenu(null); }}>
              {tabs.find((t) => t.id === contextMenu.tabId)?.isPinned ? 'Unpin' : 'Pin'}
            </button>
            <button onClick={() => { closeTab(contextMenu.tabId); setContextMenu(null); }}>
              Close
            </button>
          </div>
        </>
      )}

      {/* Minimap preview tooltip */}
      {hoveredTabId && (
        <div style={{
          position: 'fixed',
          left: minimapPos.x,
          top: minimapPos.y,
          width: 200,
          height: 120,
          background: '#111',
          border: '1px solid #333',
          zIndex: 300000,
          padding: 4,
          overflow: 'hidden',
          borderRadius: 4,
          pointerEvents: 'none',
        }}>
          {panelWindows.map((win) => {
            const panel = panels.find((p) => p.id === win.panelId);
            const moduleId = panel?.moduleId;
            const name = moduleId ? (MODULE_REGISTRY[moduleId]?.shortName ?? '?') : '?';
            const scaleX = 192 / 1200;
            const scaleY = 112 / 800;
            return (
              <div key={win.id} style={{
                position: 'absolute',
                left: 4 + win.position.x * scaleX,
                top: 4 + win.position.y * scaleY,
                width: win.size.width * scaleX,
                height: win.size.height * scaleY,
                background: '#1c1c1c',
                border: '1px solid #333',
                fontSize: 6,
                color: '#888',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
                {name}
              </div>
            );
          })}
          <div style={{ position: 'absolute', bottom: 2, right: 4, fontSize: 8, color: '#555' }}>
            {panelWindows.length} panels
          </div>
        </div>
      )}
    </div>
  );
}
