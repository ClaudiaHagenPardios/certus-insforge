export function EmptyPanel({ panelId }: { panelId: number }) {
  return (
    <div className="empty-panel">
      <div className="empty-panel__content">
        <div className="empty-panel__icon">+</div>
        <div className="empty-panel__text">Empty Panel</div>
        <button
          className="empty-panel__btn"
          onClick={() => window.dispatchEvent(new CustomEvent('open-panel-picker'))}
        >
          Load Module
        </button>
        <div className="empty-panel__hint">
          or use CMD bar: p{panelId} module_name
        </div>
      </div>
    </div>
  );
}
