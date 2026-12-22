/* Hoja «Cómo se hace»: la usan Hoy, el entreno y quien necesite enseñar un ejercicio. */
import { sheet, esc } from './ui.js';
import { cargar, ejercicio, gifDe, imagenDe } from '../data/catalog.js';
import { tTarget, tEquipo, tMusculo } from '../data/i18n.js';

/** Secundarios traducidos, sin repetir el principal ni entre ellos. */
function secundariosDe(ex, max) {
  const principal = tTarget(ex.target);
  return [...new Set((ex.secondary || []).map(tMusculo))].filter((m) => m !== principal).slice(0, max);
}

export async function verEjercicio(exId) {
  await cargar();
  const ex = ejercicio(exId);
  if (!ex) return;
  sheet({
    title: ex.name,
    body: `
      <div class="ficha-media grande">
        <img src="${gifDe(ex)}" alt="" onerror="this.className='foto-ej';this.src='${imagenDe(ex)}';this.onerror=null">
      </div>
      <div class="musculos">
        <span class="tag accent">${esc(tTarget(ex.target))}</span>
        ${secundariosDe(ex, 3).map((m) => `<span class="tag">${esc(m)}</span>`).join('')}
        <span class="tag">${esc(tEquipo(ex.equipment))}</span>
      </div>
      <ol class="pasos">
        ${ex.steps.map((p) => `<li>${esc(p)}</li>`).join('')}
      </ol>`,
  });
}
