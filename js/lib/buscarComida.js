/**
 * Buscar comida por su nombre en la lista que viene con la app: alimentos y
 * platos sin código de barras. Funciona sin conexión.
 */
import { idioma, locale } from './idioma.js';
import { pais, PAISES } from './pais.js';

/** El mismo alimento cambia de nombre según el país. */
const SINONIMOS = [
  ['guineo', 'banana', 'banano', 'cambur', 'platano'],
  ['frejol', 'frejoles', 'frijol', 'frijoles', 'poroto', 'porotos', 'judias', 'alubias', 'menestra'],
  ['choclo', 'maiz', 'elote'],
  ['aguacate', 'palta'],
  ['frutilla', 'frutillas', 'fresa', 'fresas'],
  ['papa', 'papas', 'patata', 'patatas'],
  ['camote', 'batata', 'boniato'],
  ['durazno', 'melocoton'],
  ['mani', 'cacahuete', 'cacahuate'],
  ['jugo', 'zumo'],
  ['camarones', 'camaron', 'gambas', 'langostinos'],
  ['res', 'ternera', 'vaca'],
  ['vainitas', 'ejotes', 'judias verdes'],
  ['cola', 'refresco', 'gaseosa', 'coca'],
  ['canguil', 'palomitas', 'crispetas', 'pochoclo'],
  ['torta', 'pastel', 'tarta', 'bizcocho'],
  ['zapallo', 'calabaza', 'auyama'],
  ['zucchini', 'calabacin'],
  ['arvejas', 'guisantes', 'chicharos'],
  ['mantequilla', 'manteca', 'crema'],
  ['tocino', 'bacon', 'panceta'],
  ['pancake', 'tortitas', 'panqueque', 'hotcake'],
  ['piña', 'pina', 'anana'],
  ['remolacha', 'betabel'],
  ['pepinillo', 'pepino'],
  ['panela', 'piloncillo', 'papelon'],
  ['pavo', 'guajolote'],
  ['soya', 'soja'],
  ['yogur', 'yogurt'],
  ['funda', 'bolsa'],
  ['sanduche', 'sandwich', 'sanguche', 'bocadillo', 'emparedado', 'bocata'],
];

export const llano = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

let datos = null;
let lista = null;
let marcas = null;
const GRUPO_MARCAS = 'Productos de marca';

export async function cargarComidas() {
  try {
    datos ??= await (await fetch('js/data/comidas.json')).json();
    const { grupos, nombres } = datos;
    // Cada país llama a las cosas a su manera; se encuentra por cualquiera.
    const suyos = nombres[pais()] || nombres['*'];
    const todos = Object.values(nombres);
    lista = grupos.flatMap(([grupo, alimentos]) => alimentos.map(([es, en, kcal, p, c, g, medidas, aprox]) => ({
      grupo,
      clave: es,
      codigo: null,
      nombre: idioma() === 'en' ? en : suyos[es] || es,
      texto: llano([es, en, ...new Set(todos.map((n) => n[es]).filter(Boolean))].join(' ')),
      marca: '',
      imagen: '',
      kcal, p, c, g, medidas,
      aprox: !!aprox,
      origen: 'lista',
    })));
    lista.push(...await cargarMarcas());
  } catch { /* sin la lista se sigue pudiendo escanear y buscar en internet */ }
}

/** Productos de marca que vienen dentro de la app, para no depender de internet. */
async function cargarMarcas() {
  try {
    marcas ??= (await (await fetch('js/data/marcas.json')).json()).productos;
    return marcas.map(([nombre, marca, kcal, p, c, g, medidas, otros, aprox]) => ({
      grupo: GRUPO_MARCAS,
      codigo: null,
      nombre,
      texto: llano([nombre, marca, otros].join(' ')),
      marca,
      imagen: '',
      kcal, p, c, g, medidas,
      aprox: !!aprox,
      origen: 'lista',
    }));
  } catch { return []; }
}

/** Un alimento de la lista por su nombre de `comidas.json`, sea cual sea el idioma. */
export const porClave = (clave) => lista?.find((x) => x.clave === clave) || null;

