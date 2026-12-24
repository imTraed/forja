/**
 * Runtime de la sesión: el peso ya viene puesto, tú confirmas lo que has hecho
 * y el descanso arranca solo.
 */
import {
  S, guardar, uid, rutinaActiva, siguienteDia, historial, e1rm, enCalibracion,
  registrarPeso, pesoActual, MAX_SERIES, esLite, chequeoPendiente, rutinaConPesos,
} from '../store.js';
import {
  acts, esc, toast, sheet, confirmar, gigante, tramos, num, kg, mmss, duracion, hoyISO, diasEntre, $,
} from '../lib/ui.js';
import { sugerencia, avisoEstancamiento, incrementoDe, marcas } from '../engine/progression.js';
import { cargar as cargarCatalogo, ejercicio, gifDe, imagenDe, miniatura, SIN_FOTO, alternativas, buscar } from '../data/catalog.js';
import { nombreDe, mayus } from '../data/catalog.js';
import { avanceDe } from '../lib/avance.js';
import { tTarget, tEquipo, equiposDisponibles } from '../data/i18n.js';
import { cambiarEjercicio } from '../engine/generator.js';
import { verEjercicio } from '../lib/ejercicio.js';
import { aPeso, dePeso, unidad } from '../lib/unidades.js';
import { hojaEjercicio } from '../lib/propio.js';
import { compartirSesion } from '../lib/compartir.js';
import { nombreDia, pistaDia } from '../lib/dias.js';
import { abrirDiscos } from '../lib/discos.js';
import * as timer from '../engine/timer.js';
import { t, tn, locale } from '../lib/idioma.js';

let ctx = null;
let desuscribir = null;

export function salir() {
  desuscribir?.();
  desuscribir = null;
  timer.mantenerPantalla(false);
  document.title = 'FORJA';
}

export async function render(c) {
  ctx = c;
  await cargarCatalogo();

  if (!S.sesionActiva) {
    // /entreno/hoy entra directo al día que toca; /entreno abre el menú.
    if (c.params?.[0] === 'hoy') {
      const rutina = rutinaActiva();
      const sugerido = siguienteDia(rutina);
      if (rutina && sugerido) return empezarSesion(rutina, sugerido);
    }
    return pintarInicio();
  }

  timer.retomar();
  pintarSesion();
  timer.mantenerPantalla(true);
  desuscribir?.();
  desuscribir = timer.alTic(actualizarTemporizador);
}

/* ==========================================================================
   Antes de empezar: elegir el día
   ========================================================================== */

/**
 * El apartado «+»: el menú de qué hacer hoy. Lo que toca según la rutina,
 * entrenar otro día distinto, o cualquier otra cosa que quieras apuntar.
 */
function pintarInicio() {
  const rutina = rutinaActiva();
  if (!rutina?.dias?.length) {
    ctx.view.innerHTML = `
      <div class="empty">
        <h3>${t('Aún no tienes rutina')}</h3>
        <p class="small">${t('Te hago una en un momento.')}</p>
        <button class="btn primary mt" data-act="rutinas">${t('Ir a rutinas')}</button>
      </div>`;
    return acts(ctx.view, { rutinas: () => ctx.ir('/rutinas') });
  }

  // Aquí nunca hay sesión a medias: si la hubiera, render() ya habría entrado
  // directo al entreno sin pasar por este menú.
  const sugerido = siguienteDia(rutina);
  const otros = rutina.dias.filter((d) => d.id !== sugerido?.id);
  const ultimaDelDia = S.sesiones.filter((s) => s.diaId === sugerido?.id).at(-1);
  const desde = ultimaDelDia ? diasEntre(ultimaDelDia.fecha, hoyISO()) : null;

  ctx.view.innerHTML = `
    <h2 class="page-title">${t('Entrenar')}</h2>
    <div style="height:14px"></div>

    <div class="card accent">
      <div class="eyebrow">${t('Te toca')}</div>
      <h3 style="font-size:1.4rem">${esc(nombreDia(sugerido))}</h3>
      <p class="muted tiny" style="margin:6px 0 14px">
        ${tn(sugerido.ejercicios.length, '{n} ejercicio', '{n} ejercicios')} · ${desde === 0 ? t('ya lo has hecho hoy') : desde != null ? tn(desde, 'última vez hace {n} día', 'última vez hace {n} días') : t('primera vez')}
      </p>
      <button class="btn primary block lg" data-act="empezar" data-id="${sugerido.id}">${t('Empezar')}</button>
    </div>

    ${otros.length ? `
      <div class="card">
        <div class="card-head"><h3>${t('Prefiero otro día de mi rutina')}</h3></div>
        <div class="stack" style="gap:8px">
          ${otros.map((d) => {
    const ult = S.sesiones.filter((s) => s.diaId === d.id).at(-1);
    return `
            <button class="list-item" data-act="empezar" data-id="${d.id}" style="margin:0">
              <div class="body">
                <b>${esc(nombreDia(d))}</b>
                ${pistaDia(d, rutina.dias) ? `<small style="display:block">${esc(pistaDia(d, rutina.dias))}</small>` : ''}
                <small>${tn(d.ejercicios.length, '{n} ejercicio', '{n} ejercicios')} · ${ult?.fecha === hoyISO() ? t('ya lo has hecho hoy') : ult ? tn(diasEntre(ult.fecha, hoyISO()), 'hace {n} día', 'hace {n} días') : t('nunca')}</small>
              </div>
            </button>`;
  }).join('')}
        </div>
      </div>` : ''}

    <div class="card">
      <div class="card-head"><h3>${t('Más')}</h3></div>
      <div class="stack" style="gap:8px">
        ${esLite() && rutinaConPesos() ? `
          <button class="list-item" data-act="chequeo" style="margin:0;">
            <div class="body"><b>${t('¿Vas a más?')}</b><small>${t('Apunta tus pesos y mira si mejoras')}</small></div>
            ${chequeoPendiente() ? `<span class="tag accent">${t('Toca')}</span>` : ''}
          </button>` : ''}
        <button class="list-item" data-act="peso" style="margin:0">
          <div class="body"><b>${t('Apuntar mi peso corporal')}</b><small>${pesoActual() ? t('Ahora mismo: {kg}', { kg: kg(pesoActual()) }) : t('Aún no te has pesado')}</small></div>
        </button>
        <button class="list-item" data-act="rutinas" style="margin:0">
          <div class="body"><b>${t('Mis rutinas')}</b><small>${t('Ver y cambiar los ejercicios')}</small></div>
        </button>
      </div>
    </div>`;

  acts(ctx.view, {
    rutinas: () => ctx.ir('/rutinas'),
    peso: () => hojaPeso(),
    chequeo: () => ctx.ir('/chequeo'),
    empezar: (n) => empezarSesion(rutina, rutina.dias.find((d) => d.id === n.dataset.id)),
  });
}

