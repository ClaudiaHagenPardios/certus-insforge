import { useState } from 'react';
import { useTerminalStore } from '../stores/terminalStore';
import type { ConditionalFormatRule } from '../types/terminal';
import './ConditionalFormatEditor.scss';

interface ConditionalFormatEditorProps {
  panelId: number;
  onClose: () => void;
}

const OPERATORS = ['lt', 'lte', 'gt', 'gte', 'eq', 'neq', 'contains'] as const;
const STYLES = ['bold', 'italic', 'underline', 'blink', 'pulse', 'highlight'] as const;

function generateRuleId(): string {
  return `cfr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

export function ConditionalFormatEditor({ panelId, onClose }: ConditionalFormatEditorProps) {
  const rules = useTerminalStore((s) => s.panels.find((p) => p.id === panelId)?.conditionalFormatRules ?? []);
  const setConditionalFormat = useTerminalStore((s) => s.setConditionalFormat);
  const [localRules, setLocalRules] = useState<ConditionalFormatRule[]>(rules);

  const handleAddRule = () => {
    if (localRules.length >= 10) return;
    setLocalRules([...localRules, {
      id: generateRuleId(),
      field: '',
      operator: 'gt',
      threshold: 0,
      color: '#f85149',
      style: 'highlight',
      isEnabled: true,
    }]);
  };

  const handleUpdateRule = (index: number, updates: Partial<ConditionalFormatRule>) => {
    setLocalRules(localRules.map((r, i) => i === index ? { ...r, ...updates } : r));
  };

  const handleRemoveRule = (index: number) => {
    setLocalRules(localRules.filter((_, i) => i !== index));
  };

  const handleSave = () => {
    setConditionalFormat(panelId, localRules);
    onClose();
  };

  return (
    <div className="cond-format-editor">
      <div className="cond-format-editor__header">
        <span>Conditional Formatting (Panel {panelId})</span>
        <span className="cond-format-editor__count">{localRules.length}/10 rules</span>
      </div>
      <div className="cond-format-editor__rules">
        {localRules.map((rule, i) => (
          <div key={rule.id} className="cond-format-editor__rule">
            <input
              className="cond-format-editor__field"
              placeholder="field"
              value={rule.field}
              onChange={(e) => handleUpdateRule(i, { field: e.target.value })}
            />
            <select
              className="cond-format-editor__select"
              value={rule.operator}
              onChange={(e) => handleUpdateRule(i, { operator: e.target.value as ConditionalFormatRule['operator'] })}
            >
              {OPERATORS.map((op) => <option key={op} value={op}>{op}</option>)}
            </select>
            <input
              className="cond-format-editor__threshold"
              placeholder="value"
              value={rule.threshold}
              onChange={(e) => handleUpdateRule(i, { threshold: e.target.value })}
            />
            <select
              className="cond-format-editor__select"
              value={rule.style}
              onChange={(e) => handleUpdateRule(i, { style: e.target.value as ConditionalFormatRule['style'] })}
            >
              {STYLES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <input
              type="checkbox"
              checked={rule.isEnabled}
              onChange={(e) => handleUpdateRule(i, { isEnabled: e.target.checked })}
            />
            <button className="cond-format-editor__remove" onClick={() => handleRemoveRule(i)}>&times;</button>
          </div>
        ))}
      </div>
      <div className="cond-format-editor__footer">
        <button onClick={handleAddRule} disabled={localRules.length >= 10}>+ Add Rule</button>
        <button onClick={handleSave}>Save</button>
        <button onClick={onClose}>Cancel</button>
      </div>
    </div>
  );
}
