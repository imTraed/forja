/**
 * Service worker: la app entera queda en caché para que abra sin datos en el
 * gimnasio. Las animaciones vienen de GitHub y se guardan según se ven.
 */
/**
 * Al tocar cualquier archivo de la app hay que subir este número. Si no, el
 * móvil sigue abriendo la versión que ya tenía guardada y los cambios no se
 * ven nunca.
 */
const SHELL = 'forja-shell-v34';
/**
 * Los catálogos pesan 25 veces más que el resto y casi nunca cambian: van en
 * su propia caché para que una versión nueva no obligue a bajarlos otra vez.
 * Si cambia alguno de estos JSON, hay que subir este número.
 */
const DATOS = 'forja-datos-v1';
const CATALOGOS = ['js/data/exercises.min.json', 'js/data/exercises.en.json'];
/** El modelo que mira las fotos y su motor: pesan mucho y no cambian con la app. */
const IA = 'forja-ia-v1';
const MEDIA = 'forja-media-v1';
const MEDIA_HOST = 'raw.githubusercontent.com';

const ARCHIVOS = [
  './',
  'index.html',
  '404.html',
  'manifest.webmanifest',
  'css/app.css',
  'assets/icon.svg',
  'assets/icon-180.png',
  'assets/icon-192.png',
  'assets/icon-maskable-192.png',
  'assets/fonts/barlow-400.woff2',
  'assets/fonts/barlow-600.woff2',
  'assets/fonts/barlow-condensed-600.woff2',
  'assets/fonts/barlow-condensed-800.woff2',
  'assets/fonts/jetbrains-mono.woff2',
  'js/app.js',
  'js/store.js',
  'js/lib/ui.js',
  'js/lib/modo.js',
  'js/lib/guia.js',
  'js/lib/novedades.js',
  'js/lib/fotoIA.js',
  'js/lib/fotoIA.worker.js',
  'js/lib/ejercicio.js',
  'js/lib/respaldo.js',
  'js/lib/escaner.js',
  'js/data/off.js',
  'js/data/wikipedia.js',
  'js/data/catalog.js',
  'js/data/i18n.js',
  'js/data/splits.js',
  'js/data/reps.js',
  'js/data/foods.json',
  'js/data/comidas.json',
  'js/data/marcas.json',
  'js/data/foto.json',
  'js/lib/buscarComida.js',
  'js/lib/pais.js',
  'js/lib/unidades.js',
  'js/lib/discos.js',
  'js/lib/dias.js',
  'js/lib/cuerpo.js',
  'js/lib/propio.js',
  'js/lib/compartir.js',
  'js/lib/ayuda.js',
  'js/data/en.js',
  'js/data/nombres.js',
  'js/lib/idioma.js',
  'js/lib/instalar.js',
  'js/engine/progression.js',
  'js/engine/coach.js',
  'js/engine/nutrition.js',
  'js/engine/timer.js',
  'js/engine/generator.js',
  'js/engine/chequeo.js',
  'js/views/onboarding.js',
  'js/views/hoy.js',
  'js/views/rutinas.js',
  'js/views/entreno.js',
  'js/views/wizard.js',
  'js/views/crear.js',
  'js/lib/preguntas.js',
  'js/views/yo.js',
  'js/views/comida.js',
  'js/views/foto.js',
  'js/views/chequeo.js',
  'js/views/ajustes.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(SHELL)
      // addAll falla entero si un archivo falla; se piden de uno en uno.
      // `no-cache` pregunta al servidor si cambió: sin eso, la versión nueva
      // podría guardarse con archivos viejos de la caché del navegador.
      .then((c) => Promise.all(ARCHIVOS.map((f) => c.add(new Request(f, { cache: 'no-cache' })).catch(() => null))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  const vigentes = [SHELL, DATOS, IA, MEDIA];
  e.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((k) => k.startsWith('forja-') && !vigentes.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** La app pide guardar los catálogos cuando ya ha arrancado y no estorba. */
self.addEventListener('message', (e) => {
  if (e.data?.tipo !== 'guardar') return;
  const pedidos = CATALOGOS.filter((f) => e.data.archivos?.includes(f));
  e.waitUntil(caches.open(DATOS).then((c) => Promise.all(pedidos.map(
    async (f) => (await c.match(f)) || c.add(f).catch(() => null),
  ))));
});

/** Primero lo guardado; si no está, la red, y se guarda para la próxima. */
async function deCache(nombre, request) {
  const cache = await caches.open(nombre);
  const hit = await cache.match(request, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  // Imágenes y GIFs del dataset. Se piden con CORS porque una respuesta
  // opaca (la de un <img> normal) no se puede comprobar ni guardar.
  if (url.hostname === MEDIA_HOST) {
    e.respondWith(deCache(MEDIA, new Request(request.url, { mode: 'cors', credentials: 'omit' })).catch(() => new Response('', { status: 504 })));
    return;
  }

  if (url.origin !== location.origin) return;

  // Abrir la app no espera a la red: sale lo guardado, al instante. Las
  // versiones nuevas entran por `install`, enteras, y la página se recarga.
  if (request.mode === 'navigate') {
    // La app solo vive en la raíz. Cualquier otra dirección va a la red, que
    // contesta con su 404; sin conexión sale el que está guardado.
    const raiz = new URL('./', self.registration.scope).pathname;
    if (url.pathname !== raiz && url.pathname !== `${raiz}index.html`) {
      e.respondWith(fetch(request).catch(() => caches.open(SHELL).then((c) => c.match('404.html')).then((hit) => hit || Response.error())));
      return;
    }
    e.respondWith(
      caches.open(SHELL)
        .then((c) => c.match('index.html'))
        .then((hit) => hit || fetch(request)),
    );
    return;
  }

  const esCatalogo = CATALOGOS.some((f) => url.pathname.endsWith(f));
  const esIA = url.pathname.includes('/vendor/ort/');
  e.respondWith(deCache(esIA ? IA : esCatalogo ? DATOS : SHELL, request));
});
