/* Service Worker helper: interceta partilhas diretas do Android (MB WAY, Banco, Galeria) */
const SHARE_CACHE_NAME = 'radar-shared-receipt-v1';
const SHARE_CACHE_KEY = '/__radar_pending_shared_receipt__';

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === 'POST' && url.pathname === '/share-target') {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const file = formData.get('receipt');
          if (file && typeof file !== 'string') {
            const cache = await caches.open(SHARE_CACHE_NAME);
            const headers = new Headers({
              'Content-Type': file.type || 'application/octet-stream',
              'X-File-Name': encodeURIComponent(file.name || 'comprovativo'),
            });
            await cache.put(SHARE_CACHE_KEY, new Response(file, { headers }));
            return Response.redirect('/?sharedReceipt=1', 303);
          }
        } catch {
          // Fallback para abrir a app normalmente
        }
        return Response.redirect('/', 303);
      })()
    );
  }
});
