/* Pantalla de inicio: qué toca hoy, qué dice el entrenador y los pendientes. */
import {
  S, rutinaActiva, siguienteDia, semanaPrograma, enCalibracion, enDeload,
  historial, SEMANAS_CALIBRACION,
  chequeoPendiente, ultimoChequeo, modoApp,
} from '../store.js';
import { acts, esc, num, hoyISO, diasEntre } from '../lib/ui.js';
import { consejosDelDia, informeCalibracionDisponible, generarInformeCalibracion } from '../engine/coach.js';
import { sugerencia } from '../engine/progression.js';
import { cargar as cargarCatalogo } from '../data/catalog.js';
import { abrirSelectorModo } from '../lib/modo.js';
import { t, tn, locale } from '../lib/idioma.js';
import { ofrecerInstalar, instalar } from '../lib/instalar.js';
import { nombreDe } from '../data/catalog.js';

let timerConsejo = null;

export async function render(ctx) {
  const rutina = rutinaActiva();
  const dia = siguienteDia(rutina);
  const sem = semanaPrograma();
  const consejos = consejosDelDia();
  const activa = S.sesionActiva;
  ctx.view.innerHTML = `
    <style>
      #carrusel-scroll::-webkit-scrollbar { display: none; }
    </style>
    ${cabecera(sem)}
    ${informeCalibracionDisponible() ? bannerInforme() : ''}
    ${chequeoPendiente() ? bannerChequeo() : ''}
    <div id="carrusel-consejos" style="margin-bottom: 16px;">
      <div id="carrusel-scroll" style="display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; -ms-overflow-style: none; gap: 16px; padding-bottom: 4px;">
        ${consejos.map((c) => `
          <div style="flex: 0 0 100%; scroll-snap-align: start; scroll-snap-stop: always;">
            ${tarjetaConsejo(c)}
          </div>
        `).join('')}
      </div>
      ${consejos.length > 1 ? `
        <div id="carrusel-dots" class="puntos">
          ${consejos.map((c, i) => `<div class="dot ${i === 0 ? 'on' : ''}"></div>`).join('')}
        </div>
      ` : ''}
    </div>
    ${activa ? tarjetaEnCurso(activa) : tarjetaSesion(rutina, dia)}
    ${tarjetaVersion()}
    ${tarjetaInstalar()}
    <div style="height:24px"></div>`;

  acts(ctx.view, {
    entrenar: () => ctx.ir('/entreno/hoy'),
    rutinas: () => ctx.ir('/rutinas'),
    wizard: () => ctx.ir('/wizard'),
    chequeo: () => ctx.ir('/chequeo'),
    cambiarVersion: () => abrirSelectorModo(),
    instalar: () => instalar(),
    noInstalar: () => { localStorage.setItem('forja.sinInstalar', '1'); render(ctx); },
    verInforme: () => { generarInformeCalibracion(); ctx.ir('/yo'); },
  });

  // El detalle de la sesión necesita el catálogo; se carga después
  // de pintar para que la pantalla aparezca al instante.
  pintarDetalleSesion(ctx, rutina, dia);

  if (timerConsejo) clearInterval(timerConsejo);
  if (consejos.length > 1) {
    // Al esperar que se pinte la vista, enganchamos los listeners
    setTimeout(() => {
      const scrollEl = ctx.view.querySelector('#carrusel-scroll');
      const dots = ctx.view.querySelectorAll('#carrusel-dots .dot');
      if (!scrollEl) return;
      
      let idxActual = 0;
      scrollEl.addEventListener('scroll', () => {
        const newIdx = Math.round(scrollEl.scrollLeft / scrollEl.clientWidth);
        if (newIdx !== idxActual) {
          idxActual = newIdx;
          dots.forEach((d, i) => d.classList.toggle('on', i === idxActual));
        }
      });

      timerConsejo = setInterval(() => {
        idxActual = (idxActual + 1) % consejos.length;
        scrollEl.scrollTo({ left: scrollEl.clientWidth * idxActual, behavior: 'smooth' });
      }, 15000);
    }, 0);
  }
}

/* ---------- Bloques ---------- */

