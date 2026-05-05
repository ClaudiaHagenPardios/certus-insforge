// src/chrome/ChromeSummary.tsx
import { MODULE_REGISTRY } from '../modules/registry';

interface ChromeSummaryProps {
  moduleId: string | null;
  panelWidth: number;
}

export function ChromeSummary({ moduleId, panelWidth }: ChromeSummaryProps) {
  if (!moduleId || panelWidth < 400) return null;

  const manifest = MODULE_REGISTRY[moduleId];
  if (!manifest) return null;

  const summary = manifest.getQuickStat();
  if (!summary) return null;

  return (
    <span style={{ fontSize: 10, color: '#888', marginLeft: 6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
      — {summary}
    </span>
  );
}
