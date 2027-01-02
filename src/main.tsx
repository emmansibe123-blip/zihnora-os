import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import './index.css';

if (import.meta.env?.DEV && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations().then((regs) => {
    regs.forEach((r) => {
      void r.unregister();
    });
  }).catch(() => {});
}

const SW_UPDATE_CHECK_KEY = 'zihnora_last_sw_update_check';
const SW_UPDATE_COOLDOWN_MS = 3 * 60 * 1000; // 3 minutes throttle on focus/load

const shouldCheckSwUpdate = () => {
  try {
    const last = Number(localStorage.getItem(SW_UPDATE_CHECK_KEY) || '0') || 0;
    return Date.now() - last >= SW_UPDATE_COOLDOWN_MS;
  } catch {
    return false;
  }
};

const markSwUpdateChecked = () => {
  try {
    localStorage.setItem(SW_UPDATE_CHECK_KEY, String(Date.now()));
  } catch {
    // ignore storage errors
  }
};

const updateSW = registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, r) {
    if (!r) return;
    const triggerCheck = (force = false) => {
      if (navigator.onLine && (force || shouldCheckSwUpdate())) {
        markSwUpdateChecked();
        void r.update();
      }
    };
    triggerCheck(true);
    window.addEventListener('focus', () => triggerCheck(false));
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') triggerCheck(false);
    });
  },
  onNeedRefresh() {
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
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
