import type { TopBarConfig } from './types';

export const DEFAULT_ENFORCEMENT_CONFIG: TopBarConfig = {
  rows: [
    {
      id: 'system', label: 'System Bar', height: 32, background: '#111',
      widgets: [
        { id: 'logo', type: 'logo', anchor: true, settings: { label: 'CERTUS' } },
        { id: 'desks', type: 'desk-buttons', settings: { desks: ['ENF', 'XFER', 'EVD', 'PORT', 'CTRL', 'WAR'] } },
        { id: 'search', type: 'command-bar', settings: {} },
        { id: 'fkeys', type: 'fkey-strip', settings: {} },
        { id: 'sep1', type: 'separator', settings: {} },
        { id: 'kpis', type: 'kpi-chips', settings: { metrics: [
          { key: 'positions', label: 'POS', value: 142, color: 'default' },
          { key: 'critical', label: 'CRIT', value: 3, color: 'critical' },
          { key: 'high', label: 'HIGH', value: 7, color: 'warning' },
        ] } },
        { id: 'sep2', type: 'separator', settings: {} },
        { id: 'rt', type: 'connection-status', settings: {} },
        { id: 'sep3', type: 'separator', settings: {} },
        { id: 'notif', type: 'notifications', settings: { mockCount: 3 } },
        { id: 'sep4', type: 'separator', settings: {} },
        { id: 'user', type: 'user-menu', settings: { initials: 'M.R' } },
        { id: 'clock', type: 'clock', settings: { timezone: 'UTC' } },
      ],
    },
    {
      id: 'context', label: 'Context Bar', height: 26, background: '#0d0d0d',
      widgets: [
        { id: 'jurisdiction', type: 'context-label', settings: { text: 'UK' } },
        { id: 'industry', type: 'context-label', settings: { text: 'Marketing' } },
        { id: 'status', type: 'context-badge', settings: { text: 'STD', color: '#d4a017' } },
        { id: 'analyst', type: 'context-label', settings: { prefix: 'Analyst:', text: 'M. Richter' } },
        { id: 'scores', type: 'context-scores', settings: { scores: [
          { label: 'GW', value: 72, color: '#4caf50' },
          { label: 'DPS', value: 58, color: '#d4a017' },
          { label: 'RDY', value: 65, color: '#4caf50' },
        ] } },
        { id: 'heat', type: 'context-heat', settings: { heat: 'HOT' } },
        { id: 'spacer', type: 'spacer', settings: {} },
        { id: 'dirs', type: 'context-count', settings: { text: '2 DIR' } },
        { id: 'docs', type: 'context-count', settings: { text: '12/18 DOCS' } },
      ],
    },
    {
      id: 'function', label: 'Function Bar', height: 28,
      amber: {
        background: 'linear-gradient(180deg, #e09020 0%, #c47800 100%)',
        widgets: [
          { id: 'nav', type: 'entity-nav', settings: {} },
          { id: 'entity', type: 'entity-badge', settings: { ticker: 'NOVA', entityId: 'LAO-UK-241', name: 'Nova Marketing Ltd' } },
          { id: 'actions', type: 'numbered-actions', settings: { actions: [
            { number: 96, label: 'Scores' },
            { number: 97, label: 'Settings' },
            { number: 98, label: 'Actions', hasDropdown: true },
          ] } },
        ],
      },
      red: {
        background: 'linear-gradient(180deg, #a52a2a 0%, #6b1515 100%)',
        widgets: [
          { id: 'filters', type: 'filter-dropdown', settings: { filters: [
            { label: 'Jurisdiction', value: 'UK' },
            { label: 'Stage', value: 'All' },
            { label: 'Priority', value: 'HOT', danger: true },
          ] } },
          { id: 'spacer', type: 'spacer', settings: {} },
          { id: 'fn-name', type: 'function-name', settings: { name: 'ENFORCEMENT' } },
        ],
      },
    },
  ],
};
