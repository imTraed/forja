/**
 * Open Food Facts: del código de barras a los macros.
 *
 * El código de barras no guarda calorías, solo un número. Ese número es la
 * llave para buscar en una base de datos, y esta es la única grande que es
 * gratis y no pide clave.
 *
 * Es colaborativa, así que hay productos incompletos y productos que no están
 * — sobre todo marcas locales. Por eso todo lo que devuelve se valida, y si no
 * aparece nada la app deja crear el producto a mano y lo guarda para siempre.
 */

const API = 'https://world.openfoodfacts.org/api/v2/product/';
const BUSCADOR = 'https://search.openfoodfacts.org/search';
const CAMPOS = [
  'code', 'product_name', 'product_name_es', 'generic_name_es', 'brands',
  'quantity', 'serving_size', 'serving_quantity', 'nutriments', 'image_front_small_url', 'nutriscore_grade',
].join(',');

/** Un código de barras válido es solo dígitos: EAN-8/13 o UPC-A/E. */
export function codigoValido(codigo) {
  return /^\d{8}$|^\d{12,14}$/.test(String(codigo).trim());
}

const numero = (v) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

const red1 = (n) => Math.round(n * 10) / 10;

/**
 * Lee las calorías y macros por 100 g de donde estén.
 *
 * Muchos productos, sobre todo los latinoamericanos, están a medias: solo
 * traen los datos por porción, solo los del producto preparado, o les falta
 * uno. Si el que falta se puede calcular con los demás, se calcula.
 */
export function leerValores(n, racion) {
  const lee = (clave) => numero(n[`${clave}_100g`])
    ?? (racion && numero(n[`${clave}_serving`]) != null ? (numero(n[`${clave}_serving`]) / racion) * 100 : null)
    ?? numero(n[`${clave}_prepared_100g`]);

  const kj = lee('energy-kj') ?? lee('energy');
  let kcal = lee('energy-kcal') ?? (kj != null ? kj / 4.184 : null);
  // Nada pasa de 900 kcal por 100 g (aceite puro): eran kilojulios.
  if (kcal > 950) kcal /= 4.184;

  const v = { p: lee('proteins'), c: lee('carbohydrates'), g: lee('fat') };
  const faltan = ['p', 'c', 'g'].filter((k) => v[k] == null);
  const POR_G = { p: 4, c: 4, g: 9 };
  const sumaDe = () => ['p', 'c', 'g'].reduce((s, k) => s + (v[k] || 0) * POR_G[k], 0);

  if (kcal == null && !faltan.length) kcal = sumaDe();
  // Si los demás ya suman más calorías de las que dice, hay algo mal copiado.
  else if (kcal != null && faltan.length === 1 && sumaDe() <= kcal * 1.1) {
    v[faltan[0]] = Math.max(0, (kcal - sumaDe()) / POR_G[faltan[0]]);
    faltan.pop();
  }

  return {
    completo: kcal != null && !faltan.length,
    kcal: kcal == null ? null : Math.round(kcal),
    p: v.p == null ? null : red1(v.p),
    c: v.c == null ? null : red1(v.c),
    g: v.g == null ? null : red1(v.g),
  };
}

/** "30 g", "1 vaso (200 ml)" -> 30, 200. */
const MEDIDAS_ENVASE = [
  [/([\d.]+)\s*(?:g|gr|gramos|ml)\b/i, 1],
  [/([\d.]+)\s*cl\b/i, 10],
  [/([\d.]+)\s*(?:kg|kilos?|l|lt|litros?)\b/i, 1000],
  // En Estados Unidos: onzas y libras.
  [/([\d.]+)\s*fl\.?\s*oz\b/i, 29.57],
  [/([\d.]+)\s*(?:oz|onzas?)\b/i, 28.35],
  [/([\d.]+)\s*(?:lbs?|libras?)\b/i, 453.6],
];
export function gramosDe(texto) {
  const limpio = String(texto || '').replace(/(\d),(\d)/g, '$1.$2');
  for (const [patron, factor] of MEDIDAS_ENVASE) {
    const n = numero(limpio.match(patron)?.[1]);
    if (n) return Math.round(n * factor);
  }
  return null;
}

/** «general-mills» -> «General Mills». Los nombres normales no se tocan. */
const marcaLimpia = (m) => (/^[a-z0-9]+(-[a-z0-9]+)*$/.test(m)
  ? m.split('-').map((x) => x[0].toUpperCase() + x.slice(1)).join(' ') : m);

/** Las calorías no salen de los macros: seguramente alguien los copió mal. */
export function dudoso(p) {
  if (p.origen !== 'off' || !(p.kcal > 30)) return false;
  return Math.abs(p.p * 4 + p.c * 4 + p.g * 9 - p.kcal) / p.kcal > 0.35;
}

/** Al formato del resto de la app: macros por 100 g. `completo` dice si se puede usar tal cual. */
function normalizar(p) {
  const racion = numero(p.serving_quantity) || gramosDe(p.serving_size);
  const { completo, ...valores } = leerValores(p.nutriments || {}, racion);
  // «Leche - Vita - Vita» -> «Leche - Vita»
  const nombre = [...new Set((p.product_name_es || p.product_name || p.generic_name_es || '').split(' - ').map((x) => x.trim()))].join(' - ');
  const marcas = Array.isArray(p.brands) ? p.brands.join(',') : (p.brands || '');
  const envase = gramosDe(p.quantity);

  return {
    completo: completo && !!nombre,
    producto: {
      codigo: String(p.code),
      nombre,
      marca: marcaLimpia(marcas.replace(/\bxx:/g, '').split(',')[0].trim()),
      imagen: p.image_front_small_url || '',
      ...valores,
      racion,
      medidas: [racion && ['porción', racion], envase && envase <= 1500 && envase !== racion && ['envase entero', envase]].filter(Boolean),
      origen: 'off',
    },
  };
}

