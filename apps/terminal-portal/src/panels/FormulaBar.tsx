import { useState, useCallback } from 'react';
import { useTerminalStore } from '../stores/terminalStore';
import './FormulaBar.scss';

interface FormulaBarProps {
  panelId: number;
}

function evaluateFormula(expression: string, _variables: Record<string, number>): string {
  try {
    // Simple expression evaluator for basic arithmetic
    // Security: only allows numbers, operators, parentheses, and known function names
    const sanitized = expression
      .replace(/[a-zA-Z_][a-zA-Z0-9_]*/g, (match) => {
        const upper = match.toUpperCase();
        if (['IF', 'MIN', 'MAX', 'ABS', 'ROUND'].includes(upper)) return upper;
        if (_variables[upper] !== undefined) return String(_variables[upper]);
        throw new Error(`Unknown field '${match}'`);
      });

    if (/[^0-9+\-*/().,%<>=! IFMNAXBSROUND]/.test(sanitized)) {
      throw new Error('Invalid characters');
    }

    // For production: use a proper expression parser. This is a placeholder.
    return 'Result: (expression parser not yet connected)';
  } catch (err) {
    return `ERROR: ${err instanceof Error ? err.message : String(err)}`;
  }
}

export function FormulaBar({ panelId }: FormulaBarProps) {
  const expression = useTerminalStore((s) => s.panels.find((p) => p.id === panelId)?.formulaBarExpression ?? '');
  const setFormula = useTerminalStore((s) => s.setFormula);
  const [localExpr, setLocalExpr] = useState(expression);
  const [result, setResult] = useState<string>('');

  const handleEvaluate = useCallback(() => {
    if (!localExpr.trim()) {
      setResult('');
      return;
    }
    const res = evaluateFormula(localExpr, {});
    setResult(res);
    setFormula(panelId, localExpr);
  }, [localExpr, panelId, setFormula]);

  return (
    <div className="formula-bar">
      <span className="formula-bar__prefix">{'\u0192'}</span>
      <input
        className="formula-bar__input"
        type="text"
        value={localExpr}
        onChange={(e) => setLocalExpr(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') handleEvaluate(); }}
        placeholder="Enter formula... (e.g. GW_SCORE * DPS / 100)"
        spellCheck={false}
      />
      {result && (
        <span className={`formula-bar__result ${result.startsWith('ERROR') ? 'formula-bar__result--error' : ''}`}>
          &rarr; {result}
        </span>
      )}
    </div>
  );
}
