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
];

export const llano = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

let datos = null;
let lista = null;

export async function cargarComidas() {
  try {
    datos ??= await (await fetch('js/data/comidas.json')).json();
    const { grupos, nombres } = datos;
    // Cada país llama a las cosas a su manera; se encuentra por cualquiera.
    const suyos = nombres[pais()] || nombres['*'];
    const todos = Object.values(nombres);
    lista = grupos.flatMap(([grupo, alimentos]) => alimentos.map(([es, en, kcal, p, c, g, medidas, aprox]) => ({
      grupo,
      codigo: null,
      nombre: idioma() === 'en' ? en : suyos[es] || es,
      texto: llano([es, en, ...new Set(todos.map((n) => n[es]).filter(Boolean))].join(' ')),
      marca: '',
      imagen: '',
      kcal, p, c, g, medidas,
      aprox: !!aprox,
      origen: 'lista',
    })));
  } catch { /* sin la lista se sigue pudiendo escanear y buscar en internet */ }
}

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
  const orden = (g) => (g === propio ? 0 : REGIONES.has(g) ? 2 : 1);
  return [...grupos]
    .map(([nombre, xs]) => ({
      nombre,
      region: REGIONES.has(nombre),
      plegado: orden(nombre) === 2,
      items: xs.sort((a, b) => a.nombre.localeCompare(b.nombre, locale())),
    }))
    .sort((a, b) => orden(a.nombre) - orden(b.nombre));
}

export function buscarEnLista(q, max = 12) {
  const palabras = palabrasDe(q);
  if (!palabras.length || !lista) return [];
  const propio = PAISES[pais()]?.[2];
  const directo = (x) => (llano(x.nombre).startsWith(palabras[0]) ? 0 : x.texto.includes(palabras[0]) ? 1 : 2);
  return lista.filter((x) => encaja(x.texto, palabras))
    .sort((a, b) => directo(a) - directo(b) || (b.grupo === propio) - (a.grupo === propio) || a.nombre.length - b.nombre.length)
    .slice(0, max);
}