function cabecera(sem) {
  const nombre = S.perfil?.nombre?.trim();
  const etiqueta = enDeload() ? `<span class="tag warn">${t('Descarga')}</span>`
    : enCalibracion() ? `<span class="tag accent">${t('Calibración {a}/{b}', { a: Math.max(1, sem), b: SEMANAS_CALIBRACION })}</span>`
      : `<span class="tag">${t('Semana {n}', { n: sem })}</span>`;
  return `
    <div class="row" style="align-items:flex-start;justify-content:space-between">
      <div>
        <h2 class="page-title">${t('Hola')}${nombre ? `, ${esc(nombre)}` : ''}</h2>
        <p class="page-sub mb0 mono" style="text-transform:uppercase;letter-spacing:.06em;font-size:.74rem;margin-top:4px">${new Date().toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      </div>
      ${etiqueta}
    </div>
    <div style="height:16px"></div>`;
}

/**
 * El único sitio desde donde se cambia de versión. Va aquí y no en Ajustes
 * porque es una decisión de cómo usar la app, no una preferencia escondida.
 */
function tarjetaVersion() {
  const lite = modoApp() === 'lite';
  return `
    <div class="card">
      <div class="card-head">
        <h3>${t('Versión {v}', { v: lite ? 'Lite' : 'Pro' })}</h3>
        <span class="tag accent">${lite ? 'LITE' : 'PRO'}</span>
      </div>
      <p class="muted small">
        ${lite
    ? t('Te guío ejercicio a ejercicio y una vez por semana te pregunto cuatro pesos. Si quieres anotar cada serie, cámbiate a Pro.')
    : t('Anotas cada serie con su peso y su esfuerzo. Si te resulta pesado, en Lite solo tienes que seguir los ejercicios.')}
      </p>
      <button class="btn ghost block" data-act="cambiarVersion">${t('Cambiar a {v}', { v: lite ? 'Pro' : 'Lite' })}</button>
    </div>`;
}

/** Instalada, la app abre a pantalla completa, va sin conexión y no pierde datos. */
function tarjetaInstalar() {
  if (!ofrecerInstalar() || localStorage.getItem('forja.sinInstalar')) return '';
  return `
    <div class="card">
      <div class="card-head"><h3>${t('Instalar FORJA')}</h3></div>
      <p class="muted small">${t('instalar.porque')}</p>
      <div class="row">
        <button class="btn primary grow" data-act="instalar">${t('Instalar')}</button>
        <button class="btn quiet" data-act="noInstalar">${t('Ahora no')}</button>
      </div>
    </div>`;
}

function bannerChequeo() {
  const primero = !ultimoChequeo();
  return `
    <button class="card accent glow" data-act="chequeo" style="width:100%;text-align:left">
      <div class="eyebrow">${t('Toca chequeo')}</div>
      <h3>${primero ? t('Dime con cuánto peso vas') : t('Chequeo semanal')}</h3>
      <p class="muted small mb0">
        ${primero
    ? t('Cuatro números y ya puedo medir si progresas, sin que tengas que anotar serie a serie.')
    : t('Ha pasado una semana. Cuatro números y te digo en qué has subido.')}
      </p>
    </button>`;
}

function bannerInforme() {
  return `
    <button class="card accent glow" data-act="verInforme" style="width:100%;text-align:left">
      <div class="eyebrow">${t('Ya tengo tus números')}</div>
      <h3>${t('Informe de calibración listo')}</h3>
      <p class="muted small mb0">${t('Terminaron las dos semanas de medición. Toca para ver de qué eres capaz y cómo voy a subirte a partir de ahora.')}</p>
    </button>`;
}

function tarjetaConsejo(c) {
  const isInfo = c.tono === 'info';
  return `
    <div class="card consejo ${isInfo ? 'info' : 'accent'}">
      <div class="eyebrow">${t('El entrenador dice')} <span class="tag">${isInfo ? t('Info') : t('Consejo')}</span></div>
      <h3>${esc(c.titulo)}</h3>
      <p class="small mb0">${esc(c.texto)}</p>
    </div>`;
}

