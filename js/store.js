/**
 * Estado único de la app, persistido en localStorage bajo una clave versionada.
 * Todo pasa por aquí: las vistas leen `S` y llaman a `guardar()` o a las
 * acciones de más abajo. No hay servidor: el respaldo real es exportar el JSON.
 */
import { hoyISO, diasEntre } from './lib/ui.js';
import { t } from './lib/idioma.js';
import { familiaEquipo } from './data/i18n.js';
import { rangoDe, metaDe } from './data/reps.js';
import { copiar } from './lib/respaldo.js';

const CLAVE = 'forja.v1';
const VERSION = 1;

export const SEMANAS_CALIBRACION = 2;

/**
 * Tope duro de series por ejercicio. Nadie hace 30 series de nada: sin corte,
 * cada toque de más en "Serie hecha" añade otra fila y la sesión crece sin fin.
 */
export const MAX_SERIES = 10;

/**
 * Modo de la app entera, no de cada sesión.
 *
 * `pro` anota cada serie con su peso y su esfuerzo. `lite` solo te guía por los
 * ejercicios y saca los pesos del chequeo semanal. Las dos versiones tienen las
 * mismas pantallas: cambia el detalle que se te pide, no lo que puedes hacer.
 */
export const modoApp = () => (S.perfil?.modo === 'lite' ? 'lite' : 'pro');
export const esLite = () => modoApp() === 'lite';

export function cambiarModo(modo) {
  if (!S.perfil) return;
  S.perfil.modo = modo === 'lite' ? 'lite' : 'pro';
  guardar();
}

function inicial() {
  return {
    v: VERSION,
    perfil: null,
    ajustes: {
      incrementos: { barbell: 2.5, dumbbell: 2, machine: 5, cable: 2.5, band: 0, bodyweight: 0, otro: 2.5 },
      incrementosLb: { barbell: 5, dumbbell: 5, machine: 10, cable: 5, band: 0, bodyweight: 0, otro: 5 },
      unidades: null,   // 'kg' o 'lb'; null = las habituales del país
      descanso: { fuerza: 180, hipertrofia: 90, accesorio: 60 },
      sonido: true,
      vibrar: true,
      pantallaActiva: true,
      vistos: {},   // explicaciones de primera vez ya descartadas
    },
    rutinas: [],
    rutinaActiva: null,
    sesiones: [],
    sesionActiva: null,
    chequeos: [],
    peso: [],
    medidas: [],   // cintura, brazo… en centímetros
    misEjercicios: [],   // creados por el usuario
    notas: {},     // apuntes por ejercicio
    // `diario` es lo que has comido de verdad (escaneado o buscado); `hecho`
    // son las comidas del plan que has marcado. Se suman las dos cosas.
    comida: { plan: null, hecho: {}, ajustes: [], diario: {}, misProductos: [], agua: {} },
    coach: { inicio: null, informes: [], deloadSemana: null, descartes: {} },
  };
}

function cadaEjercicio(rutinas, fn) {
  for (const r of rutinas || []) for (const d of r.dias || []) (d.ejercicios || []).forEach(fn);
}

