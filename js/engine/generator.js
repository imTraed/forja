/**
 * Generador de rutinas: convierte una plantilla de patrones en ejercicios
 * concretos del catálogo, usando solo el material disponible.
 */
import { PLANTILLAS, PATRONES, ZONAS, BASE, SEMANAS, FAMILIAS } from '../data/splits.js';
import { porNombre, buscar, ejercicio, esDeFuerza, calidad } from '../data/catalog.js';
import { equiposDisponibles } from '../data/i18n.js';
import { rangoDe, metaDe } from '../data/reps.js';
import { S, uid } from '../store.js';
import { t } from '../lib/idioma.js';

/** Resuelve un patrón: primera preferencia disponible, o el mejor del músculo. */
export function resolverPatron(patron, equipos, usados = new Set()) {
  const vale = (ex) => ex && !usados.has(ex.id) && (!equipos.size || equipos.has(ex.equipment));

  for (const pref of patron.pref) {
    const ex = ejercicio(pref) || porNombre(pref);
    if (vale(ex)) return ex;
  }
  if (!patron.target) return null;
  // Respaldo: el mejor del músculo con tu material. Si lo único que hay son
  // variantes raras o cosas que no son fuerza, mejor saltarse el patrón que
  // meter en la rutina un ejercicio que no tiene sentido.
  const candidatos = buscar({ target: patron.target, equipos, limite: 80, propios: false })
    .filter((ex) => esDeFuerza(ex) && calidad(ex) > -5
      // Sin material, lo de espalda y bíceps son dominadas y muscle-ups: ni
      // todo el mundo puede ni en casa hay barra. Las buenas ya van en `pref`.
      && !(ex.equipment === 'body weight' && ['lats', 'biceps', 'upper back'].includes(ex.target)));
  return candidatos.find((ex) => !usados.has(ex.id)) || null;
}

/** Configuración de un ejercicio dentro de una rutina. */
export function configDeEjercicio(ex, patron = {}, meta = metaDe(S.perfil), experiencia = S.perfil?.experiencia) {
  const tipo = patron.tipo || 'hipertrofia';
  const [repMin, repMax] = rangoDe({ equipment: ex.equipment, target: ex.target, tipo }, meta, experiencia);
  return {
    exId: ex.id,
    nombre: ex.name,
    equipment: ex.equipment,
    target: ex.target,
    series: patron.series ?? 3,
    repMin,
    repMax,
    tipo,
    descanso: S.ajustes.descanso[tipo] ?? 90,
  };
}

/**
 * «Sin material» incluye en el buscador pelotas, ruedas y lastres. Para una
 * rutina automática no: quien dice que no tiene nada, no tiene nada.
 */
const ACCESORIOS = ['weighted', 'stability ball', 'bosu ball', 'medicine ball', 'roller', 'wheel roller'];
function materialSeguro(categorias) {
  const equipos = equiposDisponibles(categorias);
  ACCESORIOS.forEach((e) => equipos.delete(e));
  return equipos;
}

/** Dominadas y remos colgado: en casa no hay de dónde colgarse. */
const COLGADO = ['0652', '1326', '0140', '0688', '0499', '2298', '0472'];
const sinBarraFija = (categorias) => (categorias.some((c) => c === 'barra' || c === 'maquinas') ? [] : COLGADO);

/** Cada serie, unos 40 segundos más su descanso. */
const segundosDe = (ejercicios) => ejercicios.reduce((acc, e) => acc + e.series * (40 + (e.descanso || 90)), 0);

/** Lo que dura un día, redondeado a 5 minutos. */
export const minutosDe = (dia) => Math.max(5, Math.round(segundosDe(dia.ejercicios) / 300) * 5);

/** Con poco tiempo se descansa algo menos: así caben más ejercicios. */
const DESCANSO_MAX = { 30: 75, 45: 120, 60: 180, 90: 180, 120: 180 };
/** En sesiones largas, al revés: se descansa bien en todo. */
const DESCANSO_MIN = { 90: 75, 120: 90 };
/** Tope de ejercicios por día. */
const EJERCICIOS_MAX = { 90: 10, 120: 12 };
/** Ejercicios de la zona elegida que caben en un día. */
const HUECOS_ZONA = { 30: 2, 45: 3, 60: 4, 90: 5, 120: 6 };
/** Series semanales de la zona: más no da más resultado, solo más cansancio. */
const TOPE_SERIES = { novato: 15, resto: 20 };

