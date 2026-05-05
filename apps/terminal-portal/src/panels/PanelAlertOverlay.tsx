import { useState, useEffect } from 'react';
import type { WindowAlertRule } from '../types/alerts';
import { BADGE_SEVERITY_COLORS } from '../types/terminal';
import './PanelAlertOverlay.scss';

interface AlertOverlayProps {
  rule: WindowAlertRule;
  currentValue: string | number;
  previousValue: string | number;
  onAcknowledge: () => void;
  onSnooze: (minutes: number) => void;
  onDismiss: () => void;
}

function formatElapsed(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}

export function PanelAlertOverlay({ rule, currentValue, previousValue, onAcknowledge, onSnooze, onDismiss }: AlertOverlayProps) {
  const [elapsed, setElapsed] = useState(0);
  const triggerTime = rule.lastFiredAt ?? new Date().toISOString();
  const bgColor = rule.overlayColor ?? BADGE_SEVERITY_COLORS[rule.badgeSeverity];

  useEffect(() => {
    if (!rule.overlayShowTimer) return;
    const start = new Date(triggerTime).getTime();
    const tick = () => setElapsed(Math.floor((Date.now() - start) / 1000));
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [triggerTime, rule.overlayShowTimer]);

  useEffect(() => {
    if (rule.overlayAutoDismiss) {
      const timer = setTimeout(onDismiss, rule.overlayAutoDismiss * 1000);
      return () => clearTimeout(timer);
    }
  }, [rule.overlayAutoDismiss, onDismiss]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Enter') onAcknowledge();
      if (e.key === 's' || e.key === 'S') onSnooze(15);
      if (e.key === 'Escape' && rule.overlayAutoDismiss) onDismiss();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onAcknowledge, onSnooze, onDismiss, rule.overlayAutoDismiss]);

  const delta = typeof currentValue === 'number' && typeof previousValue === 'number'
    ? currentValue - previousValue
    : null;

  if (rule.overlaySize === 'banner') {
    return (
      <div className="panel-alert-overlay panel-alert-overlay--banner" style={{ backgroundColor: `${bgColor}33` }}>
        <span className="panel-alert-overlay__severity">{rule.badgeSeverity.toUpperCase()}</span>
        {rule.overlayShowDelta && delta !== null && (
          <span className="panel-alert-overlay__delta">
            {previousValue} &rarr; {currentValue} ({delta > 0 ? '+' : ''}{delta})
          </span>
        )}
        {rule.overlayShowTimer && (
          <span className="panel-alert-overlay__timer">
            SINCE {triggerTime.slice(11, 19)} ({formatElapsed(elapsed)})
          </span>
        )}
        <div className="panel-alert-overlay__actions">
          <button onClick={onAcknowledge}>ACK</button>
          <button onClick={() => onSnooze(15)}>SNOOZE</button>
        </div>
      </div>
    );
  }

  if (rule.overlaySize === 'card') {
    return (
      <div className="panel-alert-overlay panel-alert-overlay--card" style={{ backgroundColor: `${bgColor}4D` }}>
        <div className="panel-alert-overlay__card-header">
          {rule.badgeSeverity.toUpperCase()} ALERT &mdash; {rule.label}
        </div>
        {rule.overlayShowDelta && delta !== null && (
          <div className="panel-alert-overlay__delta">
            {previousValue} &rarr; {currentValue} ({delta > 0 ? '+' : ''}{delta})
          </div>
        )}
        {rule.overlayShowTimer && (
          <div className="panel-alert-overlay__timer">
            SINCE {triggerTime.slice(11, 19)} ({formatElapsed(elapsed)})
          </div>
        )}
        <div className="panel-alert-overlay__actions">
          <button onClick={onAcknowledge}>ACK</button>
          <button onClick={() => onSnooze(15)}>SNOOZE 15m</button>
          <button onClick={onDismiss}>VIEW CASE</button>
        </div>
      </div>
    );
  }

  // fullpanel
  return (
    <div className="panel-alert-overlay panel-alert-overlay--fullpanel" style={{ backgroundColor: `${bgColor}80` }}>
      <div className="panel-alert-overlay__fullpanel-content">
        <div className="panel-alert-overlay__severity-large">{rule.badgeSeverity.toUpperCase()}</div>
        <div className="panel-alert-overlay__card-header">{rule.label}</div>
        {rule.overlayShowDelta && delta !== null && (
          <div className="panel-alert-overlay__delta-large">
            {previousValue} &rarr; {currentValue} ({delta > 0 ? '+' : ''}{delta})
          </div>
        )}
        {rule.overlayShowTimer && (
          <div className="panel-alert-overlay__timer-large">
            SINCE {triggerTime.slice(11, 19)} ({formatElapsed(elapsed)})
          </div>
        )}
        <div className="panel-alert-overlay__actions">
          <button onClick={onAcknowledge}>ACK (Enter)</button>
          <button onClick={() => onSnooze(15)}>SNOOZE 15m (S)</button>
          <button onClick={onDismiss}>VIEW CASE (V)</button>
        </div>
      </div>
    </div>
  );
}