/** Rellena claves que falten al cargar un estado de una versión anterior. */
function migrar(guardado) {
  const base = inicial();
  if (!guardado || typeof guardado !== 'object') return base;
  const s = { ...base, ...guardado, v: VERSION };
  s.ajustes = { ...base.ajustes, ...guardado.ajustes };
  s.ajustes.incrementos = { ...base.ajustes.incrementos, ...guardado.ajustes?.incrementos };
  s.ajustes.incrementosLb = { ...base.ajustes.incrementosLb, ...guardado.ajustes?.incrementosLb };
  // Quien ya usaba la app lo hacía en kilos: no se le cambia sin preguntar.
  if (guardado.perfil && !s.ajustes.unidades) s.ajustes.unidades = 'kg';
  s.ajustes.descanso = { ...base.ajustes.descanso, ...guardado.ajustes?.descanso };
  s.comida = { ...base.comida, ...guardado.comida };
  if (!s.comida.diario || Array.isArray(s.comida.diario)) s.comida.diario = {};
  if (!Array.isArray(s.comida.misProductos)) s.comida.misProductos = [];
  s.coach = { ...base.coach, ...guardado.coach };
  if (!Array.isArray(s.chequeos)) s.chequeos = [];
  if (!Array.isArray(s.medidas)) s.medidas = [];
  if (!Array.isArray(s.misEjercicios)) s.misEjercicios = [];

  // El modo pasó de elegirse en cada sesión a ser de la app entera. Quien ya
  // tenía perfil arranca en pro salvo que se declarase novato.
  if (s.perfil && !s.perfil.modo) {
    s.perfil.modo = s.perfil.experiencia === 'novato' ? 'lite' : 'pro';
  }

  // El onboarding guardaba el objetivo con otros nombres que la nutrición no
  // reconocía: quien quería definir acababa comiendo para mantener.
  const OBJETIVO_ANTIGUO = { definicion: 'definir', mantenimiento: 'mantener', fuerza: 'volumen' };
  if (s.perfil && OBJETIVO_ANTIGUO[s.perfil.objetivo]) {
    if (s.perfil.objetivo === 'fuerza') s.perfil.fuerza = true;
    s.perfil.objetivo = OBJETIVO_ANTIGUO[s.perfil.objetivo];
  }

  // Todas las rutinas salían con 12-15 repeticiones, fuera cual fuera el
  // objetivo. Una sola vez, se ponen las que tocan; lo cambiado a mano se queda.
  if (guardado.perfil && !guardado.repsPorObjetivo) {
    const meta = metaDe(s.perfil);
    cadaEjercicio(s.rutinas, (e) => {
      if (e.repMin === 12 && e.repMax === 15) [e.repMin, e.repMax] = rangoDe(e, meta, s.perfil.experiencia);
    });
  }
  s.repsPorObjetivo = true;
  return s;
}

export let S = (() => {
  try {
    return migrar(JSON.parse(localStorage.getItem(CLAVE)));
  } catch {
    return inicial();
  }
})();

const oyentes = new Set();
export const alCambiar = (fn) => { oyentes.add(fn); return () => oyentes.delete(fn); };

/**
 * Se llama en cada cambio. Lo principal va a localStorage al instante; la
 * copia de seguridad en IndexedDB, un momento después (y siempre al salir).
 */
let copiaPendiente = null;
export function guardar() {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(S));
  } catch (e) {
    console.error('No se pudo guardar', e);
  }
  clearTimeout(copiaPendiente);
  copiaPendiente = setTimeout(() => copiar(S), 800);
  oyentes.forEach((fn) => fn(S));
}

export function reemplazarEstado(nuevo) {
  S = migrar(nuevo);
  guardar();
}

/**
 * Cambia el objetivo y, con él, las repeticiones de las rutinas. Las que se
 * tocaron a mano no coinciden con las del objetivo anterior y se respetan.
 */
export function ponerMeta(meta) {
  const p = S.perfil;
  const antes = metaDe(p);
  p.fuerza = meta === 'fuerza';
  p.objetivo = p.fuerza ? 'volumen' : meta;
  if (antes !== meta) {
    cadaEjercicio(S.rutinas, (e) => {
      const [min, max] = rangoDe(e, antes, p.experiencia);
      if (e.repMin === min && e.repMax === max) [e.repMin, e.repMax] = rangoDe(e, meta, p.experiencia);
    });
  }
  guardar();
}

export const uid = () => Math.random().toString(36).slice(2, 10);

/* ==========================================================================
   Programa: semanas, calibración, deload
   ========================================================================== */

/** Semana del programa, 1-based. 0 si aún no ha entrenado nunca. */
export function semanaPrograma(fecha = hoyISO()) {
  if (!S.coach.inicio) return 0;
  return Math.floor(diasEntre(S.coach.inicio, fecha) / 7) + 1;
}

export function enCalibracion() {
  const sem = semanaPrograma();
  return sem === 0 || sem <= SEMANAS_CALIBRACION;
}

export function enDeload() {
  return S.coach.deloadSemana != null && S.coach.deloadSemana === semanaPrograma();
}

/** Sesiones completadas de una semana concreta del programa. */
export function sesionesDeSemana(sem) {
  return S.sesiones.filter((s) => semanaPrograma(s.fecha) === sem);
}

/* ==========================================================================
   Rutinas
   ========================================================================== */

