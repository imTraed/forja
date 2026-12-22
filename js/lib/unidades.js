/**
 * Kilos y centímetros, o libras, pies y pulgadas.
 *
 * Por dentro todo se guarda siempre en kilos y centímetros; aquí se convierte
 * al enseñarlo y al leerlo. Así se puede cambiar de unidades cuando sea sin
 * tocar el historial.
 */
import { S } from '../store.js';
import { num } from './ui.js';
import { pais } from './pais.js';
import { t } from './idioma.js';

const LB = 2.20462262;
const PULGADA = 2.54;

export const UNIDADES = ['kg', 'lb'];

/** Las elegidas; si no se ha elegido, las habituales del país. */
export const unidad = () => S.ajustes.unidades || (['US', 'PR'].includes(pais()) ? 'lb' : 'kg');
export const enLibras = () => unidad() === 'lb';

const r1 = (n) => Math.round(n * 10) / 10;

/** Kilos guardados -> número en tus unidades, para enseñar o poner en un campo. */
export const aPeso = (kilos) => (kilos == null || kilos === '' ? kilos : enLibras() ? r1(kilos * LB) : kilos);
/** Número escrito en tus unidades -> kilos. */
export const dePeso = (n) => (enLibras() ? Number(n) / LB : Number(n));

/** 60 -> «60 kg» o «132,3 lb». */
export const kg = (kilos) => (kilos == null ? '—' : `${num(aPeso(kilos))} ${unidad()}`);

/* ---------- Largos: altura y medidas del cuerpo ---------- */

export const unidadLargo = () => (enLibras() ? 'in' : 'cm');
export const aLargo = (cm) => (cm == null ? null : enLibras() ? r1(cm / PULGADA) : r1(cm));
export const deLargo = (n) => (enLibras() ? Number(n) * PULGADA : Number(n));

const piesDe = (cm) => {
  const total = Math.round(cm / PULGADA);
  return [Math.floor(total / 12), total % 12];
};

export function alturaTexto(cm) {
  if (!cm) return '—';
  if (!enLibras()) return `${num(cm, 0)} cm`;
  const [ft, inch] = piesDe(cm);
  return `${ft}′ ${inch}″`;
}

/** Campo de altura: uno en centímetros, o dos en pies y pulgadas. */
export function alturaHTML(cm) {
  const campo = (id, valor, pista, nombre) => `<input class="input num" type="number" inputmode="numeric" min="0" data-altura="${id}" value="${valor}" placeholder="${pista}" aria-label="${nombre}" style="min-width:0">`;
  if (!enLibras()) {
    return `<div class="field grow"><label>${t('Altura (cm)')}</label>${campo('cm', cm ? Math.round(cm) : '', '170', t('Altura (cm)'))}</div>`;
  }
  const [ft, inch] = cm ? piesDe(cm) : ['', ''];
  return `<div class="field grow"><label>${t('Altura (pies / pulg.)')}</label>
    <div class="row" style="gap:6px">${campo('ft', ft, '5', t('Pies'))}${campo('in', inch, '7', t('Pulgadas'))}</div></div>`;
}

/** Lo escrito en `alturaHTML`, en centímetros. null si está vacío. */
export function leerAltura(root) {
  const v = (id) => root.querySelector(`[data-altura="${id}"]`)?.value ?? '';
  if (v('cm') !== '') return Number(v('cm'));
  if (v('ft') !== '') return r1((Number(v('ft')) * 12 + Number(v('in') || 0)) * PULGADA);
  return null;
}
