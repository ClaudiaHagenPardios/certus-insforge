import type { WidgetProps } from '../types';
const HEAT_COLORS: Record<string, string> = { HOT: '#ff4444', WARM: '#d4a017', COLD: '#0f62fe' };
export function ContextHeatWidget({ config }: WidgetProps) {
  const heat = (config.settings.heat as string) || 'HOT';
  return <div className="widget-ctx-heat" style={{ color: HEAT_COLORS[heat] || '#888' }}>{heat}</div>;
}
