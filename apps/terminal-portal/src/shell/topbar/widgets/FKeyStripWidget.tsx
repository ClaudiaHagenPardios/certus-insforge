import { useTerminalStore } from '../../../stores/terminalStore';
import type { WidgetProps } from '../types';
export function FKeyStripWidget(_props: WidgetProps) {
  const registry = useTerminalStore((s) => s.registry);
  const loadModule = useTerminalStore((s) => s.loadModule);
  const activePanelId = useTerminalStore((s) => s.activePanelId);
  const fkeyModules = Object.values(registry)
    .filter((m): m is typeof m & { fkey: string } => m.fkey !== null)
    .sort((a, b) => a.fkey.localeCompare(b.fkey));
  return (
    <div className="widget-fkeys">
      {fkeyModules.map((m) => (
        <button key={m.id} className="widget-fkeys__btn" onClick={() => loadModule(activePanelId, m.id, {})} title={`${m.fkey}: ${m.name}`}>{m.fkey}</button>
      ))}
    </div>
  );
}
