/**
 * Runtime de la sesión: el peso ya viene puesto, tú confirmas lo que has hecho
 * y el descanso arranca solo.
 */
import {
  S, guardar, uid, rutinaActiva, siguienteDia, historial, e1rm, enCalibracion,
  registrarPeso, pesoActual, MAX_SERIES, esLite, chequeoPendiente,
} from '../store.js';
import {
  acts, esc, toast, sheet, confirmar, num, kg, mmss, duracion, hoyISO, diasEntre, $,
} from '../lib/ui.js';
import { sugerencia, avisoEstancamiento, incrementoDe, marcas } from '../engine/progression.js';
import { cargar as cargarCatalogo, ejercicio, gifDe, imagenDe, alternativas, buscar } from '../data/catalog.js';
import { nombreDe } from '../data/catalog.js';
import { tTarget, tEquipo, tMusculo, equiposDisponibles } from '../data/i18n.js';
import { cambiarEjercicio } from '../engine/generator.js';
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
        <h3>${t('No hay ninguna rutina activa')}</h3>
        <p class="small">${t('Crea una rutina y vuelve. Sin plan no hay progresión.')}</p>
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
    <h2 class="page-title">${t('¿Qué haces hoy?')}</h2>
    <p class="page-sub">${esc(t(rutina.nombre))}</p>

    <div class="card accent glow">
      <div class="eyebrow">${t('Te toca')}</div>
      <h3 style="font-size:1.5rem;color:var(--accent)">${esc(t(sugerido.nombre))}</h3>
      <p class="muted tiny" style="margin:6px 0 14px">
        ${tn(sugerido.ejercicios.length, '{n} ejercicio', '{n} ejercicios')} · ${desde != null ? tn(desde, 'última vez hace {n} día', 'última vez hace {n} días') : t('primera vez')}
      </p>
      <button class="btn primary block lg" data-act="empezar" data-id="${sugerido.id}">${t('Empezar entreno')}</button>
    </div>

    ${otros.length ? `
      <div class="card">
        <div class="card-head"><h3>${t('Entrenar otro día')}</h3></div>
        <p class="muted tiny" style="margin-top:-6px">${t('Si hoy te apetece otra cosa, elige el día que quieras. La progresión se lleva por día, así que no se descuadra nada.')}</p>
        <div class="stack" style="gap:8px">
          ${otros.map((d) => {
    const ult = S.sesiones.filter((s) => s.diaId === d.id).at(-1);
    return `
            <button class="list-item" data-act="empezar" data-id="${d.id}" style="margin:0">
              <div class="body">
                <b>${esc(t(d.nombre))}</b>
                <small>${tn(d.ejercicios.length, '{n} ejercicio', '{n} ejercicios')} · ${ult ? tn(diasEntre(ult.fecha, hoyISO()), 'hace {n} día', 'hace {n} días') : t('nunca')}</small>
              </div>
            </button>`;
  }).join('')}
        </div>
      </div>` : ''}

    <div class="card">
      <div class="card-head"><h3>${t('Otra cosa')}</h3></div>
      <div class="stack" style="gap:8px">
        ${esLite() ? `
          <button class="list-item" data-act="chequeo" style="margin:0;${chequeoPendiente() ? 'border-color:var(--accent)' : ''}">
            <div class="body"><b>${t('Chequeo semanal')}</b><small>${t('Cuatro pesos y sigo midiendo si progresas')}</small></div>
            ${chequeoPendiente() ? `<span class="tag accent">${t('Toca')}</span>` : ''}
          </button>` : ''}
        <button class="list-item" data-act="peso" style="margin:0">
          <div class="body"><b>${t('Anotar mi peso corporal')}</b><small>${pesoActual() ? t('Ahora mismo: {kg}', { kg: kg(pesoActual()) }) : t('Aún no te has pesado')}</small></div>
        </button>
        </button>
        <button class="list-item" data-act="comida" style="margin:0">
          <div class="body"><b>${t('Comida de hoy')}</b><small>${t('Macros del día y plan de comidas')}</small></div>
        </button>
        <button class="list-item" data-act="rutinas" style="margin:0">
          <div class="body"><b>${t('Mis rutinas')}</b><small>${t('Cambiar ejercicios, series o repeticiones')}</small></div>
        </button>
      </div>
    </div>`;

  acts(ctx.view, {
    rutinas: () => ctx.ir('/rutinas'),
    comida: () => ctx.ir('/comida'),
    peso: () => hojaPeso(),
    chequeo: () => ctx.ir('/chequeo'),
    empezar: (n) => empezarSesion(rutina, rutina.dias.find((d) => d.id === n.dataset.id)),
  });
}

/** Apunte rápido del peso corporal desde el menú. */
function hojaPeso() {
  const actual = pesoActual();
  const h = sheet({
    title: t('Peso corporal'),
    body: `
      <p class="muted small">${t('Pésate siempre igual, en ayunas. Lo que miro es la tendencia de varias semanas, no el número de hoy.')}</p>
      <div class="row mt">
        <input class="input num grow" id="peso-rapido" type="number" inputmode="decimal" step="0.1"
               value="${actual ?? ''}" placeholder="${actual ?? 75}" style="min-height:56px;font-size:1.3rem;text-align:center">
        <button class="btn primary" id="peso-ok">${t('Guardar')}</button>
      </div>`,
  });
  h.el.querySelector('#peso-ok').onclick = () => {
    const v = Number(h.el.querySelector('#peso-rapido').value);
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
}

/**
 * Explicación que aparece solo la primera vez que usas una pantalla. Los
 * botones dicen lo que hacen, pero la primera vez conviene contar el flujo
 * entero: qué se espera de ti y en qué orden.
 */
function tarjetaPrimeraVez(clave, titulo, cuerpoHTML) {
  if (S.ajustes.vistos?.[clave]) return '';
  return `
    <div class="card" style="border-left:3px solid var(--accent)">
      <div class="eyebrow">${esc(titulo)}</div>
      <div class="small muted">${cuerpoHTML}</div>
      <button class="btn sm ghost mt" data-act="ocultarAviso" data-clave="${clave}">${t('Entendido')}</button>
    </div>`;
}

/* ==========================================================================
   Modo Simple (Perezoso)
   ========================================================================== */

function pintarSesionSimple() {
  const s = S.sesionActiva;
  const ej = s.ejercicios[s.idx];
  const ex = ejercicio(ej.exId);
  const hechas = s.idx;
  const total = s.ejercicios.length;
  const hechasSimple = ej.hechas || 0;
  const completo = hechasSimple >= ej.series;

  ctx.view.innerHTML = `
    <div class="row" style="justify-content:space-between;align-items:center">
      <div>
        <div class="eyebrow">${esc(t(s.nombre))} · Lite</div>
        <p class="tiny faint mb0">${t('Ejercicio {a} de {b}', { a: s.idx + 1, b: total })}</p>
      </div>
      <button class="btn sm quiet" data-act="terminarSimple">${t('Terminar')}</button>
    </div>
    <div class="bar mt" style="margin-bottom:16px"><i style="width:${total ? (hechas / total) * 100 : 0}%"></i></div>

    ${tarjetaPrimeraVez('lite', t('Cómo va esto'), t('AYUDA_LITE'))}

    ${fichaEjercicio(ej, ex, s)}

    <div class="card glow contador">
      <div class="row" style="justify-content:space-between;align-items:baseline">
        <h2 class="contador-titulo">${Math.min(hechasSimple, ej.series)}<span>/${ej.series}</span></h2>
        <span class="mono muted">${ej.repMin}–${ej.repMax} reps</span>
      </div>
      <div class="casillas" style="--n:${ej.series}">
        ${Array.from({ length: ej.series }, (_, i) => `
          <button class="casilla ${i < hechasSimple ? 'on' : ''} ${i === hechasSimple ? 'sig' : ''}" data-act="marcarCasilla" data-i="${i}"
                  aria-label="${t('Serie {n}', { n: i + 1 })}">${i + 1}</button>`).join('')}
      </div>
      ${completo
    ? `<p class="small center" style="margin:14px 0 0;color:var(--ok)">${t('Ejercicio completado. ¡Al siguiente!')}</p>`
    : `<button class="btn primary block lg mt" data-act="serieSimple">
          <svg viewBox="0 0 24 24" style="stroke-width:3"><path d="M5 12l5 5L20 7"/></svg>
          ${t('Serie {n} hecha', { n: hechasSimple + 1 })}
        </button>
        <p class="tiny faint center" style="margin:10px 0 0">
          ${hechasSimple + 1 < ej.series ? t('Arranca un descanso de {t}.', { t: mmss(ej.descanso) }) + ' ' : ''}${t('Toca una casilla para corregir.')}
        </p>`}
    </div>

    <div class="row mt">
      <button class="btn quiet grow" data-act="anterior" ${s.idx === 0 ? 'disabled' : ''}>${t('Anterior')}</button>
      <button class="btn ${completo || s.idx === s.ejercicios.length - 1 ? 'primary' : 'ghost'} grow" data-act="siguienteSimple">
        ${s.idx === s.ejercicios.length - 1 ? t('Finalizar entreno') : t('Siguiente ejercicio')}
      </button>
    </div>

    <div id="timer-slot"></div>`;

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
  const hechas = s.ejercicios.reduce((acc, e) => acc + e.sets.filter((x) => x.reps > 0).length, 0);
  const total = s.ejercicios.reduce((acc, e) => acc + Math.max(e.series, e.sets.length), 0);

  ctx.view.innerHTML = `
    <div class="row" style="justify-content:space-between;align-items:center">
      <div>
        <div class="eyebrow">${esc(t(s.nombre))}</div>
        <p class="tiny faint mb0">${t('Ejercicio {a} de {b}', { a: s.idx + 1, b: s.ejercicios.length })} · ${hechas}/${total} ${t('series')}</p>
      </div>
      <button class="btn sm quiet" data-act="terminar">${t('Terminar')}</button>
    </div>
    <div class="bar mt" style="margin-bottom:16px"><i style="width:${total ? (hechas / total) * 100 : 0}%"></i></div>

    ${tarjetaPrimeraVez('pro', t('Cómo va esto'), t('AYUDA_PRO'))}

    ${fichaEjercicio(ej, ex, s)}

    <div class="card">
      <div class="eyebrow">${t('Qué toca hoy')}</div>
      <p class="small mb0">${esc(ej.sug.motivoT ? t(...ej.sug.motivoT) : ej.sug.motivo)}</p>
      ${aviso ? `<p class="small" style="color:var(--bad);margin-top:8px">${esc(aviso.texto)}</p>` : ''}
      ${hist.length ? `<p class="tiny faint mono" style="margin-top:8px">Última vez (${hist.at(-1).fecha}): ${hist.at(-1).sets.map((x) => `${num(x.peso)}×${x.reps}`).join(' · ')}</p>` : ''}
    </div>

    ${filasDeSeries(ej)}

    <div class="row mt">
      <button class="btn quiet grow" data-act="anterior" ${s.idx === 0 ? 'disabled' : ''}>${t('Anterior')}</button>
      ${s.idx === s.ejercicios.length - 1
    ? `<button class="btn ${todasHechas(ej) ? 'primary' : 'ghost'} grow" data-act="terminar">${t('Terminar entreno')}</button>`
    : `<button class="btn ${todasHechas(ej) ? 'primary' : 'ghost'} grow" data-act="siguiente">${t('Siguiente')}</button>`}
    </div>
    ${ej.series < MAX_SERIES && ej.sets.length < MAX_SERIES
    ? `<button class="btn quiet block mt" data-act="anadirSerie">${t('Añadir una serie más')}</button>` : ''}

    <div id="timer-slot"></div>`;

  acts(ctx.view, MANEJADORES);
  actualizarTemporizador(timer.restante());
}

const todasHechas = (ej) => ej.sets.filter((x) => x.reps > 0).length >= ej.series;

/** Filas de series: hechas arriba, la siguiente con los campos listos. */
function filasDeSeries(ej) {
  const inc = incrementoDe(ej.equipment);
  const n = Math.min(MAX_SERIES, Math.max(ej.series, ej.sets.length + 1));
  const filas = [];

  for (let i = 0; i < n; i++) {
    const hecha = ej.sets[i];
    if (hecha) {
      filas.push(`
        <button class="list-item" data-act="editarSerie" data-i="${i}" style="padding:10px 12px">
          <span class="tag accent" style="flex:none">${i + 1}</span>
          <div class="body">
            <b class="mono">${hecha.peso ? `${num(hecha.peso)} kg × ${hecha.reps}` : `${hecha.reps} reps`}</b>
            <small>${hecha.rir != null ? t('{n} de sobra', { n: hecha.rir }) : t('sin esfuerzo marcado')}${hecha.peso ? ` · ${t('1RM est.')} ${num(e1rm(hecha.peso, hecha.reps, hecha.rir))} kg` : ''}</small>
          </div>
          <span class="tiny faint">${t('editar')}</span>
        </button>`);
      continue;
    }
    if (i === ej.sets.length) {
      filas.push(filaActiva(ej, i, inc));
      continue;
    }
    // Las series aún por hacer heredan el peso de la última que sí registró.
    const previsto = ej.sets.at(-1)?.peso ?? ej.sug.peso;
    filas.push(`
      <div class="list-item" style="padding:10px 12px;opacity:.4">
        <span class="tag" style="flex:none">${i + 1}</span>
        <div class="body"><b class="mono">${previsto ? `${num(previsto)} kg × ${ej.sug.reps}` : previsto === 0 ? `${ej.sug.reps} reps` : `— × ${ej.sug.reps}`}</b></div>
      </div>`);
  }
  const tope = ej.sets.length >= MAX_SERIES
    ? `<p class="tiny faint center" style="margin:4px 0 0">${t('Máximo {n} series por ejercicio. Pasa al siguiente.', { n: MAX_SERIES })}</p>`
    : '';
  return `<div class="stack" style="gap:8px;margin-top:16px">${filas.join('')}</div>${tope}`;
}

function filaActiva(ej, i, inc) {
  const previa = ej.sets[i - 1];
  const corporal = esCorporal(ej);
  const peso = previa?.peso ?? ej.sug.peso ?? (corporal ? 0 : '');
  const reps = previa?.reps ?? ej.sug.reps ?? ej.repMin;
  const rir = 2;
  const paso = inc || (corporal ? 2.5 : 1);
  return `
    <div class="card accent glow serie-activa">
      <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:12px">
        <span class="eyebrow mb0">${t('Serie {a} de {b}', { a: i + 1, b: ej.series })}</span>
        <span class="tiny faint mono">${ej.repMin}–${ej.repMax} reps</span>
      </div>

      <label class="tiny faint">${corporal ? t('Lastre extra (kg) · 0 si es solo tu cuerpo') : t('Peso (kg)')}</label>
      <div class="stepper">
        <button class="icon-btn" data-act="pesoMenos" data-inc="${paso}">−${num(paso)}</button>
        <input class="input num" id="in-peso" type="number" inputmode="decimal" step="0.5"
               value="${peso}" placeholder="—">
        <button class="icon-btn" data-act="pesoMas" data-inc="${paso}">+${num(paso)}</button>
      </div>

      <label class="tiny faint" style="margin-top:12px">${t('Reps')}</label>
      <div class="stepper">
        <button class="icon-btn" data-act="repsMenos">−1</button>
        <input class="input num" id="in-reps" type="number" inputmode="numeric" value="${reps}">
        <button class="icon-btn" data-act="repsMas">+1</button>
      </div>

      <label class="tiny faint" style="margin-top:12px">${t('Reps que te quedaban (de sobra)')}</label>
      <div class="seg" id="rir-chips">
        ${[0, 1, 2, 3, 4].map((v) => `
          <button class="chip-rir ${v === rir ? 'on' : ''}" data-act="rir" data-v="${v}">${v === 4 ? '4+' : v}</button>`).join('')}
      </div>

      <button class="btn primary block lg mt" data-act="guardarSerie">
        <svg viewBox="0 0 24 24" style="stroke-width:3"><path d="M5 12l5 5L20 7"/></svg>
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
    const peso = Number($('#in-peso').value);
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

  ocultarAviso: (n) => {
    S.ajustes.vistos = { ...(S.ajustes.vistos || {}), [n.dataset.clave]: true };
    guardar();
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

  comoSeHace: () => verInstrucciones(),
  cambiar: () => cambiarEjercicioSheet(),

  saltarDescanso: () => { timer.parar(); pintarSesion(); },
  cerrarAviso: () => { const slot = ctx.view.querySelector('#timer-slot'); if (slot) slot.innerHTML = ''; },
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
        <div class="field grow"><label>${t('Peso')}</label>
          <input class="input num" id="ed-peso" type="number" inputmode="decimal" step="0.5" value="${set.peso}"></div>
        <div class="field grow"><label>${t('Reps')}</label>
          <input class="input num" id="ed-reps" type="number" inputmode="numeric" value="${set.reps}"></div>
      </div>
      <div class="field">
        <label>${t('Reps de sobra')}</label>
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
    const peso = Number(s.el.querySelector('#ed-peso').value);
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

function verInstrucciones() {
  const ej = S.sesionActiva.ejercicios[S.sesionActiva.idx];
  const ex = ejercicio(ej.exId);
  if (!ex) return;
  sheet({
    title: ex.name,
    body: `
      <div class="ficha-media grande">
        <img src="${gifDe(ex)}" alt="" onerror="this.src='${imagenDe(ex)}';this.onerror=null">
      </div>
      <div class="musculos">
        <span class="tag accent">${esc(tTarget(ex.target))}</span>
        ${secundariosDe(ex, 3).map((m) => `<span class="tag">${esc(m)}</span>`).join('')}
        <span class="tag">${esc(tEquipo(ex.equipment))}</span>
      </div>
      <ol class="pasos">
        ${ex.steps.map((p) => `<li>${esc(p)}</li>`).join('')}
      </ol>`,
  });
}

/** Secundarios traducidos, sin repetir el principal ni entre ellos. */
function secundariosDe(ex, max) {
  const principal = tTarget(ex.target);
  return [...new Set((ex.secondary || []).map(tMusculo))].filter((m) => m !== principal).slice(0, max);
}

/**
 * Ficha del ejercicio en curso: la animación grande, para ver el movimiento
 * sin abrir nada, y debajo qué trabaja y con qué. Es igual en Lite y en Pro.
 */
function fichaEjercicio(ej, ex, s) {
  const secundarios = ex ? secundariosDe(ex, 2) : [];
  return `
    <div class="card ficha">
      <div class="ficha-media" data-act="comoSeHace">
        ${ex ? `<img src="${gifDe(ex)}" alt="" onerror="this.src='${imagenDe(ex)}';this.onerror=null">` : ''}
        <span class="ficha-num mono">${String(s.idx + 1).padStart(2, '0')}<i>/${String(s.ejercicios.length).padStart(2, '0')}</i></span>
      </div>
      <div class="ficha-body">
        <h3 class="ficha-nombre">${esc(nombreDe(ej))}</h3>
        <div class="musculos">
          <span class="tag accent">${esc(tTarget(ej.target))}</span>
          ${secundarios.map((m) => `<span class="tag">${esc(m)}</span>`).join('')}
          <span class="tag">${esc(tEquipo(ej.equipment))}</span>
        </div>
        <div class="row" style="gap:6px;margin-top:12px">
          <button class="btn sm quiet grow" data-act="comoSeHace">
            <svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>
            ${t('Cómo se hace')}
          </button>
          <button class="btn sm quiet grow" data-act="cambiar">
            <svg viewBox="0 0 24 24"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>
            ${t('Cambiar')}
          </button>
        </div>
      </div>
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
      <img class="thumb" src="${gifDe(o)}" alt="" loading="lazy" onerror="this.className='thumb ph'">
      <div class="body">
        <b class="truncate" style="text-transform:capitalize">${esc(o.name)}</b>
        <small>${esc(tTarget(o.target))} · ${esc(tEquipo(o.equipment))}</small>
      </div>
    </button>`;

  const hoja = sheet({
    title: t('Cambiar ejercicio'),
    body: `
      <p class="muted small">${t('Mismo músculo ({m}), distinto material. El historial del ejercicio nuevo empieza de cero.', { m: esc(tTarget(ex.target)) })}</p>
      <input class="input" id="bus" placeholder="${t('O busca otro ejercicio…')}" style="margin-bottom:12px">
      <div id="lista" class="stack" style="gap:8px">${alts.map(item).join('')}</div>`,
  });

  hoja.el.querySelector('#bus').addEventListener('input', (e) => {
    const q = e.target.value.trim();
    const res = q.length > 1 ? buscar({ q, equipos, limite: 20 }) : alts;
    hoja.el.querySelector('#lista').innerHTML = res.map(item).join('');
  });

  hoja.el.querySelector('#lista').addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]');
    if (!b) return;
    const nuevoConfig = cambiarEjercicio(ej, b.dataset.id);
    Object.assign(ej, nuevoConfig, { sug: sugerencia(nuevoConfig, historial(nuevoConfig.exId)), sets: ej.sets });
    guardar();
    hoja.close();
    pintarSesion();
    toast(t('Ejercicio cambiado'));
  });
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
 * El panel se monta una vez y luego solo cambian el número y la barra. Si se
 * repintara entero en cada tic (cuatro por segundo), los botones se
 * recrearían bajo el dedo y algunos toques se perderían.
 */
