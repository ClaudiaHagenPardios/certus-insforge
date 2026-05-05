import type { WidgetProps } from '../types';
interface ScoreItem { label: string; value: number; color: string; }
export function ContextScoresWidget({ config }: WidgetProps) {
  const scores = (config.settings.scores as ScoreItem[]) || [
    { label: 'GW', value: 72, color: '#4caf50' },
    { label: 'DPS', value: 58, color: '#d4a017' },
    { label: 'RDY', value: 65, color: '#4caf50' },
  ];
  return (
    <div className="widget-ctx-scores">
      {scores.map((s, i) => (
        <span key={i} className="widget-ctx-scores__item">
          <span className="widget-ctx-scores__label">{s.label}</span>
          <span className="widget-ctx-scores__value" style={{ color: s.color }}>{s.value}</span>
        </span>
      ))}
    </div>
  );
}