/** Lo que dura un día, escrito para leerlo. */
export function duracionDe(dia) {
  const n = minutosDe(dia);
  if (n < 90) return t('unos {n} minutos', { n });
  const [h, m] = [Math.floor(n / 60), n % 60];
  return m ? t('{h} h {m} min', { h, m }) : t('unas {h} horas', { h });
}

/**
 * Más ejercicios para sesiones largas: de los mismos músculos que ya toca ese
 * día, uno de cada por turnos, para que el día siga siendo lo que dice.
 */
function extrasDe(claves) {
  const suyas = FAMILIAS.filter((f) => f.some((c) => claves.includes(c)));
  const out = [];
  for (let i = 0; i < 5; i++) for (const f of suyas) if (f[i]) out.push(f[i]);
  return out.filter((c) => !claves.includes(c));
}

const esCore = (clave) => clave.startsWith('core');

/** Días de la semana como listas de patrones, con los de la zona por delante. */
function planSemanal(dias, zonas, minutos, novato) {
  if (!zonas.length) {
    return (PLANTILLAS[dias] || PLANTILLAS[3]).dias.map((d) => ({ nombre: d.nombre, propios: [], resto: d.patrones }));
  }
  const mitades = new Set(zonas.map((z) => ZONAS[z].mitad).filter((m) => m !== 'todo'));
  const semana = SEMANAS[mitades.size === 1 ? [...mitades][0] : 'mixta'][dias] || 'EEE';
  const tipos = [...semana].map((l) => ({ A: 'abajo', R: 'arriba', E: 'entero' })[l]);
  const cabe = (z, tipo) => tipo === 'entero' || ZONAS[z].mitad === 'todo' || ZONAS[z].mitad === tipo;

  const vistos = {};
  const turno = Object.fromEntries(zonas.map((z) => [z, 0]));
  return tipos.map((tipo) => {
    const n = vistos[tipo] = (vistos[tipo] ?? -1) + 1;
    const suyas = zonas.filter((z) => cabe(z, tipo));
    const propios = [];
    for (const z of suyas) {
      const lista = ZONAS[z].patrones;
      const diasZona = tipos.filter((x) => cabe(z, x)).length;
      const tope = Math.floor((novato ? TOPE_SERIES.novato : TOPE_SERIES.resto) / (diasZona * (novato ? 2.5 : 3)));
      const huecos = Math.max(1, Math.min(lista.length, tope, Math.ceil(HUECOS_ZONA[novato ? Math.min(minutos, 60) : minutos] / suyas.length)));
      for (let k = 0; k < huecos; k++) propios.push({ clave: lista[turno[z]++ % lista.length], zona: z, orden: k, pocos: diasZona <= 2 });
    }
    const todos = new Set(suyas.flatMap((z) => ZONAS[z].patrones));
    const base = BASE[tipo][n % BASE[tipo].length];
    // Primero lo que la zona no toca, para que todo el cuerpo trabaje algo.
    // Lo de la propia zona solo rellena, y nunca pasa del tope de series.
    const resto = base.filter((c) => !todos.has(c));
    const relleno = base.filter((c) => todos.has(c) && !propios.some((p) => p.clave === c));
    return { nombre: nombreDeDia(tipo, suyas), propios, resto: [...resto, ...relleno.slice(0, 1)], relleno: relleno.slice(1) };
  });
}

function nombreDeDia(tipo, zonas) {
  const nombres = zonas.map((z) => ZONAS[z].nombre);
  if (nombres.length > 1) return `${nombres[0]} y ${nombres[1].toLowerCase()}`;
  const parte = { abajo: 'Piernas', arriba: 'Parte de arriba', entero: 'Cuerpo entero' }[tipo];
  if (!nombres.length || nombres[0] === parte) return parte;
  return zonas[0] === 'abdomen' || tipo === 'entero'
    ? `${parte} y ${nombres[0].toLowerCase()}`
    : `${nombres[0]} y ${parte.toLowerCase()}`;
}

