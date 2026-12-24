/* Ajustes: perfil, incrementos, descansos, GIFs sin conexión y respaldo. */
import { S, guardar, exportar, importar, rutinaActiva, reemplazarEstado, modoApp, ponerMeta } from '../store.js';
import { estaProtegido, pedirPersistencia, fotos, leerFoto, borrarTodo } from '../lib/respaldo.js';
import { acts, on, esc, toast, confirmar, sheet } from '../lib/ui.js';
import { CATEGORIAS_EQUIPO } from '../data/i18n.js';
import { metasHTML } from '../lib/preguntas.js';
import { metaDe } from '../data/reps.js';
import { FACTOR_ACTIVIDAD } from '../engine/nutrition.js';
import { cargar as cargarCatalogo, ejercicio, gifDe, imagenDe } from '../data/catalog.js';
import { opcionesPais } from '../lib/pais.js';
import { unidad, enLibras, alturaHTML, leerAltura } from '../lib/unidades.js';
import { t, tn, locale, IDIOMAS, idioma, cambiarIdioma } from '../lib/idioma.js';
import { abrirSelectorModo } from '../lib/modo.js';
import { ofrecerInstalar, instalar } from '../lib/instalar.js';

const CACHE_MEDIA = 'forja-media-v1';
let ctx = null;
let masAbierto = false;

export async function render(c) {
  ctx = c;
  pintar();
}

