/* Calentamiento y discos: con qué peso empezar y qué poner a cada lado de la barra. */
import { sheet, num, esc } from './ui.js';
import { aPeso, unidad, enLibras } from './unidades.js';
import { nombreDe } from '../data/catalog.js';
import { t } from './idioma.js';

const BARRAS = { kg: [20, 15, 10], lb: [45, 35, 25] };
const DISCOS = { kg: [25, 20, 15, 10, 5, 2.5, 1.25], lb: [45, 35, 25, 10, 5, 2.5] };

/** Discos de un lado, del más grande al más pequeño. `falta` es lo que no se puede poner. */
export function discosPorLado(peso, barra, discos) {
  let lado = Math.round(((peso - barra) / 2) * 1000) / 1000;
  const lista = [];
  if (lado < 0) return { lista, falta: 0, menosQueBarra: true };
  for (const d of discos) {
    while (lado >= d - 0.001) { lista.push(d); lado -= d; }
  }
  return { lista, falta: Math.round(lado * 2 * 10) / 10, menosQueBarra: false };
}

/** Tres series cada vez más pesadas, sin cansarse antes de empezar. */
export function calentamiento(peso, paso, minimo = 0) {
  const series = [];
  for (const [parte, reps] of [[0.5, 8], [0.7, 5], [0.85, 3]]) {
    const p = Math.max(minimo, Math.round((peso * parte) / paso) * paso);
    if (p > 0 && p < peso && p !== series.at(-1)?.peso) series.push({ peso: p, reps });
  }
  return series;
}

let barraElegida = {};

/** @param {number|null} kilos peso de trabajo de hoy */
export function abrirDiscos(ej, kilos) {
  const u = unidad();
  const conBarra = /barbell/.test(ej.equipment || '');
  const paso = enLibras() ? 5 : 2.5;
  const deSerie = /ez/.test(ej.equipment || '') ? BARRAS[u][2] : BARRAS[u][0];
  let barra = barraElegida[u + ej.equipment] || deSerie;

  const hoja = sheet({
    title: t('Calienta antes de empezar'),
    body: `
      <p class="muted">${t('Haz estas series con poco peso antes de las de verdad. Así tu cuerpo llega preparado.')}</p>
      <p class="muted small">${esc(nombreDe(ej))}</p>
      <div class="field"><label for="d-peso">${t('¿Con cuánto peso vas a entrenar? ({u})', { u })}</label>
        <input class="input num" id="d-peso" type="number" inputmode="decimal" min="0" step="any" value="${kilos ? aPeso(kilos) : ''}" style="min-height:56px;font-size:1.4rem;text-align:center"></div>
      ${conBarra ? `<div class="field"><label>${t('¿Cuánto pesa la barra? La normal es la primera')}</label><div class="chips">
        ${BARRAS[u].map((b) => `<button class="chip ${b === barra ? 'on' : ''}" data-barra="${b}">${b} ${u}</button>`).join('')}</div></div>` : ''}
      <div id="d-res"></div>`,
  });
  const campo = hoja.el.querySelector('#d-peso');

  /** «Pon a cada lado: 10 + 1,25 kg», con los discos dibujados. */
  const discos = (peso) => {
    if (!conBarra) return '';
    const { lista, falta, menosQueBarra } = discosPorLado(peso, barra, DISCOS[u]);
    if (menosQueBarra) return `<p>${t('Pesa menos que la barra. Usa una barra más ligera o mancuernas.')}</p>`;
    if (!lista.length) return `<p>${t('Usa la barra sola, sin discos.')}</p>`;
    return `<p>${t('Pon a cada lado de la barra: {x}', { x: `<b>${lista.map((d) => num(d, 2)).join(' + ')} ${u}</b>` })}</p>
      <span class="discos" aria-hidden="true">${lista.map((d) => `<i style="--a:${0.45 + 0.55 * Math.sqrt(d / DISCOS[u][0])}">${num(d, 2)}</i>`).join('')}</span>
      ${falta ? `<p class="tiny faint">${t('Con estos discos te quedas a {n} de tu peso.', { n: `${num(falta, 2)} ${u}` })}</p>` : ''}`;
  };
  const fila = (n, texto, peso, fuerte) => `
    <div class="paso-calentar ${fuerte ? 'fuerte' : ''}">
      <span class="tag ${fuerte ? 'accent' : ''}">${n}</span>
      <div><b>${texto}</b>${discos(peso)}</div>
    </div>`;

  const refrescar = () => {
    const peso = Number(campo.value) || 0;
    const series = peso ? calentamiento(peso, paso, conBarra ? barra : 0) : [];
    hoja.el.querySelector('#d-res').innerHTML = !peso
      ? `<p class="muted small">${t('Escribe el peso que vas a usar.')}</p>`
      : `${series.map((s, i) => fila(i + 1, t('Haz {r} repeticiones con {p}', { r: s.reps, p: `${num(s.peso, 2)} ${u}` }), s.peso)).join('')}
         ${fila('✓', t('Ya puedes empezar con {p}', { p: `${num(peso, 2)} ${u}` }), peso, true)}`;
  };

  campo.addEventListener('input', refrescar);
  hoja.el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-barra]');
    if (!b) return;
    barra = Number(b.dataset.barra);
    barraElegida = { ...barraElegida, [u + ej.equipment]: barra };
    b.parentElement.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === b));
    refrescar();
  });
  refrescar();
}
