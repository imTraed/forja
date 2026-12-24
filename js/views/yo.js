/* Vista "Yo": Progreso, perfil, ajustes y actualización de datos personales. */
import {
  S, semanaPrograma, historial, ejerciciosEntrenados, tendenciaPeso, sesionesDeSemana, pesoActual, registrarPeso, guardar, ponerMeta
} from '../store.js';
import { METAS, metasHTML } from '../lib/preguntas.js';
import { metaDe } from '../data/reps.js';
import { gigante, acts, esc, sheet, num, kg, fechaCorta, duracion, toast, hoyISO } from '../lib/ui.js';
import {
  volumenSemanal, tonelajeSemanal, informeSemanal, informeCalibracionDisponible,
  generarInformeCalibracion, gruposFlojos,
} from '../engine/coach.js';
import { aPeso, dePeso, unidad, enLibras, alturaTexto, alturaHTML, leerAltura } from '../lib/unidades.js';
import { bloqueCalendario, moverMes, bloqueMedidas, hojaMedidas, verMedida } from '../lib/cuerpo.js';
import { nombreDia } from '../lib/dias.js';
import { compartirSesion } from '../lib/compartir.js';
import { marcas, diagnostico } from '../engine/progression.js';
import { VOLUMEN_OBJETIVO } from '../data/i18n.js';
import { cargar as cargarCatalogo, ejercicio, gifDe } from '../data/catalog.js';
import { nombreDe, mayus } from '../data/catalog.js';
import { t, tn, locale } from '../lib/idioma.js';

let ctx = null;

export async function render(c) {
  ctx = c;
  // El volumen indirecto necesita los músculos secundarios del catálogo.
  await cargarCatalogo().catch(() => null);
  const sem = semanaPrograma();
  const ejercicios = ejerciciosEntrenados();

  ctx.view.innerHTML = `
    <h2 class="page-title">${t('Tu progreso')}</h2>

    ${S.sesiones.length === 0 ? `
      <div class="empty mt">
        <h3>${t('Aquí verás cómo mejoras')}</h3>
        <p class="small">${t('Haz tu primer entreno y empezará a llenarse.')}</p>
      </div>
      <div class="mt"></div>
      ${bloquePeso()}
      ${bloqueMedidas()}
    ` : `
      ${informeCalibracionDisponible() ? `
        <button class="card accent" data-act="generarInforme" style="width:100%;text-align:left">
          <div class="eyebrow">${t('Pendiente')}</div>
          <h3>${t('Ver mi resumen')}</h3>
          <p class="muted small mb0">${t('Llevas dos semanas. Toca para ver cómo vas.')}</p>
        </button>` : ''}

      ${portada(sem)}
      ${bloqueResumen(sem)}
      ${bloqueCalendario()}
      ${bloquePeso()}
      ${bloqueMedidas()}
      ${bloqueEjercicios(ejercicios)}
      ${bloqueHistorial()}
      ${bloqueInformes()}
      ${bloqueVolumen(sem)}
    `}
    ${bloquePerfil()}
    <button class="btn quiet block mt" data-act="ajustes">${t('Ajustes')}</button>
    <p class="center tiny" style="margin:18px 0 0"><a class="faint" href="https://itraed.com" target="_blank" rel="noopener" style="display:inline-block;padding:8px 12px;text-decoration:none">Made by itraed.com</a></p>
    <div style="height:32px"></div>
  `;

  acts(ctx.view, {
    generarInforme: () => { generarInformeCalibracion(); render(ctx); },
    verEjercicio: (n) => detalleEjercicio(n.dataset.id),
    verInforme: (n) => verInforme(n.dataset.id),
    verSesion: (n) => detalleSesion(n.dataset.id),
    ajustes: () => ctx.ir('/ajustes'),
    mes: (n) => {
      moverMes(Number(n.dataset.d));
      n.closest('.card').outerHTML = bloqueCalendario();
    },
    medirme: () => hojaMedidas(() => render(ctx)),
    verMedida: (n) => verMedida(n.dataset.id, grafica),
    editarPerfil: () => editarPerfil(),
    guardarPeso: () => {
      const v = dePeso(ctx.view.querySelector('#peso-hoy').value);
      if (!v || v < 25 || v > 300) return toast(t('Ese peso no cuadra'), 'bad');
      registrarPeso(v);
      toast(t('Peso guardado'), 'ok');
      render(ctx);
    },
  });
}

