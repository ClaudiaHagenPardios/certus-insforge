import React, { useState, useCallback } from 'react';
import type { PanelState } from '../types/terminal';
import { useTerminalStore } from '../stores/terminalStore';
import { PanelChrome } from './PanelChrome';
import { AskAIOverlay } from './AskAIOverlay';
import { FormulaBar } from './FormulaBar';
import { AlertRulesBuilder } from './AlertRulesBuilder';
import { ConditionalFormatEditor } from './ConditionalFormatEditor';
import { ModuleLoader } from '../modules/ModuleLoader';
import { ModuleFrame } from '../modules/ModuleFrame';
import { EmptyPanel } from '../modules/EmptyPanel';
import './PanelSlot.scss';

interface PanelSlotProps {
  panel: PanelState;
  onChromeMouseDown?: (e: React.MouseEvent) => void;
  onChromeDragStart?: (e: React.DragEvent) => void;
}

export function PanelSlot({ panel, onChromeMouseDown, onChromeDragStart }: PanelSlotProps) {
  const activePanelId = useTerminalStore((s) => s.activePanelId);
  const setActivePanel = useTerminalStore((s) => s.setActivePanel);
  const isActive = panel.id === activePanelId;

  const [showAI, setShowAI] = useState(false);
  const [showAlertBuilder, setShowAlertBuilder] = useState(false);
  const [showCondFormat, setShowCondFormat] = useState(false);

  const handleAlertRuleSave = useCallback((_rule: {
    triggerId: string;
    operator: string;
    threshold: number | string;
    positions: string[] | 'ALL';
    badgeSeverity: string;
    showToast: boolean;
    overlayEnabled: boolean;
    overlaySize: 'banner' | 'card' | 'fullpanel';
    overlayShowTimer: boolean;
    overlayShowDelta: boolean;
    overlayAutoDismiss: number | null;
    sendNotification: boolean;
    notificationPriority: 'critical' | 'high' | 'medium' | 'low';
    cooldownMinutes: number;
    label: string;
  }) => {
    // Alert rule persistence will be wired to the store/API layer
    setShowAlertBuilder(false);
  }, []);

  if (panel.isDetached) {
    return <div className="panel-slot" style={{ position: 'relative' }}><div style={{ padding: 16, color: '#444', fontSize: 11, fontFamily: 'var(--term-font-mono)' }}>Panel {panel.id} detached</div></div>;
  }

  if (panel.isMinimized) {
    return (
      <div
        className={`panel-slot panel-slot--minimized ${isActive ? 'panel-slot--active' : ''}`}
        onClick={() => setActivePanel(panel.id)}
      >
        <PanelChrome panel={panel} onChromeMouseDown={onChromeMouseDown} onDragStart={onChromeDragStart} />
      </div>
    );
  }

  return (
    <div
      className={`panel-slot ${isActive ? 'panel-slot--active' : ''} ${panel.isLocked ? 'panel-slot--locked' : ''}`}
      style={{ position: 'relative' }}
      onClick={() => setActivePanel(panel.id)}
    >
      <PanelChrome panel={panel} onChromeMouseDown={onChromeMouseDown} onDragStart={onChromeDragStart} />

      {showAlertBuilder && (
        <AlertRulesBuilder
          panelId={panel.id}
          onClose={() => setShowAlertBuilder(false)}
          onSave={handleAlertRuleSave}
          existingRuleCount={panel.alertRules.length}
        />
      )}

      {showCondFormat && (
        <ConditionalFormatEditor
          panelId={panel.id}
          onClose={() => setShowCondFormat(false)}
        />
      )}

      <div className="panel-slot__content">
        <ModuleFrame panelId={panel.id} params={panel.params} isActive={isActive} density={panel.density}>
          {panel.moduleId ? (
            <ModuleLoader
              moduleId={panel.moduleId}
              params={panel.params}
              panelId={panel.id}
            />
          ) : (
            <EmptyPanel panelId={panel.id} />
          )}
        </ModuleFrame>
      </div>

      {showAI && panel.moduleId && (
        <AskAIOverlay
          moduleId={panel.moduleId}
          params={panel.params}
          onClose={() => setShowAI(false)}
        />
      )}

      {panel.formulaBarVisible && (
        <FormulaBar panelId={panel.id} />
      )}
    </div>
  );
}
