/* Arranque y enrutado. Sin framework: cada vista pinta dentro de #view. */
import { S, modoApp, reemplazarEstado } from './store.js';
import { leer as leerRespaldo, pedirPersistencia, copiar } from './lib/respaldo.js';
import { $, $$, toast } from './lib/ui.js';
import { EVENTO_MODO } from './lib/modo.js';
import { prepararAudio } from './engine/timer.js';

import * as onboarding from './views/onboarding.js';
import * as hoy from './views/hoy.js';
import * as rutinas from './views/rutinas.js';
import * as entreno from './views/entreno.js';
import * as yo from './views/yo.js';
import * as comida from './views/comida.js';
import * as ajustes from './views/ajustes.js';
import * as wizard from './views/wizard.js';
import * as chequeo from './views/chequeo.js';
import { t, tn, locale } from './lib/idioma.js';

const VISTAS = { hoy, rutinas, entreno, yo, comida, ajustes, wizard, chequeo };
const view = $('#view');

export function ir(ruta, reemplazar = false) {
  if (reemplazar) location.replace(`#${ruta}`);
  else location.hash = ruta;
}

function partesDeRuta() {
  const h = location.hash.replace(/^#\/?/, '');
  return h ? h.split('/').filter(Boolean) : [];
}

let vistaActual = null;

async function pintar() {
  const partes = partesDeRuta();
  const nombre = partes[0] || 'hoy';

  // Sin perfil no hay app: primero el onboarding.
  if (!S.perfil) {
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

  const vista = VISTAS[nombre] || hoy;
  if (vistaActual && vistaActual !== vista) vistaActual.salir?.();
  vistaActual = vista;

  view.scrollTop = 0;
  window.scrollTo(0, 0);
  try {
    await vista.render({ view, ir, params: partes.slice(1) });
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="card"><h3>${t('Algo ha fallado')}</h3><p class="muted small">${e.message}</p></div>`;
  }
  marcarTab(VISTAS[nombre] ? nombre : 'hoy');
}

/** Pestañas ocultas en Lite: se llega a ellas desde el menú del botón +. */
const OCULTAS_EN_LITE = ['rutinas', 'comida'];

function marcarTab(nombre) {
  const lite = modoApp() === 'lite';
  $('#tabbar').classList.toggle('lite', lite);

  // En Lite, Rutinas y Comida no tienen pestaña propia: mientras estés en
  // ellas se queda marcado el +, que es desde donde se entra.
  const activa = lite && OCULTAS_EN_LITE.includes(nombre) ? 'entreno' : nombre;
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

/** Las pestañas vienen en el HTML en español; se traducen una vez al arrancar. */
function traducirPestanas() {
  $$('#tabbar a span').forEach((el) => { el.textContent = t(el.textContent); });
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
  setTimeout(() => boot.remove(), 400);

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
      reg.update();
    } catch { /* sin service worker la app sigue funcionando, pero sin offline */ }
  }
}

window.addEventListener('error', (e) => {
  if (e.message?.includes('ResizeObserver')) return;
  console.error(e.error || e.message);
});

arrancar();

export { pintar };