function actualizarTemporizador(restante, fin = false) {
  const slot = ctx?.view.querySelector('#timer-slot');
  if (!slot) return;

  if (fin) {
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
    if (!slot.querySelector('.listo')) slot.innerHTML = '';
    if (!slot.querySelector('.listo')) document.title = 'FORJA';
    return;
  }

  let panel = slot.querySelector('.descanso:not(.listo)');
  if (!panel) {
    slot.innerHTML = `
      <div class="descanso">
        <div class="descanso-fila">
          <div>
            <div class="descanso-et">${t('Descanso ·')} <span data-sig></span></div>
            <b class="descanso-t" data-t></b>
          </div>
          <div class="descanso-botones">
            <button class="btn sm quiet" data-act="menosTiempo">−15</button>
            <button class="btn sm quiet" data-act="masTiempo">+30</button>
            <button class="btn sm ghost" data-act="saltarDescanso">${t('Saltar')}</button>
          </div>
        </div>
        <div class="bar"><i data-bar></i></div>
      </div>`;
    panel = slot.querySelector('.descanso');
    panel.querySelector('[data-sig]').textContent = siguienteSerie();
  }
  const pct = (restante / (timer.duracionTotal() || 1)) * 100;
  panel.querySelector('[data-t]').textContent = mmss(Math.ceil(restante));
  panel.querySelector('[data-bar]').style.width = `${pct}%`;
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
    if (!await confirmar(t('Descartar sesión'), t('No has registrado nada. Se descartará la sesión.'), t('Descartar'))) return;
    S.sesionActiva = null;
    timer.parar();
    guardar();
    return ctx.ir('/hoy');
  }

  if (pedirConfirmacion && !await confirmar(
    t('Terminar entreno'),
    tn(nEjercicios, 'Vas a guardar {n} ejercicio. Después ya no se puede seguir añadiendo a esta sesión.', 'Vas a guardar {n} ejercicios. Después ya no se puede seguir añadiendo a esta sesión.'),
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

  sheet({
    title: t('Sesión guardada'),
    body: `
      <div class="stat-grid">
        <div class="stat hi"><b>${hechos}</b><span>${hechos === 1 ? t('ejercicio') : t('ejercicios')}</span></div>
        <div class="stat"><b>${series}</b><span>${t('series')}</span></div>
        <div class="stat"><b>${duracion(sesion.duracion)}</b><span>${t('duración')}</span></div>
      </div>
      ${tonelaje > 0
    ? `<p class="tiny faint center" style="margin-top:10px">${aproximado ? '≈ ' : ''}${Math.round(tonelaje).toLocaleString(locale())} ${t('kg movidos')}${aproximado ? t(', por lo que anotaste a ojo') : ''}</p>`
    : ''}
      ${records.length ? `
        <div class="card accent mt">
          <div class="eyebrow">${t('Récords de hoy')}</div>
          ${records.map((r) => `<p class="small mb0" style="text-transform:capitalize">${esc(r.nombre)} · ${t('{kg} de 1RM estimado', { kg: kg(r.e1rm) })}</p>`).join('')}
        </div>` : ''}
      <p class="muted small mt">${enCalibracion()
    ? t('Sigo midiendo. Cuando cierres la semana 2 te doy el informe completo.')
    : t('Ya he actualizado tus pesos para la próxima sesión de este día.')}</p>`,
  });
  ctx.ir('/hoy');
}
