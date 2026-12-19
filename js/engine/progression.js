/**
 * Motor de progresión: decide qué peso y cuántas reps tocan en cada ejercicio.
 *
 * Reglas, sin IA y sin aleatoriedad, para que la respuesta sea siempre la misma
 * ante los mismos datos:
 *  · Doble progresión — subes reps dentro del rango y, cuando lo cierras entero
 *    con poco margen, subes peso y vuelves al fondo del rango.
 *  · Semanas 1-2 en calibración — no se sube nada, solo se mide.
 *  · Tres sesiones sin mejorar el 1RM estimado = estancamiento, con salida
 *    (descarga o cambio de ejercicio).
 */
import { S, enCalibracion, enDeload } from '../store.js';
import { t } from '../lib/idioma.js';
import { nombreDe } from '../data/catalog.js';
import { familiaEquipo } from '../data/i18n.js';
import { alPaso, num, kg } from '../lib/ui.js';

/** Incremento real de peso para ese material, según los ajustes del usuario. */
export function incrementoDe(equipment) {
  const familia = familiaEquipo(equipment);
  return S.ajustes.incrementos[familia] ?? S.ajustes.incrementos.otro ?? 2.5;
}

/** Peso principal de una sesión: el que más series concentra. */
function pesoTrabajo(sets) {
  const cuenta = new Map();
  for (const s of sets) cuenta.set(s.peso, (cuenta.get(s.peso) || 0) + 1);
  let mejor = null;
  for (const [peso, n] of cuenta) {
    if (!mejor || n > mejor.n || (n === mejor.n && peso > mejor.peso)) mejor = { peso, n };
  }
  return mejor?.peso ?? null;
}

const mediana = (xs) => {
  const v = xs.filter((x) => x != null).sort((a, b) => a - b);
  if (!v.length) return null;
  return v[Math.floor(v.length / 2)];
};

/** Estado de estancamiento mirando el 1RM estimado de las últimas sesiones. */
export function diagnostico(hist) {
  if (hist.length < 3) return { estancado: false, sesiones: hist.length, mejoraPct: null };
  const ult = hist.slice(-3).map((h) => h.e1rm);
  const mejora = (ult.at(-1) - Math.max(ult[0], ult[1])) / Math.max(ult[0], ult[1]);
  return {
    estancado: mejora <= 0.005,
    sesiones: hist.length,
    mejoraPct: mejora * 100,
  };
}

/** Sesiones consecutivas (desde la última hacia atrás) por debajo del rango. */
function fallosSeguidos(hist, repMin) {
  let n = 0;
  for (let i = hist.length - 1; i >= 0; i--) {
    const w = pesoTrabajo(hist[i].sets);
    const trabajo = hist[i].sets.filter((s) => s.peso === w);
    if (Math.min(...trabajo.map((s) => s.reps)) < repMin) n++;
    else break;
  }
  return n;
}

/**
 * Qué hacer hoy en un ejercicio.
 * @returns {{peso:number|null, reps:number, series:number, estado:string, motivo:string, aviso?:string}}
 */
/**
 * El motivo se guarda en la sesión ya escrito, pero también su clave y sus
 * datos: así, si cambias de idioma a mitad del entreno, se vuelve a traducir.
 */
let ultimoMotivo = null;
function m(clave, vars) {
  ultimoMotivo = [clave, vars];
  return t(clave, vars);
}

export function sugerencia(cfg, hist) {
  ultimoMotivo = null;
  const r = sugerenciaBase(cfg, hist);
  if (r && ultimoMotivo) r.motivoT = ultimoMotivo;
  return r;
}

