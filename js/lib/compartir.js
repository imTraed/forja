/* El entreno en una imagen, para mandarla o subirla. Se dibuja en el móvil. */
import { toast, num, fechaCorta, duracion } from './ui.js';
import { aPeso, unidad, kg } from './unidades.js';
import { nombreDia } from './dias.js';
import { nombreDe } from '../data/catalog.js';
import { t, tn, locale } from './idioma.js';

const ANCHO = 1080;
const ALTO = 1350;
const MARGEN = 84;

/** Recorta con «…» lo que no quepa. */
function ajustado(g, texto, ancho) {
  if (g.measureText(texto).width <= ancho) return texto;
  let s = texto;
  while (s && g.measureText(`${s}…`).width > ancho) s = s.slice(0, -1);
  return `${s.trim()}…`;
}

const mejorSerie = (e) => e.sets.reduce((a, b) => ((b.peso || 0) > (a.peso || 0) || ((b.peso || 0) === (a.peso || 0) && b.reps > a.reps) ? b : a));

async function dibujar(sesion) {
  const TITULO = "'Forja Titulos'";
  await Promise.all([`400 100px ${TITULO}`, "600 40px 'Figtree'"].map((f) => document.fonts.load(f, 'F5').catch(() => null)));
  const lienzo = document.createElement('canvas');
  lienzo.width = ANCHO;
  lienzo.height = ALTO;
  const g = lienzo.getContext('2d');
  const util = ANCHO - MARGEN * 2;
  const texto = (s, x, y, fuente, color, lado = 'left', max = util) => {
    g.font = fuente;
    g.fillStyle = color;
    g.textAlign = lado;
    g.fillText(ajustado(g, s, max), x, y);
  };

  /** Título al tamaño que quepa: la letra es muy ancha. */
  const titulo = (s, x, y, alto, color, max = util) => {
    g.font = `${alto}px ${TITULO}`;
    texto(s, x, y, `${Math.min(alto, Math.floor((alto * max) / g.measureText(s).width))}px ${TITULO}`, color, 'left', max + 2);
  };

  g.fillStyle = '#ead9b8';
  g.fillRect(0, 0, ANCHO, ALTO);
  g.fillStyle = '#a3292b';
  g.beginPath();
  g.roundRect(0, -80, ANCHO, 660, 80);
  g.fill();
  titulo('FORJA', MARGEN, 140, 58, '#fdf6e0');
  texto(fechaCorta(sesion.fecha), ANCHO - MARGEN, 138, "700 40px 'Figtree'", '#f7dcc8', 'right');
  titulo(nombreDia(sesion).toUpperCase(), MARGEN, 310, 104, '#fdf6e0');

  const series = sesion.ejercicios.reduce((n, e) => n + e.sets.length, 0);
  const movido = Math.round(aPeso(sesion.ejercicios.reduce((n, e) => n + e.sets.reduce((u, x) => u + (x.peso || 0) * x.reps, 0), 0)));
  const datos = [
    [duracion(sesion.duracion || 0), t('duración')],
    [String(series), t('series')],
    movido ? [movido.toLocaleString(locale()), t('{u} movidos', { u: unidad() })] : [String(sesion.ejercicios.length), t('ejercicios')],
  ];
  datos.forEach(([valor, nombre], i) => {
    const x = MARGEN + (util / 3) * i;
    titulo(valor, x, 450, 76, '#fdf6e0', util / 3 - 28);
    texto(nombre, x, 506, "700 36px 'Figtree'", '#f7dcc8', 'left', util / 3 - 20);
  });

  const caben = 6;
  const lista = sesion.ejercicios.slice(0, sesion.ejercicios.length > caben ? caben - 1 : caben);
  let y = 690;
  for (const e of lista) {
    const s = mejorSerie(e);
    g.fillStyle = '#c9b084';
    if (y > 690) g.fillRect(MARGEN, y - 62, util, 3);
    const dato = `${e.sets.length} × ${s.peso ? `${kg(s.peso)}` : `${num(s.reps)} reps`}`;
    texto(dato, ANCHO - MARGEN, y, "700 40px 'Figtree'", '#a3292b', 'right');
    texto(nombreDe(e), MARGEN, y, "700 42px 'Figtree'", '#4a1216', 'left', util - g.measureText(dato).width - 70);
    y += 96;
  }
  const resto = sesion.ejercicios.length - lista.length;
  if (resto) texto(tn(resto, 'y {n} ejercicio más', 'y {n} ejercicios más'), MARGEN, y, "600 38px 'Figtree'", '#774a41');
  texto('itraed.com/forja', MARGEN, ALTO - 70, "700 40px 'Figtree'", '#774a41');

  return new Promise((ok) => { lienzo.toBlob(ok, 'image/png'); });
}

function descargar(blob, nombre) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast(t('Imagen guardada'), 'ok');
}

export async function compartirSesion(sesion) {
  const blob = await dibujar(sesion);
  const nombre = `forja-${sesion.fecha}.png`;
  const archivo = new File([blob], nombre, { type: 'image/png' });
  if (!navigator.canShare?.({ files: [archivo] })) return descargar(blob, nombre);
  try {
    await navigator.share({ files: [archivo] });
  } catch (e) {
    if (e.name !== 'AbortError') descargar(blob, nombre);   // cerrar el menú no es un fallo
  }
}
