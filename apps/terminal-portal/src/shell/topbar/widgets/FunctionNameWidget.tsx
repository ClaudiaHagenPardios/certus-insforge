import type { WidgetProps } from '../types';
export function FunctionNameWidget({ config }: WidgetProps) {
  const name = (config.settings.name as string) || 'ENFORCEMENT';
  return <div className="widget-fn-name">{name}</div>;
}
