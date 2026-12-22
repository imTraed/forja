/**
 * Wikipedia: para frutas, verduras y platos que no están en la lista de la app.
 *
 * Muchos artículos en inglés traen una tabla con los valores por 100 g. Es
 * abierta y no pide clave, que en un repositorio público quedaría a la vista.
 * Las marcas no suelen tener tabla: de eso se ocupa Open Food Facts.
 */
import { idioma } from '../lib/idioma.js';
import { leerValores } from './off.js';

async function consultar(lengua, titulos, extra) {
  const corte = new AbortController();
  const reloj = setTimeout(() => corte.abort(), 8000);
  const datos = new URLSearchParams({
    action: 'query', format: 'json', formatversion: 2, origin: '*', redirects: 1, titles: titulos.join('|'), ...extra,
  });
  try {
    const r = await fetch(`https://${lengua}.wikipedia.org/w/api.php?${datos}`, { signal: corte.signal });
    if (!r.ok) throw new Error(String(r.status));
    return (await r.json()).query?.pages || [];
  } finally {
    clearTimeout(reloj);
  }
}

/** «kiwis» -> también «kiwi»: los artículos van en singular. */
function formas(texto) {
  const salen = [texto];
  if (/s$/i.test(texto)) salen.push(texto.slice(0, -1));
  if (/es$/i.test(texto)) salen.push(texto.slice(0, -2));
  return salen;
}

/** El trozo {{Nutritional value …}} entero, con las plantillas que lleve dentro. */
function tablaDe(articulo) {
  const inicio = articulo.search(/\{\{\s*(?:infobox )?nutritional value\b/i);
  if (inicio < 0) return null;
  let abiertas = 0;
  for (const m of articulo.slice(inicio).matchAll(/\{\{|\}\}/g)) {
    abiertas += m[0] === '{{' ? 1 : -1;
    if (!abiertas) return articulo.slice(inicio, inicio + m.index);
  }
  return null;
}

/** Los valores de la tabla por 100 g, o null si no trae lo suficiente. */
export function leerTabla(articulo) {
  const tabla = tablaDe(articulo);
  if (!tabla) return null;
  const campo = (nombre) => tabla.match(new RegExp(`\\|\\s*${nombre}\\s*=\\s*([^|\\n]*)`, 'i'))?.[1].trim() || '';
  const cifra = (nombre) => campo(nombre).match(/^\d+(?:\.\d+)?/)?.[0];

  // Casi todas son por 100 g; si dice otra cantidad que no se entiende, no vale.
  const porcion = campo('serving_size');
  const gramos = porcion ? Number(porcion.match(/(\d+(?:\.\d+)?)\s*(?:g\b|\|\s*g\b)/)?.[1]) : 100;
  if (!(gramos > 0)) return null;

  const n = {};
  for (const [clave, nombre] of [['energy-kcal', 'kcal'], ['energy-kj', 'kJ'], ['proteins', 'protein'], ['carbohydrates', 'carbs'], ['fat', 'fat']]) {
    const v = cifra(nombre);
    if (v != null) n[`${clave}_100g`] = (Number(v) * 100) / gramos;
  }
  const { completo, ...valores } = leerValores(n, null);
  return completo ? { ...valores, detalle: campo('name').replace(/'{2,}|\[\[|\]\]|<[^>]*>/g, '') } : null;
}

const yaBuscado = new Map();

/** El alimento con ese nombre, en una lista de uno o vacía. Lanza un error si no hay conexión. */
export async function buscarWikipedia(texto) {
  const q = texto.trim().toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (q.length < 3) return [];
  const clave = `${idioma()}|${q}`;
  if (yaBuscado.has(clave)) return yaBuscado.get(clave);

  let titulos = formas(q);
  if (idioma() !== 'en') {
    const paginas = await consultar('es', titulos, { prop: 'langlinks', lllang: 'en' });
    titulos = paginas.map((p) => p.langlinks?.[0]?.title).filter(Boolean);
  }
  const paginas = titulos.length ? await consultar('en', titulos, { prop: 'revisions', rvprop: 'content', rvslots: 'main' }) : [];
  const tabla = paginas.map((p) => leerTabla(p.revisions?.[0]?.slots?.main?.content || '')).find(Boolean);

  let lista = [];
  if (tabla) {
    const { detalle, ...valores } = tabla;
    lista = [{
      codigo: null,
      nombre: q[0].toUpperCase() + q.slice(1),
      // Lo que mide la tabla exactamente: puede ser «en almíbar» y no fresco.
      marca: detalle ? `Wikipedia: ${detalle}` : 'Wikipedia',
      imagen: '',
      ...valores,
      medidas: [],
      origen: 'wikipedia',
    }];
  }
  yaBuscado.set(clave, lista);
  return lista;
}
