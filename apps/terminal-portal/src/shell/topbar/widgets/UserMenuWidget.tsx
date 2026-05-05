import type { WidgetProps } from '../types';
export function UserMenuWidget({ config }: WidgetProps) {
  const initials = (config.settings.initials as string) || 'M.R';
  return (
    <button className="widget-user" title="User menu">
      <span className="widget-user__label">{initials}</span>
    </button>
  );
}
