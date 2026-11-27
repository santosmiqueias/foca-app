/* Service worker do Foca (versão web): abre sem internet depois da primeira visita.
 * - Arquivos com hash (/_expo/static, ícones, fontes): cache primeiro (nunca mudam).
 * - Navegação (páginas): rede primeiro; sem rede, usa o index.html guardado.
 * - Supabase e outros domínios: nunca passam pelo cache.
 */
// A versão vem do endereço de registro (sw.js?v=<hash do build>): cada publicação renova o cache.
const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev';
const CACHE = `foca-${VERSION}`;
const scope = self.registration.scope; // ex.: https://santosmiqueias.github.io/foca-app/

// Na instalação, guarda a página e todos os scripts/estilos que ela usa (eles já foram baixados antes do SW assumir).
async function precache() {
  const cache = await caches.open(CACHE);
  const response = await fetch(scope, { cache: 'no-cache' });
  const html = await response.clone().text();
  await cache.put(scope, response);
  const fromHtml = Array.from(html.matchAll(/(?:src|href)="([^"]+\.(?:js|css|png|ico|webmanifest))"/g), (m) => new URL(m[1], scope).href);
  // Lista gerada no build (scripts/web-pwa.mjs) com todos os pedaços de código e fontes, inclusive os carregados sob demanda.
  let listed = [];
  try { listed = (await (await fetch(`${scope}precache.json`, { cache: 'no-cache' })).json()).map((path) => new URL(path, scope).href); } catch (e) { /* segue com o que veio do HTML */ }
  const assets = Array.from(new Set([...fromHtml, ...listed, `${scope}manifest.webmanifest`, `${scope}apple-touch-icon.png`])).filter((href) => href.startsWith(scope));
  await cache.addAll(assets);
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.href.startsWith(scope)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(scope, copy));
          return response;
        })
        .catch(() => caches.match(scope))
    );
    return;
  }

  if (url.pathname.includes('/_expo/static/') || url.pathname.includes('/assets/') || /\.(png|ttf|woff2?|ico|webmanifest)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request).then((response) => {
        if (response.ok) { const copy = response.clone(); caches.open(CACHE).then((cache) => cache.put(request, copy)); }
        return response;
      }))
    );
  }
});