/** Apunte rápido del peso corporal desde el menú. */
function hojaPeso() {
  const actual = pesoActual();
  const h = sheet({
    title: t('Tu peso'),
    body: `
      <p class="muted small">${t('Mejor por la mañana, antes de desayunar.')}</p>
      <div class="row mt">
        <input class="input num grow" id="peso-rapido" type="number" inputmode="decimal" step="0.1"
               value="${aPeso(actual) ?? ''}" placeholder="${aPeso(actual ?? 75)}" style="min-height:56px;font-size:1.3rem;text-align:center">
        <button class="btn primary" id="peso-ok">${t('Guardar')}</button>
      </div>`,
  });
  h.el.querySelector('#peso-ok').onclick = () => {
    const v = dePeso(h.el.querySelector('#peso-rapido').value);
    if (!v || v < 25 || v > 300) return toast(t('Ese peso no cuadra'), 'bad');
    registrarPeso(v);
    h.close();
    toast(t('Peso guardado'), 'ok');
    pintarInicio();
  };
}

/**
 * El modo ya no se pregunta en cada sesión: es el de la app. Se cambia desde
 * el botón de la barra superior o desde Ajustes.
 */
function empezarSesion(rutina, dia) {
  if (!dia) return;
  S.sesionActiva = {
    id: uid(),
    fecha: hoyISO(),
    inicio: Date.now(),
    rutinaId: rutina.id,
    diaId: dia.id,
    nombre: dia.nombre,
    modo: esLite() ? 'simple' : 'detallado',
    idx: 0,
    ejercicios: dia.ejercicios.map((e) => ({
      ...e,
      sug: sugerencia(e, historial(e.exId)),
      sets: [],
      nota: '',
    })),
  };
  if (!S.coach.inicio) S.coach.inicio = hoyISO();
  guardar();
  timer.prepararAudio();
  render(ctx);
  dispatchEvent(new Event('forja:pantalla'));
}

/* ==========================================================================
   Modo Simple (Perezoso)
   ========================================================================== */

/** Al repintar, la misma animación sigue donde iba en vez de cargarse otra vez. */
function conservarAnimacion(antes) {
  const ahora = ctx.view.querySelector('.ficha-media img');
  if (antes?.complete && ahora && antes.src === ahora.src) ahora.replaceWith(antes);
}

