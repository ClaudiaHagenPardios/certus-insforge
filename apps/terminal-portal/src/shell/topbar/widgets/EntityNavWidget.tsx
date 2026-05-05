import type { WidgetProps } from '../types';
export function EntityNavWidget(_props: WidgetProps) {
  return (
    <div className="widget-entity-nav">
      <button className="widget-entity-nav__btn" title="Previous">{'\u25C0'}</button>
      <button className="widget-entity-nav__btn" title="Next">{'\u25B6'}</button>
    </div>
  );
}
