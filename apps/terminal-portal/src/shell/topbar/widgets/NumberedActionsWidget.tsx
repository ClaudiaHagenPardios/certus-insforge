import type { WidgetProps } from '../types';
interface ActionItem { number: number; label: string; hasDropdown?: boolean; }
export function NumberedActionsWidget({ config }: WidgetProps) {
  const actions = (config.settings.actions as ActionItem[]) || [
    { number: 96, label: 'Scores' },
    { number: 97, label: 'Settings' },
    { number: 98, label: 'Actions', hasDropdown: true },
  ];
  return (
    <div className="widget-actions">
      <span className="widget-actions__sep">|</span>
      {actions.map((a) => (
        <span key={a.number} className="widget-actions__item">{a.number}) {a.label}{a.hasDropdown ? ' \u25BE' : ''}</span>
      ))}
    </div>
  );
}
