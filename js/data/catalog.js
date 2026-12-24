/**
 * Catálogo de ejercicios: carga perezosa del JSON recortado (1 MB) y búsqueda.
 * Las imágenes y GIFs se sirven desde el repo original; el service worker los
 * va cacheando conforme se ven, y Ajustes permite precargar los de tu rutina.
 */
import { tEquipo, tTarget, familiaEquipo } from './i18n.js';
import { enIngles, t } from '../lib/idioma.js';
import { S } from '../store.js';
import { nombreClaro, nombreIngles } from './nombres.js';

const RAW = 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/';

export const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1);

let cache = null;
let cargando = null;
let porId = new Map();

export function cargado() {
  return cache != null;
}

export function cargar() {
  if (cache) return Promise.resolve(cache);
  if (!cargando) {
    const json = (url) => fetch(url).then((r) => {
      if (!r.ok) throw new Error(t('No se pudo cargar el catálogo ({n})', { n: r.status }));
      return r.json();
    });
    // En inglés se cargan además los nombres y pasos originales. El nombre en
    // español se conserva en `nameEs`: es el que usan las plantillas de rutina.
    cargando = Promise.all([json('js/data/exercises.min.json'), enIngles() ? json('js/data/exercises.en.json') : null])
      .then(([datos, en]) => {
        for (const e of datos) {
          e.nameEs = e.name;
          e.name = mayus(nombreClaro(e));
          const trad = en?.[e.id];
          if (trad) {
            e.name = mayus(nombreIngles(trad[0]));
            if (trad[1]?.length) e.steps = trad[1];
          }
        }
        cache = datos;
        porId = new Map(datos.map((e) => [e.id, e]));
        return cache;
      })
      .catch((e) => {
        cargando = null;
        throw e;
      });
  }
  return cargando;
}

/** Los creados por el usuario, con la misma forma que los del catálogo. */
const comoCatalogo = (e) => ({ ...e, nameEs: e.name, bodyPart: '', secondary: [], steps: [], gif: '', image: '', propio: true });
const propio = (id) => {
  const e = S.misEjercicios.find((x) => x.id === id);
  return e ? comoCatalogo(e) : null;
};

export const ejercicio = (id) => porId.get(id) || propio(id);

export const media = (ruta) => (ruta ? RAW + ruta : '');
export const gifDe = (ex) => media(ex?.gif);
export const imagenDe = (ex) => media(ex?.image);

/**
 * Foto pequeña para las listas. Es la fija: pesa 14 veces menos que la
 * animación, y cuarenta animaciones a la vez dejan sin fuelle a cualquier móvil.
 */
export const miniatura = (ex) => (ex?.image
  ? `<span class="thumb"><img class="foto-ej" src="${imagenDe(ex)}" alt="" loading="lazy" decoding="async" onerror="this.remove()"></span>`
  : SIN_FOTO);
export const SIN_FOTO = '<span class="thumb sin-foto"><svg viewBox="0 0 24 24"><path d="M6.5 8v8M17.5 8v8M3.5 10v4M20.5 10v4M6.5 12h11"/></svg></span>';

const sinAcentos = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/gu, '').toLowerCase();

/**
 * Puntúa lo "canónico" que es un ejercicio: penaliza variantes raras, versiones
 * y ejercicios unilaterales, para que las sugerencias automáticas sean las de
 * toda la vida y no "band one arm twisting chest press".
 */