function pintar() {
  const p = S.perfil;
  const a = S.ajustes;

  ctx.view.innerHTML = `
    <h2 class="page-title">${t('Ajustes')}</h2>
    <div style="height:14px"></div>

    <div class="card">
      <div class="card-head"><h3>${t('Colores')}</h3></div>
      <div class="seg">
        ${[['auto', t('Automático')], ['claro', t('Claro')], ['oscuro', t('Oscuro')]].map(([id, n]) => `<button class="${window.tema.elegido() === id ? 'on' : ''}" data-act="tema" data-id="${id}">${n}</button>`).join('')}
      </div>
      <p class="muted small" style="margin:10px 0 0">${t('Automático usa el modo de tu teléfono. En iPhone puede que no cambie hasta que cierres la app y la abras otra vez.')}</p>
    </div>

    <div class="card">
      <div class="card-head"><h3>${t('Idioma')}</h3></div>
      <div class="seg">
        ${Object.entries(IDIOMAS).map(([id, n]) => `<button class="${idioma() === id ? 'on' : ''}" data-act="idioma" data-id="${id}">${n}</button>`).join('')}
      </div>
      <div class="field" style="margin:14px 0 0"><label for="pais">${t('País, para los alimentos')}</label>
        <select class="input" id="pais">
          ${opcionesPais()}
        </select></div>
      <div class="field" style="margin:14px 0 0"><label>${t('Peso y altura')}</label>
        <div class="seg">
          <button class="${unidad() === 'kg' ? 'on' : ''}" data-act="unidades" data-u="kg">${t('kg y cm')}</button>
          <button class="${unidad() === 'lb' ? 'on' : ''}" data-act="unidades" data-u="lb">${t('lb y pies')}</button>
        </div></div>
    </div>

    ${ofrecerInstalar() ? `
    <div class="card accent">
      <div class="card-head"><h3>${t('Instalar FORJA')}</h3></div>
      <p class="muted small">${t('instalar.porque')}</p>
      <button class="btn primary block" data-act="instalar">${t('Instalar en este móvil')}</button>
    </div>` : ''}

    <button class="list-item" data-act="modo" style="margin-bottom:12px">
      <div class="body">
        <b>${t('¿Cómo quieres entrenar?')}</b>
        <small>${modoApp() === 'lite' ? t('Solo seguir los ejercicios') : t('Apuntar mis pesos')}</small>
      </div>
      <span class="tag">${t('Cambiar')}</span>
    </button>

    <div class="card">
      <div class="card-head"><h3>${t('Perfil')}</h3></div>
      <div class="field"><label>${t('Nombre')}</label>
        <input class="input" data-campo="nombre" value="${esc(p.nombre || '')}" placeholder="${t('Como quieras que te llame')}"></div>
      <div class="row">
        <div class="field grow"><label>${t('Edad')}</label>
          <input class="input num" type="number" inputmode="numeric" data-campo="edad" value="${p.edad}"></div>
        ${alturaHTML(p.altura)}
      </div>
      <div class="field"><label>${t('Objetivo')}</label>
        <select class="input" data-campo="objetivo">
          ${metasHTML(metaDe(p))}
        </select>
      </div>
      <div class="field"><label>${t('¿Te mueves mucho durante el día?')}</label>
        <select class="input" data-campo="actividad">
          ${Object.entries(FACTOR_ACTIVIDAD).map(([id, f]) => `<option value="${id}" ${p.actividad === id ? 'selected' : ''}>${esc(f.nombre)}</option>`).join('')}
        </select>
      </div>
      <div class="field mb0"><label>${t('Con qué entrenas')}</label>
        <div class="chips">
          ${CATEGORIAS_EQUIPO.map((c) => `
            <button class="chip ${(p.categorias || []).includes(c.id) ? 'on' : ''}" data-act="material" data-id="${c.id}">${esc(t(c.nombre))}</button>`).join('')}
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-head"><h3>${t('Durante el entreno')}</h3></div>
      <div class="switch"><span class="small">${t('Pitido al acabar el descanso')}</span>
        <span class="switch-track ${a.sonido ? 'on' : ''}" data-act="toggle" data-k="sonido"></span></div>
      <div class="switch"><span class="small">${t('Vibración')}</span>
        <span class="switch-track ${a.vibrar ? 'on' : ''}" data-act="toggle" data-k="vibrar"></span></div>
      <div class="switch"><span class="small">${t('Mantener la pantalla encendida')}</span>
        <span class="switch-track ${a.pantallaActiva ? 'on' : ''}" data-act="toggle" data-k="pantallaActiva"></span></div>
    </div>

    <div class="card">
      <div class="card-head"><h3>${t('Usar sin internet')}</h3></div>
      <p class="muted small">${t('Guarda las imágenes de tus ejercicios para verlas sin datos.')}</p>
      <button class="btn ghost block" data-act="precache">${t('Guardar imágenes')}</button>
      <div id="precache-estado" class="tiny faint center" style="margin-top:8px"></div>
    </div>

    <div class="card">
      <div class="card-head"><h3>${t('Tus datos')}</h3></div>
      <p class="muted small">${t('Todo se guarda solo, en este móvil. Nadie más lo ve.')}</p>
      <div class="switch" style="padding-top:0">
        <span class="small" id="proteccion">${t('Comprobando protección…')}</span>
        <button class="btn sm ghost" data-act="proteger" id="btn-proteger" hidden>${t('Proteger')}</button>
      </div>
      <p class="tiny faint">${t('¿Cambias de móvil? Guarda una copia y ábrela en el nuevo.')}</p>
      <div class="stack">
        <button class="btn ghost block" data-act="exportar">${t('Guardar una copia')}</button>
        <button class="btn quiet block" data-act="fotos">${t('Volver a un día anterior')}</button>
        <label class="btn quiet block" style="cursor:pointer">
          ${t('Abrir una copia')}
          <input type="file" accept="application/json" id="fichero" hidden>
        </label>
        <button class="btn danger block" data-act="reiniciar">${t('Empezar de cero')}</button>
      </div>
    </div>

    <details class="mas" ${masAbierto ? 'open' : ''}>
      <summary>${t('Más opciones')}</summary>
    <div class="card">
      <div class="card-head"><h3>${t('Cuánto subir el peso cada vez')} (${unidad()})</h3></div>
      <p class="muted tiny">${t('Según los discos y mancuernas que haya en tu gimnasio.')}</p>
      ${[['barbell', t('Barra')], ['dumbbell', t('Mancuernas (por mancuerna)')], ['machine', t('Máquinas')], ['cable', t('Poleas')], ['otro', t('Otros')]].map(([k, n]) => `
        <div class="row" style="align-items:center;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid var(--line)">
          <span class="small">${n}</span>
          <input class="input num" style="width:100px;min-height:42px;text-align:center" type="number" inputmode="decimal" step="0.5"
                 data-inc="${k}" value="${(enLibras() ? a.incrementosLb : a.incrementos)[k]}">
        </div>`).join('')}
    </div>

    <div class="card">
      <div class="card-head"><h3>${t('Cuánto descansar entre series')}</h3></div>
      ${[['fuerza', t('Ejercicios grandes')], ['hipertrofia', t('Ejercicios medianos')], ['accesorio', t('Ejercicios pequeños')]].map(([k, n]) => `
        <div class="row" style="align-items:center;justify-content:space-between;gap:12px;padding:8px 0;border-top:1px solid var(--line)">
          <span class="small">${n}</span>
          <div class="seg" style="flex:none;width:200px">
            ${[60, 90, 120, 180].map((s) => `<button data-act="descanso" data-k="${k}" data-s="${s}" class="${a.descanso[k] === s ? 'on' : ''}">${s < 120 ? `${s}s` : `${s / 60}m`}</button>`).join('')}
          </div>
        </div>`).join('')}
    </div>
    </details>

    <p class="tiny faint center mt">${t('FORJA · datos de ejercicios de hasaneyldrm/exercises-dataset · animaciones © gymvisual.com')}</p>`;

  ctx.view.querySelector('.mas').addEventListener('toggle', (e) => { masAbierto = e.target.open; });
  pintarProteccion();
  on(ctx.view, 'change', alCambiarCampo);
  ctx.view.querySelector('#pais').onchange = (e) => { S.ajustes.pais = e.target.value; guardar(); pintar(); toast(t('Guardado'), 'ok'); };
  ctx.view.querySelector('#fichero').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      await importar(f);
      toast(t('Copia recuperada'), 'ok');
      location.reload();
    } catch (err) {
      toast(err.message, 'bad');
    }
  });

  acts(ctx.view, {
    material: (n) => {
      const cats = S.perfil.categorias || [];
      S.perfil.categorias = cats.includes(n.dataset.id) ? cats.filter((x) => x !== n.dataset.id) : [...cats, n.dataset.id];
      guardar();
      pintar();
    },
    descanso: (n) => { S.ajustes.descanso[n.dataset.k] = Number(n.dataset.s); guardar(); pintar(); },
    toggle: (n) => { S.ajustes[n.dataset.k] = !S.ajustes[n.dataset.k]; guardar(); pintar(); },
    exportar: () => { exportar(); toast(t('Copia guardada'), 'ok'); },
    precache: (n) => precargarMedia(n),
    proteger: async () => {
      const ok = await pedirPersistencia();
      toast(ok ? t('Datos protegidos') : t('El navegador no lo ha concedido: instala la app para protegerlos'), ok ? 'ok' : 'bad');
      pintarProteccion();
    },
    fotos: () => abrirFotos(),
    modo: () => abrirSelectorModo(),
    tema: (b) => { window.tema.elegir(b.dataset.id); pintar(); },
    idioma: (b) => cambiarIdioma(b.dataset.id),
    unidades: (b) => { S.ajustes.unidades = b.dataset.u; guardar(); pintar(); },
    instalar: () => instalar(),
    reiniciar: async () => {
      if (!await confirmar(t('Empezar de cero'), t('Se borra todo y no se puede recuperar. Si quieres conservarlo, guarda antes una copia.'), t('Borrar todo'))) return;
      // Solo lo de FORJA: el dominio puede tener otras webs con sus datos.
      Object.keys(localStorage).filter((k) => k.startsWith('forja.')).forEach((k) => localStorage.removeItem(k));
      await borrarTodo();
      location.reload();
    },
  });
}