/* ---------- Bloques ---------- */

/** Los entrenos hechos, con la animación de lo último que entrenaste. */
function portada(sem) {
  const n = S.sesiones.length;
  const ex = S.sesiones.at(-1).ejercicios.map((e) => ejercicio(e.exId)).find((e) => e?.gif);
  return `
    <section class="panel portada">
      ${ex ? `<div class="panel-img"><img src="${gifDe(ex)}" alt="" onerror="this.remove()"></div>` : ''}
      ${gigante(n)}
      <span class="que-es">${n === 1 ? t('entreno hecho') : t('entrenos hechos')}</span>
      <p>${t('Vas por la semana {n}', { n: sem })}</p>
    </section>`;
}

function bloquePerfil() {
  const p = S.perfil || {};
  return `
    <div class="card">
      <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3 style="margin:0">${t('Sobre ti')}</h3>
        <button class="btn sm ghost" data-act="editarPerfil">${t('Editar')}</button>
      </div>
      <div class="stat-grid" style="grid-template-columns: 1fr 1fr">
        <div class="stat"><b>${p.edad || '—'}</b><span>${t('años')}</span></div>
        <div class="stat"><b>${alturaTexto(p.altura)}</b><span>${t('altura')}</span></div>
        <div class="stat" style="grid-column: 1 / -1">
          <b class="texto">${esc(METAS.find((m) => m.valor === metaDe(p))?.texto || '')}</b>
          <span>${t('objetivo')}</span>
        </div>
      </div>
    </div>`;
}

function bloquePeso() {
  const tend = tendenciaPeso();
  const puntos = S.peso.slice(-60);
  const actual = pesoActual();
  const hoy = S.peso.find((p) => p.fecha === hoyISO());

  let formPeso = hoy
    ? `<p class="muted small mb0">${t('Ya te has pesado hoy:')} <b>${kg(hoy.kg)}</b>${t('. Si te vuelves a pesar, se sustituye.')}</p>
       <div class="row mt">
         <input class="input num grow" id="peso-hoy" type="number" inputmode="decimal" step="0.1" value="${aPeso(hoy.kg)}">
         <button class="btn ghost" data-act="guardarPeso">${t('Actualizar')}</button>
       </div>`
    : `<p class="muted small">${t('Mejor por la mañana, antes de desayunar.')}</p>
       <div class="row">
         <input class="input num grow" id="peso-hoy" type="number" inputmode="decimal" step="0.1" placeholder="${aPeso(actual ?? 75)}">
         <button class="btn primary" data-act="guardarPeso">${t('Guardar')}</button>
       </div>`;

  let graficaPeso = '';
  if (S.peso.length >= 2) {
    graficaPeso = `
      <div style="margin-top:16px; border-top: 1px solid var(--border); padding-top: 16px;">
        <div class="row" style="justify-content:space-between; margin-bottom:8px">
          <span class="eyebrow mb0">${t('Evolución')}</span>
          ${tend ? `<span class="tag ${tend.porSemana > 0 ? 'ok' : 'warn'}">${tend.porSemana > 0 ? '+' : ''}${t('{x} por semana', { x: kg(tend.porSemana) })}</span>` : ''}
        </div>
        ${grafica(puntos.map((p) => ({ x: p.fecha, y: aPeso(p.kg) })), unidad())}
      </div>`;
  }

  return `
    <div class="card">
      <div class="card-head">
        <h3>${t('Tu peso')}</h3>
      </div>
      ${actual ? `<p class="peso-hoy"><b>${num(aPeso(actual))}</b> ${enLibras() ? t('libras') : t('kilos')}</p>` : ''}
      ${formPeso}
      ${graficaPeso}
    </div>`;
}

