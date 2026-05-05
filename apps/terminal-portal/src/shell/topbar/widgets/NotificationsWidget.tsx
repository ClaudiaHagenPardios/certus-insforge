import { Notification } from '@carbon/icons-react';
import type { WidgetProps } from '../types';
export function NotificationsWidget({ config }: WidgetProps) {
  const count = (config.settings.mockCount as number) ?? 3;
  return (
    <button className="widget-notifications" title="Notifications">
      <Notification size={14} />
      {count > 0 && <span className="widget-notifications__badge">{count}</span>}
    </button>
  );
}