function pintarSesionSimple() {
  const s = S.sesionActiva;
  const ej = s.ejercicios[s.idx];
  const ex = ejercicio(ej.exId);
  const hechasSimple = ej.hechas || 0;
  const completo = hechasSimple >= ej.series;

  const animacion = ctx.view.querySelector('.ficha-media img');
  ctx.view.innerHTML = `
    ${cabeceraEntreno(s, 'terminarSimple')}
    ${fichaEjercicio(ej, ex, Math.min(hechasSimple + 1, ej.series))}

    <div class="card contador">
      <p class="objetivo">${t('Haz de {a} a {b} repeticiones', { a: ej.repMin, b: ej.repMax })}</p>
      <div class="casillas" style="--n:${ej.series}">
        ${Array.from({ length: ej.series }, (_, i) => `
          <button class="casilla ${i < hechasSimple ? 'on' : ''} ${i === hechasSimple ? 'sig' : ''}" data-act="marcarCasilla" data-i="${i}"
                  aria-label="${t('Serie {n}', { n: i + 1 })}">${i + 1}</button>`).join('')}
      </div>
      ${completo
    ? `<p class="center" style="margin:14px 0 0;font-weight:700;color:var(--ok)">${t('¡Hecho! Pasa al siguiente.')}</p>`
    : `<button class="btn primary block lg mt" data-act="serieSimple">${t('Serie {n} hecha', { n: hechasSimple + 1 })}</button>
        <p class="small muted center" style="margin:10px 0 0">
          ${hechasSimple + 1 < ej.series ? t('Al tocar empieza un descanso de {t}.', { t: mmss(ej.descanso) }) + ' ' : ''}${t('¿Te equivocaste? Toca un número.')}
        </p>`}
    </div>

    ${botonesEjercicio(ej)}

    <div class="row mt">
      <button class="btn quiet grow" data-act="anterior" ${s.idx === 0 ? 'disabled' : ''}>${t('Anterior')}</button>
      <button class="btn ${completo || s.idx === s.ejercicios.length - 1 ? 'primary' : 'ghost'} grow" data-act="siguienteSimple">
        ${s.idx === s.ejercicios.length - 1 ? t('Terminar') : t('Siguiente ejercicio')}
      </button>
    </div>

    <div id="timer-slot"></div>`;

  conservarAnimacion(animacion);
  acts(ctx.view, MANEJADORES);
  actualizarTemporizador(timer.restante());
  
  timer.mantenerPantalla(true);
  desuscribir?.();
  desuscribir = timer.alTic(actualizarTemporizador);
}

/**
 * Cierra la sesión de modo lite. No se pregunta por pesos: de eso se encarga
 * el chequeo semanal. Se apuntan las series de los ejercicios a los que
 * llegaste, sin peso, para que cuenten como volumen de la semana.
 */
function cerrarSesionSimple() {
  const s = S.sesionActiva;
  const hechos = s.ejercicios.slice(0, s.idx + 1);

  for (const ej of hechos) {
    if (ej.sets.length) continue;
    // Si fuiste marcando las series, cuentan las que marcaste; si no, todas.
    const n = ej.hechas > 0 ? ej.hechas : ej.series;
    for (let i = 0; i < n; i++) {
      ej.sets.push({
        peso: esCorporal(ej) ? 0 : null,
        reps: ej.repMax || 10,
        rir: null,
        estimado: true,
        ts: Date.now(),
      });
    }
  }
  guardar();
  terminarSesion();
}

/** Ejercicios sin carga externa: ahí el 0 kg es el dato correcto. */
const esCorporal = (ej) => incrementoDe(ej.equipment) === 0;


/* ==========================================================================
   Sesión en curso (Modo Detallado)
   ========================================================================== */

function pintarSesion() {
  const s = S.sesionActiva;
  if (!s) return;
  if (s.modo === 'simple') return pintarSesionSimple();

  pintarSesionDetallada();
}

function pintarSesionDetallada() {
  const s = S.sesionActiva;
  const ej = s.ejercicios[s.idx];
  const ex = ejercicio(ej.exId);
  const hist = historial(ej.exId);
  const aviso = avisoEstancamiento(ej, hist, ej.sug.estado);
  const filas = filasDeSeries(ej);

  const animacion = ctx.view.querySelector('.ficha-media img');
  ctx.view.innerHTML = `
    ${cabeceraEntreno(s, 'terminar')}
    ${fichaEjercicio(ej, ex, Math.min(ej.sets.length + 1, ej.series))}

    ${filas.activa}
    ${botonesEjercicio(ej)}

    <div class="card">
      <div class="eyebrow">${t('Consejo para hoy')}</div>
      <p class="mb0">${esc(ej.sug.motivoT ? t(...ej.sug.motivoT) : ej.sug.motivo)}</p>
      ${aviso ? `<p style="color:var(--bad);margin:8px 0 0">${esc(aviso.texto)}</p>` : ''}
      ${hist.length ? `<p class="small muted mono" style="margin:8px 0 0">${t('La última vez:')} ${hist.at(-1).sets.map((x) => `${num(aPeso(x.peso))}×${x.reps}`).join(' · ')}</p>` : ''}
    </div>

    ${filas.resto}

    <div class="row mt">
      <button class="btn quiet grow" data-act="anterior" ${s.idx === 0 ? 'disabled' : ''}>${t('Anterior')}</button>
      ${s.idx === s.ejercicios.length - 1
    ? `<button class="btn ${todasHechas(ej) ? 'primary' : 'ghost'} grow" data-act="terminar">${t('Terminar entreno')}</button>`
    : `<button class="btn ${todasHechas(ej) ? 'primary' : 'ghost'} grow" data-act="siguiente">${t('Siguiente')}</button>`}
    </div>
    ${ej.series < MAX_SERIES && ej.sets.length < MAX_SERIES
    ? `<button class="btn quiet block mt" data-act="anadirSerie">${t('Añadir una serie más')}</button>` : ''}

    <div id="timer-slot"></div>`;

  conservarAnimacion(animacion);
  acts(ctx.view, MANEJADORES);
  actualizarTemporizador(timer.restante());
}

const todasHechas = (ej) => ej.sets.filter((x) => x.reps > 0).length >= ej.series;

