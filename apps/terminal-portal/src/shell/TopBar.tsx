import { useState } from 'react';
import { CommandBar } from './CommandBar';
import { LayoutSelector } from './LayoutSelector';
import { useTerminalStore } from '../stores/terminalStore';
import './TopBar.scss';

const DESK_PRESETS = ['ENF', 'XFER', 'EVD', 'PORT', 'CTRL', 'WAR'] as const;

export function TopBar() {
  const registry = useTerminalStore((s) => s.registry);
  const loadModule = useTerminalStore((s) => s.loadModule);
  const activePanelId = useTerminalStore((s) => s.activePanelId);

  const [activeDesk, setActiveDesk] = useState<string>('ENF');

  const fkeyModules = Object.values(registry)
    .filter((m): m is typeof m & { fkey: string } => m.fkey !== null)
    .sort((a, b) => a.fkey.localeCompare(b.fkey));

  return (
    <div className="top-bar">
      <div className="top-bar__logo">CERTUS</div>
      <div className="top-bar__desks">
        {DESK_PRESETS.map((desk) => (
          <button
            key={desk}
            className={`top-bar__desk ${activeDesk === desk ? 'top-bar__desk--active' : ''}`}
            onClick={() => setActiveDesk(desk)}
          >
            {desk}
          </button>
        ))}
      </div>
      <CommandBar />
      <div className="top-bar__fkeys">
        {fkeyModules.map((m) => (
          <button
            key={m.id}
            className="top-bar__fkey"
            onClick={() => loadModule(activePanelId, m.id, {})}
            title={`${m.fkey}: ${m.name}`}
          >
            {m.fkey}
          </button>
        ))}
      </div>
      <LayoutSelector />
    </div>
  );
}
