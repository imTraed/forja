/* Arranque y enrutado. Sin framework: cada vista pinta dentro de #view. */
import { S, modoApp, reemplazarEstado } from './store.js';
import { leer as leerRespaldo, pedirPersistencia, copiar } from './lib/respaldo.js';
import { $, $$, toast } from './lib/ui.js';
import { EVENTO_MODO } from './lib/modo.js';
import { prepararAudio } from './engine/timer.js';

import { t, enIngles } from './lib/idioma.js';
import { afinarGifs } from './lib/nitido.js';

/**
 * Cada pantalla se baja cuando hace falta: para arrancar basta con una. Las
 * demás se traen por detrás en cuanto la primera está pintada.
 */
const VISTAS = {
  hoy: () => import('./views/hoy.js'),
  entreno: () => import('./views/entreno.js'),
  comida: () => import('./views/comida.js'),
  foto: () => import('./views/foto.js'),
  yo: () => import('./views/yo.js'),
  rutinas: () => import('./views/rutinas.js'),
  chequeo: () => import('./views/chequeo.js'),
  crear: () => import('./views/crear.js'),
  wizard: () => import('./views/wizard.js'),
  ajustes: () => import('./views/ajustes.js'),
};
const view = $('#view');
afinarGifs();

export function ir(ruta, reemplazar = false) {
  if (reemplazar) location.replace(`#${ruta}`);
  else location.hash = ruta;
}

