import type { RowConfig, WidgetConfig } from './types';
import { getWidget } from './widgetRegistry';
import './WidgetRow.scss';

function RenderWidget({ config }: { config: WidgetConfig }) {
  const entry = getWidget(config.type);
  if (!entry) return null;
  const Component = entry.component;
  return <Component config={config} />;
}

export function WidgetRow({ config }: { config: RowConfig }) {
  return (
    <div className={`widget-row widget-row--${config.id}`} style={{ height: config.height, minHeight: config.height, background: config.background }}>
      {config.widgets.map((w) => <RenderWidget key={w.id} config={w} />)}
    </div>
  );
}