export const rutinaActiva = () => S.rutinas.find((r) => r.id === S.rutinaActiva) || null;

export function guardarRutina(rutina) {
  const i = S.rutinas.findIndex((r) => r.id === rutina.id);
  if (i >= 0) S.rutinas[i] = rutina;
  else S.rutinas.push(rutina);
  if (!S.rutinaActiva) S.rutinaActiva = rutina.id;
  guardar();
}

export function borrarRutina(id) {
  S.rutinas = S.rutinas.filter((r) => r.id !== id);
  if (S.rutinaActiva === id) S.rutinaActiva = S.rutinas[0]?.id ?? null;
  guardar();
}

/**
 * Siguiente día que toca: el que lleva más tiempo sin hacerse, respetando el
 * orden de la rutina. Así no hace falta atarse a días fijos de la semana.
 */
export function siguienteDia(rutina = rutinaActiva()) {
  if (!rutina?.dias?.length) return null;
  const ultima = {};
  for (const s of S.sesiones) {
    if (s.rutinaId !== rutina.id) continue;
    if (!ultima[s.diaId] || s.fecha > ultima[s.diaId]) ultima[s.diaId] = s.fecha;
  }
  const nunca = rutina.dias.find((d) => !ultima[d.id]);
  if (nunca) return nunca;
  return rutina.dias.reduce((a, b) => (ultima[a.id] <= ultima[b.id] ? a : b));
}

/* ==========================================================================
   Historial por ejercicio
   ========================================================================== */

/**
 * Series que sirven para calcular progresión: las que llevan peso y reps de
 * verdad.
 *
 * Un 0 en un ejercicio con carga (barra, mancuernas, máquina) no es un dato,
 * es una serie sin anotar, y meterla dejaría el 1RM estimado en cero y al
 * motor sin saber qué recomendar. En peso corporal o gomas, en cambio, 0 es
 * el valor correcto.
 */
const validas = (sets, equipment) => {
  const conCarga = familiaEquipo(equipment) !== 'bodyweight' && familiaEquipo(equipment) !== 'band';
  return (sets || []).filter((x) => x.reps > 0 && x.peso != null && (!conCarga || x.peso > 0));
};

/**
 * Historial de un ejercicio, de más antiguo a más reciente.
 * [{ fecha, sets, mejor: {peso,reps,rir}, e1rm, volumen }]
 */
export function historial(exId, limite = 0) {
  const out = [];
  for (const s of S.sesiones) {
    const e = s.ejercicios.find((x) => x.exId === exId);
    const sets = validas(e?.sets, e?.equipment);
    if (!sets.length) continue;
    const conE1 = sets.map((x) => ({ ...x, e1: e1rm(x.peso, x.reps, x.rir) }));
    const mejor = conE1.reduce((a, b) => (a.e1 >= b.e1 ? a : b));
    out.push({
      fecha: s.fecha,
      sets,
      repMin: e.repMin,
      repMax: e.repMax,
      mejor,
      e1rm: mejor.e1,
      volumen: sets.reduce((acc, x) => acc + x.peso * x.reps, 0),
    });
  }

  // Los chequeos semanales del modo lite cuentan como un punto más de
  // historial: es de donde sale la progresión cuando no anotas serie a serie.
  for (const c of S.chequeos) {
    for (const z of c.zonas) {
      if (z.exId !== exId || !(z.peso > 0)) continue;
      const set = { peso: z.peso, reps: z.reps, rir: null, estimado: true };
      out.push({
        fecha: c.fecha,
        sets: [set],
        mejor: { ...set, e1: e1rm(z.peso, z.reps) },
        e1rm: e1rm(z.peso, z.reps),
        volumen: z.peso * z.reps,
        chequeo: true,
      });
    }
  }

  out.sort((a, b) => a.fecha.localeCompare(b.fecha));
  return limite ? out.slice(-limite) : out;
}

/** Epley con las repeticiones en reserva contadas como reps que quedaban. */
export function e1rm(peso, reps, rir = 0) {
  if (!peso || !reps) return 0;
  const efectivas = reps + (Number(rir) || 0);
  return peso * (1 + efectivas / 30);
}

