import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { useTerminalStore } from '../stores/terminalStore';
import './CommandBar.scss';

export function CommandBar() {
  const [value, setValue] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedSuggestionIdx, setSelectedSuggestionIdx] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const executeCommand = useTerminalStore((s) => s.executeCommand);
  const navigateHistory = useTerminalStore((s) => s.navigateHistory);
  const registry = useTerminalStore((s) => s.registry);

  const suggestions = useMemo(() =>
    value.length > 0
      ? Object.values(registry)
          .filter((m) => m.commands.some((c) => c.startsWith(value.toLowerCase())) || m.name.toLowerCase().includes(value.toLowerCase()))
          .slice(0, 8)
      : [],
    [value, registry]
  );

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (showSuggestions && selectedSuggestionIdx >= 0 && suggestions[selectedSuggestionIdx]) {
        const selected = suggestions[selectedSuggestionIdx];
        executeCommand(selected.commands[0] ?? selected.id);
        setValue('');
        setShowSuggestions(false);
        setSelectedSuggestionIdx(-1);
      } else if (value.trim()) {
        executeCommand(value.trim());
        setValue('');
        setShowSuggestions(false);
        setSelectedSuggestionIdx(-1);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.nativeEvent.stopImmediatePropagation();
      if (showSuggestions && suggestions.length > 0) {
        setSelectedSuggestionIdx((i) => Math.max(i - 1, -1));
      } else {
        const prev = navigateHistory('up');
        setValue(prev);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.nativeEvent.stopImmediatePropagation();
      if (showSuggestions && suggestions.length > 0) {
        setSelectedSuggestionIdx((i) => Math.min(i + 1, suggestions.length - 1));
      } else {
        const next = navigateHistory('down');
        setValue(next);
      }
    } else if (e.key === 'Escape') {
      setValue('');
      setShowSuggestions(false);
      setSelectedSuggestionIdx(-1);
      inputRef.current?.blur();
    }
  }, [value, executeCommand, navigateHistory, showSuggestions, selectedSuggestionIdx, suggestions]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  return (
    <div className="command-bar">
      <span className="command-bar__prefix">CMD:</span>
      <input
        ref={inputRef}
        className="command-bar__input"
        type="text"
        value={value}
        onChange={(e) => { setValue(e.target.value); setShowSuggestions(true); setSelectedSuggestionIdx(-1); }}
        onKeyDown={handleKeyDown}
        onFocus={() => setShowSuggestions(true)}
        onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
        placeholder="Type command... (Ctrl+K)"
        spellCheck={false}
        autoComplete="off"
      />
      {showSuggestions && suggestions.length > 0 && (
        <div className="command-bar__suggestions">
          {suggestions.map((m, i) => {
            const firstCmd = m.commands[0] ?? m.id;
            return (
              <button
                key={m.id}
                className="command-bar__suggestion"
                style={{ background: i === selectedSuggestionIdx ? '#1a1a1a' : 'transparent' }}
                onMouseDown={(e) => {
                  e.preventDefault();
                  executeCommand(firstCmd);
                  setValue('');
                  setShowSuggestions(false);
                  setSelectedSuggestionIdx(-1);
                }}
              >
                <span className="command-bar__suggestion-icon">{m.icon}</span>
                <span className="command-bar__suggestion-name">{m.name}</span>
                <span className="command-bar__suggestion-cmd">{firstCmd}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
