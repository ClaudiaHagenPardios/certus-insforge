import type { WidgetProps } from '../types';
export function EntityBadgeWidget({ config }: WidgetProps) {
  const ticker = (config.settings.ticker as string) || 'NOVA';
  const entityId = (config.settings.entityId as string) || 'LAO-UK-241';
  const name = (config.settings.name as string) || 'Nova Marketing Ltd';
  return (
    <div className="widget-entity-badge">
      <span className="widget-entity-badge__ticker">{ticker}</span>
      <span className="widget-entity-badge__id">{entityId}</span>
      <span className="widget-entity-badge__name">{name}</span>
    </div>
  );
}