function sugerenciaBase(cfg, hist) {
  const inc = incrementoDe(cfg.equipment);
  const corporal = inc === 0;
  const series = cfg.series;
  const ultima = hist.at(-1);

  if (!ultima) {
    return {
      peso: null,
      reps: cfg.repMin,
      series,
      estado: 'primera',
      motivo: corporal
        ? m('Primera vez. Haz las series hasta cerca del fallo y anota las reps reales.')
        : m('Primera vez. Busca un peso con el que llegues a {min}-{max} dejándote 2 reps de sobra (las que sentías que podías hacer pero no hiciste), y anótalo.', { min: cfg.repMin, max: cfg.repMax }),
    };
  }

  const w = pesoTrabajo(ultima.sets);
  const trabajo = ultima.sets.filter((s) => s.peso === w);
  const reps = trabajo.map((s) => s.reps);
  const minReps = Math.min(...reps);
  const rirMed = mediana(trabajo.map((s) => s.rir));
  const rirDesconocido = rirMed == null;
  const todasAlTope = reps.every((r) => r >= cfg.repMax);

  if (enDeload()) {
    return {
      peso: corporal ? w : alPaso(w * 0.9, inc),
      reps: cfg.repMin,
      series: Math.max(2, series - 1),
      estado: 'deload',
      motivo: m('Semana de descarga: {que} y una serie menos. Sirve para que la siguiente semana vuelvas más fuerte, no para castigarte.', { que: corporal ? t('baja el ritmo') : t('−10 % de peso') }),
    };
  }

  if (enCalibracion()) {
    // Excepción: si el peso se le quedó claramente corto, no tiene sentido
    // "medir" dos semanas con un peso que no supone estímulo.
    if (todasAlTope && (rirMed ?? 0) >= 3) {
      const nuevo = corporal ? w : alPaso(w + inc, inc);
      return {
        peso: nuevo,
        reps: cfg.repMax,
        series,
        estado: 'subir',
        motivo: m('Cerraste las {n} series a {max} con {rir} reps de sobra: ese peso no te está costando. Sube a {kg} aunque estemos calibrando.', { n: reps.length, max: cfg.repMax, rir: rirMed, kg: kg(nuevo) }),
      };
    }
    return {
      peso: w,
      reps: Math.min(cfg.repMax, minReps + 1),
      series,
      estado: 'calibrando',
      motivo: m('Calibración: repite {kg} y anota las reps reales. Estas dos semanas mido de qué eres capaz; a partir de la 3 empiezo a subirte.', { kg: kg(w) }),
    };
  }

  if (todasAlTope && (rirDesconocido || rirMed <= 1)) {
    if (corporal) {
      return {
        peso: w,
        reps: cfg.repMax + 2,
        series,
        estado: 'subir',
        motivo: m('Cerraste todas las series a {max}. Al ser peso corporal, sube subiendo reps: apunta a {obj}, y cuando te sobre, añade lastre.', { max: cfg.repMax, obj: cfg.repMax + 2 }),
      };
    }
    const nuevo = alPaso(w + inc, inc);
    return {
      peso: nuevo,
      reps: cfg.repMin,
      series,
      estado: 'subir',
      motivo: m('Cerraste las {n} series a {max} reps. Toca subir: {de} → {a} y vuelves al fondo del rango ({min} reps).', { n: reps.length, max: cfg.repMax, de: kg(w), a: kg(nuevo), min: cfg.repMin }),
    };
  }

  if (minReps >= cfg.repMin) {
    const objetivo = Math.min(cfg.repMax, minReps + 1);
    return {
      peso: w,
      reps: objetivo,
      series,
      estado: 'mantener',
      motivo: m('Mismo peso, {kg}. La última te quedaste en {min} reps en la peor serie: hoy busca {obj} en todas. Cuando cierres las {n} a {max}, te subo el peso.', { kg: kg(w), min: minReps, obj: objetivo, n: series, max: cfg.repMax }),
    };
  }

  const fallos = fallosSeguidos(hist, cfg.repMin);
  if (fallos >= 2 && !corporal) {
    const nuevo = alPaso(w * 0.9, inc);
    return {
      peso: nuevo,
      reps: cfg.repMin,
      series,
      estado: 'bajar',
      motivo: m('Llevas {n} sesiones sin llegar a {min} reps con {kg}. Bajamos a {nuevo} para volver a progresar desde un sitio sólido; no es retroceder, es coger carrerilla.', { n: fallos, min: cfg.repMin, kg: kg(w), nuevo: kg(nuevo) }),
    };
  }

  return {
    peso: w,
    reps: cfg.repMin,
    series,
    estado: 'mantener',
    motivo: m('Te quedaste en {n} reps, por debajo del rango. Repite {kg} e intenta llegar a {min} en todas las series antes de subir.', { n: minReps, kg: kg(w), min: cfg.repMin }),
  };
}

/**
 * Aviso extra cuando el ejercicio lleva tiempo plano.
 *
 * Solo tiene sentido cuando la sugerencia es mantener: si ya le estoy subiendo
 * el peso o bajándoselo, el estancamiento ya tiene respuesta y avisar además
 * de él sería contradictorio.
 */
export function avisoEstancamiento(cfg, hist, estado = 'mantener') {
  if (estado !== 'mantener') return null;
  if (enCalibracion() || hist.length < 3) return null;
  const d = diagnostico(hist);
  if (!d.estancado) return null;
  return {
    tipo: 'estancado',
    texto: t('{ej}: tres sesiones sin mover el 1RM estimado ({kg} kg). O haces una semana de descarga, o cambias el ejercicio por otro que trabaje lo mismo.', { ej: nombreDe(cfg), kg: num(hist.at(-1).e1rm) }),
  };
}

/** 1RM estimado actual y máximo histórico de un ejercicio. */
export function marcas(hist) {
  if (!hist.length) return null;
  const mejorE1 = hist.reduce((a, b) => (a.e1rm >= b.e1rm ? a : b));
  const mejorPeso = hist.reduce((a, b) => (a.mejor.peso >= b.mejor.peso ? a : b));
  return {
    e1rm: hist.at(-1).e1rm,
    e1rmMax: mejorE1.e1rm,
    e1rmMaxFecha: mejorE1.fecha,
    pesoMax: mejorPeso.mejor.peso,
    progresoPct: hist.length > 1 ? ((hist.at(-1).e1rm - hist[0].e1rm) / hist[0].e1rm) * 100 : 0,
  };
}