function bloqueResumen(sem) {
  const estaSemana = sesionesDeSemana(sem);
  const ton = tonelajeSemanal(sem);
  const totalSeries = estaSemana.reduce((acc, s) => acc + s.ejercicios.reduce((u, e) => u + e.sets.length, 0), 0);
  return `
    <div class="stat-grid">
      <div class="stat hi"><b>${estaSemana.length}</b><span>${t('entrenos esta semana')}</span></div>
      <div class="stat"><b>${totalSeries}</b><span>${t('series')}</span></div>
      ${ton > 0 ? `<div class="stat"><b>${aPeso(ton) >= 1000 ? `${num(aPeso(ton) / 1000)}` : Math.round(aPeso(ton))}</b><span>${aPeso(ton) < 1000 ? t('{u} movidos', { u: unidad() }) : enLibras() ? t('miles de libras movidas') : t('toneladas movidas')}</span></div>` : ''}
    </div>`;
}

function bloqueInformes() {
  const informes = S.coach.informes || [];
  const semanal = informeSemanal();
  if (!informes.length && !semanal) return '';
  return `
    <div class="card mt">
      <div class="card-head"><h3>${t('Resumen')}</h3></div>
      ${semanal ? `
        <div class="stack" style="gap:8px;margin-bottom:12px">
          <div class="eyebrow mb0">${t('Semana {n}', { n: semanal.sem })} </div>
          ${semanal.avisos.slice(0, 3).map((a) => `
            <p class="small mb0" style="color:${{ ok: 'var(--ok)', bad: 'var(--bad)', warn: 'var(--warn)', info: 'var(--info)' }[a.tono] || 'var(--text)'}">${esc(a.texto)}</p>`).join('')
    || `<p class="small muted mb0">${t('Muy buena semana. Sigue así.')}</p>`}
        </div>` : ''}
      ${informes.map((i) => `
        <button class="list-item" data-act="verInforme" data-id="${i.id}">
          <div class="body"><b>${esc(i.titulo)}</b><small>${fechaCorta(i.fecha)}</small></div>
          <span class="tiny faint">${t('ver')}</span>
        </button>`).join('')}
    </div>`;
}

function bloqueVolumen(sem) {
  const vol = volumenSemanal(sem);
  const entradas = Object.entries(VOLUMEN_OBJETIVO)
    .map(([g, [min, max]]) => ({ g, min, max, n: vol[g] || 0 }))
    .filter((e) => e.n > 0 || e.min >= 6)
    .sort((a, b) => b.n - a.n);
  if (!entradas.length) return '';

  return `
    <div class="card">
      <div class="card-head">
        <h3>${t('Qué has trabajado esta semana')}</h3>
      </div>
      <div class="stack" style="gap:11px">
        ${entradas.map((e) => {
    const pct = Math.min(100, (e.n / e.max) * 100);
    const clase = e.n < e.min ? 'bad' : e.n > e.max ? '' : 'ok';
    return `
          <div>
            <div class="row small" style="justify-content:space-between">
              <span>${esc(mayus(t(e.g)))}</span>
              <span class="faint">${t('{n} de {m} series', { n: num(e.n), m: e.min })}</span>
            </div>
            <div class="bar ${clase}" style="margin-top:4px"><i style="width:${pct}%"></i></div>
          </div>`;
  }).join('')}
      </div>
      ${gruposFlojos(vol).length ? `<p class="tiny faint" style="margin-top:12px">${t('En rojo, lo que has trabajado poco.')}</p>` : ''}
    </div>`;
}

function bloqueEjercicios(ejercicios) {
  if (!ejercicios.length) return '';
  const filas = ejercicios.map(({ exId, nombre }) => {
    const h = historial(exId);
    const m = marcas(h);
    const d = diagnostico(h);
    return { exId, nombre, m, d, sesiones: h.length };
  }).filter((r) => r.m?.e1rm > 0);
  if (!filas.length) return '';

  return `
    <div class="card">
      <div class="card-head"><h3>${t('Tus ejercicios')}</h3></div>
      <div class="stack" style="gap:8px">
        ${filas.map((r) => `
          <button class="list-item" data-act="verEjercicio" data-id="${r.exId}" style="padding:11px 12px;margin:0">
            <div class="body">
              <b class="truncate" style="display:block">${esc(nombreDe(r))}</b>
              <small>${tn(r.sesiones, '{n} vez', '{n} veces')} · ${t('máximo aprox.')} ${kg(r.m.e1rm)}</small>
            </div>
            ${r.d.estancado
    ? `<span class="tag bad">${t('sin cambios')}</span>`
    : r.m.progresoPct > 1 ? `<span class="tag ok">+${num(r.m.progresoPct)} %</span>` : ''}
          </button>`).join('')}
      </div>
    </div>`;
}

