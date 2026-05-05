import type { DragEvent as ReactDragEvent } from 'react';
import type { PanelState } from '../types/terminal';
import { useTerminalStore } from '../stores/terminalStore';
import { MODULE_REGISTRY } from '../modules/registry';
import { LINK_GROUP_COLORS } from '../types/terminal';
import { ChromeSummary } from '../chrome/ChromeSummary';
import { ChromeBadges } from '../chrome/ChromeBadges';

import {
  WatsonHealthAiResults,
  NotificationFilled,
  VolumeUpFilled,
  PinFilled,
  Locked,
  CopyFile,
  Camera,
  TableSplit,
  Popup,
  Maximize,
  DragVertical,
  OverflowMenuHorizontal,
  CloseFilled,
} from '@carbon/icons-react';
import './PanelChrome.scss';

interface PanelChromeProps {
  panel: PanelState;
  onDragStart?: (e: ReactDragEvent) => void;
  onDragEnd?: (e: ReactDragEvent) => void;
  onChromeMouseDown?: (e: React.MouseEvent) => void;
}

export function PanelChrome({ panel, onDragStart, onDragEnd, onChromeMouseDown }: PanelChromeProps) {
  const panelWindows = useTerminalStore((s) => s.panelWindows);
  const thisWindow = (panelWindows ?? []).find((w) => w.panelId === panel.id);

  const enterSoloMode = useTerminalStore((s) => s.enterSoloMode);
  const exitSoloMode = useTerminalStore((s) => s.exitSoloMode);
  const closePanel = useTerminalStore((s) => s.closePanel);
  const closePanelWindow = useTerminalStore((s) => s.closePanelWindow);
  const lockPanel = useTerminalStore((s) => s.lockPanel);
  const unlockPanel = useTerminalStore((s) => s.unlockPanel);
  const clonePanel = useTerminalStore((s) => s.clonePanel);
  const createSnapshot = useTerminalStore((s) => s.createSnapshot);
  const toggleStickyPanel = useTerminalStore((s) => s.toggleStickyPanel);
  const openPicker = useTerminalStore((s) => s.openPicker);
  const soloPanel = useTerminalStore((s) => s.soloPanel);
  const detachPanel = useTerminalStore((s) => s.detachPanel);

  const manifest = panel.moduleId ? MODULE_REGISTRY[panel.moduleId] : null;
  const displayName = panel.customName ?? manifest?.name ?? 'Empty';

  return (
    <div className="panel-chrome" onMouseDown={(e) => {
      const target = e.target as HTMLElement;
      if (target.closest('[data-resize-handle]')) return;
      onChromeMouseDown?.(e);
    }} draggable onDragStart={onDragStart}>
      {/* Left side */}
      <div className="panel-chrome__left">
        <span className="panel-chrome__num">[{panel.id}]</span>
        {thisWindow && (
          <span style={{ fontSize: 9, color: 'var(--term-text-dim)', marginLeft: 2 }}>
            z{thisWindow.zIndex}
          </span>
        )}

        {panel.linkGroupId && (
          <span
            className="panel-chrome__link-dot"
            style={{ color: LINK_GROUP_COLORS[panel.linkGroupId] }}
            title={`Link Group ${panel.linkGroupId}`}
          >
            {panel.contextAnchor ? '\u25CF' : '\u25CB'}
          </span>
        )}

        <span className="panel-chrome__name" title={displayName}>
          {displayName}
        </span>
        <ChromeSummary moduleId={panel.moduleId} panelWidth={thisWindow?.size.width ?? 600} />

        {panel.isLocked && <span className="panel-chrome__badge panel-chrome__badge--lock">LOCKED</span>}
        {panel.isMaximized && <span className="panel-chrome__badge panel-chrome__badge--solo">SOLO</span>}
      </div>

      {/* Badges + Right side — 13 action icons */}
      <ChromeBadges badges={panel.badges} />
      <div className="panel-chrome__actions">
        <button className="panel-chrome__icon" title="Ask AI (Ctrl+Shift+A)">
          <WatsonHealthAiResults size={16} />
        </button>
        <button className="panel-chrome__icon" title="Alert Rules (Ctrl+Shift+R)">
          <NotificationFilled size={16} />
          {panel.alertRules.length > 0 && (
            <span className="panel-chrome__icon-badge">{panel.alertRules.length}</span>
          )}
        </button>
        <button className="panel-chrome__icon" title="Sound">
          <VolumeUpFilled size={16} />
        </button>
        <button
          className={`panel-chrome__icon ${panel.stickyModule ? 'panel-chrome__icon--active' : ''}`}
          onClick={(e) => { e.stopPropagation(); toggleStickyPanel(panel.id); }}
          title="Sticky"
        >
          <PinFilled size={16} />
        </button>
        <button
          className={`panel-chrome__icon ${panel.isLocked ? 'panel-chrome__icon--warning' : ''}`}
          onClick={(e) => { e.stopPropagation(); panel.isLocked ? unlockPanel(panel.id) : lockPanel(panel.id); }}
          title={`Lock (Ctrl+L) — ${panel.isLocked ? 'Locked' : 'Unlocked'}`}
        >
          <Locked size={16} />
        </button>
        <button
          className="panel-chrome__icon"
          onClick={(e) => { e.stopPropagation(); clonePanel(panel.id); }}
          title="Clone"
        >
          <CopyFile size={16} />
        </button>
        <button
          className="panel-chrome__icon"
          onClick={(e) => { e.stopPropagation(); createSnapshot(panel.id); }}
          title="Snapshot"
        >
          <Camera size={16} />
        </button>
        <button
          className="panel-chrome__icon"
          onClick={(e) => { e.stopPropagation(); openPicker(panel.id); }}
          title="Tabs"
        >
          <TableSplit size={16} />
        </button>
        <button className="panel-chrome__icon" onClick={(e) => { e.stopPropagation(); detachPanel(panel.id); }} title="Detach">
          <Popup size={16} />
        </button>
        <button
          className="panel-chrome__icon"
          onClick={(e) => {
            e.stopPropagation();
            const store = useTerminalStore.getState();
            const win = (store.panelWindows ?? []).find((w) => w.panelId === panel.id);
            if (win) {
              if (win.isMaximized) {
                store.restorePanelWindow(win.id);
              } else {
                store.maximizePanelWindow(win.id);
              }
            }
          }}
          title="Maximize / Restore"
        >
          <Maximize size={16} />
        </button>
        <button
          className="panel-chrome__icon panel-chrome__icon--drag"
          title="Rearrange (drag)"
          draggable
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
        >
          <DragVertical size={16} />
        </button>
        <button className="panel-chrome__icon" title="More">
          <OverflowMenuHorizontal size={16} />
        </button>
        <button
          className="panel-chrome__icon panel-chrome__icon--close"
          onClick={(e) => {
            e.stopPropagation();
            const win = (panelWindows ?? []).find((w) => w.panelId === panel.id);
            if (win) closePanelWindow(win.id);
            else closePanel(panel.id);
          }}
          title="Close (Cmd+W)"
        >
          <CloseFilled size={16} />
        </button>
      </div>
    </div>
  );
}
