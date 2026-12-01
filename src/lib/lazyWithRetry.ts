import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

const RELOAD_GUARD_KEY = 'radar_chunk_reload_at';
const RELOAD_COOLDOWN_MS = 15_000;

export function isChunkLoadError(err: unknown): boolean {
  const message =
    err instanceof Error
      ? `${err.name} ${err.message}`
      : typeof err === 'string'
      ? err
      : '';

  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError|Loading chunk|Unable to preload CSS|dynamically imported module/i.test(
    message
  );
}

export async function clearOutdatedAppCaches(): Promise<void> {
  try {
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== 'radar-shared-receipt-v1')
          .map((key) => caches.delete(key))
      );
    }
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update().catch(() => undefined)));
    }
  } catch {
    // Ignorar falhas de acesso à API de Cache em contextos privados
  }
}

/**
 * Tenta recarregar a página uma única vez (com cooldown de 15s) para obter
 * o novo index.html e respetivos chunks após um deploy da PWA.
 * Devolve true se o reload foi disparado.
 */
export async function triggerSafeChunkReload(): Promise<boolean> {
  try {
    const raw = sessionStorage.getItem(RELOAD_GUARD_KEY);
    const lastReload = raw ? Number(raw) : 0;
    if (lastReload && Date.now() - lastReload < RELOAD_COOLDOWN_MS) {
      return false;
    }
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
  } catch {
    // Se sessionStorage falhar (ex: modo privado restrito), evita loop
    return false;
  }

  await clearOutdatedAppCaches();
  window.location.reload();
  return true;
}

/**
 * Wrapper seguro de React.lazy() que recupera automaticamente de erros de chunk
 * obsoleto após novos deploys no telemóvel/PWA, evitando ecrãs pretos.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>
): LazyExoticComponent<T> {
  return lazy(async () => {
    try {
      return await importer();
    } catch (err) {
      if (isChunkLoadError(err)) {
        const reloaded = await triggerSafeChunkReload();
        if (reloaded) {
          // Mantém o Suspense fallback visível enquanto o browser recarrega
          return new Promise<{ default: T }>(() => {});
        }
      }
      throw err;
    }
  });
}
