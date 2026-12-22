/**
 * Idioma de la app: español o inglés.
 *
 * Los textos se escriben en español en el código y `t()` los traduce con el
 * diccionario de `js/data/en.js`, cuya clave es el propio texto en español.
 * Así el código se sigue leyendo igual y una frase sin traducir sale en
 * español en vez de romperse. Los huecos van entre llaves: t('Serie {n}', { n }).
 *
 * El idioma se guarda aparte del estado para que valga desde la primera
 * pantalla, antes de tener perfil. Sin elegir, se usa el del dispositivo.
 */
import EN, { ES } from '../data/en.js';

const CLAVE = 'forja.idioma';
export const IDIOMAS = { es: 'Español', en: 'English' };

function detectar() {
  const guardado = localStorage.getItem(CLAVE);
  if (guardado && IDIOMAS[guardado]) return guardado;
  const del = (navigator.languages?.[0] || navigator.language || 'es').toLowerCase();
  return del.startsWith('es') ? 'es' : 'en';
}

let actual = detectar();
document.documentElement.lang = actual;

export const idioma = () => actual;
export const enIngles = () => actual === 'en';

/** Para fechas y números: 'es-ES' o 'en-GB'. */
export const locale = () => (actual === 'en' ? 'en-GB' : 'es-ES');

/** Cambia el idioma y recarga: así todo se vuelve a pintar ya traducido. */
export function cambiarIdioma(nuevo) {
  if (!IDIOMAS[nuevo] || nuevo === actual) return;
  localStorage.setItem(CLAVE, nuevo);
  location.reload();
}

function rellenar(texto, vars) {
  if (!vars) return texto;
  return texto.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

/** Traduce un texto escrito en español. */
export function t(es, vars) {
  // Los textos largos llevan una clave corta (AYUDA_LITE) y su versión en ES.
  const texto = actual === 'en' ? (EN[es] ?? ES[es]) : ES[es];
  if (texto == null) {
    // «Glúteos y piernas 2»: los días repetidos llevan número y se busca sin él.
    const m = /^(.+) (\d)$/.exec(es);
    if (m && actual === 'en' && EN[m[1]]) return `${EN[m[1]]} ${m[2]}`;
  }
  return rellenar(texto ?? es, vars);
}

/** Elige entre singular y plural: tn(n, '{n} serie', '{n} series'). */
export function tn(n, uno, varios, vars = {}) {
  return t(n === 1 ? uno : varios, { n, ...vars });
}
