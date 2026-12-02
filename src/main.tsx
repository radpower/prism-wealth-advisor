import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { applyLargeTextClass, getLargeTextEnabled } from './lib/accessibility';
import { applyLanguagePreference, readStoredLang } from './lib/i18n';
import { triggerSafeChunkReload } from './lib/lazyWithRetry';
import { applyThemePreference, getStoredTheme } from './lib/theme';
import './index.css';

// Recupera automaticamente de erros de preload de chunks após novos deploys PWA
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  void triggerSafeChunkReload();
});

// Quando o Service Worker da PWA atualiza para uma nova versão em iOS/mobile,
// recarrega a app 1 vez de forma limpa para sair imediatamente da versão antiga.
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let swReloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || swReloading) return;
    swReloading = true;
    window.location.reload();
  });
}

// Aplica idioma, tema, privacidade e preferência de conforto visual antes do primeiro render
applyLanguagePreference(readStoredLang());
applyThemePreference(getStoredTheme());
applyLargeTextClass(getLargeTextEnabled());
try {
  if (localStorage.getItem('radar_privacy_mode_v1') === '1') {
    document.documentElement.classList.add('privacy-mode');
    document.documentElement.setAttribute('data-privacy-mode', '1');
    document.body?.classList.add('privacy-mode');
  }
} catch {
  // ignora
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
