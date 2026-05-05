import { useState } from 'react';
import { useTerminalStore } from '../stores/terminalStore';
import { MODULE_REGISTRY } from '../modules/registry';
import './ModulePicker.scss';

export function ModulePicker() {
  const isOpen = useTerminalStore((s) => s.isPickerOpen);
  const targetPanelId = useTerminalStore((s) => s.pickerTargetPanelId);
  const closePicker = useTerminalStore((s) => s.closePicker);
  const loadModule = useTerminalStore((s) => s.loadModule);
  const [search, setSearch] = useState('');

  if (!isOpen || targetPanelId === null) return null;

  const modules = Object.values(MODULE_REGISTRY)
    .filter((m) =>
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.commands.some((c) => c.includes(search.toLowerCase()))
    )
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

  const categories = [...new Set(modules.map((m) => m.category))];

  return (
    <>
      <div className="module-picker__backdrop" onClick={closePicker} />
      <div className="module-picker">
        <div className="module-picker__header">
          <span>Load Module → Panel {targetPanelId}</span>
          <button className="module-picker__close" onClick={closePicker}>{'\u00D7'}</button>
        </div>
        <input
          className="module-picker__search"
          type="text"
          placeholder="Search modules..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoFocus
          onKeyDown={(e) => {
            if (e.key === 'Escape') closePicker();
          }}
        />
        <div className="module-picker__list">
          {categories.map((cat) => (
            <div key={cat}>
              <div className="module-picker__category">{cat.toUpperCase()}</div>
              {modules.filter((m) => m.category === cat).map((m) => (
                <button
                  key={m.id}
                  className="module-picker__item"
                  onClick={() => { loadModule(targetPanelId, m.id, {}); closePicker(); setSearch(''); }}
                >
                  <span className="module-picker__item-icon">{m.icon}</span>
                  <div className="module-picker__item-info">
                    <span className="module-picker__item-name">{m.name}</span>
                    <span className="module-picker__item-desc">{m.description}</span>
                  </div>
                  {m.fkey && <span className="module-picker__item-fkey">{m.fkey}</span>}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
