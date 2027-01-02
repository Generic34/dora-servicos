import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ServicesHubScreen } from './components/ServicesHubScreen';
import {
  InitialRouteDestination,
  ServiceMiniAppScreen,
} from './components/ServiceMiniAppScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import type { ServiceMiniAppId } from './data/servicesCatalog';
import {
  closeMiniApp,
  getInitialServiceFromUrl,
  getThemeFromUrl,
  isAppMode,
  stopSpeak,
  subscribeAndroidBack,
  subscribeParentConfig,
} from './utils/doraBridge';
import {
  popTopModal,
  pushAppHistoryEntry,
  registerAppPopHandler,
  syncAppHistoryBack,
} from './utils/backHistory';

type ThemePreference = 'light' | 'dark' | 'system';

interface ServiceStackEntry {
  key: number;
  serviceId: ServiceMiniAppId;
  initialRouteDestination?: InitialRouteDestination;
}

const THEME_STORAGE_KEY = 'dora_theme_preference';

function getUrlThemeOverride(): ThemePreference | null {
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const raw = (params.get('tema') || params.get('theme') || '').trim().toLowerCase();
      if (raw === 'dark' || raw === 'escuro') return 'dark';
      if (raw === 'light' || raw === 'claro') return 'light';
    } catch {
      // Ignore URL parsing errors
    }
  }
  return getThemeFromUrl();
}

function resolveInitialThemePreference(): ThemePreference {
  const fromUrl = getUrlThemeOverride();
  if (fromUrl) return fromUrl;

  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') {
      return saved;
    }
  } catch {
    // Ignore storage read errors
  }

  return 'system';
}

function computeIsDark(pref: ThemePreference): boolean {
  if (pref === 'dark') return true;
  if (pref === 'light') return false;
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  return false;
}

export default function App() {
  const [appMode] = useState<boolean>(() => isAppMode());
  const [themePreference, setThemePreference] = useState<ThemePreference>(() =>
    resolveInitialThemePreference()
  );
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(() =>
    computeIsDark(resolveInitialThemePreference())
  );

  const stackSeqRef = useRef(1);
  const [serviceStack, setServiceStack] = useState<ServiceStackEntry[]>(() => {
    const initialService = getInitialServiceFromUrl();
    if (!initialService) return [];
    return [{ key: 1, serviceId: initialService }];
  });

  const serviceStackRef = useRef(serviceStack);
  serviceStackRef.current = serviceStack;

  // Apply light/dark class on documentElement and respond to OS color-scheme changes
  useEffect(() => {
    const applyTheme = () => {
      const dark = computeIsDark(themePreference);
      setIsDarkTheme(dark);
      document.documentElement.classList.toggle('dark', dark);
      document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
      const bgHex = dark ? '#0C1116' : '#EEF3F8';
      document.documentElement.style.backgroundColor = bgHex;
      document.body.style.backgroundColor = bgHex;
      const preloadStyle = document.getElementById('dora-theme-preload');
      if (preloadStyle) {
        preloadStyle.textContent = `html, body { background-color: ${bgHex} !important; }`;
      }
    };

    applyTheme();

    if (themePreference !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [themePreference]);

  // Listen for dynamic theme updates from parent Dora Social shell
  useEffect(() => {
    return subscribeParentConfig({
      onThemeChange: (nextTheme) => setThemePreference(nextTheme),
    });
  }, []);

  const handleToggleTheme = useCallback(() => {
    setThemePreference((prev) => {
      const next: ThemePreference = computeIsDark(prev) ? 'light' : 'dark';
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleOpenMiniApp = useCallback(
    (serviceId: ServiceMiniAppId, initialRouteDestination?: InitialRouteDestination) => {
      stopSpeak();
      stackSeqRef.current += 1;
      const entry: ServiceStackEntry = {
        key: stackSeqRef.current,
        serviceId,
        initialRouteDestination,
      };
      pushAppHistoryEntry(`service:${serviceId}`);
      setServiceStack((prev) => [...prev, entry]);
    },
    []
  );

  const handleOpenMapRoute = useCallback(
    (destination: InitialRouteDestination) => {
      handleOpenMiniApp('mapas', destination);
    },
    [handleOpenMiniApp]
  );

  const handleCloseCurrentMiniApp = useCallback(() => {
    stopSpeak();
    setServiceStack((prev) => {
      if (prev.length === 0) return prev;
      return prev.slice(0, -1);
    });
    syncAppHistoryBack();
  }, []);

  // Browser back button (popstate) navigates back inside the Services stack
  useEffect(() => {
    return registerAppPopHandler(() => {
      if (serviceStackRef.current.length > 0) {
        stopSpeak();
        setServiceStack((prev) => prev.slice(0, -1));
      } else if (appMode) {
        closeMiniApp();
      }
    });
  }, [appMode]);

  // Parent Dora Social hardware/gesture ANDROID_BACK command via postMessage
  useEffect(() => {
    return subscribeAndroidBack(() => {
      // 1. Close any open local modal first (favorites, city picker, note editor)
      if (popTopModal()) {
        return;
      }

      // 2. If inside a sub-service or map screen, return to the Serviços grid (or previous service)
      if (serviceStackRef.current.length > 0) {
        stopSpeak();
        setServiceStack((prev) => prev.slice(0, -1));
        syncAppHistoryBack();
        return;
      }

      // 3. Already on the root Serviços screen: ask Dora Social parent to close the iframe
      closeMiniApp();
    });
  }, []);

  const activeEntry =
    serviceStack.length > 0 ? serviceStack[serviceStack.length - 1] : null;

  return (
    <div className="h-[100dvh] w-full flex flex-col overflow-hidden bg-[#EEF3F8] dark:bg-[#0C1116] text-[#111827] dark:text-slate-100 safe-area-shell">
      <OfflineIndicator />

      {activeEntry ? (
        <ServiceMiniAppScreen
          key={activeEntry.key}
          serviceId={activeEntry.serviceId}
          appMode={appMode}
          initialRouteDestination={activeEntry.initialRouteDestination}
          onOpenMapRoute={handleOpenMapRoute}
          onClose={handleCloseCurrentMiniApp}
        />
      ) : (
        <ServicesHubScreen
          appMode={appMode}
          onBack={appMode ? closeMiniApp : undefined}
          onOpenMiniApp={(serviceId) => handleOpenMiniApp(serviceId)}
          isDarkTheme={isDarkTheme}
          onToggleTheme={!appMode ? handleToggleTheme : undefined}
        />
      )}
    </div>
  );
}
