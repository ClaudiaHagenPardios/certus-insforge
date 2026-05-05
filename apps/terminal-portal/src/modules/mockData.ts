// src/modules/mockData.ts
// Centralized mock data — replace with SDK calls when API is ready

export interface MockPosition {
  ticker: string;
  fullTicker: string;
  company: string;
  jurisdiction: string;
  industry: string;
  phase: string;
  heat: string;
  gwScore: number;
  dpsScore: number;
  rdyScore: number;
  analyst: string;
  route: string;
  createdAt: string;
  lastActivity: string;
  directors: string[];
  debtAmount: string;
}

export const MOCK_POSITIONS: MockPosition[] = [
  {
    ticker: 'NOVA', fullTicker: 'LAO-UK-241', company: 'Nova Marketing Ltd',
    jurisdiction: 'UK', industry: 'Marketing', phase: 'enforcement',
    heat: 'Hot', gwScore: 72, dpsScore: 58, rdyScore: 65, analyst: 'M. Richter',
    route: 'STD', createdAt: '2025-11-14', lastActivity: '2h ago',
    directors: ['James Wilson', 'Sarah Chen'], debtAmount: '£142,300',
  },
  {
    ticker: 'APEX', fullTicker: 'LAO-UK-318', company: 'Apex Digital Ltd',
    jurisdiction: 'UK', industry: 'SaaS', phase: 'due_diligence',
    heat: 'Warm', gwScore: 45, dpsScore: 33, rdyScore: 41, analyst: 'S. Weber',
    route: 'ACC', createdAt: '2026-01-22', lastActivity: '6h ago',
    directors: ['Tom Richards'], debtAmount: '£89,750',
  },
  {
    ticker: 'BRDG', fullTicker: 'LAO-DE-019', company: 'Bridgefield GmbH',
    jurisdiction: 'DE', industry: 'Construction', phase: 'apa_execution',
    heat: 'Breaking', gwScore: 88, dpsScore: 91, rdyScore: 82, analyst: 'L. Hagen',
    route: 'URG', createdAt: '2025-08-03', lastActivity: '15m ago',
    directors: ['Klaus Mueller', 'Petra Schmidt', 'Hans Weber'], debtAmount: '€312,800',
  },
  {
    ticker: 'FLUX', fullTicker: 'LAO-UK-402', company: 'Flux Industries Ltd',
    jurisdiction: 'UK', industry: 'Manufacturing', phase: 'intake',
    heat: 'Cold', gwScore: 31, dpsScore: 18, rdyScore: 27, analyst: 'T. Becker',
    route: 'STD', createdAt: '2026-03-28', lastActivity: '1d ago',
    directors: ['David Brown'], debtAmount: '£54,200',
  },
  {
    ticker: 'ZETA', fullTicker: 'LAO-UK-510', company: 'Zeta Consulting Ltd',
    jurisdiction: 'UK', industry: 'Consulting', phase: 'document_collection',
    heat: 'Warm', gwScore: 56, dpsScore: 44, rdyScore: 52, analyst: 'M. Richter',
    route: 'STD', createdAt: '2026-02-11', lastActivity: '4h ago',
    directors: ['Emma Taylor', 'Michael Green'], debtAmount: '£78,400',
  },
  {
    ticker: 'KRON', fullTicker: 'LAO-AU-003', company: 'Kronos Recruitment Pty',
    jurisdiction: 'AU', industry: 'Recruiting', phase: 'enforcement',
    heat: 'Hot', gwScore: 62, dpsScore: 70, rdyScore: 58, analyst: 'S. Weber',
    route: 'ACC', createdAt: '2025-12-09', lastActivity: '1h ago',
    directors: ['Jack Thompson'], debtAmount: 'A$198,600',
  },
];

export const HEAT_COLORS: Record<string, string> = {
  Cold: '#5a9fd4',
  Warm: '#cc9900',
  Hot: '#cc6600',
  Breaking: '#cc3333',
};

export function getScoreColor(value: number): string {
  if (value >= 70) return '#33aa55';
  if (value >= 40) return '#cc9900';
  return '#cc3333';
}

export function getPositionByTicker(fullTicker: string): MockPosition | undefined {
  return MOCK_POSITIONS.find((p) => p.fullTicker === fullTicker);
}