/** Filas de series: hechas arriba, la siguiente con los campos listos. */
function filasDeSeries(ej) {
  const inc = incrementoDe(ej.equipment);
  const n = Math.min(MAX_SERIES, Math.max(ej.series, ej.sets.length + 1));
  const filas = [];
  let activa = '';

  for (let i = 0; i < n; i++) {
    const hecha = ej.sets[i];
    if (hecha) {
      filas.push(`
        <button class="list-item" data-act="editarSerie" data-i="${i}" style="padding:10px 12px">
          <span class="tag accent" style="flex:none">${t('Serie {n}', { n: i + 1 })}</span>
          <div class="body">
            <b class="mono">${hecha.peso ? `${kg(hecha.peso)} × ${hecha.reps} reps` : `${hecha.reps} reps`}</b>
            <small>${hecha.rir != null ? t('podías {n} más', { n: hecha.rir }) : t('hecha')}</small>
          </div>
          <span class="tiny faint">${t('editar')}</span>
        </button>`);
      continue;
    }
    if (i === ej.sets.length) {
      activa = filaActiva(ej, i, inc);
      continue;
    }
    // Las series aún por hacer heredan el peso de la última que sí registró.
    const previsto = ej.sets.at(-1)?.peso ?? ej.sug.peso;
    filas.push(`
      <div class="list-item" style="padding:10px 12px;opacity:.55">
        <span class="tag" style="flex:none">${t('Serie {n}', { n: i + 1 })}</span>
        <div class="body"><b class="mono">${previsto ? `${kg(previsto)} × ${ej.sug.reps} reps` : previsto === 0 ? `${ej.sug.reps} reps` : `— × ${ej.sug.reps} reps`}</b></div>
      </div>`);
  }
  const tope = ej.sets.length >= MAX_SERIES
    ? `<p class="tiny faint center" style="margin:4px 0 0">${t('Ya son {n} series, el máximo. Pasa al siguiente.', { n: MAX_SERIES })}</p>`
    : '';
  return { activa, resto: `<div class="stack" style="gap:8px">${filas.join('')}</div>${tope}` };
}

function filaActiva(ej, i, inc) {
  const previa = ej.sets[i - 1];
  const corporal = esCorporal(ej);
  const peso = previa?.peso ?? ej.sug.peso ?? (corporal ? 0 : '');
  const reps = previa?.reps ?? ej.sug.reps ?? ej.repMin;
  const rir = 2;
  // El botón suma en tus unidades: 2,5 kg o 5 lb.
  const paso = Math.round(aPeso(inc) * 100) / 100 || (corporal ? 2.5 : 1);
  return `
    <div class="dos">
      <div class="dato">
        <label for="in-peso">${corporal ? t('Peso añadido ({u})', { u: unidad() }) : t('Peso ({u})', { u: unidad() })}</label>
        <input class="input num" id="in-peso" type="number" inputmode="decimal" step="any"
               value="${aPeso(peso)}" placeholder="—">
        <div class="row">
          <button class="icon-btn" data-act="pesoMenos" data-inc="${paso}">−<small>${num(paso)}</small></button>
          <button class="icon-btn" data-act="pesoMas" data-inc="${paso}">+<small>${num(paso)}</small></button>
        </div>
      </div>
      <div class="dato">
        <label for="in-reps">${t('Repeticiones')}</label>
        <input class="input num" id="in-reps" type="number" inputmode="numeric" value="${reps}">
        <div class="row">
          <button class="icon-btn" data-act="repsMenos">−<small>1</small></button>
          <button class="icon-btn" data-act="repsMas">+<small>1</small></button>
        </div>
      </div>
    </div>
    <div class="card serie-activa">
      <label class="tiny">${t('¿Cuántas más habrías podido hacer?')}</label>
      <div class="seg" id="rir-chips">
        ${[0, 1, 2, 3, 4].map((v) => `
          <button class="chip-rir ${v === rir ? 'on' : ''}" data-act="rir" data-v="${v}">${v === 4 ? '4+' : v}</button>`).join('')}
      </div>
      <button class="btn primary block lg mt" data-act="guardarSerie">
        ${t('Serie hecha')}
      </button>
    </div>`;
}

/* ---------- Acciones ---------- */

let rirElegido = 2;

