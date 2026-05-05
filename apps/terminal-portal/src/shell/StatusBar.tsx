import { useState, useEffect } from 'react';
import { useRealtimeStore } from '../stores/realtimeStore';
import './StatusBar.scss';

export function StatusBar() {
  const connectionStatus = useRealtimeStore((s) => s.connectionStatus);
  const [clock, setClock] = useState('');

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setClock(now.toISOString().slice(11, 19) + ' UTC');
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, []);

  const rtIndicator = {
    connected: { symbol: '\u25CF', color: 'var(--term-ok)', label: 'RT:\u25CF' },
    connecting: { symbol: '\u21BB', color: 'var(--term-warning)', label: 'RT:\u21BB' },
    disconnected: { symbol: '\u25CB', color: 'var(--term-critical)', label: 'RT:\u25CB' },
    error: { symbol: '\u25CB', color: 'var(--term-critical)', label: 'RT:\u25CB' },
  }[connectionStatus];

  return (
    <div className="status-bar">
      <div className="status-bar__left">
        <span className="status-bar__item status-bar__item--ok">SYS OK</span>
        <span className="status-bar__item" style={{ color: rtIndicator.color }}>
          {rtIndicator.label}
        </span>
      </div>
      <div className="status-bar__center">
        {/* NTF Bell + Badges — populated by NTF module */}
      </div>
      <div className="status-bar__right">
        <span className="status-bar__item status-bar__item--dim">{clock}</span>
      </div>
    </div>
  );
}
