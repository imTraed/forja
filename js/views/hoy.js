/* Pantalla de inicio: qué toca hoy, con imágenes y un solo botón grande. */
import {
  S, rutinaActiva, siguienteDia, enDeload, chequeoPendiente, ultimoChequeo,
} from '../store.js';
import { nombreDia } from '../lib/dias.js';
import { acts, esc, toast, hoyISO, isoDe, gigante, tramos } from '../lib/ui.js';
import { consejosDelDia, informeCalibracionDisponible, generarInformeCalibracion } from '../engine/coach.js';
import { minutosDe } from '../engine/generator.js';
import { cargar as cargarCatalogo, ejercicio, imagenDe, gifDe, nombreDe, SIN_FOTO } from '../data/catalog.js';
import { t, tn, locale } from '../lib/idioma.js';
import { avanceDe } from '../lib/avance.js';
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
    crearRutina: () => ctx.ir('/crear'),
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
    <p class="saludo">
      <span>${t('Hola')}${nombre ? `, ${esc(nombre)}` : ''}</span>
      ${enDeload() ? `<span class="tag warn">${t('Semana suave')}</span>` : ''}
    </p>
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
        ${dias.map((d) => `<div class="${entrenados.has(d.iso) ? 'on' : ''} ${d.iso === hoy ? 'hoy' : ''}"><i>${d.letra}</i></div>`).join('')}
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
    <button class="card accent" data-act="chequeo" style="width:100%;text-align:left">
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
    <button class="card accent" data-act="verInforme" style="width:100%;text-align:left">
      <div class="eyebrow">${t('Dos semanas hechas')}</div>
      <h3>${t('Tu resumen está listo')}</h3>
      <p class="muted small mb0">${t('Ya conozco tu nivel. Desde ahora te iré diciendo cuándo subir de peso.')}</p>
    </button>`;
}

function tarjetaConsejo(c) {
  return `
    <div class="card consejo">
      <div class="eyebrow">${t('Consejo')}</div>
      <h3>${esc(c.titulo)}</h3>
      <p class="small mb0">${esc(c.texto)}</p>
    </div>`;
}

function tarjetaSesion(rutina, dia) {
  if (!rutina || !dia) {
    return `
      <div class="card accent">
        <h3>${t('Aún no tienes rutina')}</h3>
        <p class="muted small">${t('Dime qué quieres mejorar y te la hago.')}</p>
        <button class="btn primary block lg mt" data-act="crearRutina">${t('Hazme una rutina')}</button>
        <button class="btn quiet block mt" data-act="wizard">${t('Ya tengo la mía')}</button>
      </div>`;
  }
  const hecho = S.sesiones.some((s) => s.fecha === hoyISO());
  return `
    <section class="panel heroe">
      <div class="panel-img" data-heroe></div>
      <div class="heroe-num">
        ${gigante(minutosDe(dia))}
        <span class="que-es">${t('minutos')}</span>
      </div>
      <div class="heroe-pie">
        <div class="eyebrow">${hecho ? t('Hoy ya has entrenado. El próximo:') : t('Tu entreno de hoy')}</div>
        <h3>${esc(nombreDia(dia))}</h3>
        <p>${tn(dia.ejercicios.length, '{n} ejercicio', '{n} ejercicios')}</p>
        <button class="btn primary block lg" data-act="entrenar">${t('Empezar')}</button>
      </div>
    </section>`;
}

function listaEjercicios(dia) {
  return `
    <h3 class="seccion">${t('Lo que vas a hacer')}</h3>
    <p class="muted small">${t('Toca uno para ver cómo se hace.')}</p>
    <div class="hacer">
      ${dia.ejercicios.map((e) => `
        <button data-act="verEj" data-id="${e.exId}">
          <span class="hacer-img"></span>
          <b>${esc(nombreDe(e))}</b>
          <small><strong>${tn(e.series, '{n} serie', '{n} series')}</strong>${t('de {a} a {b} rep.', { a: e.repMin, b: e.repMax })}</small>
        </button>`).join('')}
    </div>
    <button class="btn ghost block" data-act="crearRutina" style="margin:18px 0">${t('Cambiar mi rutina')}</button>`;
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
    <section class="panel heroe">
      <div class="panel-img" data-heroe></div>
      <div class="heroe-num">
        ${gigante(hechas)}
        <span class="que-es">${t(esSimple ? 'de {b} ejercicios hechos' : 'de {b} series hechas', { b: total })}</span>
      </div>
      <div class="heroe-pie">
        <div class="eyebrow">${t('Entreno a medias')}</div>
        <h3>${esc(nombreDia(sesion))}</h3>
        <div style="height:14px"></div>
        ${tramos(avanceDe(sesion))}
        <button class="btn primary block lg" data-act="entrenar">${t('Seguir')}</button>
      </div>
    </section>`;
}

/* ---------- Cargas diferidas ---------- */

async function ponerImagenes(ctx, primero, lista = []) {
  if (!primero) return;
  try {
    await cargarCatalogo();
  } catch { return; }
  const ex = ejercicio(primero.exId);
  const heroe = ctx.view.querySelector('[data-heroe]');
  if (heroe && ex?.image) {
    // Primero la foto, que pesa poco; la animación la sustituye cuando llega.
    heroe.innerHTML = `<img class="foto-ej" src="${imagenDe(ex)}" alt="" onerror="this.remove()">`;
    const gif = new Image();
    gif.onload = () => heroe.replaceChildren(gif);
    gif.alt = '';
    gif.src = gifDe(ex);
  }
  ctx.view.querySelectorAll('.hacer button').forEach((b, i) => {
    const e = ejercicio(lista[i]?.exId);
    if (!e) return;
    b.querySelector('.hacer-img').innerHTML = e.image ? `<img class="foto-ej" src="${imagenDe(e)}" alt="" loading="lazy" onerror="this.remove()">` : SIN_FOTO;
    b.querySelector('b').textContent = nombreDe(lista[i]);
  });
}