const MANEJADORES = {
  pesoMenos: (n) => ajustar('#in-peso', -Number(n.dataset.inc || 1)),
  pesoMas: (n) => ajustar('#in-peso', Number(n.dataset.inc || 1)),
  repsMenos: () => ajustar('#in-reps', -1),
  repsMas: () => ajustar('#in-reps', 1),

  rir: (n) => {
    rirElegido = Number(n.dataset.v);
    n.parentElement.querySelectorAll('[data-act="rir"]').forEach((c) => c.classList.toggle('on', c === n));
  },

  guardarSerie: () => {
    const s = S.sesionActiva;
    const ej = s.ejercicios[s.idx];
    if (ej.sets.length >= MAX_SERIES) {
      return toast(t('Máximo {n} series por ejercicio', { n: MAX_SERIES }), 'bad');
    }
    const peso = dePeso($('#in-peso').value);
    const reps = Number($('#in-reps').value);
    if (!reps || reps < 1) return toast(t('¿Cuántas reps has hecho?'), 'bad');
    if (Number.isNaN(peso)) return toast(t('Falta el peso'), 'bad');
    // Un 0 en un ejercicio con carga no es un dato: sin peso real no puedo
    // calcular nada. Si no te apetece anotarlo, el sitio es el modo simple.
    if (peso <= 0 && !esCorporal(ej)) return toast(t('Pon el peso que has movido'), 'bad');

    // El récord se compara contra el historial cerrado, antes de apuntar la serie.
    const previo = marcas(historial(ej.exId));
    const nuevo = e1rm(peso, reps, rirElegido);

    ej.sets.push({ peso, reps, rir: rirElegido, ts: Date.now() });
    rirElegido = 2;
    guardar();

    if (previo && nuevo > previo.e1rmMax) toast(t('¡Récord en {ej}!', { ej: nombreDe(ej) }), 'ok');

    // El aviso solo salta al cerrar la última serie prevista, no en cada extra.
    if (ej.sets.length === ej.series && s.idx < s.ejercicios.length - 1) {
      toast(t('Ejercicio completado'), 'ok');
    } else if (ej.sets.length < MAX_SERIES) {
      timer.arrancar(ej.descanso);
    }
    pintarSesion();
  },

  editarSerie: (n) => editarSerie(Number(n.dataset.i)),

  anadirSerie: () => {
    const s = S.sesionActiva;
    const ej = s.ejercicios[s.idx];
    if (ej.series >= MAX_SERIES) return toast(t('Máximo {n} series por ejercicio', { n: MAX_SERIES }), 'bad');
    ej.series += 1;
    guardar();
    pintarSesion();
  },

  anterior: () => { S.sesionActiva.idx--; guardar(); pintarSesion(); },
  siguiente: () => { S.sesionActiva.idx++; guardar(); pintarSesion(); },

  comoSeHace: () => verEjercicio(S.sesionActiva.ejercicios[S.sesionActiva.idx].exId),
  cambiar: () => cambiarEjercicioSheet(),
  nota: () => hojaNota(),
  discos: () => {
    const ej = S.sesionActiva.ejercicios[S.sesionActiva.idx];
    const escrito = $('#in-peso')?.value;
    abrirDiscos(ej, escrito ? dePeso(escrito) : ej.sug.peso);
  },

  saltarDescanso: () => { timer.parar(); pintarSesion(); },
  cerrarAviso: () => { const slot = ctx.view.querySelector('#timer-slot'); if (slot) slot.innerHTML = ''; },
  recogerDescanso: () => { recogido = true; ctx.view.querySelector('.descanso')?.classList.add('mini'); },
  masTiempo: () => timer.sumar(30),
  menosTiempo: () => timer.sumar(-15),

  terminar: () => terminarSesion(),

  /** Marca la serie que tocaba y arranca el descanso, salvo tras la última. */
  serieSimple: () => {
    const ej = S.sesionActiva.ejercicios[S.sesionActiva.idx];
    ej.hechas = Math.min(ej.series, (ej.hechas || 0) + 1);
    guardar();
    if (ej.hechas < ej.series) timer.arrancar(ej.descanso);
    else {
      timer.parar();
      navigator.vibrate?.(80);
    }
    pintarSesionSimple();
  },

  /** Tocar una casilla corrige la cuenta: hasta ahí, o una menos si ya era la última. */
  marcarCasilla: (n) => {
    const ej = S.sesionActiva.ejercicios[S.sesionActiva.idx];
    const i = Number(n.dataset.i);
    const hechas = ej.hechas || 0;
    ej.hechas = i < hechas ? i : i + 1;
    guardar();
    pintarSesionSimple();
  },

  siguienteSimple: () => {
    timer.parar();
    if (S.sesionActiva.idx === S.sesionActiva.ejercicios.length - 1) return cerrarSesionSimple();
    S.sesionActiva.idx++;
    guardar();
    pintarSesionSimple();
  },

  terminarSimple: () => cerrarSesionSimple(),
};

function ajustar(sel, delta) {
  const el = $(sel);
  if (!el) return;
  const v = Number(el.value || 0) + delta;
  el.value = Math.max(0, Math.round(v * 100) / 100);
}