function alCambiarCampo(e) {
  if (e.target.closest('[data-altura]')) {
    S.perfil.altura = leerAltura(ctx.view) || S.perfil.altura;
    guardar();
    return;
  }
  const campo = e.target.closest('[data-campo]');
  if (campo) {
    if (campo.dataset.campo === 'objetivo') {
      ponerMeta(campo.value);
      toast(t('Repeticiones ajustadas a tu objetivo'), 'ok');
      return;
    }
    const v = campo.type === 'number' ? Number(campo.value) : campo.value;
    S.perfil[campo.dataset.campo] = v;
    guardar();
    return;
  }
  const inc = e.target.closest('[data-inc]');
  if (inc) {
    S.ajustes[enLibras() ? 'incrementosLb' : 'incrementos'][inc.dataset.inc] = Math.max(0, Number(inc.value) || 0);
    guardar();
    toast(t('Guardado'));
  }
}

/** Mete en la caché del navegador las imágenes de la rutina activa. */
async function precargarMedia(boton) {
  const estado = ctx.view.querySelector('#precache-estado');
  const rutina = rutinaActiva();
  if (!rutina) return toast(t('No hay rutina activa'), 'bad');
  if (!('caches' in window)) return toast(t('Tu navegador no permite guardar en caché'), 'bad');

  boton.disabled = true;
  try {
    await cargarCatalogo();
    const urls = [...new Set(rutina.dias.flatMap((d) => d.ejercicios).flatMap((e) => {
      const ex = ejercicio(e.exId);
      return ex ? [gifDe(ex), imagenDe(ex)] : [];
    }).filter(Boolean))];

    const cache = await caches.open(CACHE_MEDIA);
    let ok = 0;
    for (const [i, url] of urls.entries()) {
      estado.textContent = t('Descargando {a} de {b}…', { a: i + 1, b: urls.length });
      try {
        const r = await fetch(url, { mode: 'cors' });
        if (r.ok) { await cache.put(url, r.clone()); ok++; }
      } catch { /* si falla una, seguimos con el resto */ }
    }
    estado.textContent = t('{a} de {b} archivos guardados para usar sin conexión.', { a: ok, b: urls.length });
    toast(t('Listo para el gimnasio'), 'ok');
  } catch (e) {
    estado.textContent = e.message;
  } finally {
    boton.disabled = false;
  }
}

