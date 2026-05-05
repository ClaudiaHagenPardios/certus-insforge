import { useState, useRef, useEffect } from 'react';
import './AskAIOverlay.scss';

interface AskAIOverlayProps {
  moduleId: string;
  params: Record<string, string>;
  onClose: () => void;
}

const MAX_QUESTIONS = 3;

export function AskAIOverlay({ moduleId, params, onClose }: AskAIOverlayProps) {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState<Array<{ q: string; a: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [remaining, setRemaining] = useState(MAX_QUESTIONS);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = () => {
    if (!question.trim() || remaining <= 0 || loading) return;

    setLoading(true);
    const q = question.trim();
    setQuestion('');

    // Kimi K2.5 call via terminal/ask-ai endpoint (future API integration)
    // For now, show placeholder response
    setTimeout(() => {
      setHistory((prev) => [...prev, { q, a: `[AI response for "${q}" in ${moduleId}]` }]);
      setRemaining((r) => r - 1);
      setLoading(false);
    }, 500);
  };

  const handleReset = () => {
    setHistory([]);
    setRemaining(MAX_QUESTIONS);
  };

  return (
    <div className="ask-ai-overlay">
      <div className="ask-ai-overlay__header">
        <span>AI &mdash; {moduleId} {params['case_id'] ? `(${params['case_id']})` : ''}</span>
        <span className="ask-ai-overlay__remaining">{remaining}/{MAX_QUESTIONS} left</span>
      </div>
      <div className="ask-ai-overlay__history">
        {history.map((entry, i) => (
          <div key={i} className="ask-ai-overlay__entry">
            <div className="ask-ai-overlay__question">Q: {entry.q}</div>
            <div className="ask-ai-overlay__answer">A: {entry.a}</div>
          </div>
        ))}
        {loading && <div className="ask-ai-overlay__loading">Thinking...</div>}
      </div>
      <div className="ask-ai-overlay__input-row">
        <input
          ref={inputRef}
          className="ask-ai-overlay__input"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit(); if (e.key === 'Escape') onClose(); }}
          placeholder={remaining > 0 ? 'Ask a question...' : 'No questions remaining — reset context'}
          disabled={remaining <= 0}
        />
      </div>
      <div className="ask-ai-overlay__footer">
        <button onClick={onClose}>Close AI</button>
        <button onClick={handleReset}>Reset Context</button>
      </div>
    </div>
  );
}
