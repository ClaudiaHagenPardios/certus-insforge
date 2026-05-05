/**
 * LocaleProvider + useTranslation hook for the Terminal Portal.
 *
 * Wraps the app, loads translations on mount, provides t() and locale switching.
 * Detects locale from: user profile language -> browser -> tenant default (en-GB).
 */

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react';
import { i18nSDK } from './sdk';
import type { I18nLocale } from '../sdk/index';

const LOCALE_STORAGE_KEY = 'certus_locale';
const PORTAL = 'terminal';

interface LocaleContextValue {
  locale: string;
  setLocale: (locale: string) => void;
  locales: I18nLocale[];
  loading: boolean;
  t: (key: string, vars?: Record<string, string | number>) => string;
  formatDate: (date: Date | string) => string;
  formatNumber: (num: number) => string;
  formatCurrency: (amount: number, currencyCode: string) => string;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: 'en-GB',
  setLocale: () => {},
  locales: [],
  loading: true,
  t: (key) => key,
  formatDate: (d) => String(d),
  formatNumber: (n) => String(n),
  formatCurrency: (a, c) => `${c} ${a}`,
});

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<string>(() => {
    try {
      const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
      if (stored) return stored;
    } catch { /* ignore */ }
    // Browser locale detection
    const browserLang = navigator.language || 'en-GB';
    return browserLang;
  });
  const [locales, setLocales] = useState<I18nLocale[]>([]);
  const [loading, setLoading] = useState(true);
  const [, setRevision] = useState(0);

  const setLocale = useCallback(async (newLocale: string) => {
    setLocaleState(newLocale);
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, newLocale);
    } catch { /* ignore */ }
    i18nSDK.setLocale(newLocale);
    i18nSDK.clearCache();
    setLoading(true);
    try {
      await i18nSDK.loadAll(PORTAL);
    } catch { /* graceful degradation */ }
    setLoading(false);
    setRevision((r) => r + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        // Load available locales
        const availableLocales = await i18nSDK.getLocales();
        if (cancelled) return;
        setLocales(availableLocales);

        // Validate current locale against available locales
        const validLocale = availableLocales.find((l) => l.locale_code === locale);
        const defaultLocale = availableLocales.find((l) => l.is_default);
        const effectiveLocale = validLocale
          ? locale
          : defaultLocale?.locale_code || 'en-GB';

        if (effectiveLocale !== locale) {
          setLocaleState(effectiveLocale);
        }

        i18nSDK.setLocale(effectiveLocale);

        // Set locale settings if found
        const settings = validLocale || defaultLocale;
        if (settings) {
          i18nSDK.setLocaleSettings(settings);
        }

        // Load all translations
        await i18nSDK.loadAll(PORTAL);
      } catch {
        // Graceful degradation: app works without translations, shows keys
      }
      if (!cancelled) {
        setLoading(false);
      }
    }

    init();
    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      setLocale,
      locales,
      loading,
      t: (key: string, vars?: Record<string, string | number>) => i18nSDK.t(key, vars),
      formatDate: (date: Date | string) => i18nSDK.formatDate(date),
      formatNumber: (num: number) => i18nSDK.formatNumber(num),
      formatCurrency: (amount: number, currencyCode: string) =>
        i18nSDK.formatCurrency(amount, currencyCode),
    }),
    [locale, setLocale, locales, loading],
  );

  return (
    <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>
  );
}

/**
 * Hook: useTranslation
 *
 * Usage:
 *   const { t, locale, setLocale, loading } = useTranslation();
 *   <Button>{t('common.button.save')}</Button>
 */
export function useTranslation(namespace?: string) {
  const ctx = useContext(LocaleContext);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => {
      const fullKey = namespace && !key.includes('.') ? `${namespace}.${key}` : key;
      return ctx.t(fullKey, vars);
    },
    [ctx, namespace],
  );

  return {
    t,
    locale: ctx.locale,
    setLocale: ctx.setLocale,
    locales: ctx.locales,
    loading: ctx.loading,
    formatDate: ctx.formatDate,
    formatNumber: ctx.formatNumber,
    formatCurrency: ctx.formatCurrency,
  };
}
