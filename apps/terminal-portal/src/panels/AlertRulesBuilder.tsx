import { useState } from 'react';
import { ALERT_TRIGGERS, ALERT_TRIGGER_CATEGORIES } from '../types/alerts';
import type { BadgeSeverity } from '../types/terminal';
import './AlertRulesBuilder.scss';

interface AlertRulesBuilderProps {
  panelId: number;
  onClose: () => void;
  onSave: (rule: NewAlertRule) => void;
  existingRuleCount: number;
}

interface NewAlertRule {
  triggerId: string;
  operator: string;
  threshold: number | string;
  positions: string[] | 'ALL';
  badgeSeverity: BadgeSeverity;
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
}

const SEVERITIES: BadgeSeverity[] = ['breaking', 'pressure', 'movement', 'stale', 'ready'];
const OPERATORS = ['lt', 'lte', 'gt', 'gte', 'eq', 'changed', 'event'] as const;

export function AlertRulesBuilder({ panelId, onClose, onSave, existingRuleCount }: AlertRulesBuilderProps) {
  const [triggerId, setTriggerId] = useState('');
  const [operator, setOperator] = useState<string>('lt');
  const [threshold, setThreshold] = useState<string>('');
  const [severity, setSeverity] = useState<BadgeSeverity>('movement');
  const [showToast, setShowToast] = useState(true);
  const [overlayEnabled, setOverlayEnabled] = useState(false);
  const [overlaySize, setOverlaySize] = useState<'banner' | 'card' | 'fullpanel'>('banner');
  const [overlayShowTimer, setOverlayShowTimer] = useState(true);
  const [overlayShowDelta, setOverlayShowDelta] = useState(true);
  const [sendNotification, setSendNotification] = useState(false);
  const [notificationPriority, setNotificationPriority] = useState<'critical' | 'high' | 'medium' | 'low'>('medium');
  const [cooldown, setCooldown] = useState(15);

  const canCreate = existingRuleCount < 10;
  const selectedTrigger = ALERT_TRIGGERS.find((t) => t.id === triggerId);

  const handleSave = () => {
    if (!triggerId || !canCreate) return;
    onSave({
      triggerId,
      operator,
      threshold: threshold || 0,
      positions: 'ALL',
      badgeSeverity: severity,
      showToast,
      overlayEnabled,
      overlaySize,
      overlayShowTimer,
      overlayShowDelta,
      overlayAutoDismiss: null,
      sendNotification,
      notificationPriority,
      cooldownMinutes: Math.max(15, Math.min(1440, cooldown)),
      label: selectedTrigger ? `${selectedTrigger.label} ${threshold}` : '',
    });
    onClose();
  };

  return (
    <div className="alert-rules-builder">
      <div className="alert-rules-builder__header">
        <span>Alert Rules &mdash; Panel {panelId} ({existingRuleCount}/10)</span>
        <button onClick={onClose}>&times;</button>
      </div>

      {!canCreate ? (
        <div className="alert-rules-builder__limit">Max 10 rules reached. Delete an existing rule first.</div>
      ) : (
        <div className="alert-rules-builder__form">
          {/* Step 1: Trigger */}
          <div className="alert-rules-builder__row">
            <label>Trigger:</label>
            <select value={triggerId} onChange={(e) => setTriggerId(e.target.value)}>
              <option value="">Select trigger...</option>
              {ALERT_TRIGGER_CATEGORIES.map((cat) => (
                <optgroup key={cat} label={cat.toUpperCase()}>
                  {ALERT_TRIGGERS.filter((t) => t.category === cat).map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          {/* Step 2: Condition */}
          <div className="alert-rules-builder__row">
            <label>Condition:</label>
            <select value={operator} onChange={(e) => setOperator(e.target.value)}>
              {OPERATORS.map((op) => <option key={op} value={op}>{op}</option>)}
            </select>
            <input
              type="text"
              placeholder="threshold"
              value={threshold}
              onChange={(e) => setThreshold(e.target.value)}
            />
          </div>

          {/* Step 3: Output */}
          <div className="alert-rules-builder__row">
            <label>Badge:</label>
            <select value={severity} onChange={(e) => setSeverity(e.target.value as BadgeSeverity)}>
              {SEVERITIES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="alert-rules-builder__row">
            <label>
              <input type="checkbox" checked={showToast} onChange={(e) => setShowToast(e.target.checked)} />
              Show Toast
            </label>
            <label>
              <input type="checkbox" checked={overlayEnabled} onChange={(e) => setOverlayEnabled(e.target.checked)} />
              Overlay
            </label>
            {overlayEnabled && (
              <>
                <select value={overlaySize} onChange={(e) => setOverlaySize(e.target.value as 'banner' | 'card' | 'fullpanel')}>
                  <option value="banner">Banner</option>
                  <option value="card">Card</option>
                  <option value="fullpanel">Full Panel</option>
                </select>
                <label>
                  <input type="checkbox" checked={overlayShowTimer} onChange={(e) => setOverlayShowTimer(e.target.checked)} />
                  Timer
                </label>
                <label>
                  <input type="checkbox" checked={overlayShowDelta} onChange={(e) => setOverlayShowDelta(e.target.checked)} />
                  Delta
                </label>
              </>
            )}
          </div>
          <div className="alert-rules-builder__row">
            <label>
              <input type="checkbox" checked={sendNotification} onChange={(e) => setSendNotification(e.target.checked)} />
              Send to NTF
            </label>
            {sendNotification && (
              <select value={notificationPriority} onChange={(e) => setNotificationPriority(e.target.value as 'critical' | 'high' | 'medium' | 'low')}>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            )}
          </div>

          {/* Step 4: Cooldown */}
          <div className="alert-rules-builder__row">
            <label>Cooldown:</label>
            <input
              type="number"
              min={15}
              max={1440}
              value={cooldown}
              onChange={(e) => setCooldown(parseInt(e.target.value, 10) || 15)}
            />
            <span>minutes</span>
          </div>

          <div className="alert-rules-builder__footer">
            <button onClick={handleSave} disabled={!triggerId}>Create Rule</button>
            <button onClick={onClose}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