function editarSerie(i) {
  const ej = S.sesionActiva.ejercicios[S.sesionActiva.idx];
  const set = ej.sets[i];
  if (!set) return;
  const s = sheet({
    title: t('Serie {n}', { n: i + 1 }),
    body: `
      <div class="row">
        <div class="field grow"><label>${t('Peso ({u})', { u: unidad() })}</label>
          <input class="input num" id="ed-peso" type="number" inputmode="decimal" step="any" value="${aPeso(set.peso)}"></div>
        <div class="field grow"><label>${t('Reps')}</label>
          <input class="input num" id="ed-reps" type="number" inputmode="numeric" value="${set.reps}"></div>
      </div>
      <div class="field">
        <label>${t('¿Cuántas más habrías podido hacer?')}</label>
        <div class="chips" id="ed-rir">
          ${[0, 1, 2, 3, 4].map((v) => `<button class="chip ${v === set.rir ? 'on' : ''}" data-v="${v}">${v === 4 ? '4+' : v}</button>`).join('')}
        </div>
      </div>
      <button class="btn primary block" id="ed-ok">${t('Guardar')}</button>
      <button class="btn danger block mt" id="ed-del">${t('Borrar serie')}</button>`,
  });
  let rir = set.rir;
  s.el.querySelector('#ed-rir').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    rir = Number(b.dataset.v);
    s.el.querySelectorAll('#ed-rir .chip').forEach((c) => c.classList.toggle('on', c === b));
  });
  s.el.querySelector('#ed-ok').onclick = () => {
    const campoPeso = s.el.querySelector('#ed-peso').value;
    // Sin tocarlo se queda el guardado, que es más exacto que el redondeado.
    const peso = Number(campoPeso) === aPeso(set.peso) ? set.peso : dePeso(campoPeso);
    const reps = Number(s.el.querySelector('#ed-reps').value);
    if (!reps || reps < 1) return toast(t('¿Cuántas reps has hecho?'), 'bad');
    if (peso <= 0 && !esCorporal(ej)) return toast(t('Pon el peso que has movido'), 'bad');
    set.peso = peso;
    set.reps = reps;
    set.rir = rir;
    delete set.estimado;   // al editarla a mano deja de ser una aproximación
    guardar();
    s.close();
    pintarSesion();
  };
  s.el.querySelector('#ed-del').onclick = () => {
    ej.sets.splice(i, 1);
    guardar();
    s.close();
    pintarSesion();
  };
}

/** Arriba, un tramo por ejercicio de los que tiene el entreno, y la salida. */
function cabeceraEntreno(s, terminar) {
  return `
    <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:8px">
      <p class="mb0" style="font-weight:700">${esc(nombreDia(s))}<br><span class="muted small">${t('Ejercicio {a} de {b}', { a: s.idx + 1, b: s.ejercicios.length })}</span></p>
      <button class="btn sm quiet" data-act="${terminar}">${t('Terminar')}</button>
    </div>
    <div class="entreno-cab">${tramos(avanceDe(s))}</div>`;
}

/**
 * Ficha del ejercicio en curso: la animación grande, para ver el movimiento
 * sin abrir nada, y encima la serie que toca. Es igual en Lite y en Pro.
 */
function fichaEjercicio(ej, ex, serie) {
  return `
    <div class="ficha">
      <div class="ficha-media" data-act="comoSeHace">
        ${ex?.gif ? `<img src="${gifDe(ex)}" alt="" onerror="this.src='${imagenDe(ex)}';this.onerror=null">` : SIN_FOTO}
        <div class="ficha-serie">${gigante(serie)}<span class="que-es">${t('Serie {a} de {b}', { a: serie, b: ej.series })}</span></div>
      </div>
      <div class="ficha-body">
        <h3 class="ficha-nombre">${esc(nombreDe(ej))}</h3>
        <p class="ficha-meta">${esc(mayus(tTarget(ej.target)))} · ${esc(tEquipo(ej.equipment))}</p>
        ${S.notas[ej.exId] ? `<p class="nota-ej"><small>${t('Tu nota')}</small>${esc(S.notas[ej.exId])}</p>` : ''}
      </div>
    </div>`;
}

function botonesEjercicio(ej) {
  return `
    <div class="ficha-botones">
      <button class="btn sm quiet" data-act="comoSeHace">${t('Cómo se hace')}</button>
      <button class="btn sm quiet" data-act="cambiar">${t('Cambiar')}</button>
      <button class="btn sm quiet" data-act="nota">${t('Mis notas')}</button>
      ${esCorporal(ej) ? '' : `<button class="btn sm quiet" data-act="discos">${t('Calentar')}</button>`}
    </div>`;
}

function cambiarEjercicioSheet() {
  const s = S.sesionActiva;
  const ej = s.ejercicios[s.idx];
  const ex = ejercicio(ej.exId);
  const equipos = equiposDisponibles(S.perfil?.categorias || []);
  const alts = alternativas(ex, equipos, 10);

  const item = (o) => `
    <button class="list-item" data-id="${o.id}">
      ${miniatura(o)}
      <div class="body">
        <b class="truncate">${esc(o.name)}</b>
        <small>${esc(tTarget(o.target))} · ${esc(tEquipo(o.equipment))}</small>
      </div>
    </button>`;

  const hoja = sheet({
    title: t('Cambiar ejercicio'),
    body: `
      <p class="muted small">${t('Todos trabajan lo mismo: {m}.', { m: esc(tTarget(ex.target)) })}</p>
      <input class="input" id="bus" placeholder="${t('O busca otro ejercicio…')}" style="margin-bottom:12px">
      <div id="lista" class="stack" style="gap:8px">${alts.map(item).join('')}</div>
      <button class="btn ghost block mt" id="crear-ej">${t('¿No está? Crear ejercicio')}</button>`,
  });

  hoja.el.querySelector('#bus').addEventListener('input', (e) => {
    const q = e.target.value.trim();
    const res = q.length > 1 ? buscar({ q, equipos, limite: 20 }) : alts;
    hoja.el.querySelector('#lista').innerHTML = res.map(item).join('');
  });

  hoja.el.querySelector('#lista').addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]');
    if (b) elegir(b.dataset.id);
  });
  hoja.el.querySelector('#crear-ej').onclick = () => hojaEjercicio({
    nombre: hoja.el.querySelector('#bus').value.trim(),
    alGuardar: (nuevo) => nuevo && elegir(nuevo.id),
  });

  function elegir(id) {
    const nuevoConfig = cambiarEjercicio(ej, id);
    Object.assign(ej, nuevoConfig, { sug: sugerencia(nuevoConfig, historial(nuevoConfig.exId)), sets: ej.sets });
    guardar();
    hoja.close();
    pintarSesion();
    toast(t('Ejercicio cambiado'));
  }
}

