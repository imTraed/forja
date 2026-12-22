/* Pantalla de inicio: qué toca hoy, con imágenes y un solo botón grande. */
import {
  S, guardar, guardarRutina, rutinaActiva, siguienteDia, enDeload, chequeoPendiente, ultimoChequeo,
} from '../store.js';
import { acts, esc, toast, hoyISO, isoDe } from '../lib/ui.js';
import { consejosDelDia, informeCalibracionDisponible, generarInformeCalibracion } from '../engine/coach.js';
import { generarRutina } from '../engine/generator.js';
import { cargar as cargarCatalogo, ejercicio, imagenDe, gifDe, nombreDe } from '../data/catalog.js';
import { t, tn, locale } from '../lib/idioma.js';
import { ofrecerInstalar, instalar } from '../lib/instalar.js';
import { verEjercicio } from '../lib/ejercicio.js';
import { abrirGuia, guiaVista } from '../lib/guia.js';

export async function render(ctx) {
  const rutina = rutinaActiva();
  const dia = siguienteDia(rutina);
  const activa = S.sesionActiva;
  // Solo se avisa cuando hay algo que decir de tu caso; nada de frases hechas.
  const consejo = consejosDelDia().find((c) => !c.general);
  ctx.view.innerHTML = `
    ${cabecera(rutina)}
    ${activa ? tarjetaEnCurso(activa) : tarjetaSesion(rutina, dia)}
    ${informeCalibracionDisponible() ? bannerInforme() : chequeoPendiente() ? bannerChequeo() : consejo ? tarjetaConsejo(consejo) : ''}
    ${!activa && dia ? listaEjercicios(dia) : ''}
    ${S.sesiones.length ? tarjetaInstalar() : ''}`;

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
    verEj: (n) => verEjercicio(n.dataset.id).catch((e) => toast(e.message, 'bad')),
    instalar: () => instalar(),
    noInstalar: () => { localStorage.setItem('forja.sinInstalar', '1'); render(ctx); },
    verInforme: () => { generarInformeCalibracion(); ctx.ir('/yo'); },
  });

  // Las imágenes necesitan el catálogo; se ponen después de pintar para que
  // la pantalla aparezca al instante.
  ponerImagenes(ctx, activa ? activa.ejercicios[activa.idx] : dia?.ejercicios[0], activa ? [] : dia?.ejercicios);
  if (!guiaVista() && !activa) abrirGuia();
}

/* ---------- Bloques ---------- */

function cabecera(rutina) {
  const nombre = S.perfil?.nombre?.trim();
  return `
    <div class="row" style="align-items:center;justify-content:space-between;margin-bottom:14px">
      <h2 class="page-title mb0">${t('Hola')}${nombre ? `, ${esc(nombre)}` : ''}</h2>
      ${enDeload() ? `<span class="tag warn">${t('Semana suave')}</span>` : ''}
    </div>
    ${rutina ? tiraSemana(rutina) : ''}`;
}

/** La semana de lunes a domingo, con los días que has entrenado marcados. */
function tiraSemana(rutina) {
  const hoy = hoyISO();
  const lunes = new Date(`${hoy}T12:00`);
  lunes.setDate(lunes.getDate() - ((lunes.getDay() + 6) % 7));
  const entrenados = new Set(S.sesiones.map((s) => s.fecha));
  const dias = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(lunes);
    d.setDate(lunes.getDate() + i);
    return { iso: isoDe(d), letra: d.toLocaleDateString(locale(), { weekday: 'narrow' }) };
  });
  const hechos = dias.filter((d) => entrenados.has(d.iso)).length;
  return `
    <div class="semana">
      <div class="semana-dias" aria-hidden="true">
        ${dias.map((d) => `<div class="${entrenados.has(d.iso) ? 'on' : ''} ${d.iso === hoy ? 'hoy' : ''}"><small>${d.letra}</small><i>${entrenados.has(d.iso) ? '✓' : ''}</i></div>`).join('')}
      </div>
      <p>${t('Esta semana has entrenado <b>{a} de {b}</b> días', { a: hechos, b: rutina.dias.length })}</p>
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
  const hecho = S.sesiones.some((s) => s.fecha === hoyISO());
  return `
    <div class="card heroe">
      <div class="heroe-img" data-heroe></div>
      <div class="heroe-txt">
        <div class="eyebrow">${hecho ? t('Hoy ya has entrenado. El próximo:') : t('Tu entreno de hoy')}</div>
        <h3>${esc(t(dia.nombre))}</h3>
        <p>${tn(dia.ejercicios.length, '{n} ejercicio', '{n} ejercicios')} · ${t('unos {n} minutos', { n: minutosDe(dia) })}</p>
        <button class="btn ${hecho ? 'ghost' : 'primary'} block lg" data-act="entrenar">${t('Empezar')}</button>
      </div>
    </div>`;
}

/** Cada serie, unos 40 segundos más su descanso. Redondeado a 5 minutos. */
function minutosDe(dia) {
  const seg = dia.ejercicios.reduce((acc, e) => acc + e.series * (40 + (e.descanso || 90)), 0);
  return Math.max(5, Math.round(seg / 300) * 5);
}

function listaEjercicios(dia) {
  return `
    <h3 class="seccion">${t('Lo que vas a hacer')}</h3>
    <p class="muted small">${t('Toca uno para ver cómo se hace.')}</p>
    <div class="rejilla">
      ${dia.ejercicios.map((e) => `
        <button data-act="verEj" data-id="${e.exId}">
          <span class="rejilla-img"></span>
          <b>${esc(nombreDe(e))}</b>
        </button>`).join('')}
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
    <div class="card heroe">
      <div class="heroe-img" data-heroe></div>
      <div class="heroe-txt">
        <div class="eyebrow">${t('Entreno a medias')}</div>
        <h3>${esc(t(sesion.nombre))}</h3>
        <p>${t(esSimple ? '{a} de {b} ejercicios hechos' : '{a} de {b} series hechas', { a: hechas, b: total })}</p>
        <div class="bar" style="margin-bottom:14px"><i style="width:${total ? (hechas / total) * 100 : 0}%"></i></div>
        <button class="btn primary block lg" data-act="entrenar">${t('Seguir')}</button>
      </div>
    </div>`;
}

/* ---------- Cargas diferidas ---------- */

async function ponerImagenes(ctx, primero, lista = []) {
  if (!primero) return;
  try {
    await cargarCatalogo();
  } catch { return; }
  const ex = ejercicio(primero.exId);
  const heroe = ctx.view.querySelector('[data-heroe]');
  if (heroe && ex) {
    // Primero la foto, que pesa poco; la animación la sustituye cuando llega.
    heroe.innerHTML = `<img class="foto-ej" src="${imagenDe(ex)}" alt="" onerror="this.remove()">`;
    const gif = new Image();
    gif.onload = () => heroe.replaceChildren(gif);
    gif.alt = '';
    gif.src = gifDe(ex);
  }
  ctx.view.querySelectorAll('.rejilla button').forEach((b, i) => {
    const e = ejercicio(lista[i]?.exId);
    if (!e) return;
    b.querySelector('.rejilla-img').innerHTML = `<img class="foto-ej" src="${imagenDe(e)}" alt="" loading="lazy" onerror="this.remove()">`;
    b.querySelector('b').textContent = nombreDe(lista[i]);
  });
}
