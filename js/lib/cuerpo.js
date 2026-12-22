/* Medidas del cuerpo y calendario de entrenos, para la pantalla de progreso. */
import { S, guardar } from '../store.js';
import { sheet, toast, num, hoyISO, isoDe, fechaCorta, esc } from './ui.js';
import { aLargo, deLargo, unidadLargo } from './unidades.js';
import { t, tn, locale } from './idioma.js';

export const ZONAS_MEDIDA = [
  ['cintura', 'Cintura'], ['cadera', 'Cadera'], ['pecho', 'Pecho'], ['brazo', 'Brazo'], ['muslo', 'Muslo'],
];

const deZona = (id) => S.medidas.filter((m) => m[id] > 0);

export function bloqueMedidas() {
  const con = ZONAS_MEDIDA.filter(([id]) => deZona(id).length);
  return `
    <div class="card">
      <div class="card-head"><h3>${t('Tus medidas')}</h3></div>
      ${con.length ? `<div class="stack" style="gap:8px;margin-bottom:12px">
        ${con.map(([id, nombre]) => {
    const lista = deZona(id);
    const cambio = aLargo(lista.at(-1)[id]) - aLargo(lista[0][id]);
    return `
          <button class="list-item" data-act="verMedida" data-id="${id}" style="margin:0;padding:10px 12px">
            <div class="body"><b>${t(nombre)}</b><small>${fechaCorta(lista.at(-1).fecha)}</small></div>
            <span class="mono">${num(aLargo(lista.at(-1)[id]))} ${unidadLargo()}</span>
            ${lista.length > 1 ? `<span class="tag">${cambio > 0 ? '+' : ''}${num(cambio)}</span>` : ''}
          </button>`;
  }).join('')}</div>`
    : `<p class="muted small">${t('La báscula no lo cuenta todo. Mídete una vez al mes.')}</p>`}
      <button class="btn ghost block" data-act="medirme">${t('Apuntar medidas')}</button>
    </div>`;
}

export function hojaMedidas(alGuardar) {
  const hoy = S.medidas.find((m) => m.fecha === hoyISO()) || {};
  const hoja = sheet({
    title: t('Tus medidas'),
    body: `
      <p class="muted small">${t('Rellena solo las que quieras.')}</p>
      ${ZONAS_MEDIDA.map(([id, nombre]) => `
        <div class="field"><label for="md-${id}">${t(nombre)} (${unidadLargo()})</label>
          <input class="input num" id="md-${id}" type="number" inputmode="decimal" min="0" step="any"
                 value="${hoy[id] ? aLargo(hoy[id]) : ''}" placeholder="${deZona(id).length ? aLargo(deZona(id).at(-1)[id]) : ''}"></div>`).join('')}
      <button class="btn primary block lg" id="md-ok">${t('Guardar')}</button>`,
  });
  hoja.el.querySelector('#md-ok').onclick = () => {
    const nueva = { fecha: hoyISO() };
    for (const [id] of ZONAS_MEDIDA) {
      const texto = hoja.el.querySelector(`#md-${id}`).value;
      if (texto === '') continue;
      const cm = deLargo(texto);
      if (!(cm >= 10 && cm <= 250)) return toast(t('Esa medida no cuadra'), 'bad');
      nueva[id] = cm;
    }
    if (Object.keys(nueva).length < 2) return toast(t('Apunta al menos una medida'), 'bad');
    S.medidas = [...S.medidas.filter((m) => m.fecha !== nueva.fecha), nueva].sort((a, b) => a.fecha.localeCompare(b.fecha));
    guardar();
    hoja.close();
    toast(t('Guardado'), 'ok');
    alGuardar();
  };
}

export function verMedida(id, grafica) {
  const lista = deZona(id);
  sheet({
    title: t(ZONAS_MEDIDA.find((z) => z[0] === id)[1]),
    body: `
      ${lista.length > 1 ? grafica(lista.map((m) => ({ x: m.fecha, y: aLargo(m[id]) })), unidadLargo()) : ''}
      <div class="stack" style="gap:7px;margin-top:14px">
        ${lista.slice().reverse().slice(0, 12).map((m) => `
          <div class="row small" style="justify-content:space-between">
            <span class="faint">${fechaCorta(m.fecha)}</span><span class="mono">${num(aLargo(m[id]))} ${unidadLargo()}</span>
          </div>`).join('')}
      </div>`,
  });
}

/* ---------- Calendario ---------- */

const lunesDe = (iso) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return isoDe(d);
};

/** Semanas seguidas entrenando. La actual no rompe la racha si aún no has ido. */
export function rachaSemanas(hoy = hoyISO()) {
  const semanas = new Set(S.sesiones.map((s) => lunesDe(s.fecha)));
  const d = new Date(`${lunesDe(hoy)}T12:00:00`);
  if (!semanas.has(isoDe(d))) d.setDate(d.getDate() - 7);
  let n = 0;
  while (semanas.has(isoDe(d))) { n++; d.setDate(d.getDate() - 7); }
  return n;
}

let mes = 0;   // 0 es el actual, -1 el anterior…
export const moverMes = (n) => { mes = Math.min(0, mes + n); };

export function bloqueCalendario() {
  const hoy = new Date();
  const primero = new Date(hoy.getFullYear(), hoy.getMonth() + mes, 1, 12);
  const dias = new Date(primero.getFullYear(), primero.getMonth() + 1, 0).getDate();
  const huecos = (primero.getDay() + 6) % 7;
  const entrenos = new Map(S.sesiones.map((s) => [s.fecha, s.id]));
  const letras = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i, 12).toLocaleDateString(locale(), { weekday: 'narrow' }));
  const racha = rachaSemanas();

  return `
    <div class="card">
      <div class="card-head">
        <h3>${t('Calendario')}</h3>
        ${racha ? `<span class="tag accent">${tn(racha, '{n} semana seguida', '{n} semanas seguidas')}</span>` : ''}
      </div>
      <div class="dia-nav">
        <button class="icon-btn" data-act="mes" data-d="-1" aria-label="${t('Mes anterior')}">‹</button>
        <b class="may">${esc(primero.toLocaleDateString(locale(), { month: 'long', year: 'numeric' }))}</b>
        <button class="icon-btn" data-act="mes" data-d="1" aria-label="${t('Mes siguiente')}" ${mes === 0 ? 'disabled' : ''}>›</button>
      </div>
      <div class="calendario">
        ${letras.map((l) => `<span class="cal-letra">${l}</span>`).join('')}
        ${'<span></span>'.repeat(huecos)}
        ${Array.from({ length: dias }, (_, i) => {
    const iso = isoDe(new Date(primero.getFullYear(), primero.getMonth(), i + 1, 12));
    const id = entrenos.get(iso);
    const clase = `cal-dia ${iso === hoyISO() ? 'hoy' : ''}`;
    return id
      ? `<button class="${clase} on" data-act="verSesion" data-id="${id}" aria-label="${t('Entreno del {d}', { d: fechaCorta(iso) })}">${i + 1}</button>`
      : `<span class="${clase}">${i + 1}</span>`;
  }).join('')}
      </div>
    </div>`;
}