/** Pide JSON sin quedarse esperando para siempre con mala cobertura. */
async function pedir(url, intentos = 2, ms = 12000) {
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), ms);
  try {
    const r = await fetch(url, { signal: corte.signal });
    if (r.status === 404) return null;
    if (r.ok) return await r.json();
    // La base está ocupada o frena las consultas seguidas: se espera y se repite.
    if (intentos < 2 || (r.status !== 429 && r.status < 500)) throw new Error(String(r.status));
  } finally {
    clearTimeout(reloj);
  }
  await new Promise((listo) => { setTimeout(listo, 2000); });
  return pedir(url, intentos - 1, ms);
}

/**
 * Los envases pequeños llevan un código corto (UPC-E) que en la base está
 * guardado en su forma larga.
 */
export function ampliarUpcE(codigo) {
  const m = /^([01])(\d{5})(\d)(\d)$/.exec(codigo);
  if (!m) return null;
  const [, s, d, u, control] = m;
  const cuerpo = u <= '2' ? `${d.slice(0, 2)}${u}0000${d.slice(2)}`
    : u === '3' ? `${d.slice(0, 3)}00000${d.slice(3)}`
      : u === '4' ? `${d.slice(0, 4)}00000${d[4]}`
        : `${d}0000${u}`;
  return `${s}${cuerpo}${control}`;
}

/**
 * Busca un código de barras. Con `sin-datos` también devuelve el producto,
 * para no tener que volver a escribir lo que sí se sabe.
 * @returns {Promise<{estado:'ok'|'sin-datos'|'no-encontrado'|'sin-red', producto?:object}>}
 */
export async function buscarCodigo(codigo) {
  if (!codigoValido(codigo)) return { estado: 'no-encontrado' };
  try {
    for (const c of [codigo, ampliarUpcE(codigo)].filter(Boolean)) {
      const datos = await pedir(`${API}${c}.json?fields=${CAMPOS}`);
      if (!datos?.product || datos.status === 0) continue;
      const { completo, producto } = normalizar(datos.product);
      producto.codigo = codigo;
      return { estado: completo ? 'ok' : 'sin-datos', producto };
    }
    return { estado: 'no-encontrado' };
  } catch {
    // Sin conexión en el súper es lo normal: no es un fallo de la app.
    return { estado: 'sin-red' };
  }
}

const yaBuscado = new Map();
/** Si la base está caída no se la espera en cada búsqueda: se reintenta al rato. */
let caidaHasta = 0;

/**
 * Productos de marca por su nombre, primero los que se venden en tu país.
 * Lanza un error si no hay conexión.
 */
export async function buscarNombre(texto, pais = null) {
  const q = texto.trim().toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (q.length < 3) return [];
  if (yaBuscado.has(q)) return yaBuscado.get(q);
  if (Date.now() < caidaHasta) throw new Error('caida');
  const consulta = async (c) => {
    let datos;
    try {
      datos = await pedir(`${BUSCADOR}?q=${encodeURIComponent(c)}&langs=es,en&page_size=40&fields=${CAMPOS}`, 2, 7000);
    } catch (e) {
      if (navigator.onLine) caidaHasta = Date.now() + 120000;
      throw e;
    }
    if (!datos?.hits) throw new Error('sin resultados');
    return datos.hits;
  };
  const hits = pais ? await consulta(`${q} countries:"en:${pais}"`) : [];
  // Con pocos de tu país se completa con los del resto del mundo.
  if (hits.length < 12) hits.push(...await consulta(q));
  const vistos = new Set();
  const lista = hits.map(normalizar)
    .filter((x) => x.completo)
    .map((x) => x.producto)
    .filter((x) => {
      const clave = `${x.nombre}|${x.marca}|${x.kcal}`.toLowerCase();
      return !vistos.has(clave) && vistos.add(clave);
    })
    .slice(0, 20);
  yaBuscado.set(q, lista);
  return lista;
}

/**
 * Qué es sobre todo un alimento, según de dónde salen sus calorías.
 * @returns {'proteina'|'carbos'|'grasa'|'mezcla'|'ligero'}
 */
export function tipoDe(x) {
  if (!(x.kcal >= 10)) return 'ligero';
  const partes = [['proteina', x.p * 4], ['carbos', x.c * 4], ['grasa', x.g * 9]].sort((a, b) => b[1] - a[1]);
  const total = partes.reduce((s, [, k]) => s + k, 0);
  return total > 0 && partes[0][1] / total >= 0.5 ? partes[0][0] : 'mezcla';
}

/** Macros de una cantidad concreta de un producto guardado por 100 g. */
export function macrosDe(producto, gramos) {
  const k = (Number(gramos) || 0) / 100;
  return {
    kcal: producto.kcal * k,
    p: producto.p * k,
    c: producto.c * k,
    g: producto.g * k,
  };
}
