// src/modules/panel-modules/PositionDetailModule.tsx
import { useState, useEffect } from 'react';
import { usePanelContext } from '../ModuleFrame';
import { MOCK_POSITIONS, HEAT_COLORS, getScoreColor, getPositionByTicker } from '../mockData';
import type { MockPosition } from '../mockData';
import './PositionDetailModule.scss';

export function PositionDetailModule() {
  const { params, width, density } = usePanelContext();
  const caseId = params.case_id ?? MOCK_POSITIONS[0]?.fullTicker ?? 'LAO-UK-241';
  const [pos, setPos] = useState<MockPosition | undefined>(getPositionByTicker(caseId));

  useEffect(() => {
    setPos(getPositionByTicker(caseId) ?? MOCK_POSITIONS[0]);
  }, [caseId]);

  if (!pos) return null;

  const narrow = width > 0 && width < 400;
  const compact = density === 'compact';

  return (
    <div className={`pos-detail ${compact ? 'pos-detail--compact' : ''}`}>
      <div className="pos-detail__header">
        <span className="pos-detail__ticker">{pos.ticker}</span>
        <span className="pos-detail__ref">{pos.fullTicker}</span>
        <span className="pos-detail__company">{pos.company}</span>
      </div>

      <div className="pos-detail__scores">
        <span className="pos-detail__score">GW <span style={{ color: getScoreColor(pos.gwScore) }}>{pos.gwScore}</span></span>
        <span className="pos-detail__score">DPS <span style={{ color: getScoreColor(pos.dpsScore) }}>{pos.dpsScore}</span></span>
        <span className="pos-detail__score">RDY <span style={{ color: getScoreColor(pos.rdyScore) }}>{pos.rdyScore}</span></span>
        <span className="pos-detail__heat" style={{ color: HEAT_COLORS[pos.heat] }}>{pos.heat.toUpperCase()}</span>
      </div>

      <div className={`pos-detail__grid ${narrow ? 'pos-detail__grid--narrow' : ''}`}>
        <div className="pos-detail__field"><span className="pos-detail__label">Phase</span><span className="pos-detail__value">{pos.phase.replace(/_/g, ' ')}</span></div>
        <div className="pos-detail__field"><span className="pos-detail__label">Route</span><span className="pos-detail__value pos-detail__value--accent">{pos.route}</span></div>
        <div className="pos-detail__field"><span className="pos-detail__label">Jurisdiction</span><span className="pos-detail__value">{pos.jurisdiction}</span></div>
        <div className="pos-detail__field"><span className="pos-detail__label">Industry</span><span className="pos-detail__value">{pos.industry}</span></div>
        <div className="pos-detail__field"><span className="pos-detail__label">Analyst</span><span className="pos-detail__value">{pos.analyst}</span></div>
        <div className="pos-detail__field"><span className="pos-detail__label">Debt</span><span className="pos-detail__value">{pos.debtAmount}</span></div>
        <div className="pos-detail__field"><span className="pos-detail__label">Created</span><span className="pos-detail__value">{pos.createdAt}</span></div>
        <div className="pos-detail__field"><span className="pos-detail__label">Activity</span><span className="pos-detail__value">{pos.lastActivity}</span></div>
      </div>

      <div className="pos-detail__section">
        <div className="pos-detail__section-title">Directors</div>
        {pos.directors.map((d) => (
          <div key={d} className="pos-detail__director">{d}</div>
        ))}
      </div>
    </div>
  );
}
