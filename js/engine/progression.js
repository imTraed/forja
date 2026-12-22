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
import { enLibras, dePeso } from '../lib/unidades.js';

/** Incremento real de peso para ese material, según los ajustes del usuario. */
export function incrementoDe(equipment) {
  const familia = familiaEquipo(equipment);
  // En libras los discos son otros: se sube de 5 en 5 lb, no de 2,5 en 2,5 kg.
  const tabla = enLibras() ? S.ajustes.incrementosLb : S.ajustes.incrementos;
  return dePeso(tabla[familia] ?? tabla.otro ?? 2.5);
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
        ? m('Primera vez: haz las repeticiones que puedas con buena técnica y apúntalas.')
        : m('Primera vez: empieza con poco peso. El bueno es el que te deja hacer de {min} a {max} repeticiones y acabar algo cansado.', { min: cfg.repMin, max: cfg.repMax }),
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
      motivo: m('Semana suave: {que} y una serie menos, para recuperarte.', { que: corporal ? t('baja el ritmo') : t('−10 % de peso') }),
    };
  }

  // Si cambió el objetivo, el rango de hoy no es el de la última vez y el peso
  // de entonces ya no vale: se calcula el que corresponde, tirando a prudente.
  const otroRango = ultima.repMax ? ultima.repMin !== cfg.repMin || ultima.repMax !== cfg.repMax : true;
  if (!corporal && w > 0 && otroRango && (minReps > cfg.repMax || minReps < cfg.repMin)) {
    const calculado = 0.95 * w * (1 + minReps / 30) / (1 + cfg.repMin / 30);
    const nuevo = alPaso(Math.min(w * 1.2, Math.max(w * 0.7, calculado)), inc);
    const sube = minReps > cfg.repMax;
    if (nuevo > 0 && (sube ? nuevo > w : nuevo < w)) {
      return {
        peso: nuevo,
        reps: cfg.repMin,
        series,
        estado: sube ? 'subir' : 'bajar',
        motivo: sube
          ? m('Ahora haces menos repeticiones y con más peso: sube de {de} a {a} y haz de {min} a {max}.', { de: kg(w), a: kg(nuevo), min: cfg.repMin, max: cfg.repMax })
          : m('Ahora haces más repeticiones y con menos peso: baja de {de} a {a} y haz de {min} a {max}.', { de: kg(w), a: kg(nuevo), min: cfg.repMin, max: cfg.repMax }),
      };
    }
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
        motivo: m('Te resultó fácil. Hoy sube a {kg}.', { n: reps.length, max: cfg.repMax, rir: rirMed, kg: kg(nuevo) }),
      };
    }
    return {
      peso: w,
      reps: Math.min(cfg.repMax, minReps + 1),
      series,
      estado: 'calibrando',
      motivo: m('Repite {kg}. Las dos primeras semanas son para conocer tu nivel.', { kg: kg(w) }),
    };
  }

  if (todasAlTope && (rirDesconocido || rirMed <= 1)) {
    if (corporal) {
      return {
        peso: w,
        reps: cfg.repMax + 2,
        series,
        estado: 'subir',
        motivo: m('¡Muy bien la última vez! Hoy intenta llegar a {obj} repeticiones.', { max: cfg.repMax, obj: cfg.repMax + 2 }),
      };
    }
    const nuevo = alPaso(w + inc, inc);
    return {
      peso: nuevo,
      reps: cfg.repMin,
      series,
      estado: 'subir',
      motivo: m('¡Muy bien la última vez! Sube de {de} a {a} y haz {min} repeticiones.', { n: reps.length, max: cfg.repMax, de: kg(w), a: kg(nuevo), min: cfg.repMin }),
    };
  }

  if (minReps >= cfg.repMin) {
    const objetivo = Math.min(cfg.repMax, minReps + 1);
    return {
      peso: w,
      reps: objetivo,
      series,
      estado: 'mantener',
      motivo: m('Mismo peso, {kg}. Hoy intenta hacer {obj} repeticiones en cada serie. Cuando llegues a {max}, subimos.', { kg: kg(w), min: minReps, obj: objetivo, n: series, max: cfg.repMax }),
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
      motivo: m('Con {kg} se te está haciendo duro. Hoy baja a {nuevo} y coge impulso.', { n: fallos, min: cfg.repMin, kg: kg(w), nuevo: kg(nuevo) }),
    };
  }

  return {
    peso: w,
    reps: cfg.repMin,
    series,
    estado: 'mantener',
    motivo: m('Repite {kg} e intenta hacer {min} repeticiones en cada serie.', { n: minReps, kg: kg(w), min: cfg.repMin }),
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
    tipo: 'sin cambios',
    texto: t('{ej}: llevas tres entrenos igual. Prueba a cambiarlo por otro parecido.', { ej: nombreDe(cfg), kg: num(hist.at(-1).e1rm) }),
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
