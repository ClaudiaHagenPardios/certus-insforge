import type { WidgetProps } from '../types';
interface KpiMetric { key: string; label: string; value: number | string; color: 'default' | 'critical' | 'warning' | 'ok'; }
const COLOR_MAP: Record<string, string> = { default: '#888', critical: '#ff4444', warning: '#d4a017', ok: '#4caf50' };
export function KpiChipsWidget({ config }: WidgetProps) {
  const metrics = (config.settings.metrics as KpiMetric[]) || [
    { key: 'positions', label: 'POS', value: 142, color: 'default' },
    { key: 'critical', label: 'CRIT', value: 3, color: 'critical' },
    { key: 'high', label: 'HIGH', value: 7, color: 'warning' },
  ];
  return (
    <div className="widget-kpis">
      {metrics.map((m) => (
        <span key={m.key} className="widget-kpis__chip" style={{ color: COLOR_MAP[m.color] || '#888' }}>{m.value} {m.label}</span>
      ))}
    </div>
  );
}
