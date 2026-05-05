import type { WidgetProps } from '../types';
export function ContextCountWidget({ config }: WidgetProps) {
  const text = (config.settings.text as string) || '';
  return <div className="widget-ctx-count">{text}</div>;
}
