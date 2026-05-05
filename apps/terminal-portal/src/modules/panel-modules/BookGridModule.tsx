// src/modules/panel-modules/BookGridModule.tsx
import { usePanelContext } from '../ModuleFrame';
import { MOCK_POSITIONS, HEAT_COLORS, getScoreColor } from '../mockData';
import './BookGridModule.scss';

export function BookGridModule() {
  const { width, density } = usePanelContext();
  const narrow = width > 0 && width < 500;
  const compact = density === 'compact';

  return (
    <div className={`book-grid ${compact ? 'book-grid--compact' : ''}`}>
      <table className="book-grid__table">
        <thead>
          <tr>
            <th>TKR</th>
            <th>REF</th>
            {!narrow && <th>COMPANY</th>}
            <th className="book-grid__num">GW</th>
            <th className="book-grid__num">DPS</th>
            <th className="book-grid__center">HEAT</th>
            <th className="book-grid__center">PH</th>
            {!narrow && <th className="book-grid__center">AN</th>}
          </tr>
        </thead>
        <tbody>
          {MOCK_POSITIONS.map((p) => (
            <tr key={p.ticker} className="book-grid__row">
              <td className="book-grid__ticker">{p.ticker}</td>
              <td>{p.fullTicker}</td>
              {!narrow && <td className="book-grid__muted">{p.company}</td>}
              <td className="book-grid__num" style={{ color: getScoreColor(p.gwScore) }}>{p.gwScore}</td>
              <td className="book-grid__num" style={{ color: getScoreColor(p.dpsScore) }}>{p.dpsScore}</td>
              <td className="book-grid__center" style={{ color: HEAT_COLORS[p.heat] }}>{p.heat.slice(0, 4).toUpperCase()}</td>
              <td className="book-grid__center book-grid__muted">{p.phase.slice(0, 3).toUpperCase()}</td>
              {!narrow && <td className="book-grid__center book-grid__dim">{p.analyst.split(' ').map((n) => n[0]).join('.')}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
