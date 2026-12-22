/* Hoja «Cómo se hace»: la usan Hoy, el entreno y quien necesite enseñar un ejercicio. */
import { sheet, esc } from './ui.js';
import { cargar, ejercicio, gifDe, imagenDe, SIN_FOTO } from '../data/catalog.js';
import { hojaEjercicio } from './propio.js';
import { t } from './idioma.js';
import { tTarget, tEquipo, tMusculo } from '../data/i18n.js';

/** Secundarios traducidos, sin repetir el principal ni entre ellos. */
function secundariosDe(ex, max) {
  const principal = tTarget(ex.target);
  return [...new Set((ex.secondary || []).map(tMusculo))].filter((m) => m !== principal).slice(0, max);
}

/** @param {() => void} [alCambiar] tras cambiar o borrar un ejercicio propio */
export async function verEjercicio(exId, alCambiar) {
  await cargar();
  const ex = ejercicio(exId);
  if (!ex) return;
  const hoja = sheet({
    title: ex.name,
    body: `
      <div class="ficha-media grande">
        ${ex.gif ? `<img src="${gifDe(ex)}" alt="" onerror="this.className='foto-ej';this.src='${imagenDe(ex)}';this.onerror=null">` : SIN_FOTO}
      </div>
      <div class="musculos">
        <span class="tag accent">${esc(tTarget(ex.target))}</span>
        ${secundariosDe(ex, 3).map((m) => `<span class="tag">${esc(m)}</span>`).join('')}
        <span class="tag">${esc(tEquipo(ex.equipment))}</span>
      </div>
      <ol class="pasos">
        ${ex.steps.map((p) => `<li>${esc(p)}</li>`).join('')}
      </ol>
      ${ex.propio ? `<button class="btn ghost block" data-editar>${t('Cambiar o borrar')}</button>` : ''}`,
  });
  const editar = hoja.el.querySelector('[data-editar]');
  if (editar) editar.onclick = () => { hoja.close(); hojaEjercicio({ id: ex.id, alGuardar: () => alCambiar?.() }); };
}
