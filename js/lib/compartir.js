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
  const TITULO = "'Barlow Condensed'";
  await Promise.all([`800 100px ${TITULO}`, "400 40px 'Barlow'", "600 40px 'Barlow'"].map((f) => document.fonts.load(f).catch(() => null)));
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

  g.fillStyle = '#11100e';
  g.fillRect(0, 0, ANCHO, ALTO);
  g.fillStyle = '#ff4b2b';
  g.fillRect(0, 0, ANCHO, 14);
  g.beginPath();
  g.moveTo(MARGEN + 18, 96); g.lineTo(MARGEN + 46, 96); g.lineTo(MARGEN + 28, 158); g.lineTo(MARGEN, 158);
  g.fill();
  texto('FORJA', MARGEN + 64, 156, `800 78px ${TITULO}`, '#f2ebdf');
  texto(fechaCorta(sesion.fecha), ANCHO - MARGEN, 150, "400 40px 'Barlow'", '#a39b8e', 'right');
  texto(nombreDia(sesion).toUpperCase(), MARGEN, 320, `800 104px ${TITULO}`, '#f2ebdf');

  const series = sesion.ejercicios.reduce((n, e) => n + e.sets.length, 0);
  const movido = Math.round(aPeso(sesion.ejercicios.reduce((n, e) => n + e.sets.reduce((u, x) => u + (x.peso || 0) * x.reps, 0), 0)));
  const datos = [
    [duracion(sesion.duracion || 0), t('duración')],
    [String(series), t('series')],
    movido ? [movido.toLocaleString(locale()), t('{u} movidos', { u: unidad() })] : [String(sesion.ejercicios.length), t('ejercicios')],
  ];
  datos.forEach(([valor, nombre], i) => {
    const x = MARGEN + (util / 3) * i;
    texto(valor, x, 470, `800 88px ${TITULO}`, i ? '#f2ebdf' : '#ff4b2b', 'left', util / 3 - 20);
    texto(nombre, x, 522, "400 36px 'Barlow'", '#a39b8e', 'left', util / 3 - 20);
  });

  const caben = 6;
  const lista = sesion.ejercicios.slice(0, sesion.ejercicios.length > caben ? caben - 1 : caben);
  let y = 640;
  for (const e of lista) {
    const s = mejorSerie(e);
    g.fillStyle = '#34302a';
    g.fillRect(MARGEN, y - 58, util, 2);
    const dato = `${e.sets.length} × ${s.peso ? `${kg(s.peso)}` : `${num(s.reps)} reps`}`;
    texto(dato, ANCHO - MARGEN, y, "600 40px 'Barlow'", '#ff4b2b', 'right');
    texto(nombreDe(e), MARGEN, y, "600 42px 'Barlow'", '#f2ebdf', 'left', util - g.measureText(dato).width - 70);
    y += 96;
  }
  const resto = sesion.ejercicios.length - lista.length;
  if (resto) texto(tn(resto, 'y {n} ejercicio más', 'y {n} ejercicios más'), MARGEN, y, "400 38px 'Barlow'", '#a39b8e');
  texto('itraed.com/forja', MARGEN, ALTO - 70, "600 40px 'Barlow'", '#a39b8e');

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