/** Un apunte por ejercicio (altura del asiento, agarre…) que sale siempre que toque. */
function hojaNota() {
  const ej = S.sesionActiva.ejercicios[S.sesionActiva.idx];
  const hoja = sheet({
    title: t('Mis notas'),
    body: `
      <p class="muted small">${t('Escribe lo que quieras sobre este ejercicio. Lo verás aquí la próxima vez que lo hagas.')}</p>
      <textarea class="input" id="nota" rows="3" maxlength="300" placeholder="${t('Escribe aquí')}" style="padding:12px;resize:none">${esc(S.notas[ej.exId] || '')}</textarea>
      <p class="tiny faint" style="margin:12px 0 6px">${t('Ejemplos. Toca uno para usarlo:')}</p>
      <div class="chips">${[t('La próxima vez, más peso'), t('Me costó mucho'), t('Me molestó el hombro')].map((x) => `<button class="chip" data-ejemplo>${x}</button>`).join('')}</div>
      <button class="btn primary block mt" id="nota-ok">${t('Guardar')}</button>`,
  });
  hoja.el.querySelectorAll('[data-ejemplo]').forEach((b) => {
    b.onclick = () => {
      const campo = hoja.el.querySelector('#nota');
      campo.value = campo.value.trim() ? `${campo.value.trim()}\n${b.textContent}` : b.textContent;
    };
  });
  hoja.el.querySelector('#nota-ok').onclick = () => {
    const texto = hoja.el.querySelector('#nota').value.trim();
    if (texto) S.notas[ej.exId] = texto; else delete S.notas[ej.exId];
    // Lo que hubiera escrito en la serie sin guardar no se puede perder.
    const peso = $('#in-peso')?.value;
    const reps = $('#in-reps')?.value;
    guardar();
    hoja.close();
    pintarSesion();
    if ($('#in-peso')) { $('#in-peso').value = peso; $('#in-reps').value = reps; }
  };
}

/* ---------- Temporizador ---------- */

/** Qué viene después del descanso, para decírtelo mientras descansas. */
function siguienteSerie() {
  const s = S.sesionActiva;
  const ej = s?.ejercicios[s.idx];
  if (!ej) return '';
  const n = (s.modo === 'simple' ? ej.hechas || 0 : ej.sets.length) + 1;
  return n <= ej.series ? t('Serie {a} de {b}', { a: n, b: ej.series }) : t('Siguiente ejercicio');
}

/**
 * El panel se monta una vez y luego solo cambia el número. Si se
 * repintara entero en cada tic (cuatro por segundo), los botones se
 * recrearían bajo el dedo y algunos toques se perderían.
 */
let recogido = false;

function actualizarTemporizador(restante, fin = false) {
  const slot = ctx?.view.querySelector('#timer-slot');
  if (!slot) return;

  if (fin) {
    recogido = false;
    document.title = t('¡A por ella! · FORJA');
    slot.innerHTML = `
      <div class="descanso listo" data-act="cerrarAviso">
        <div>
          <div class="descanso-et">${t('Descanso terminado')}</div>
          <b class="descanso-t">${t('¡Vamos!')}</b>
        </div>
        <span class="descanso-sig">${esc(siguienteSerie())}</span>
      </div>`;
    clearTimeout(actualizarTemporizador.cierre);
    actualizarTemporizador.cierre = setTimeout(() => {
      if (!timer.activo() && slot.querySelector('.listo')) slot.innerHTML = '';
      document.title = 'FORJA';
    }, 6000);
    return;
  }

  if (!timer.activo()) {
    recogido = false;
    if (!slot.querySelector('.listo')) slot.innerHTML = '';
    if (!slot.querySelector('.listo')) document.title = 'FORJA';
    return;
  }

  let panel = slot.querySelector('.descanso:not(.listo)');
  if (!panel) {
    const s = S.sesionActiva;
    const ej = s?.ejercicios[s.idx];
    const ex = ej && ejercicio(ej.exId);
    slot.innerHTML = `
      <div class="descanso">
        ${s ? tramos(avanceDe(s)) : ''}
        <div class="descanso-img">${ex?.gif ? `<img src="${gifDe(ex)}" alt="" onerror="this.remove()">` : ''}</div>
        <div>
          <div class="descanso-et">${t('Descansa')}</div>
          <b class="descanso-t" data-t role="timer"></b>
        </div>
        <p class="descanso-luego">${t('Luego:')} ${esc(siguienteSerie())}<small>${ej ? esc(nombreDe(ej)) : ''}</small></p>
        <div class="descanso-botones">
          <button class="btn primary lg" data-act="saltarDescanso">${t('Saltar')}</button>
          <button class="btn" data-act="menosTiempo">−15 s</button>
          <button class="btn" data-act="masTiempo">+30 s</button>
        </div>
        <button class="btn descanso-ver" data-act="recogerDescanso">${t('Ver el ejercicio')}</button>
      </div>`;
    panel = slot.querySelector('.descanso');
    panel.classList.toggle('mini', recogido);
    // Recogido, tocarlo en cualquier sitio que no sea un botón lo abre otra vez.
    panel.onclick = (e) => {
      if (recogido && !e.target.closest('button')) { recogido = false; panel.classList.remove('mini'); }
    };
  }
  const reloj = mmss(Math.ceil(restante));
  const cifras = panel.querySelector('[data-t]');
  if (cifras.dataset.t !== reloj) {
    cifras.dataset.t = reloj;
    cifras.innerHTML = [...reloj].map((c) => `<i${c === ':' ? ' class="sep"' : ''}>${c}</i>`).join('');
  }
  panel.classList.toggle('ultimos', restante <= 5);
  document.title = `${mmss(Math.ceil(restante))} · ${t('descanso')}`;
}

