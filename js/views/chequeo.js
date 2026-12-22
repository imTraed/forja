/* Chequeo semanal del modo lite: cuatro números y sigues teniendo progresión. */
import { guardarChequeo, rutinaActiva, ultimoChequeo } from '../store.js';
import { aPeso, dePeso, unidad } from '../lib/unidades.js';
import { acts, esc, toast, sheet, num, kg, fechaCorta, diasEntre, hoyISO } from '../lib/ui.js';
import { preguntas, aZonas, comparar } from '../engine/chequeo.js';
import { cargar as cargarCatalogo, ejercicio, miniatura } from '../data/catalog.js';
import { nombreDe } from '../data/catalog.js';
import { tEquipo } from '../data/i18n.js';
import { t, tn, locale } from '../lib/idioma.js';

let ctx = null;

export async function render(c) {
  ctx = c;
  await cargarCatalogo();
  pintar();
}

function pintar() {
  const rutina = rutinaActiva();
  const lista = preguntas(rutina);
  const previo = ultimoChequeo();
  const desde = previo ? diasEntre(previo.fecha, hoyISO()) : null;

  if (!lista.length) {
    ctx.view.innerHTML = `
      <div class="empty">
        <h3>${t('Primero necesitas una rutina')}</h3>
        <p class="small">${t('Así sé qué ejercicios haces.')}</p>
        <button class="btn primary mt" data-act="rutinas">${t('Crear rutina')}</button>
      </div>`;
    return acts(ctx.view, { rutinas: () => ctx.ir('/rutinas') });
  }

  ctx.view.innerHTML = `
    <h2 class="page-title">${t('¿Vas a más?')}</h2>
    <p class="page-sub">
      ${previo
    ? tn(desde, 'La última vez fue hace {n} día. Si no sabes alguno, déjalo vacío.', 'La última vez fue hace {n} días. Si no sabes alguno, déjalo vacío.')
    : t('Tardas medio minuto. Si no sabes alguno, déjalo vacío.')}
    </p>

    <div class="stack">
      ${lista.map((p) => {
    const ex = ejercicio(p.ej.exId);
    return `
        <div class="card" style="margin:0">
          <div class="row" style="gap:12px;align-items:center">
            ${miniatura(ex)}
            <div style="min-width:0;flex:1">
              <div class="eyebrow mb0">${esc(t(p.nombre))}</div>
              <b class="small truncate" style="display:block">${esc(nombreDe(p.ej))}</b>
              <small class="faint">${esc(tEquipo(p.ej.equipment))} · ${t('unas {n} repeticiones', { n: p.reps })}</small>
            </div>
          </div>
          <div class="row" style="gap:8px;margin-top:12px;align-items:center">
            <input class="input num grow respuesta" data-zona="${p.zona}" type="number" inputmode="decimal" step="0.5"
                   value="${aPeso(p.ultimo) ?? ''}" placeholder="—"
                   style="min-height:54px;font-size:1.25rem;text-align:center">
            <span class="muted small" style="flex:none">${unidad()}</span>
          </div>
          ${p.ultimo != null
      ? `<p class="tiny faint mb0" style="margin-top:6px">${t('La última vez:')} ${kg(p.ultimo)}${p.fechaUltimo ? ` (${fechaCorta(p.fechaUltimo)})` : ''}</p>`
      : ''}
        </div>`;
  }).join('')}
    </div>

    <button class="btn primary block lg mt-lg" data-act="guardar">${t('Guardar')}</button>
    ${previo ? `<button class="btn quiet block mt" data-act="saltar">${t('Ahora no')}</button>` : ''}
    <div style="height:24px"></div>`;

  acts(ctx.view, {
    rutinas: () => ctx.ir('/rutinas'),
    saltar: () => ctx.ir('/hoy'),
    guardar: () => {
      const valores = {};
      ctx.view.querySelectorAll('.respuesta').forEach((el) => {
        if (el.value.trim() !== '') valores[el.dataset.zona] = dePeso(el.value);
      });
      const zonas = aZonas(lista, valores);
      if (!zonas.some((z) => z.peso > 0)) return toast(t('Apunta al menos un peso'), 'bad');

      const cambios = comparar(zonas.filter((z) => z.peso > 0));
      guardarChequeo(zonas);
      mostrarResultado(cambios);
    },
  });
}

function mostrarResultado(cambios) {
  const subidas = cambios.filter((c) => c.delta > 0);
  const bajadas = cambios.filter((c) => c.delta < 0);

  const hoja = sheet({
    title: t('Guardado'),
    body: `
      ${cambios.length ? `
        <div class="stack" style="gap:8px">
          ${cambios.map((c) => `
            <div class="row small" style="justify-content:space-between">
              <span class="truncate">${esc(nombreDe(c))}</span>
              <span class="mono" style="color:${c.delta > 0 ? 'var(--ok)' : c.delta < 0 ? 'var(--bad)' : 'var(--faint)'}">
                ${num(aPeso(c.antes))} → ${kg(c.ahora)}${c.delta ? ` (${c.delta > 0 ? '+' : ''}${num(aPeso(c.delta))})` : ''}
              </span>
            </div>`).join('')}
        </div>
        <p class="muted small mt">${
  subidas.length
    ? t('Has mejorado en {a} de {b}. ¡Sigue así!', { a: subidas.length, b: cambios.length })
    : bajadas.length
      ? t('Alguno ha bajado. Le pasa a todo el mundo: duerme y come bien esta semana.')
      : t('Igual que la semana pasada. Prueba a hacer una repetición más o a subir un poco el peso.')
}</p>`
    : `<p class="muted small">${t('Listo. La semana que viene verás aquí si has mejorado.')}</p>`}
      <button class="btn primary block mt" data-cerrar>${t('Listo')}</button>`,
    onClose: () => ctx.ir('/hoy'),
  });

  hoja.el.addEventListener('click', (e) => {
    if (e.target.closest('[data-cerrar]')) hoja.close();
  });
}
