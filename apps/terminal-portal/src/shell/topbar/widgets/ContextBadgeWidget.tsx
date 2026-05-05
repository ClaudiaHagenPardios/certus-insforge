import type { WidgetProps } from '../types';
export function ContextBadgeWidget({ config }: WidgetProps) {
  const text = (config.settings.text as string) || '';
  const color = (config.settings.color as string) || '#d4a017';
  return (
    <div className="widget-ctx-badge">
      <span className="widget-ctx-badge__pill" style={{ color }}>{text}</span>
    </div>
  );
}
