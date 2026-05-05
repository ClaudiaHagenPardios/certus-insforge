// LAO Terminal Themes — 7 system themes + 32-color palette
// Spec: TERMINAL_WINDOW_SYSTEM_PART3 §19

export interface ThemeDefinition {
  id: string;
  name: string;
  description: string;
  vars: Record<string, string>;
}

export const LAO_PALETTE = {
  'lao-blue': '#1158c7',
  'lao-blue-light': '#4589ff',
  'lao-blue-muted': '#0f62fe33',
  'lao-blue-dim': '#001d6c',
  'lao-green': '#3fb950',
  'lao-green-light': '#56d364',
  'lao-green-muted': '#3fb95033',
  'lao-green-dim': '#0a3618',
  'lao-amber': '#d29922',
  'lao-amber-light': '#e3b341',
  'lao-amber-muted': '#d2992233',
  'lao-amber-dim': '#4b2900',
  'lao-red': '#f85149',
  'lao-red-light': '#ff7b72',
  'lao-red-muted': '#f8514933',
  'lao-red-dim': '#67060c',
  'lao-purple': '#a371f7',
  'lao-purple-light': '#bc8cff',
  'lao-purple-muted': '#a371f733',
  'lao-purple-dim': '#2b1458',
  'lao-teal': '#39c5cf',
  'lao-teal-light': '#56d4dd',
  'lao-teal-muted': '#39c5cf33',
  'lao-teal-dim': '#0a3a3e',
  'lao-pink': '#db61a2',
  'lao-pink-light': '#f778ba',
  'lao-pink-muted': '#db61a233',
  'lao-pink-dim': '#5a1038',
  'lao-slate': '#8b949e',
  'lao-slate-light': '#b1bac4',
  'lao-silver': '#c9d1d9',
  'lao-silver-light': '#e6edf3',
} as const;

const darkBase: Record<string, string> = {
  '--term-bg-root': '#000000',
  '--term-bg-panel': '#000000',
  '--term-bg-elevated': '#111111',
  '--term-bg-hover': '#1a1a1a',
  '--term-border': '#2a2a2a',
  '--term-border-em': '#444444',
  '--term-border-act': '#4a9eff',
  '--term-text': '#e0e0e0',
  '--term-text-muted': '#808080',
  '--term-text-dim': '#555555',
  '--term-critical': '#cc3333',
  '--term-warning': '#cc9900',
  '--term-ok': '#33aa55',
  '--term-info': '#4a9eff',
  '--term-accent': '#4a9eff',
  '--term-accent-muted': '#4a9eff22',
  '--term-font-mono': "'Consolas', 'Menlo', 'Monaco', 'Courier New', monospace",
  '--term-font-size': '13px',
  '--panel-1-accent': '#4a9eff',
  '--panel-2-accent': '#4a9eff',
  '--panel-3-accent': '#4a9eff',
  '--panel-4-accent': '#4a9eff',
  '--panel-5-accent': '#4a9eff',
  '--panel-6-accent': '#4a9eff',
};

export const SYSTEM_THEMES: ThemeDefinition[] = [
  {
    id: 'lao-dark',
    name: 'LAO Dark',
    description: 'LSEG Workspace-style. Dark blue-gray, professional blue accents.',
    vars: { ...darkBase },
  },
  {
    id: 'lao-dark-navy',
    name: 'Midnight Navy',
    description: 'Navy + electric blue.',
    vars: { ...darkBase, '--term-bg-root': '#0a0f1a', '--term-bg-panel': '#101828', '--term-bg-elevated': '#162032', '--term-accent': '#4589ff' },
  },
  {
    id: 'lao-dark-obsidian',
    name: 'Obsidian',
    description: 'Pure black + gray.',
    vars: { ...darkBase, '--term-bg-root': '#000000', '--term-bg-panel': '#0d0d0d', '--term-bg-elevated': '#1a1a1a', '--term-accent': '#8b949e' },
  },
  {
    id: 'lao-dark-forest',
    name: 'Dark Forest',
    description: 'Dark green + nature.',
    vars: { ...darkBase, '--term-bg-root': '#0a1208', '--term-bg-panel': '#121e10', '--term-accent': '#3fb950', '--term-border-act': '#3fb950' },
  },
  {
    id: 'lao-dark-crimson',
    name: 'Crimson',
    description: 'Dark red + high intensity.',
    vars: { ...darkBase, '--term-bg-root': '#120a0a', '--term-bg-panel': '#1e1012', '--term-accent': '#f85149', '--term-border-act': '#f85149' },
  },
  {
    id: 'lao-dark-violet',
    name: 'Violet',
    description: 'Purple-tinted.',
    vars: { ...darkBase, '--term-bg-root': '#100a18', '--term-bg-panel': '#18102a', '--term-accent': '#a371f7', '--term-border-act': '#a371f7' },
  },
  {
    id: 'lao-light',
    name: 'LAO Light',
    description: 'Clean light theme.',
    vars: {
      ...darkBase,
      '--term-bg-root': '#ffffff',
      '--term-bg-panel': '#f6f8fa',
      '--term-bg-elevated': '#ffffff',
      '--term-bg-hover': '#eaeef2',
      '--term-border': '#d0d7de',
      '--term-border-em': '#8c959f',
      '--term-text': '#1f2328',
      '--term-text-muted': '#656d76',
      '--term-text-dim': '#8c959f',
    },
  },
];