function partesDeRuta() {
  const h = location.hash.replace(/^#\/?/, '');
  return h ? h.split('/').filter(Boolean) : [];
}

let vistaActual = null;
let turno = 0;

async function pintar() {
  const mio = ++turno;
  const partes = partesDeRuta();
  const nombre = VISTAS[partes[0]] ? partes[0] : 'hoy';

  // Sin perfil no hay app: primero el onboarding.
  if (!S.perfil) {
    const onboarding = await import('./views/onboarding.js');
    vistaActual?.salir?.();
    vistaActual = onboarding;
    $('#tabbar').hidden = true;
    $('#topbar').hidden = true;
    await onboarding.render({ view, ir, params: [] });
    marcarTab(null);
    return;
  }
  $('#tabbar').hidden = false;
  $('#topbar').hidden = false;

  marcarTab(nombre);

  try {
    const vista = await VISTAS[nombre]();
    // Si mientras bajaba has tocado otra pestaña, manda la última.
    if (mio !== turno) return;
    if (vistaActual && vistaActual !== vista) vistaActual.salir?.();
    vistaActual = vista;

    view.scrollTop = 0;
    window.scrollTo(0, 0);
    await vista.render({ view, ir, params: partes.slice(1) });
    if (mio === turno) {
      ponerPista();
      // En Foto ya sale su propio aviso: las novedades esperan a la siguiente pantalla.
      if (nombre !== 'foto') import('./lib/novedades.js').then((n) => n.ofrecerNovedades()).catch(() => null);
    }
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="card"><h3>${t('Algo ha fallado')}</h3><p class="muted small">${e.message}</p></div>`;
  }
}

/** Pestañas ocultas en el modo fácil: se llega a ellas desde Entrenar. */
const OCULTAS_EN_LITE = ['rutinas'];

function marcarTab(nombre) {
  const lite = modoApp() === 'lite';
  $('#tabbar').classList.toggle('lite', lite);

  // En el modo fácil Rutinas no tiene pestaña propia: mientras estés en ella
  // se queda marcado Entrenar, que es desde donde se entra.
  const activa = lite && OCULTAS_EN_LITE.includes(nombre) ? 'entreno' : nombre === 'foto' ? 'comida' : nombre;
  $$('#tabbar a').forEach((a) => a.classList.toggle('active', a.dataset.tab === activa));
}

window.addEventListener('hashchange', pintar);
// Cambiar de versión reordena la barra de pestañas, así que repinta todo.
window.addEventListener(EVENTO_MODO, pintar);

// El audio de los avisos necesita un gesto del usuario para desbloquearse.
document.addEventListener('pointerdown', () => prepararAudio(), { once: true });

/**
 * Si el navegador vació localStorage pero la copia de IndexedDB sigue ahí,
 * se recupera todo antes de pintar: perfil, rutinas, sesiones y comidas.
 */
async function recuperarSiHaceFalta() {
  if (S.perfil) {
    copiar(S);   // primera copia para quien ya tenía datos de antes
    return;
  }
  const copia = await leerRespaldo();
  if (copia?.perfil) {
    reemplazarEstado(copia);
    sessionStorage.setItem('forja.recuperado', '1');
  }
}

// El iPhone no hace caso de «user-scalable=no»: el gesto se corta aquí, desde
// que se apoya el segundo dedo. Si aun así se cuela un zoom, no se bloquea nada
// hasta quitarlo: cortar también ese gesto dejaba la pantalla ampliada para siempre.
const vista = window.visualViewport;
const ampliada = () => !!vista && vista.scale > 1.01;
for (const gesto of ['touchstart', 'touchmove', 'gesturestart', 'gesturechange']) {
  document.addEventListener(gesto, (e) => {
    const pellizco = !e.touches || e.touches.length > 1;
    if (pellizco && e.cancelable && !ampliada()) e.preventDefault();
  }, { passive: false, capture: true });
}
vista?.addEventListener('resize', () => document.documentElement.classList.toggle('ampliada', ampliada()));

/** De qué pantalla es la ayuda: entrenando no es la misma que antes de empezar. */
function claveAyuda() {
  const nombre = partesDeRuta()[0] || 'hoy';
  if (nombre === 'entreno' && S.sesionActiva) return S.sesionActiva.modo === 'simple' ? 'sesionFacil' : 'sesion';
  return VISTAS[nombre] ? nombre : 'hoy';
}
const conAyuda = () => import('./lib/ayuda.js');
const ponerPista = () => conAyuda().then((a) => S.perfil && a.ponerPista(claveAyuda())).catch(() => null);

$('#ayuda').addEventListener('click', () => conAyuda().then((a) => a.abrirAyuda(claveAyuda())));
window.addEventListener('forja:pantalla', ponerPista);

/** Las pestañas vienen en el HTML en español; se traducen una vez al arrancar. */
function traducirPestanas() {
  $$('#tabbar a span, #ayuda span').forEach((el) => { el.textContent = t(el.textContent); });
}

async function arrancar() {
  traducirPestanas();
  await recuperarSiHaceFalta();
  await pintar();
  pedirPersistencia();
  if (sessionStorage.getItem('forja.recuperado')) {
    sessionStorage.removeItem('forja.recuperado');
    toast(t('He recuperado tu progreso de la copia de seguridad'), 'ok');
  }
  $('#app').hidden = false;
  const boot = $('#boot');
  boot.classList.add('gone');
  setTimeout(() => boot.remove(), 200);

  // Con la primera pantalla ya puesta, se traen las demás.
  setTimeout(() => {
    Object.values(VISTAS).forEach((traer) => traer().catch(() => null));
    import('./lib/buscarComida.js').then((b) => b.cargarComidas()).catch(() => null);
  }, 600);

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    try {
      // Si ya había una versión controlando la página, cuando entre una nueva
      // hay que recargar: si no, te quedas usando la app antigua y los cambios
      // no aparecen hasta que borras los datos del navegador a mano.
      const teniaControl = !!navigator.serviceWorker.controller;
      let recargando = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!teniaControl || recargando) return;
        recargando = true;
        location.reload();
      });
      const reg = await navigator.serviceWorker.register('sw.js');
      reg.update().catch(() => null);
      // Los catálogos pesan: se guardan para usar sin conexión cuando la app
      // ya está abierta, no antes.
      const listo = await navigator.serviceWorker.ready;
      setTimeout(() => listo.active?.postMessage({
        tipo: 'guardar',
        archivos: ['js/data/exercises.min.json', ...(enIngles() ? ['js/data/exercises.en.json'] : [])],
      }), 1500);
    } catch { /* sin service worker la app sigue funcionando, pero sin offline */ }
  }
}

window.addEventListener('error', (e) => {
  if (e.message?.includes('ResizeObserver')) return;
  console.error(e.error || e.message);
});

arrancar();

export { pintar };
