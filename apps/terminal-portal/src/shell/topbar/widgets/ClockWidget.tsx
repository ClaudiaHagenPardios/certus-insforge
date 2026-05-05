import { useState, useEffect } from 'react';
import type { WidgetProps } from '../types';
export function ClockWidget(_props: WidgetProps) {
  const [clock, setClock] = useState('');
  useEffect(() => {
    const tick = () => setClock(new Date().toISOString().slice(11, 19) + ' UTC');
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return <div className="widget-clock">{clock}</div>;
}
