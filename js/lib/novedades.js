/**
 * Lo nuevo de la app, de comida y de ejercicio, contado una vez al entrar.
 * Cuando haya más cosas que contar, se cambian las pantallas y se sube VERSION.
 */
import { S } from '../store.js';
import { abrirPasos, guiaVista, fila } from './guia.js';
import { t } from './idioma.js';

const VERSION = 1;
const clave = `novedades${VERSION}`;
export const novedadesVistas = () => !!S.ajustes.vistos?.[clave];

const ICONOS = {
  foto: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  buscar: '<circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4.5 4.5"/>',
  escanear: '<path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"/><path d="M7 12h10"/>',
  calentar: '<path d="M12 3c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 1.5 1 2 2 2 0-3-1-5 1-9z"/>',
  notas: '<path d="M5 4h14v16H5zM8.5 9h7M8.5 13h7M8.5 17h4"/>',
  cambiar: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
  rutina: '<path d="M6.5 8v8M17.5 8v8M3.5 10v4M20.5 10v4M6.5 12h11"/>',
  crear: '<path d="M12 5v14M5 12h14"/>',
  compartir: '<path d="M12 15V4m0 0L8 8m4-4 4 4M5 13v7h14v-7"/>',
};

const pantallas = () => [
  {
    dibujo: `<div class="center" style="margin-bottom:14px"><span class="tag warn">${t('Nuevo · Beta')}</span></div>
      <div class="stat-grid two">
        <div class="stat hi"><b>24 g</b><span>${t('proteína')}</span></div><div class="stat"><b>63 g</b><span>${t('carbos')}</span></div>
        <div class="stat"><b>8 g</b><span>${t('grasas')}</span></div><div class="stat"><b>415</b><span>${t('kcal')}</span></div>
      </div><div class="btn primary block lg mt"><svg viewBox="0 0 24 24">${ICONOS.foto}</svg> ${t('Hacer foto')}</div>`,
    titulo: t('Haz una foto a tu plato'),
    texto: t('Te dice cuánta proteína, carbohidratos y grasa lleva. Está en Comida, en el botón Foto. Aún está en pruebas y puede fallar.'),
  },
  {
    dibujo: fila(ICONOS.escanear, t('¿Tiene envase? Escanéalo'), t('Pon el código de barras en el cuadrado'))
      + fila(ICONOS.buscar, t('¿No tiene? Búscalo'), t('Ejemplo: escribe «huevo» o «oreo»'))
      + fila(ICONOS.crear, t('Apúntalo con un toque'), t('El botón + añade una porción')),
    titulo: t('Apuntar comida es más fácil'),
    texto: t('Hay más de 500 alimentos, platos y marcas que salen sin internet.'),
  },
  {
    dibujo: fila(ICONOS.calentar, t('Calentar'), t('Con qué peso empezar y qué discos poner'))
      + fila(ICONOS.cambiar, t('Cambiar'), t('¿Máquina ocupada? Otro que trabaja lo mismo'))
      + fila(ICONOS.notas, t('Mis notas'), t('Escribe algo y saldrá la próxima vez')),
    titulo: t('Más ayuda mientras entrenas'),
    texto: t('Estos tres botones salen en cada ejercicio cuando empiezas tu entreno.'),
  },
  {
    dibujo: fila(ICONOS.rutina, t('Rutina a tu medida'), t('Elige qué zona quieres mejorar'))
      + fila(ICONOS.crear, t('Crear ejercicio'), t('Añade el que no esté en la lista'))
      + fila(ICONOS.compartir, t('Compartir como imagen'), t('En Progreso, toca un día entrenado')),
    titulo: t('Hazla tuya'),
    texto: t('¿Dudas? Toca Ayuda, arriba, en cualquier pantalla.'),
  },
];

export const abrirNovedades = () => abrirPasos(pantallas(), { clave, nombre: t('Novedades') });

/** Al entrar en la app, una sola vez, y nunca en mitad de un entreno. */
export function ofrecerNovedades() {
  if (guiaVista() && !novedadesVistas() && !S.sesionActiva) abrirNovedades();
}