function bloqueHistorial() {
  const ult = S.sesiones.slice(-8).reverse();
  return `
    <div class="card">
      <div class="card-head"><h3>${t('Últimos entrenos')}</h3></div>
      <div class="stack" style="gap:8px">
        ${ult.map((s) => {
    const series = s.ejercicios.reduce((acc, e) => acc + e.sets.length, 0);
    return `
          <button class="list-item" data-act="verSesion" data-id="${s.id}" style="padding:11px 12px;margin:0">
            <div class="body">
              <b>${esc(nombreDia(s))}</b>
              <small>${fechaCorta(s.fecha)} · ${tn(series, '{n} serie', '{n} series')}${s.duracion ? ` · ${duracion(s.duracion)}` : ''}</small>
            </div>
          </button>`;
  }).join('')}
      </div>
    </div>`;
}

/* ---------- Gráfica SVG ---------- */

function grafica(puntos, unidad = '') {
  if (puntos.length < 2) return `<p class="faint small">${t('Faltan datos para la gráfica.')}</p>`;
  const W = 320;
  const H = 110;
  const pad = 8;
  const ys = puntos.map((p) => p.y);
  const min = Math.min(...ys);
  const max = Math.max(...ys);
  const rango = max - min || 1;
  const px = (i) => pad + (i / (puntos.length - 1)) * (W - pad * 2);
  const py = (v) => H - pad - ((v - min) / rango) * (H - pad * 2);

  const d = puntos.map((p, i) => `${i ? 'L' : 'M'}${px(i).toFixed(1)},${py(p.y).toFixed(1)}`).join(' ');
  const area = `${d} L${px(puntos.length - 1).toFixed(1)},${H} L${px(0).toFixed(1)},${H} Z`;

  return `
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;overflow:visible" >
      <defs>
        <linearGradient id="g-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--accent)" stop-opacity=".28"/>
          <stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <path d="${area}" fill="url(#g-area)" stroke="none"/>
      <path d="${d}" stroke="var(--accent)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" fill="none"/>
      <circle cx="${px(puntos.length - 1)}" cy="${py(puntos.at(-1).y)}" r="6" fill="var(--text)" stroke="none"/>
    </svg>
    <div class="row" style="justify-content:space-between;margin-top:4px">
      <span class="small muted">${esc(fechaCorta(puntos[0].x))} · ${num(puntos[0].y)} ${unidad}</span>
      <span class="small" style="font-weight:700">${esc(fechaCorta(puntos.at(-1).x))} · ${num(puntos.at(-1).y)} ${unidad}</span>
    </div>`;
}

/* ---------- Detalles ---------- */

function editarPerfil() {
  const p = S.perfil || {};
  const s = sheet({
    title: t('Editar perfil'),
    body: `
      <div class="field">
        <label>${t('Edad (años)')}</label>
        <input class="input num" id="ed-edad" type="number" inputmode="numeric" value="${p.edad || ''}">
      </div>
      ${alturaHTML(p.altura)}
      <div class="field mt">
        <label>${t('Objetivo')}</label>
        <select class="input" id="ed-obj">
          ${metasHTML(metaDe(p))}
        </select>
      </div>
      <button class="btn primary block mt" id="ed-ok" style="margin-top:24px">${t('Guardar cambios')}</button>`,
  });

  s.el.querySelector('#ed-ok').onclick = () => {
    S.perfil.edad = Number(s.el.querySelector('#ed-edad').value) || 0;
    S.perfil.altura = leerAltura(s.el) || 0;
    ponerMeta(s.el.querySelector('#ed-obj').value);
    s.close();
    render(ctx);
    toast(t('Perfil guardado'), 'ok');
  };
}