/** Si el navegador ha prometido no borrar los datos de la app por su cuenta. */
async function pintarProteccion() {
  const texto = ctx.view.querySelector('#proteccion');
  if (!texto) return;
  const ok = await estaProtegido();
  const instalada = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  texto.innerHTML = ok
    ? `<span style="color:var(--ok)">●</span> ${t('Tus datos están a salvo.')}`
    : instalada
      ? `<span style="color:var(--ok)">●</span> ${t('Tus datos están a salvo.')}`
      : `<span style="color:var(--warn)">●</span> ${t('El navegador podría borrar tus datos.')}`;
  ctx.view.querySelector('#btn-proteger').hidden = ok || instalada;
}

/** Las fotos diarias: para deshacer un desastre (borraste una rutina, importaste mal…). */
async function abrirFotos() {
  const dias = await fotos();
  const hoja = sheet({
    title: t('Volver a un día anterior'),
    body: dias.length
      ? `<p class="muted small">${t('Se guarda cómo estaba todo al final de cada día. Al volver a uno, lo de después se pierde.')}</p>
         <div class="stack">${dias.map((d) => `<button class="list-item" data-dia="${d}" style="margin:0">
           <div class="body"><b class="mono">${d}</b></div></button>`).join('')}</div>`
      : `<p class="muted small">${t('Todavía no hay fotos guardadas. Se crean solas a medida que usas la app.')}</p>`,
  });
  hoja.el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-dia]');
    if (!b) return;
    if (!await confirmar(t('Volver a ese día'), t('Todo volverá a como estaba el {d}. Lo que hayas hecho después se pierde.', { d: b.dataset.dia }), t('Volver'))) return;
    const datos = await leerFoto(b.dataset.dia);
    if (!datos) return toast(t('Esa foto no se puede leer'), 'bad');
    reemplazarEstado(datos);
    hoja.close();
    location.reload();
  });
}