/** Zonas válidas, sin repetir, en el orden de ZONAS y como mucho dos. */
const limpiarZonas = (zonas) => Object.keys(ZONAS).filter((z) => (zonas || []).includes(z)).slice(0, 2);

/**
 * Rutina a medida de lo que la persona ha contestado.
 * @param {object} o
 * @param {number} o.dias          días de entreno a la semana (2-6)
 * @param {string[]} o.categorias  categorías de material elegidas
 * @param {string[]} o.enfoque     hasta dos zonas de ZONAS; vacío es todo por igual
 * @param {number} o.minutos       30, 45, 60, 90 o 120
 * @param {string} o.experiencia   'novato' lleva menos series
 * @param {string} o.meta          fuerza, volumen, definir o mantener
 */
export function generarRutina({ dias = 3, categorias = [], enfoque = [], minutos = 60, experiencia = '', meta = metaDe(S.perfil) } = {}) {
  const equipos = materialSeguro(categorias);
  const vetados = sinBarraFija(categorias);
  const zonas = limpiarZonas(enfoque);
  const novato = experiencia === 'novato';
  const tiempo = DESCANSO_MAX[minutos] ? minutos : 60;
  const larga = tiempo > 60;
  const maximo = novato ? 7 : EJERCICIOS_MAX[tiempo] || 8;

  const plan = planSemanal(dias, zonas, tiempo, novato).map((d) => {
    const usados = new Set(vetados);
    const elegidos = [];
    const meter = (clave, zona = null) => {
      const patron = PATRONES[clave];
      const ex = patron && resolverPatron(patron, equipos, usados);
      if (!ex) return false;
      const cfg = configDeEjercicio(ex, patron, meta, experiencia);
      cfg.series = novato && zona?.orden > 0 ? 2 : 3;
      // Levantar pesado pide descansar: ahí no se recorta por debajo de 2 minutos.
      const pesado = meta === 'fuerza' && cfg.repMax <= 8;
      cfg.descanso = Math.min(cfg.descanso, pesado ? Math.max(120, DESCANSO_MAX[tiempo]) : DESCANSO_MAX[tiempo]);
      cfg.descanso = Math.max(cfg.descanso, DESCANSO_MIN[tiempo] || 0);
      const dura = segundosDe([...elegidos.map((e) => e.cfg), cfg]);
      if (elegidos.length >= maximo) return true;
      if (elegidos.length >= 3 && dura > (tiempo + 3) * 60) return true;
      usados.add(ex.id);
      elegidos.push({ clave, cfg, zona });
      return true;
    };
    d.propios.forEach((p) => {
      // Si con tu material no sale ese, vale otro de la misma zona.
      [p.clave, ...ZONAS[p.zona].patrones].some((c) => meter(c, p));
    });
    // Sin material hay zonas con un solo ejercicio posible: que lleve más series.
    for (const z of zonas) {
      const suyos = elegidos.filter((e) => e.zona?.zona === z);
      if (suyos.length === 1 && d.propios.filter((p) => p.zona === z).length > 1) suyos[0].cfg.series = novato ? 4 : 5;
    }
    d.resto.forEach((c) => meter(c));
    (d.relleno || []).forEach((c) => { if (elegidos.length < 4) meter(c); });
    if (larga && !novato) extrasDe([...d.propios.map((p) => p.clave), ...d.resto]).forEach((c) => {
      // Con tres de abdomen al día sobra.
      if (!esCore(c) || elegidos.filter((e) => esCore(e.clave)).length < 3) meter(c);
    });
    // Si sobra tiempo, una serie más en los ejercicios que más cunden. Quien
    // empieza no la necesita: termina antes y ya está.
    if (!novato || elegidos.length < 5) {
      for (const { cfg, zona } of elegidos) {
        if (zona && !zona.pocos && !larga) continue;
        if (cfg.tipo === 'accesorio' && elegidos.length >= 5 && !larga) continue;
        if (cfg.series < 4 && segundosDe(elegidos.map((e) => e.cfg)) + 40 + cfg.descanso <= tiempo * 60) cfg.series++;
      }
    }
    // El abdomen al final: cansarlo antes estorba en los ejercicios grandes.
    const orden = [...elegidos.filter((e) => !esCore(e.clave)), ...elegidos.filter((e) => esCore(e.clave))];
    return { id: uid(), nombre: d.nombre, ejercicios: orden.map((e) => e.cfg) };
  });

  // «Glúteos y piernas 1», «Glúteos y piernas 2»: solo si el nombre se repite.
  const veces = {};
  const repetido = (n) => plan.filter((d) => d.nombre === n).length > 1;
  const nombres = plan.map((d) => (repetido(d.nombre) ? `${d.nombre} ${veces[d.nombre] = (veces[d.nombre] || 0) + 1}` : d.nombre));
  plan.forEach((d, i) => { d.nombre = nombres[i]; });

  return {
    id: uid(),
    nombre: zonas.length ? zonas.map((z, i) => (i ? ZONAS[z].nombre.toLowerCase() : ZONAS[z].nombre)).join(' y ') : (PLANTILLAS[dias] || PLANTILLAS[3]).nombre,
    enfoque: zonas,
    minutos: tiempo,
    diasSemana: dias,
    creada: new Date().toISOString(),
    dias: plan,
  };
}

