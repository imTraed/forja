/**
 * Guía de uso: cinco pantallas que enseñan la app con sus propios botones, no
 * con párrafos. Sale sola la primera vez y se vuelve a abrir desde «Ayuda».
 */
import { S, guardar, rutinaActiva, siguienteDia, esLite } from '../store.js';
import { cargar, ejercicio, gifDe } from '../data/catalog.js';
import { esc } from './ui.js';
import { t } from './idioma.js';
import { nombreDia } from './dias.js';
import { unidad, enLibras } from './unidades.js';

const ICONOS = {
  hoy: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/>',
  entreno: '<path d="M12 5v14M5 12h14"/>',
  comida: '<path d="M6 3v8a2.5 2.5 0 0 0 5 0V3M8.5 11v10"/><path d="M17 3c-1.5 1.5-2 3.5-2 5.5s.7 3 2 3.5v9"/>',
  yo: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
};

export const fila = (icono, titulo, texto) => `
  <div class="guia-fila">
    <svg viewBox="0 0 24 24">${ICONOS[icono] || icono}</svg>
    <div><b>${titulo}</b><small>${texto}</small></div>
  </div>`;

function pantallas() {
  const casillas = `
    <div class="casillas" style="--n:4;margin:0 0 12px">
      <span class="casilla on">1</span><span class="casilla on">2</span><span class="casilla sig">3</span><span class="casilla">4</span>
    </div>`;
  const pesos = `
    <div class="stepper" style="margin-bottom:12px">
      <span class="icon-btn">−</span><span class="input num guia-num">${enLibras() ? 90 : 40} ${unidad()}</span><span class="icon-btn">+</span>
    </div>`;
  return [
    {
      dibujo: `<div class="guia-gif baja" data-gif></div><h3 class="guia-dia">${esc(siguienteDia(rutinaActiva()) ? nombreDia(siguienteDia(rutinaActiva())) : t('Hoy'))}</h3><div class="btn primary block lg guia-pulso">${t('Empezar')}</div>`,
      titulo: t('Tu entreno ya está listo'),
      texto: t('Entra en Hoy y toca Empezar. No tienes que preparar nada.'),
    },
    {
      dibujo: '<div class="guia-gif" data-gif></div>',
      titulo: t('Mira la imagen y haz lo mismo'),
      texto: t('Se mueve para enseñarte cada ejercicio, uno por uno.'),
    },
    {
      dibujo: `${esLite() ? casillas : pesos}<div class="btn primary block lg">✓ ${t('Serie hecha')}</div>`,
      titulo: t('Toca el botón al acabar'),
      texto: esLite()
        ? t('Haz las repeticiones que pone, para y toca Serie hecha. Eso es una serie.')
        : t('Haz las repeticiones, pon el peso que usaste y toca Serie hecha. Eso es una serie.'),
    },
    {
      dibujo: `<div class="guia-reloj">1:30</div><div class="bar"><i style="width:65%"></i></div>`,
      titulo: t('Descansa hasta que pite'),
      texto: t('El reloj empieza solo. Cuando pite, haz la siguiente serie.'),
    },
    {
      dibujo: fila('hoy', t('Hoy'), t('El entreno que te toca'))
        + fila('entreno', t('Entrenar'), t('Elegir otro entreno'))
        + fila('comida', t('Comida'), t('Cuánto y qué comer'))
        + fila('yo', t('Progreso'), t('Ver cómo mejoras')),
      titulo: t('Lo demás está abajo'),
      texto: t('¿Dudas? Toca Ayuda, arriba, en cualquier pantalla.'),
    },
  ];
}

export const guiaVista = () => !!S.ajustes.vistos?.guia;

/** Al acabar la guía se enseña lo demás; si se salta, saldrá la próxima vez. */
export const abrirGuia = () => abrirPasos(pantallas(), {
  clave: 'guia',
  nombre: t('Ayuda'),
  alAcabar: () => import('./novedades.js').then((n) => n.ofrecerNovedades()),
});

/** Pantallas que se pasan de una en una. `clave` es con la que se recuerda que ya se vieron. */
export function abrirPasos(lista, { clave, nombre, alAcabar } = {}) {
  if (document.querySelector('.guia')) return;
  let i = 0;
  let gif = '';
  const el = document.createElement('div');
  el.className = 'guia';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', nombre);
  document.body.appendChild(el);

  const ponerGif = () => {
    const hueco = el.querySelector('[data-gif]');
    if (hueco && gif) hueco.innerHTML = `<img src="${gif}" alt="">`;
  };
  const pintar = () => {
    const p = lista[i];
    const ultima = i === lista.length - 1;
    el.innerHTML = `
      <div class="guia-in">
        <button class="guia-saltar" data-cerrar ${ultima ? 'style="visibility:hidden"' : ''}>${t('Saltar')}</button>
        <div class="guia-dibujo">${p.dibujo}</div>
        <div class="guia-texto">
          <h2>${esc(p.titulo)}</h2>
          <p>${esc(p.texto)}</p>
        </div>
        <div class="puntos">${lista.map((_, k) => `<div class="dot ${k === i ? 'on' : ''}"></div>`).join('')}</div>
        <div class="row">
          ${i ? `<button class="btn quiet lg" data-atras>${t('Atrás')}</button>` : ''}
          <button class="btn primary lg grow" ${ultima ? 'data-cerrar' : 'data-sig'}>${ultima ? t('Entendido') : t('Siguiente')}</button>
        </div>
      </div>`;
    ponerGif();
    el.querySelector('.btn.primary.grow').focus({ preventScroll: true });
  };
  const cerrar = () => {
    S.ajustes.vistos = { ...(S.ajustes.vistos || {}), [clave]: true };
    guardar();
    removeEventListener('keydown', tecla);
    el.remove();
    if (i === lista.length - 1) alAcabar?.();
  };
  const tecla = (e) => { if (e.key === 'Escape') cerrar(); };
  addEventListener('keydown', tecla);
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-cerrar]')) return cerrar();
    if (e.target.closest('[data-sig]')) i++;
    else if (e.target.closest('[data-atras]')) i--;
    else return;
    pintar();
  });
  pintar();

  // El ejemplo es el primer ejercicio de tu propia rutina.
  cargar().then(() => {
    const ej = siguienteDia(rutinaActiva())?.ejercicios[0];
    gif = gifDe(ejercicio(ej?.exId) || ejercicio('0662'));
    ponerGif();
  }).catch(() => null);
}
