import { useState } from 'react';
import { ChevronLeft, ChevronRight } from '@carbon/icons-react';
import { MOCK_POSITIONS, HEAT_COLORS } from '../modules/mockData';
import './TickerBar.scss';

export function TickerBar() {
  const [activeIdx, setActiveIdx] = useState(0);
  const pos = MOCK_POSITIONS[activeIdx];

  const prev = () => setActiveIdx((i) => (i - 1 + MOCK_POSITIONS.length) % MOCK_POSITIONS.length);
  const next = () => setActiveIdx((i) => (i + 1) % MOCK_POSITIONS.length);

  if (!pos) return null;

  return (
    <div className="ticker-bar">
      <button className="ticker-bar__nav" onClick={prev}><ChevronLeft size={16} /></button>
      <button className="ticker-bar__nav" onClick={next}><ChevronRight size={16} /></button>

      <span className="ticker-bar__ticker">{pos.ticker}</span>
      <span className="ticker-bar__full-ticker">{pos.fullTicker}</span>
      <span className="ticker-bar__company">{pos.company}</span>

      <span className="ticker-bar__sep" />

      <span className="ticker-bar__tag">{pos.jurisdiction}</span>
      <span className="ticker-bar__tag">{pos.industry}</span>
      <span className="ticker-bar__tag ticker-bar__tag--route">{pos.route}</span>
      <span className="ticker-bar__label">Analyst: <span className="ticker-bar__value">{pos.analyst}</span></span>

      <span className="ticker-bar__sep" />

      <span className="ticker-bar__label">GW <span className="ticker-bar__value">{pos.gwScore}</span></span>
      <span className="ticker-bar__label">DPS <span className="ticker-bar__value">{pos.dpsScore}</span></span>
      <span className="ticker-bar__label">RDY <span className="ticker-bar__value">{pos.rdyScore}</span></span>
      <span className="ticker-bar__heat" style={{ color: HEAT_COLORS[pos.heat] }}>{pos.heat.toUpperCase()}</span>
      <span className="ticker-bar__phase">{pos.phase.replace(/_/g, ' ').toUpperCase()}</span>
    </div>
  );
}