const variantes = (palabra) => {
  const grupo = SINONIMOS.find((s) => s.includes(palabra));
  return grupo ? [palabra, ...grupo] : [palabra];
};

/** ¿Está cada palabra escrita (o un sinónimo) al empezar alguna del texto? */
function encaja(texto, palabras) {
  const partes = ` ${texto.replace(/[(),/]/g, ' ')}`;
  return palabras.every((p) => variantes(p).some((v) => partes.includes(` ${v}`)));
}

const palabrasDe = (q) => llano(q).split(/\s+/).filter((p) => p && !['de', 'con', 'y', 'la', 'el', 'a', 'of', 'with'].includes(p));

/** Filtra tus productos con las mismas reglas que la lista. */
export function filtrar(productos, q) {
  const palabras = palabrasDe(q);
  if (!palabras.length) return productos;
  return productos.filter((x) => encaja(llano(`${x.nombre} ${x.marca || ''}`), palabras));
}

const REGIONES = new Set(Object.values(PAISES).map((p) => p[2]).filter(Boolean));

/**
 * La lista entera, por grupos y en orden alfabético. Los platos de tu país van
 * primero; los de otros, al final y plegados.
 */
export function listaPorGrupos() {
  const grupos = new Map();
  for (const x of lista || []) grupos.set(x.grupo, [...(grupos.get(x.grupo) || []), x]);
  const propio = PAISES[pais()]?.[2];
  const orden = (g) => (g === propio ? 0 : REGIONES.has(g) || g === GRUPO_MARCAS ? 2 : 1);
  return [...grupos]
    .map(([nombre, xs]) => ({
      nombre,
      region: REGIONES.has(nombre),
      plegado: orden(nombre) === 2,
      items: xs.sort((a, b) => a.nombre.localeCompare(b.nombre, locale())),
    }))
    .sort((a, b) => orden(a.nombre) - orden(b.nombre));
}

/** ¿Se escriben igual salvo una letra cambiada, de más o de menos? */
function casiIgual(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y;
}

/**
 * Cuando nada tiene todas las palabras: lo que tiene alguna, aunque esté mal
 * escrita. Cuentan más las primeras, que suelen decir qué es («helado
 * pingüino sánduche» es ante todo un helado).
 */
export function buscarParecidos(q, max = 6) {
  const palabras = palabrasDe(q).filter((p) => p.length > 2);
  if (!palabras.length || !lista) return [];
  const partesDe = (x) => x.texto.split(/[^a-z0-9]+/).filter((p) => p.length > 2);
  // Solo se perdona una letra si la palabra no existe: «helado» no es «pelado».
  const existe = new Set(palabras.filter((p) => lista.some((x) => partesDe(x).some((w) => w.startsWith(p)))));
  const puntos = (x) => {
    const partes = partesDe(x);
    return palabras.reduce((s, p, i) => {
      const formas = variantes(p);
      const vale = partes.some((w) => formas.some((v) => w.startsWith(v))) ? 1
        : p.length > 4 && !existe.has(p) && partes.some((w) => casiIgual(p, w)) ? 0.8 : 0;
      return s + vale * (palabras.length - i + 1);
    }, 0);
  };
  return lista.map((x) => [puntos(x), x]).filter(([n]) => n > 0)
    .sort((a, b) => b[0] - a[0] || a[1].nombre.length - b[1].nombre.length)
    .slice(0, max).map(([, x]) => x);
}

export function buscarEnLista(q, max = 12) {
  const palabras = palabrasDe(q);
  if (!palabras.length || !lista) return [];
  const propio = PAISES[pais()]?.[2];
  const directo = (x) => (llano(x.nombre).startsWith(palabras[0]) ? 0 : x.texto.includes(palabras[0]) ? 1 : 2);
  return lista.filter((x) => encaja(x.texto, palabras))
    .sort((a, b) => directo(a) - directo(b) || (a.grupo === GRUPO_MARCAS) - (b.grupo === GRUPO_MARCAS) || (b.grupo === propio) - (a.grupo === propio) || a.nombre.length - b.nombre.length)
    .slice(0, max);
}