async function detalleEjercicio(exId) {
  await cargarCatalogo();
  const ex = ejercicio(exId);
  const h = historial(exId);
  const m = marcas(h);
  const d = diagnostico(h);

  sheet({
    title: ex?.name || t('Ejercicio'),
    body: `
      <div class="stat-grid" style="margin-bottom:14px">
        <div class="stat hi"><b>${num(aPeso(m.e1rm))}</b><span>${t('máximo aprox.')}</span></div>
        <div class="stat"><b>${num(aPeso(m.pesoMax))}</b><span>${t('peso máx.')}</span></div>
        <div class="stat"><b>${m.progresoPct > 0 ? '+' : ''}${num(m.progresoPct)}%</b><span>${t('desde el inicio')}</span></div>
      </div>
      ${d.estancado ? `<p class="small" style="color:var(--bad)">${t('Llevas tres entrenos igual en este ejercicio. Prueba a cambiarlo por otro parecido.')}</p>` : ''}
      ${grafica(h.map((se) => ({ x: se.fecha, y: aPeso(se.e1rm) })), unidad())}
      <div class="divider"></div>
      <div class="eyebrow">${t('Cada entreno')}</div>
      <div class="stack" style="gap:7px">
        ${h.slice().reverse().slice(0, 12).map((se) => `
          <div class="row small" style="justify-content:space-between">
            <span class="faint">${fechaCorta(se.fecha)}</span>
            <span class="mono">${se.sets.map((x) => `${num(aPeso(x.peso))}×${x.reps}`).join(' · ')}</span>
          </div>`).join('')}
      </div>`,
  });
}

function verInforme(id) {
  const i = S.coach.informes.find((x) => x.id === id);
  if (!i) return;
  sheet({
    title: i.titulo,
    body: `
      <p class="muted small">${fechaCorta(i.fecha)} · ${tn(i.sesiones, '{n} entreno hecho', '{n} entrenos hechos')}</p>
      <div class="stack" style="gap:10px;margin:14px 0">
        ${i.notas.map((n) => `<p class="small mb0" style="border-left:2px solid var(--accent);padding-left:10px">${esc(n)}</p>`).join('')}
      </div>
      <div class="eyebrow">${t('Tu máximo aproximado en cada ejercicio')}</div>
      <div class="stack" style="gap:7px;margin-bottom:16px">
        ${i.ejercicios.slice(0, 12).map((e) => `
          <div class="row small" style="justify-content:space-between">
            <span class="truncate">${esc(nombreDe(e))}</span>
            <span class="mono" style="color:var(--accent)">${kg(e.e1rm)}</span>
          </div>`).join('')}
      </div>
      <div class="eyebrow">${t('Series por semana')}</div>
      <div class="stack" style="gap:5px">
        ${Object.entries(i.volumen).sort((a, b) => b[1] - a[1]).map(([g, n]) => `
          <div class="row small" style="justify-content:space-between">
            <span>${esc(mayus(t(g)))}</span><span class="mono faint">${num(n)}</span>
          </div>`).join('')}
      </div>`,
  });
}

function detalleSesion(id) {
  const s = S.sesiones.find((x) => x.id === id);
  if (!s) return;
  const hoja = sheet({
    title: nombreDia(s),
    body: `
      <p class="muted small">${fechaCorta(s.fecha)}${s.duracion ? ` · ${duracion(s.duracion)}` : ''}</p>
      <div class="stack" style="gap:12px;margin-top:12px">
        ${s.ejercicios.map((e) => `
          <div>
            <b class="small">${esc(nombreDe(e))}</b>
            <div class="stack" style="gap:3px;margin-top:5px">
              ${e.sets.map((x, i) => `
                <div class="row tiny" style="justify-content:space-between">
                  <span class="faint">${t('Serie {n}', { n: i + 1 })}</span>
                  <span class="mono">${x.peso == null ? t('sin peso anotado') : kg(x.peso)} × ${x.reps}${x.estimado ? ` · ${t('aprox.')}` : ''}${x.rir != null ? ` · (${t('podías {n} más', { n: x.rir })})` : ''}</span>
                </div>`).join('')}
            </div>
          </div>`).join('')}
      </div>
      <button class="btn ghost block mt" data-compartir>${t('Compartir como imagen')}</button>`,
  });
  hoja.el.querySelector('[data-compartir]').onclick = () => compartirSesion(s);
}
