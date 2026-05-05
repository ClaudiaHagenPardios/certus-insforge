// src/chrome/ChromeBadges.tsx
import type { PanelBadge } from '../types/terminal';

interface ChromeBadgesProps {
  badges: PanelBadge[];
}

const BADGE_COLORS: Record<string, string> = {
  critical: '#cc3333',
  warning: '#cc9900',
  info: '#f7e202',
  default: '#666',
};

export function ChromeBadges({ badges }: ChromeBadgesProps) {
  if (badges.length === 0) return null;

  return (
    <span style={{ display: 'flex', gap: 3, marginLeft: 4 }}>
      {badges.map((b, i) => (
        <span
          key={i}
          title={b.tooltip}
          style={{
            fontSize: 8, fontWeight: 700,
            background: BADGE_COLORS[b.variant] ?? '#666',
            color: '#fff', padding: '0 4px', borderRadius: '50%',
            minWidth: 14, height: 14, display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          {b.value}
        </span>
      ))}
    </span>
  );
}
