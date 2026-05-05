// Panel Alert Types
// Spec: TERMINAL_WINDOW_SYSTEM_PART3 §12

import type { BadgeSeverity } from './terminal';

export interface WindowAlertRule {
  id: string;
  panelId: 1 | 2 | 3 | 4 | 5 | 6;
  userId: string;
  tenantId: string;
  label: string;
  isEnabled: boolean;
  triggerId: string;
  fieldPath: string;
  operator: 'lt' | 'lte' | 'gt' | 'gte' | 'eq' | 'changed' | 'event';
  threshold: number | string | null;
  positions: string[] | 'ALL';
  badgeSeverity: BadgeSeverity;
  showToast: boolean;
  overlayEnabled: boolean;
  overlaySize: 'banner' | 'card' | 'fullpanel';
  overlayColor: string | null;
  overlayShowTimer: boolean;
  overlayShowDelta: boolean;
  overlayAutoDismiss: number | null;
  overlaySound: string | null;
  sendNotification: boolean;
  notificationPriority: 'critical' | 'high' | 'medium' | 'low';
  notificationColor: string | null;
  notificationTitle: string;
  cooldownMinutes: number;
  snoozedUntil: string | null;
  createdAt: string;
  lastFiredAt: string | null;
}

export interface PanelAlertToast {
  id: string;
  ruleId: string;
  panelId: number;
  severity: BadgeSeverity;
  title: string;
  body: string;
  actionLabel: string;
  dismissAt: number;
  isDismissed: boolean;
}

export const ALERT_TRIGGER_CATEGORIES = ['scoring', 'financial', 'intelligence', 'operational', 'nba'] as const;

export type AlertTriggerCategory = typeof ALERT_TRIGGER_CATEGORIES[number];

export interface AlertTriggerDefinition {
  id: string;
  label: string;
  category: AlertTriggerCategory;
  table: string;
  field: string;
  unit: string;
  rangeMin: number | null;
  rangeMax: number | null;
}

