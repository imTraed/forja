/**
 * De una foto a los alimentos que más se le parecen.
 *
 * Cada alimento de `comidas.json` tiene su vector en `foto.json`, sacado de su
 * nombre con el mismo modelo que mira la foto: gana el más parecido. Además se
 * compara con fotos de ejemplo y con las que tú ya confirmaste, y así aprende
 * cómo son tus platos.
 */
import { S, guardar } from '../store.js';

/** Lo que se baja la primera vez, entre el modelo y el motor. */
export const MEGAS = 60;
const LADO = 224;
const MAX_APRENDIDAS = 60;

const deBase64 = (b) => Int8Array.from(atob(b), (x) => x.charCodeAt(0) << 24 >> 24);
const aBase64 = (v) => btoa(String.fromCharCode(...new Uint8Array(v.buffer)));

function unitario(v) {
  let n = 0;
  for (const x of v) n += x * x;
  n = Math.sqrt(n) || 1;
  return Float32Array.from(v, (x) => x / n);
}
const trocear = (b, dim) => {
  const todo = deBase64(b);
  return Array.from({ length: todo.length / dim }, (_, i) => unitario(todo.subarray(i * dim, (i + 1) * dim)));
};
const parecido = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

let datos = null;
async function cargar() {
  if (datos) return datos;
  const d = await (await fetch('js/data/foto.json')).json();
  datos = {
    alimentos: d.alimentos,
    vectores: trocear(d.vectores, d.dim),
    nada: trocear(d.nada, d.dim),
    ejemplos: trocear(d.vectoresEjemplos, d.dim).map((v, i) => [d.ejemplos[i], v]),
  };
  return datos;
}

/** La foto encogida a como la quiere el modelo: 224 × 224 y valores de -1 a 1. */
function aPixeles(img) {
  let ancho = img.naturalWidth;
  let alto = img.naturalHeight;
  let origen = img;
  const lienzo = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high';
    x.drawImage(origen, 0, 0, w, h);
    return [c, x];
  };
  // De golpe perdería detalle: se baja a la mitad varias veces.
  while (Math.min(ancho, alto) > LADO * 2) {
    ancho = Math.round(ancho / 2);
    alto = Math.round(alto / 2);
    [origen] = lienzo(ancho, alto);
  }
  const { data } = lienzo(LADO, LADO)[1].getImageData(0, 0, LADO, LADO);
  const n = LADO * LADO;
  const px = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) px[k * n + i] = data[i * 4 + k] / 127.5 - 1;
  return px;
}

let obrero = null;
let turno = 0;

function mirar(pixeles, avance) {
  obrero ??= new Worker(new URL('./fotoIA.worker.js', import.meta.url), { type: 'module' });
  const id = ++turno;
  return new Promise((ok, mal) => {
    const soltar = () => { obrero?.removeEventListener('message', oir); obrero?.removeEventListener('error', romper); };
    const oir = ({ data }) => {
      if (data.pct != null) return avance?.(data.pct);
      if (data.id !== id) return;
      soltar();
      if (data.error) mal(new Error(data.error));
      else ok(unitario(data.vector));
    };
    // Si el hilo muere (sin memoria, navegador viejo) se empieza de cero la próxima.
    const romper = () => { soltar(); obrero?.terminate(); obrero = null; mal(new Error('hilo')); };
    obrero.addEventListener('message', oir);
    obrero.addEventListener('error', romper);
    obrero.postMessage({ id, pixeles }, [pixeles.buffer]);
  });
}

/** Deja libre la memoria del modelo al salir del apartado. */
export function soltarIA() {
  obrero?.terminate();
  obrero = null;
}

/**
 * Lo que puede ser: `{ claves, esComida, vector }`, con las claves (nombre del
 * alimento en `comidas.json`, o la que se le dio a `aprender`) de más a menos parecido.
 */
export async function reconocer(img, avance) {
  const [d, vector] = await Promise.all([cargar(), mirar(aPixeles(img), avance)]);
  const puntos = d.vectores.map((v) => parecido(v, vector));
  const comida = Math.max(...puntos);
  const nada = Math.max(...d.nada.map((v) => parecido(v, vector)));

  const mejor = {};
  let muyVista = false;
  for (const [clave, v] of [...d.ejemplos, ...aprendidas()]) {
    if (v.length !== vector.length) continue;
    const p = parecido(v, vector);
    if (p > 0.85) muyVista = true;
    mejor[clave] = Math.max(mejor[clave] || 0, p);
  }
  d.alimentos.forEach((a, i) => { if (mejor[a]) puntos[i] += Math.max(0, mejor[a] - 0.7); });

  // Lo que agregaste tú no tiene vector de nombre: parte de una nota normal y
  // sube, como los demás, cuanto más se parezca a tu foto.
  const base = [...puntos].sort((a, b) => b - a)[2];
  const conocidas = new Set(d.alimentos);
  const tuyas = Object.keys(mejor).filter((c) => !conocidas.has(c) && mejor[c] > 0.7).map((c) => [base + mejor[c] - 0.7, c]);

  const claves = [...d.alimentos.map((a, i) => [puntos[i], a]), ...tuyas].sort((a, b) => b[0] - a[0]).slice(0, 5).map(([, a]) => a);
  return { claves, esComida: muyVista || comida >= nada, vector };
}

/* ---------- Lo que aprende de ti ---------- */

const aprendidas = () => (S.comida.fotos || []).map((f) => [f.c, unitario(deBase64(f.v))]);

/** Guarda cómo se ve tu plato (números, no la foto) para acertar la próxima vez. */
export function aprender(clave, vector) {
  const m = Math.max(...vector.map(Math.abs));
  const v = aBase64(Int8Array.from(vector, (x) => Math.round((x / m) * 127)));
  S.comida.fotos = [...(S.comida.fotos || []), { c: clave, v }].slice(-MAX_APRENDIDAS);
  guardar();
}
