import { useRealtimeStore } from '../../../stores/realtimeStore';
import type { WidgetProps } from '../types';
export function ConnectionWidget(_props: WidgetProps) {
  const status = useRealtimeStore((s) => s.connectionStatus);
  const color = status === 'connected' ? '#4caf50' : status === 'connecting' ? '#d4a017' : '#ff4444';
  return (
    <div className="widget-connection" title={`Realtime: ${status}`}>
      <span style={{ color }}>{'\u25CF'}</span>
      <span className="widget-connection__label">RT</span>
    </div>
  );
}
