import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { applyFontScaleLevel, loadFontScaleLevel } from './utils/fontScale';
import { I18nProvider } from './i18n/I18nContext';

// Apply saved accessibility font scale immediately on startup
applyFontScaleLevel(loadFontScaleLevel());

createRoot(document.getElementById('root')!).render(
  <I18nProvider>
    <App />
  </I18nProvider>
);

// Register Network-First service worker for PWABuilder / Android APK packaging
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/service-worker.js', { scope: '/' })
      .then((reg) => {
        reg.update().catch(() => {});
      })
      .catch(() => {
        // Ignore registration failures in restricted preview iframes
      });
  });
}
