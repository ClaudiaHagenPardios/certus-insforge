// src/keyboard/PanelPicker.tsx
import { useState, useEffect, useCallback, useRef } from 'react';
import { useTerminalStore } from '../stores/terminalStore';
import { MODULE_REGISTRY } from '../modules/registry';

export function PanelPicker() {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const createPanelWindowAction = useTerminalStore((s) => s.createPanelWindowAction);

  // Listen for open event (from + key)
  useEffect(() => {
    const openHandler = () => { setIsOpen(true); setSearch(''); setSelectedIdx(0); };
    const closeHandler = () => { setIsOpen(false); };
    window.addEventListener('open-panel-picker', openHandler);
    window.addEventListener('close-all-overlays', closeHandler);
    return () => {
      window.removeEventListener('open-panel-picker', openHandler);
      window.removeEventListener('close-all-overlays', closeHandler);
    };
  }, []);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      // Delay to avoid the '+' character being typed
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Get filtered modules
  const allModules = Object.values(MODULE_REGISTRY);
  const filtered = search.length > 0
    ? allModules.filter((m) =>
        m.name.toLowerCase().includes(search.toLowerCase()) ||
        m.shortName.toLowerCase().includes(search.toLowerCase()) ||
        m.commands.some((c) => c.toLowerCase().startsWith(search.toLowerCase()))
      )
    : allModules;

  const categories = [...new Set(filtered.map((m) => m.category))].sort();
  const flatList = categories.flatMap((cat) => filtered.filter((m) => m.category === cat));

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((i) => Math.min(i + 1, flatList.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const module = flatList[selectedIdx];
      if (module) {
        createPanelWindowAction(module.id);
        setIsOpen(false);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    }
  }, [flatList, selectedIdx, createPanelWindowAction]);

  if (!isOpen) return null;

  let itemIdx = 0;

  return (
    <>
      <div onClick={() => setIsOpen(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 100000 }} />
      <div style={{
        position: 'fixed', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
        width: 480, maxHeight: 500, background: '#0a0a0a', border: '1px solid #333',
        zIndex: 100001, display: 'flex', flexDirection: 'column', overflow: 'hidden',
        fontFamily: 'var(--term-font-mono)', fontSize: 12,
      }}>
        <div style={{ padding: '10px 14px', borderBottom: '1px solid #222', color: '#888', fontSize: 13, fontWeight: 600, textTransform: 'uppercase' }}>
          New Panel
        </div>
        <input
          ref={inputRef}
          value={search}
          onChange={(e) => { setSearch(e.target.value); setSelectedIdx(0); }}
          onKeyDown={handleKeyDown}
          placeholder="Type to search..."
          style={{
            margin: '8px 14px', padding: '6px 10px', background: '#111', border: '1px solid #333',
            color: '#e0e0e0', fontFamily: 'var(--term-font-mono)', fontSize: 13, outline: 'none',
          }}
        />
        <div style={{ overflow: 'auto', flex: 1, padding: '0 6px 8px' }}>
          {categories.map((cat) => (
            <div key={cat}>
              <div style={{ padding: '8px 8px 3px', fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#666' }}>
                {cat}
              </div>
              {filtered.filter((m) => m.category === cat).map((m) => {
                const idx = itemIdx++;
                const isSelected = idx === selectedIdx;
                return (
                  <div
                    key={m.id}
                    onClick={() => { createPanelWindowAction(m.id); setIsOpen(false); }}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10, padding: '7px 10px',
                      cursor: 'pointer', color: '#e0e0e0',
                      background: isSelected ? '#1a1a1a' : 'transparent',
                    }}
                  >
                    <span style={{ width: 24, textAlign: 'center', fontWeight: 700, color: '#f7e202', fontSize: 11 }}>{m.icon}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 12, fontWeight: 500 }}>{m.name}</div>
                      <div style={{ fontSize: 10, color: '#555' }}>{m.description}</div>
                    </div>
                    {m.fkey && <span style={{ fontSize: 11, color: '#f7e202', fontWeight: 600 }}>{m.fkey}</span>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <div style={{ padding: '6px 14px', borderTop: '1px solid #222', fontSize: 10, color: '#555' }}>
          [&#8593;&#8595; Navigate] [Enter Open] [Type to search] [Esc Close]
        </div>
      </div>
    </>
  );
}
