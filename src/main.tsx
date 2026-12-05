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

const isFocusSessionActive = () => {
  try {
    const rawState = localStorage.getItem('zihnora_os_v5_state');
    return Boolean(rawState && rawState.includes('"activeSession":{'));
  } catch {
    return false;
  }
};

const trySilentPwaReload = async () => {
  try {
    if (sessionStorage.getItem(SW_RELOAD_KEY)) return;
    if (isFocusSessionActive()) return;
    sessionStorage.setItem(SW_RELOAD_KEY, '1');
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    window.location.reload();
  } catch {
    // ignore storage/cache errors
  }
};

if (
  !import.meta.env?.DEV &&
  typeof window !== 'undefined' &&
  window.location.protocol !== 'file:' &&
  navigator.onLine
) {
  fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' })
    .then((res) => (res.ok ? res.json() : null))
    .then((manifest: { version?: string } | null) => {
      const serverVersion = typeof manifest?.version === 'string' ? manifest.version.trim() : '';
      if (serverVersion && serverVersion !== ZIHNORA_VERSION) {
        void trySilentPwaReload();
      }
    })
    .catch(() => {});
}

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
    void trySilentPwaReload();
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