export function calidad(ex) {
  let p = 0;
  const n = ex.nameEs || ex.name;
  // El catálogo está traducido al español: las marcas de variante rara también.
  if (/\(|v\.? ?\d|pov|female|male|masculino|femenino/.test(n)) p -= 4;
  if (/one arm|single leg|alternat|twisting|assisted|kneeling|on knees|un brazo|una pierna|un solo brazo|una sola pierna|altern|giro|asistid|de rodillas|arrodillad|con salto|pliométric|plyo/.test(n)) p -= 3;
  if (/^(barbell|dumbbell|lever|cable|smith)/.test(n) || /con (barra|mancuernas|palanca|cable)|smith/.test(n)) p += 2;
  if (familiaEquipo(ex.equipment) === 'band') p -= 2;
  p -= Math.floor(n.split(' ').length / 3);
  return p;
}

/**
 * Lo que no es entrenamiento de fuerza: estiramientos, movilidad, deportes de
 * golpeo, posturas de yoga… Sirven para buscar a mano, pero el generador y
 * las sugerencias de cambio no deben proponerlos como ejercicio de una rutina.
 */
const NO_ES_FUERZA = /estiramiento|estir(a|ar)|se estiran|tramo|boxeo|gancho|jab|patada|kickboxing|yoga|pose|postura|secuencia|masaje|rodillo|círculos|circulos|balanceo|movilidad|calentamiento|isométric|limpiaparabrisas|toque/;
export const esDeFuerza = (ex) => !!ex && !NO_ES_FUERZA.test(ex.nameEs || ex.name) && ex.target !== 'cardiovascular system';

/**
 * Busca en el catálogo. Todos los filtros son opcionales.
 * @param {object} o
 * @param {string} o.q            texto libre (nombre, músculo o material, en ES o EN)
 * @param {Set}    o.equipos      equipment permitidos
 * @param {string} o.target       músculo objetivo exacto
 * @param {string} o.bodyPart
 * @param {number} o.limite
 * @param {boolean} o.propios      incluir los creados por el usuario (siempre salen, tenga el material que tenga)
 */
const textos = new Map();   // el texto en el que se busca, ya sin acentos
function textoDe(ex) {
  if (ex.propio) return sinAcentos(`${ex.name} ${tTarget(ex.target)} ${tEquipo(ex.equipment)}`);
  let s = textos.get(ex.id);
  if (!s) {
    s = sinAcentos(`${ex.name} ${ex.nameEs || ''} ${ex.target} ${ex.equipment} ${ex.bodyPart} ${tTarget(ex.target)} ${tEquipo(ex.equipment)}`);
    textos.set(ex.id, s);
  }
  return s;
}

export function buscar({ q = '', equipos = null, target = null, bodyPart = null, limite = 60, propios = true } = {}) {
  if (!cache) return [];
  const términos = sinAcentos(q).split(/\s+/).filter(Boolean);
  const res = [];
  const mios = propios ? S.misEjercicios.filter((e) => !e.borrado).map(comoCatalogo) : [];
  for (const ex of [...mios, ...cache]) {
    if (target && ex.target !== target) continue;
    if (bodyPart && ex.bodyPart !== bodyPart) continue;
    if (!ex.propio && equipos && equipos.size && !equipos.has(ex.equipment)) continue;
    if (términos.length) {
      const heno = textoDe(ex);
      if (!términos.every((t) => heno.includes(t))) continue;
    }
    res.push(ex);
  }
  res.sort((a, b) => {
    if (a.propio !== b.propio) return a.propio ? -1 : 1;
    if (términos.length) {
      const ea = sinAcentos(a.name).startsWith(términos[0]) ? 1 : 0;
      const eb = sinAcentos(b.name).startsWith(términos[0]) ? 1 : 0;
      if (ea !== eb) return eb - ea;
    }
    return calidad(b) - calidad(a);
  });
  return res.slice(0, limite);
}

/** Busca por nombre exacto (los splits los referencian así). */
export function porNombre(nombre) {
  if (!cache) return null;
  return cache.find((e) => (e.nameEs || e.name) === nombre) || null;
}

/**
 * Alternativas para cambiar un ejercicio estancado: mismo músculo objetivo,
 * distinto material, ordenadas por lo canónicas que sean.
 */
export function alternativas(ex, equipos = null, limite = 8) {
  if (!cache || !ex) return [];
  const mios = S.misEjercicios.filter((e) => !e.borrado && e.id !== ex.id && e.target === ex.target).map(comoCatalogo);
  return [...mios, ...cache
    .filter((o) => o.id !== ex.id && o.target === ex.target && o.equipment !== ex.equipment
      && esDeFuerza(o) && (!equipos || !equipos.size || equipos.has(o.equipment)))
    .sort((a, b) => calidad(b) - calidad(a))].slice(0, limite);
}

/**
 * Nombre que se enseña de un ejercicio de rutina o sesión. Las rutinas guardan
 * el nombre del momento en que se crearon; si el catálogo está cargado, manda
 * el del catálogo, que va en el idioma elegido.
 */
export const nombreDe = (cfg) => ejercicio(cfg?.exId)?.name || mayus(cfg?.nombre || '');
