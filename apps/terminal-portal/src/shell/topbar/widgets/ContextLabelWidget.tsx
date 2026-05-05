import type { WidgetProps } from '../types';
export function ContextLabelWidget({ config }: WidgetProps) {
  const text = (config.settings.text as string) || '';
  const prefix = config.settings.prefix as string | undefined;
  return (
    <div className="widget-ctx-label">
      {prefix && <span className="widget-ctx-label__prefix">{prefix} </span>}
      <span className="widget-ctx-label__value">{text}</span>
    </div>
  );
}
