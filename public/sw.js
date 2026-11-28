/* Service worker do La Barberiá.
 * Estratégia:
 *  - Shell (HTML/JS/CSS/ícones/manifest): rede-primeiro com cache como
 *    reserva — offline abre a última versão que o navegador viu.
 *  - Navegação: fallback para o shell cacheado (SPA roteia no cliente).
 *  - Demais GET (imagens, fontes do Google): stale-while-revalidate leve.
 *  - PocketBase/API: NUNCA cacheado (dados sempre frescos, erro limpo offline).
 */
const CACHE_NAME = 'labarberia-shell-v1'

const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
  '/favicon.ico',
]

self.addEventListener('install', (event) => {
  // Pré-cache tolerante: um asset faltando (ex.: ícone ainda não gerado)
  // não pode impedir a instalação do service worker inteiro.
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          SHELL_ASSETS.map((asset) =>
            cache.add(asset).catch((err) => console.warn('shell: falha ao cachear', asset, err)),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting()
})

function isShellRequest(url, request) {
  if (request.mode === 'navigate') return true
  if (url.origin !== self.location.origin) return false
  return (
    url.pathname === '/' ||
    url.pathname === '/index.html' ||
    url.pathname === '/manifest.webmanifest' ||
    url.pathname.startsWith('/assets/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/favicon.ico' ||
    url.pathname === '/og-image.png'
  )
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)

  // Dados (PocketBase/API): sempre rede, nunca cache.
  if (url.pathname.includes('/api/')) return

  if (isShellRequest(url, request)) {
    // Rede-primeiro, cache como reserva (shell + navegação SPA).
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone))
          }
          return response
        })
        .catch(() =>
          caches
            .match(request)
            .then((cached) => cached || caches.match('/index.html'))
            .then((cached) => cached || new Response('Offline', { status: 503 })),
        ),
    )
    return
  }

  // Demais GET (fontes do Google etc.): stale-while-revalidate.
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone))
          }
          return response
        })
        .catch(() => cached)
      return cached || network
    }),
  )
})