export const ALERT_TRIGGERS: AlertTriggerDefinition[] = [
  { id: 'GW_BELOW', label: 'GW Score falls below', category: 'scoring', table: 'case_score_history', field: 'golden_window_score', unit: 'points', rangeMin: 5, rangeMax: 80 },
  { id: 'GW_RISES_ABOVE', label: 'GW Score rises above', category: 'scoring', table: 'case_score_history', field: 'golden_window_score', unit: 'points', rangeMin: 20, rangeMax: 95 },
  { id: 'CP_DROPS_BELOW', label: 'Closing probability drops below', category: 'scoring', table: 'case_score_history', field: 'closing_probability', unit: '%', rangeMin: 10, rangeMax: 90 },
  { id: 'CP_RISES_ABOVE', label: 'Closing probability rises above', category: 'scoring', table: 'case_score_history', field: 'closing_probability', unit: '%', rangeMin: 30, rangeMax: 95 },
  { id: 'DEAL_HEALTH_DROPS', label: 'Deal health drops below', category: 'scoring', table: 'case_score_history', field: 'deal_health_score', unit: 'points', rangeMin: 2, rangeMax: 8 },
  { id: 'MOMENTUM_DROPS', label: 'Momentum drops below', category: 'scoring', table: 'case_score_history', field: 'momentum_score', unit: 'points', rangeMin: 1, rangeMax: 6 },
  { id: 'RISK_RISES', label: 'Risk score rises above', category: 'scoring', table: 'case_score_history', field: 'risk_score', unit: 'points', rangeMin: 4, rangeMax: 9 },
  { id: 'DPS_RISES_ABOVE', label: 'Director Pressure rises above', category: 'scoring', table: 'case_score_history', field: 'director_pressure_score', unit: 'points', rangeMin: 25, rangeMax: 100 },
  { id: 'DPS_DROPS_BELOW', label: 'Director Pressure drops below', category: 'scoring', table: 'case_score_history', field: 'director_pressure_score', unit: 'points', rangeMin: 10, rangeMax: 75 },
  { id: 'APA_READINESS_CROSSES', label: 'APA Readiness crosses threshold', category: 'scoring', table: 'case_score_history', field: 'apa_readiness_score', unit: '%', rangeMin: 30, rangeMax: 95 },
  { id: 'CONSISTENCY_DROPS', label: 'Consistency score drops below', category: 'scoring', table: 'case_score_history', field: 'consistency_score', unit: 'points', rangeMin: 20, rangeMax: 80 },
  { id: 'REVENUE_DELTA_EXCEEDS', label: 'Revenue delta exceeds', category: 'financial', table: 'case_financial_snapshots', field: 'revenue_delta_pct', unit: '%', rangeMin: 5, rangeMax: 50 },
  { id: 'CASH_POSITION_DROPS', label: 'Cash position drops below', category: 'financial', table: 'case_financial_snapshots', field: 'cash_position', unit: 'currency', rangeMin: 10000, rangeMax: 500000 },
  { id: 'CASH_SWEEP_DETECTED', label: 'Cash sweep signal detected', category: 'financial', table: 'anomaly_findings', field: 'cash_sweep_amount', unit: 'event', rangeMin: null, rangeMax: null },
  { id: 'ANOMALY_ADJUSTED_VAL', label: 'Anomaly-adjusted valuation changes', category: 'financial', table: 'case_valuation_history', field: 'anomaly_adjusted_value', unit: '% delta', rangeMin: 5, rangeMax: 30 },
  { id: 'ANOMALY_DETECTED', label: 'New anomaly finding', category: 'intelligence', table: 'anomaly_findings', field: 'severity', unit: 'event', rangeMin: null, rangeMax: null },
  { id: 'PHOENIXING_RISK_RISES', label: 'Phoenixing risk rises above', category: 'intelligence', table: 'case_score_history', field: 'phoenixing_risk_score', unit: 'points', rangeMin: 25, rangeMax: 100 },
  { id: 'DEEMED_ADMISSION_ACTIVATED', label: 'Deemed admission activated', category: 'intelligence', table: 'deemed_admissions', field: 'status', unit: 'event', rangeMin: null, rangeMax: null },
  { id: 'CROSS_CASE_PATTERN', label: 'Cross-case pattern detected', category: 'intelligence', table: 'cross_case_patterns', field: 'pattern_type', unit: 'event', rangeMin: null, rangeMax: null },
  { id: 'DATA_STALE', label: 'Panel data stale N minutes', category: 'operational', table: '_internal_staleness', field: '_staleness_minutes', unit: 'minutes', rangeMin: 5, rangeMax: 120 },
  { id: 'DEADLINE_APPROACHING', label: 'Deadline within N days', category: 'operational', table: 'calendar_events', field: 'business_days_until', unit: 'days', rangeMin: 1, rangeMax: 14 },
  { id: 'DPF_RULE_FIRED', label: 'Data provider rule fires', category: 'operational', table: 'nba_dpf_rule_log', field: 'fired', unit: 'event', rangeMin: null, rangeMax: null },
  { id: 'NBA_CRITICAL_ACTION', label: 'NBA critical action score >=', category: 'nba', table: 'nba_action_log', field: 'priority_score', unit: 'points', rangeMin: 7, rangeMax: 10 },
  { id: 'NBA_ACTION_UNACTED', label: 'NBA rank-1 unacted N hours', category: 'nba', table: 'nba_action_log', field: 'hours_since', unit: 'hours', rangeMin: 1, rangeMax: 48 },
  { id: 'NBA_CONSTRAINT_HARD', label: 'Hard constraint blocks NBA', category: 'nba', table: 'nba_constraint_log', field: 'has_hard_blocks', unit: 'event', rangeMin: null, rangeMax: null },
];
