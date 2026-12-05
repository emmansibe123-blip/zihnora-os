import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ZIHNORA_VERSION } from './data/version';
import './index.css';

if (import.meta.env?.DEV && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    regs.forEach((r) => {
      void r.unregister();
    });
  }).catch(() => {});
}

const SW_RELOAD_KEY = `zihnora_sw_reloaded_${ZIHNORA_VERSION}`;

const trySilentPwaReload = () => {
  try {
    if (sessionStorage.getItem(SW_RELOAD_KEY)) return;
    const rawState = localStorage.getItem('zihnora_os_v5_state');
    if (rawState && rawState.includes('"activeSession":{')) return;
    sessionStorage.setItem(SW_RELOAD_KEY, '1');
    window.location.reload();
  } catch {
    // ignore storage access issues
  }
};

const updateSW = registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, r) {
    if (r) {
      void r.update();
      window.setInterval(() => {
        void r.update();
      }, 25000);
    }
  },
  onNeedRefresh() {
    void updateSW(true);
    window.dispatchEvent(
      new CustomEvent('zihnora:sw-update', {
        detail: { reload: () => updateSW(true) },
      })
    );
  },
});

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && !import.meta.env?.DEV) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    window.dispatchEvent(
      new CustomEvent('zihnora:sw-update', {
        detail: { reload: () => window.location.reload() },
      })
    );
    trySilentPwaReload();
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