/* ---------- Cierre ---------- */

/**
 * @param {object} o
 * @param {boolean} o.pedirConfirmacion  el modo simple ya confirma en su
 *   pantalla de resumen, así que ahí no hace falta preguntar dos veces.
 */
async function terminarSesion({ pedirConfirmacion = true } = {}) {
  const s = S.sesionActiva;
  const series = s.ejercicios.reduce((acc, e) => acc + e.sets.filter((x) => x.reps > 0).length, 0);
  const nEjercicios = s.ejercicios.filter((e) => e.sets.length).length;

  if (!series) {
    if (!await confirmar(t('Salir sin guardar'), t('No has hecho ninguna serie, así que no se guarda nada.'), t('Salir'))) return;
    S.sesionActiva = null;
    timer.parar();
    guardar();
    return ctx.ir('/hoy');
  }

  if (pedirConfirmacion && !await confirmar(
    t('Terminar entreno'),
    tn(nEjercicios, 'Se guarda {n} ejercicio y se acaba el entreno.', 'Se guardan {n} ejercicios y se acaba el entreno.'),
    t('Terminar'), false)) return;

  const records = [];
  for (const e of s.ejercicios) {
    const previo = marcas(historial(e.exId));
    const mejorHoy = Math.max(0, ...e.sets.map((x) => e1rm(x.peso, x.reps, x.rir)));
    // Sin historial previo no hay récord que batir: la primera vez es la marca base.
    if (previo && mejorHoy > previo.e1rmMax) records.push({ nombre: nombreDe(e), e1rm: mejorHoy });
  }

  const sesion = {
    ...s,
    fin: Date.now(),
    duracion: Date.now() - s.inicio,
    ejercicios: s.ejercicios.filter((e) => e.sets.length),
  };
  delete sesion.idx;
  S.sesiones.push(sesion);
  S.sesionActiva = null;
  timer.parar();
  timer.mantenerPantalla(false);
  guardar();

  // Las series sin peso anotado suman 0 al tonelaje, no NaN.
  const tonelaje = sesion.ejercicios.reduce((acc, e) => acc + e.sets.reduce((u, x) => u + (x.peso || 0) * x.reps, 0), 0);
  const hechos = sesion.ejercicios.length;
  const aproximado = sesion.ejercicios.some((e) => e.sets.some((x) => x.estimado));

  const hoja = sheet({
    title: t('¡Entreno hecho!'),
    body: `
      <div class="stat-grid">
        <div class="stat hi"><b>${hechos}</b><span>${hechos === 1 ? t('ejercicio') : t('ejercicios')}</span></div>
        <div class="stat"><b>${series}</b><span>${t('series')}</span></div>
        <div class="stat"><b>${duracion(sesion.duracion)}</b><span>${t('duración')}</span></div>
      </div>
      ${tonelaje > 0
    ? `<p class="tiny faint center" style="margin-top:10px">${aproximado ? '≈ ' : ''}${Math.round(aPeso(tonelaje)).toLocaleString(locale())} ${t('{u} movidos', { u: unidad() })}${aproximado ? t(', por lo que anotaste a ojo') : ''}</p>`
    : ''}
      ${records.length ? `
        <div class="card accent mt">
          <div class="eyebrow">${t('Récords de hoy')}</div>
          ${records.map((r) => `<p class="small mb0">${esc(r.nombre)} · ${t('tu mejor marca')}</p>`).join('')}
        </div>` : ''}
      <p class="muted small mt">${enCalibracion()
    ? t('Descansa y vuelve cuando toque.')
    : t('La próxima vez ya tendrás puesto el peso que te toca.')}</p>
      <button class="btn ghost block" data-compartir>${t('Compartir como imagen')}</button>`,
  });
  hoja.el.querySelector('[data-compartir]').onclick = () => compartirSesion(sesion);
  ctx.ir('/hoy');
}