const MAPA_MUSCULOS = {
  pecho: ['empujeHorizontal', 'empujeInclinado', 'aperturaPecho'],
  espalda: ['traccionVertical', 'traccionHorizontal'],
  pierna: ['sentadilla', 'bisagra', 'zancada', 'curlFemoral', 'gemelo'],
  hombro: ['empujeVertical', 'lateral', 'deltoidePosterior'],
  brazos: ['biceps', 'triceps'],
  core: ['core']
};

/**
 * Genera una rutina personalizada basada en los músculos seleccionados día a día.
 * @param {string[][]} seleccion Array de 7 días, con los IDs de músculos seleccionados por día.
 * @param {string[]} categorias  Categorías de material elegidas.
 */
export function generarRutinaCustom(seleccion, categorias = []) {
  const equipos = materialSeguro(categorias);
  const vetados = sinBarraFija(categorias);
  const diasSemanales = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  
  const diasGenerados = [];
  
  seleccion.forEach((musculos, idx) => {
    if (musculos.length === 0) return; // Día de descanso
    
    let patronesDelDia = [];
    musculos.forEach(m => {
      if (MAPA_MUSCULOS[m]) patronesDelDia.push(...MAPA_MUSCULOS[m]);
    });
    
    // Evitar que sea un día gigante, limitamos a un poco si hace falta,
    // o simplemente tomamos los patrones y resolvemos.
    const usados = new Set(vetados);
    const ejercicios = [];
    
    for (const clave of patronesDelDia) {
      const patron = PATRONES[clave];
      if (!patron) continue;
      const ex = resolverPatron(patron, equipos, usados);
      if (!ex) continue;
      usados.add(ex.id);
      ejercicios.push(configDeEjercicio(ex, patron));
    }
    
    diasGenerados.push({
      id: uid(),
      nombre: diasSemanales[idx],
      ejercicios
    });
  });

  return {
    id: uid(),
    nombre: 'Tu rutina habitual',
    descripcion: 'Generada a partir de tu división muscular actual.',
    diasSemana: diasGenerados.length,
    creada: new Date().toISOString(),
    dias: diasGenerados,
  };
}

/** Rutina vacía para montarla a mano. */
export function rutinaVacia(nombre = 'Mi rutina') {
  return {
    id: uid(),
    nombre,
    descripcion: 'Rutina creada a mano',
    diasSemana: 1,
    creada: new Date().toISOString(),
    dias: [{ id: uid(), nombre: 'Día 1', ejercicios: [] }],
  };
}

/** Sustituye un ejercicio conservando series y rango de reps. */
export function cambiarEjercicio(config, nuevoId) {
  const ex = ejercicio(nuevoId);
  if (!ex) return config;
  return { ...config, exId: ex.id, nombre: ex.name, equipment: ex.equipment, target: ex.target };
}
