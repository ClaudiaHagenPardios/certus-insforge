import { create } from 'zustand';
import { resolveTheme, applyThemeToDOM } from '../theme/themeEngine';

export interface ThemeStore {
  systemThemeId: string;
  tenantThemeId: string | null;
  userThemeId: string | null;
  panelAccents: Record<number, string>;
  resolvedVars: Record<string, string>;
  highContrast: boolean;

  setTheme: (themeId: string) => void;
  setUserTheme: (themeId: string) => void;
  setPanelAccent: (panelId: number, color: string) => void;
  toggleHighContrast: () => void;
  applyTheme: () => void;
}

export const useThemeStore = create<ThemeStore>()((set, get) => ({
  systemThemeId: 'lao-dark',
  tenantThemeId: null,
  userThemeId: null,
  panelAccents: {},
  resolvedVars: {},
  highContrast: false,

  setTheme: (themeId) => {
    set({ systemThemeId: themeId });
    get().applyTheme();
  },

  setUserTheme: (themeId) => {
    set({ userThemeId: themeId });
    get().applyTheme();
  },

  setPanelAccent: (panelId, color) => {
    set((state) => ({ panelAccents: { ...state.panelAccents, [panelId]: color } }));
    get().applyTheme();
  },

  toggleHighContrast: () => {
    set((state) => ({ highContrast: !state.highContrast }));
  },

  applyTheme: () => {
    const state = get();
    const vars = resolveTheme(state.systemThemeId, state.tenantThemeId, state.userThemeId, state.panelAccents);
    set({ resolvedVars: vars });
    applyThemeToDOM(vars);
  },
}));
