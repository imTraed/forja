/* Pantalla de inicio: qué toca hoy, qué dice el entrenador y los pendientes. */
import {
  S, guardar, guardarRutina, rutinaActiva, siguienteDia, enDeload, historial,
  chequeoPendiente, ultimoChequeo, modoApp,
} from '../store.js';
import { acts, esc, kg, toast, hoyISO, diasEntre } from '../lib/ui.js';
import { consejosDelDia, informeCalibracionDisponible, generarInformeCalibracion } from '../engine/coach.js';
import { sugerencia } from '../engine/progression.js';
import { generarRutina } from '../engine/generator.js';
import { cargar as cargarCatalogo } from '../data/catalog.js';
import { abrirSelectorModo } from '../lib/modo.js';
import { t, tn, locale } from '../lib/idioma.js';
import { ofrecerInstalar, instalar } from '../lib/instalar.js';
import { nombreDe } from '../data/catalog.js';

export async function render(ctx) {
  const rutina = rutinaActiva();
  const dia = siguienteDia(rutina);
  const consejo = consejosDelDia()[0];
  const activa = S.sesionActiva;
  // Lo primero que se ve es lo que hay que hacer. Lo demás, debajo.
  ctx.view.innerHTML = `
    ${cabecera()}
    ${activa ? tarjetaEnCurso(activa) : tarjetaSesion(rutina, dia)}
    ${informeCalibracionDisponible() ? bannerInforme() : ''}
    ${chequeoPendiente() ? bannerChequeo() : ''}
    ${consejo ? tarjetaConsejo(consejo) : ''}
    ${tarjetaInstalar()}
    ${filaModo()}
    <div style="height:24px"></div>`;

  acts(ctx.view, {
    entrenar: () => ctx.ir('/entreno/hoy'),
    wizard: () => ctx.ir('/wizard'),
    crearRutina: async (n) => {
      n.disabled = true;
      try {
        await cargarCatalogo();
        const p = S.perfil;
        const nueva = generarRutina({ dias: p.dias || 3, categorias: p.categorias || [] });
        guardarRutina(nueva);
        S.rutinaActiva = nueva.id;
        guardar();
        render(ctx);
      } catch (e) {
        n.disabled = false;
        toast(e.message, 'bad');
      }
    },
    chequeo: () => ctx.ir('/chequeo'),
    cambiarVersion: () => abrirSelectorModo(),
    instalar: () => instalar(),
    noInstalar: () => { localStorage.setItem('forja.sinInstalar', '1'); render(ctx); },
    verInforme: () => { generarInformeCalibracion(); ctx.ir('/yo'); },
  });

  // El detalle de la sesión necesita el catálogo; se carga después
  // de pintar para que la pantalla aparezca al instante.
  pintarDetalleSesion(ctx, rutina, dia);
}

/* ---------- Bloques ---------- */

function cabecera() {
  const nombre = S.perfil?.nombre?.trim();
  return `
    <div class="row" style="align-items:flex-start;justify-content:space-between;margin-bottom:16px">
      <div>
        <h2 class="page-title">${t('Hola')}${nombre ? `, ${esc(nombre)}` : ''}</h2>
        <p class="muted small mb0 may">${new Date().toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      </div>
      ${enDeload() ? `<span class="tag warn">${t('Semana suave')}</span>` : ''}
    </div>`;
}

/** Desde aquí se cambia entre solo seguir los ejercicios o apuntar los pesos. */
function filaModo() {
  return `
    <button class="list-item" data-act="cambiarVersion" style="margin-top:12px">
      <div class="body">
        <b>${modoApp() === 'lite' ? t('Solo sigo los ejercicios') : t('Apunto mis pesos')}</b>
        <small>${t('Cómo entrenas')}</small>
      </div>
      <span class="tag">${t('Cambiar modo')}</span>
    </button>`;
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
      <div class="eyebrow">${t('Una vez por semana')}</div>
      <h3>${primero ? t('¿Cuánto peso levantas?') : t('¿Vas a más?')}</h3>
      <p class="muted small mb0">
        ${primero
    ? t('Apunta el peso de unos pocos ejercicios y verás si mejoras.')
    : t('Apunta tus pesos de esta semana y te digo si has mejorado.')}
      </p>
    </button>`;
}

function bannerInforme() {
  return `
    <button class="card accent glow" data-act="verInforme" style="width:100%;text-align:left">
      <div class="eyebrow">${t('Dos semanas hechas')}</div>
      <h3>${t('Tu resumen está listo')}</h3>
      <p class="muted small mb0">${t('Ya conozco tu nivel. Desde ahora te iré diciendo cuándo subir de peso.')}</p>
    </button>`;
}

function tarjetaConsejo(c) {
  return `
    <div class="card consejo info">
      <div class="eyebrow">${t('Consejo')}</div>
      <h3>${esc(c.titulo)}</h3>
      <p class="small mb0">${esc(c.texto)}</p>
    </div>`;
}

function tarjetaSesion(rutina, dia) {
  if (!rutina || !dia) {
    return `
      <div class="card accent glow">
        <h3>${t('Aún no tienes rutina')}</h3>
        <p class="muted small">${t('Te hago una en un momento.')}</p>
        <button class="btn primary block lg mt" data-act="crearRutina">${t('Hazme una rutina')}</button>
        <button class="btn quiet block mt" data-act="wizard">${t('Ya tengo la mía')}</button>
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
        ${desde === 0 ? t('ya lo has hecho hoy') : desde != null ? tn(desde, 'última vez hace {n} día', 'última vez hace {n} días') : t('primera vez')}
      </p>
      <div id="detalle-sesion" class="stack" style="gap:7px;margin-bottom:14px">
        ${dia.ejercicios.slice(0, 4).map((e) => `
          <div class="row small" style="justify-content:space-between">
            <span class="truncate">${esc(nombreDe(e))}</span>
            <span class="faint" style="flex:none">${tn(e.series, '{n} serie', '{n} series')}</span>
          </div>`).join('')}
        ${dia.ejercicios.length > 4 ? `<span class="faint tiny">${t('y {n} más…', { n: dia.ejercicios.length - 4 })}</span>` : ''}
      </div>
      <button class="btn primary block lg" data-act="entrenar">${t('Empezar')}</button>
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
      <div class="eyebrow">${t('Entreno a medias')}</div>
      <h3>${esc(t(sesion.nombre))}</h3>
      <p class="muted small">${t(esSimple ? '{a} de {b} ejercicios hechos' : '{a} de {b} series hechas', { a: hechas, b: total })}</p>
      <div class="bar" style="margin-bottom:14px"><i style="width:${total ? (hechas / total) * 100 : 0}%"></i></div>
      <button class="btn primary block lg" data-act="entrenar">${t('Seguir')}</button>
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
        <span class="truncate">${esc(nombreDe(e))}</span>
        <span style="flex:none;color:${s.peso ? 'var(--accent)' : 'var(--faint)'}">
          ${s.peso ? kg(s.peso) : tn(e.series, '{n} serie', '{n} series')}
        </span>
      </div>`;
  }).join('');
}
