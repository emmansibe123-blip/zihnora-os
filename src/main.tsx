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

const updateSW = registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, r) {
    if (r) {
      window.setInterval(() => {
        void r.update();
      }, 25000);
    }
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