function tarjetaSesion(rutina, dia) {
  if (!rutina || !dia) {
    const esNovato = S.perfil?.experiencia === 'novato';
    return `
      <div class="card accent glow">
        <div class="eyebrow">${t('Primer paso')}</div>
        <h3>${esNovato ? t('Tu rutina lista') : t('Configurar rutina')}</h3>
        <p class="muted small">${esNovato
    ? t('Como nos dijiste que eres nuevo, he preparado una rutina desde cero para ti.')
    : t('Vamos a configurar la rutina que ya haces o, si eres nuevo, crear una para ti.')}</p>
        <button class="btn primary block lg mt" data-act="wizard">${esNovato ? t('Empezar a entrenar') : t('Configurar entreno')}</button>
      </div>`;
  }
  const ultima = S.sesiones.filter((s) => s.diaId === dia.id).at(-1);
  const desde = ultima ? diasEntre(ultima.fecha, hoyISO()) : null;
  return `
    <div class="card accent glow">
      <div class="row" style="align-items:flex-start;justify-content:space-between">
        <div class="eyebrow mb0">${t('Hoy toca')}</div>
        <span class="tag">${tn(dia.ejercicios.length, '{n} ejercicio', '{n} ejercicios')}</span>
      </div>
      <h3 style="font-size:2.3rem;margin-top:6px">${esc(t(dia.nombre))}</h3>
      <p class="muted tiny" style="margin:6px 0 12px">
        ${esc(t(rutina.nombre))} · ${desde != null ? tn(desde, 'última vez hace {n} día', 'última vez hace {n} días') : t('primera vez')}
      </p>
      <div id="detalle-sesion" class="stack" style="gap:7px;margin-bottom:14px">
        ${dia.ejercicios.slice(0, 4).map((e) => `
          <div class="row small" style="justify-content:space-between">
            <span class="truncate" style="text-transform:capitalize">${esc(nombreDe(e))}</span>
            <span class="faint mono">${e.series}×${e.repMin}-${e.repMax}</span>
          </div>`).join('')}
        ${dia.ejercicios.length > 4 ? `<span class="faint tiny">${t('y {n} más…', { n: dia.ejercicios.length - 4 })}</span>` : ''}
      </div>
      <button class="btn primary block lg" data-act="entrenar">${t('Empezar entreno')}</button>
    </div>`;
}

function tarjetaEnCurso(sesion) {
  // En modo simple las series no se anotan hasta el final, así que contarlas
  // daría siempre 0: ahí el avance se mide en ejercicios.
  const esSimple = sesion.modo === 'simple';
  const hechas = esSimple
    ? sesion.idx
    : sesion.ejercicios.reduce((acc, e) => acc + e.sets.filter((s) => s.reps > 0).length, 0);
  const total = esSimple
    ? sesion.ejercicios.length
    : sesion.ejercicios.reduce((acc, e) => acc + e.series, 0);
  return `
    <div class="card accent glow">
      <div class="eyebrow">${t('Sesión en curso')}</div>
      <h3>${esc(t(sesion.nombre))}</h3>
      <p class="muted small">${t(esSimple ? '{a} de {b} ejercicios hechos.' : '{a} de {b} series hechas.', { a: hechas, b: total })}</p>
      <div class="bar" style="margin-bottom:14px"><i style="width:${total ? (hechas / total) * 100 : 0}%"></i></div>
      <button class="btn primary block lg" data-act="entrenar">${t('Continuar entreno')}</button>
    </div>`;
}

/* ---------- Cargas diferidas ---------- */

/** Sustituye la lista de la sesión por la de verdad, con el peso ya sugerido. */
async function pintarDetalleSesion(ctx, rutina, dia) {
  const cont = ctx.view.querySelector('#detalle-sesion');
  if (!cont || !dia) return;
  try {
    await cargarCatalogo();
  } catch { return; }
  cont.innerHTML = dia.ejercicios.map((e) => {
    const s = sugerencia(e, historial(e.exId));
    return `
      <div class="row small" style="justify-content:space-between;gap:10px">
        <span class="truncate" style="text-transform:capitalize">${esc(nombreDe(e))}</span>
        <span class="mono" style="flex:none;color:${s.peso ? 'var(--accent)' : 'var(--faint)'}">
          ${s.peso ? `${num(s.peso)}×${s.reps}` : `${e.repMin}-${e.repMax}`}
        </span>
      </div>`;
  }).join('');
}
