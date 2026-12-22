/**
 * Selector de versión Lite/Pro.
 *
 * Vive aparte porque lo usan la pantalla de Hoy y el arranque, y si lo dejaba
 * en app.js se montaba una importación circular.
 */
import { modoApp, cambiarModo } from '../store.js';
import { sheet, esc } from './ui.js';
import { t, tn, locale } from './idioma.js';

/**
 * Evento que avisa de que se cambió de versión. Lo escucha el arranque para
 * repintar todo, incluida la barra de pestañas, que en Lite tiene tres y en
 * Pro cinco. Se hace por evento y no llamando a app.js para no montar una
 * importación circular.
 */
export const EVENTO_MODO = 'forja:modo';

/**
 * Las dos versiones tienen las mismas pantallas: lo que cambia es cuánto
 * detalle se pide durante el entreno y de dónde salen los pesos.
 */
export function abrirSelectorModo() {
  const actual = modoApp();

  const opcion = (id, titulo, texto) => `
    <button class="list-item" data-modo="${id}" style="${actual === id ? 'border-color:var(--accent)' : ''}">
      <div class="body"><b>${esc(titulo)}</b><small>${esc(texto)}</small></div>
      ${actual === id ? `<span class="tag accent">${t('En uso')}</span>` : ''}
    </button>`;

  const hoja = sheet({
    title: t('¿Cómo quieres entrenar?'),
    body: `
      <p class="muted small">${t('Puedes cambiar cuando quieras, sin perder nada.')}</p>
      <div class="stack mt">
        ${opcion('lite', t('Solo seguir los ejercicios'), t('Sigues los ejercicios y ya. No apuntas nada.'))}
        ${opcion('pro', t('Apuntar mis pesos'), t('Apuntas el peso de cada serie y te digo cuándo subir.'))}
      </div>
`,
  });

  hoja.el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-modo]');
    if (!b) return;
    cambiarModo(b.dataset.modo);
    hoja.close();
    window.dispatchEvent(new Event(EVENTO_MODO));
  });
}
