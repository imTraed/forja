/* Utilidades de interfaz: render, hojas inferiores, avisos y formato. */
import { t, tn, locale, idioma } from './idioma.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** Escapa texto para interpolar en plantillas sin abrir un XSS con datos propios. */
export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

const oyentes = new WeakMap();

/**
 * Un único listener por elemento y tipo de evento.
 *
 * Las vistas se repintan sustituyendo el innerHTML de #view, que es siempre el
 * mismo nodo: sin esto, cada repintado añadiría otro listener y un solo toque
 * acabaría ejecutando la acción decenas de veces.
 */
export function on(root, evento, fn) {
  const mapa = oyentes.get(root) || {};
  if (mapa[evento]) root.removeEventListener(evento, mapa[evento]);
  root.addEventListener(evento, fn);
  mapa[evento] = fn;
  oyentes.set(root, mapa);
}

/** Delegación de clics: cualquier elemento con data-act dispara handlers[act]. */
export function acts(root, handlers) {
  on(root, 'click', (e) => {
    const node = e.target.closest('[data-act]');
    if (!node || !root.contains(node)) return;
    const fn = handlers[node.dataset.act];
    if (!fn) return;
    e.preventDefault();
    fn(node, e);
  });
}

const MAX_AVISOS = 3;

/** Cada aviso lleva su propio temporizador: si compartieran uno, el nuevo
 *  cancelaría el cierre del anterior y se quedarían apilados en pantalla. */
function programarCierre(el) {
  clearTimeout(el.cierre);
  el.cierre = setTimeout(() => el.remove(), 2600);
}

export function toast(msg, kind = '') {
  const root = $('#toast-root');

  // Repetir el mismo aviso no lo duplica: solo le da más tiempo en pantalla.
  const repetido = [...root.children].find((n) => n.textContent === msg);
  if (repetido) return programarCierre(repetido);

  while (root.children.length >= MAX_AVISOS) root.firstElementChild.remove();

  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  root.appendChild(el);
  programarCierre(el);
}

/**
 * Hoja inferior. `body` es HTML; devuelve { el, close } para que quien la abre
 * enganche sus propios eventos dentro.
 */
export function sheet({ title = '', body = '', onClose } = {}) {
  const back = document.createElement('div');
  back.className = 'sheet-back';
  back.innerHTML = `
    <div class="sheet">
      <div class="sheet-grip"></div>
      <button class="sheet-x" data-x aria-label="${t('Cerrar')}">×</button>
      ${title ? `<h3>${esc(title)}</h3>` : ''}
      <div class="sheet-body">${body}</div>
    </div>`;
  const close = () => {
    back.remove();
    onClose?.();
  };
  back.addEventListener('click', (e) => {
    if (e.target === back || e.target.closest('[data-x]')) close();
  });
  $('#sheet-root').appendChild(back);
  return { el: back, body: $('.sheet-body', back), close };
}

/** Confirmación con dos botones. Resuelve a true/false. */
export function confirmar(title, texto, okLabel = t('Confirmar'), peligro = true) {
  return new Promise((resolve) => {
    let done = false;
    const s = sheet({
      title,
      body: `
        <p class="muted small">${esc(texto)}</p>
        <div class="stack mt">
          <button class="btn ${peligro ? 'danger' : 'primary'} block" data-ok>${esc(okLabel)}</button>
          <button class="btn quiet block" data-no>${t('Cancelar')}</button>
        </div>`,
      onClose: () => { if (!done) resolve(false); },
    });
    s.el.addEventListener('click', (e) => {
      if (e.target.closest('[data-ok]')) { done = true; s.close(); resolve(true); }
      if (e.target.closest('[data-no]')) { done = true; s.close(); resolve(false); }
    });
  });
}

/* ---------- Formato ---------- */

export const hoyISO = () => new Date().toLocaleDateString('sv');    // YYYY-MM-DD local
export const isoDe = (d) => new Date(d).toLocaleDateString('sv');

export function fechaCorta(iso) {
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
}

export function diasEntre(a, b) {
  const ms = new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`);
  return Math.round(ms / 86400000);
}

/** 1.5 -> "1,5"  ·  60 -> "60" */
export function num(n, dec = 1) {
  if (n == null || Number.isNaN(n)) return '—';
  const r = Math.round(n * 10 ** dec) / 10 ** dec;
  return idioma() === 'en' ? String(r) : String(r).replace('.', ',');
}

/** Los pesos salen en kilos o en libras, según lo elegido. */
export { kg } from './unidades.js';

export function mmss(seg) {
  const s = Math.max(0, Math.round(seg));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function duracion(ms) {
  const min = Math.round(ms / 60000);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
}

/** Redondea al múltiplo de `paso` más cercano (2,5 kg de la barra, etc.). */
export function alPaso(peso, paso) {
  if (!paso) return Math.round(peso * 2) / 2;
  return Math.round(peso / paso) * paso;
}

/** La cifra protagonista de una pantalla. Lo que significa va siempre al lado. */
export const gigante = (n) => `<b class="gigante" style="--c:${String(n).length}">${n}</b>`;

/** Un tramo por ejercicio; cada valor va de 0 a 1. */
export const tramos = (valores) => `<div class="tramos" aria-hidden="true">${valores.map((x) => `<i><u style="width:${Math.round(Math.min(1, x) * 100)}%"></u></i>`).join('')}</div>`;
