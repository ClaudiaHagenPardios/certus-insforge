import { useState } from 'react';
import type { WidgetProps } from '../types';
export function DeskButtonsWidget({ config }: WidgetProps) {
  const desks = (config.settings.desks as string[]) || ['ENF', 'XFER', 'EVD', 'PORT', 'CTRL', 'WAR'];
  const labels = (config.settings.labels as Record<string, string>) || {};
  const [activeDesk, setActiveDesk] = useState<string>(desks[0] || '');
  return (
    <div className="widget-desks">
      {desks.map((desk) => (
        <button key={desk} className={`widget-desks__btn ${activeDesk === desk ? 'widget-desks__btn--active' : ''}`} onClick={() => setActiveDesk(desk)}>
          {labels[desk] || desk}
        </button>
      ))}
    </div>
  );
}
