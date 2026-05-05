import type { WidgetProps } from '../types';
interface FilterItem { label: string; value: string; danger?: boolean; }
export function FilterDropdownWidget({ config }: WidgetProps) {
  const filters = (config.settings.filters as FilterItem[]) || [
    { label: 'Jurisdiction', value: 'UK' },
    { label: 'Stage', value: 'All' },
    { label: 'Priority', value: 'HOT', danger: true },
  ];
  return (
    <div className="widget-filters">
      {filters.map((f, i) => (
        <span key={i} className="widget-filters__item">
          <span className="widget-filters__label">{f.label}</span>
          <span className={`widget-filters__value ${f.danger ? 'widget-filters__value--danger' : ''}`}>{f.value} {'\u25BE'}</span>
        </span>
      ))}
    </div>
  );
}