/** Ejercicios distintos que ha entrenado alguna vez, con su último registro. */
export function ejerciciosEntrenados() {
  const mapa = new Map();
  for (const s of S.sesiones) {
    for (const e of s.ejercicios) {
      if (!validas(e.sets, e.equipment).length) continue;
      const prev = mapa.get(e.exId);
      if (!prev || s.fecha > prev.fecha) mapa.set(e.exId, { exId: e.exId, nombre: e.nombre, fecha: s.fecha });
    }
  }
  // Los ejercicios clave del chequeo semanal también tienen progresión que ver.
  for (const c of S.chequeos) {
    for (const z of c.zonas) {
      if (!(z.peso > 0)) continue;
      const prev = mapa.get(z.exId);
      if (!prev || c.fecha > prev.fecha) mapa.set(z.exId, { exId: z.exId, nombre: z.nombre, fecha: c.fecha });
    }
  }
  return [...mapa.values()].sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/* ==========================================================================
   Chequeo semanal (modo lite)
   ========================================================================== */

export const ultimoChequeo = () => S.chequeos.at(-1) || null;

/** Con flexiones o bandas no hay kilos que preguntar. */
export const llevaPeso = (ej) => /barbell|dumbbell|kettlebell|machine|cable/.test(ej.equipment || '');
export const rutinaConPesos = () => !!rutinaActiva()?.dias?.some((d) => d.ejercicios.some(llevaPeso));

/** Toca chequeo si nunca lo has hecho o si ha pasado una semana del último. */
export function chequeoPendiente() {
  if (!esLite() || !S.perfil || !rutinaConPesos()) return false;
  const u = ultimoChequeo();
  if (!u) return S.sesiones.length > 0;
  return diasEntre(u.fecha, hoyISO()) >= 7;
}

export function guardarChequeo(zonas, fecha = hoyISO()) {
  const limpias = zonas.filter((z) => z.peso > 0);
  if (!limpias.length) return null;
  const registro = { id: uid(), fecha, zonas: limpias };
  const i = S.chequeos.findIndex((c) => c.fecha === fecha);
  if (i >= 0) S.chequeos[i] = registro;
  else S.chequeos.push(registro);
  S.chequeos.sort((a, b) => a.fecha.localeCompare(b.fecha));
  guardar();
  return registro;
}

/* ==========================================================================
   Peso corporal
   ========================================================================== */

export function registrarPeso(kilos, fecha = hoyISO()) {
  const i = S.peso.findIndex((p) => p.fecha === fecha);
  if (i >= 0) S.peso[i].kg = kilos;
  else S.peso.push({ fecha, kg: kilos });
  S.peso.sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (S.perfil) S.perfil.peso = kilos;
  guardar();
}

export const pesoActual = () => S.peso.at(-1)?.kg ?? S.perfil?.peso ?? null;

/** Media móvil de 7 días: la báscula diaria es ruido, la tendencia no. */
export function tendenciaPeso(dias = 7) {
  if (S.peso.length < 2) return null;
  const corte = (n) => {
    const grupo = S.peso.slice(-n);
    return grupo.reduce((acc, p) => acc + p.kg, 0) / grupo.length;
  };
  const reciente = corte(Math.min(dias, S.peso.length));
  const previos = S.peso.slice(0, -Math.min(dias, S.peso.length));
  if (!previos.length) return null;
  const antiguo = previos.slice(-dias).reduce((acc, p) => acc + p.kg, 0) / Math.min(dias, previos.length);
  const semanas = Math.max(1, diasEntre(S.peso[0].fecha, S.peso.at(-1).fecha) / 7);
  return { delta: reciente - antiguo, porSemana: (reciente - antiguo) / semanas, actual: reciente };
}

/* ==========================================================================
   Exportar / importar
   ========================================================================== */

export function exportar() {
  const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `forja-${hoyISO()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export async function importar(file) {
  const texto = await file.text();
  const datos = JSON.parse(texto);
  if (!datos || typeof datos !== 'object' || !('v' in datos)) throw new Error(t('Ese archivo no es una copia de FORJA'));
  reemplazarEstado(datos);
}

// Al cerrar o mandar la app a segundo plano, la copia no puede esperar.
if (typeof window !== 'undefined') {
  const volcar = () => { clearTimeout(copiaPendiente); copiar(S); };
  window.addEventListener('pagehide', volcar);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') volcar(); });
}
