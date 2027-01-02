import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  getLanguageFromUrl,
  isTranslationEnabled,
  subscribeParentConfig,
} from '../utils/doraBridge';

export type AppLanguage = 'pt-BR' | 'en' | 'es' | 'zh-CN';

const STORAGE_KEY = 'dora_language_v1';

function normalizeLanguage(raw: string | null | undefined): AppLanguage {
  const lower = (raw || '').trim().toLowerCase();
  if (lower.startsWith('en')) return 'en';
  if (lower.startsWith('es')) return 'es';
  if (lower.startsWith('zh')) return 'zh-CN';
  return 'pt-BR';
}

function detectInitialLanguage(): AppLanguage {
  const fromUrl = getLanguageFromUrl();
  if (fromUrl) return normalizeLanguage(fromUrl);

  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) return normalizeLanguage(saved);
  } catch {
    // Ignore storage read errors
  }

  if (typeof navigator !== 'undefined' && navigator.language) {
    return normalizeLanguage(navigator.language);
  }

  return 'pt-BR';
}

interface I18nContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  translationEnabled: boolean;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'pt-BR',
  setLang: () => {},
  translationEnabled: false,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(() => detectInitialLanguage());
  const [translationEnabled, setTranslationEnabled] = useState<boolean>(() =>
    isTranslationEnabled()
  );

  const setLang = useCallback((next: AppLanguage) => {
    const normalized = normalizeLanguage(next);
    setLangState(normalized);
    try {
      window.localStorage.setItem(STORAGE_KEY, normalized);
    } catch {
      // Ignore storage write errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = normalized;
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  useEffect(() => {
    return subscribeParentConfig({
      onTranslationChange: (enabled) => setTranslationEnabled(enabled),
    });
  }, []);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      setLang,
      translationEnabled,
    }),
    [lang, setLang, translationEnabled]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
