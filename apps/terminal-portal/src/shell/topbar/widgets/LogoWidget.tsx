import type { WidgetProps } from '../types';
export function LogoWidget({ config }: WidgetProps) {
  const label = (config.settings.label as string) || 'CERTUS';
  return <div className="widget-logo">{label}</div>;
}
