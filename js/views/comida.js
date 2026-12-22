/* Comida: objetivos calculados, plan con cantidades y checklist del día. */
import { S, guardar } from '../store.js';
import { acts, esc, toast, sheet, num, kg, hoyISO, isoDe, fechaCorta } from '../lib/ui.js';
import {
  cargarAlimentos, alimento, alimentos, objetivos, generarPlan, guardarPlan,
  marcarComida, comidasHechas, ingeridoHoy, revisarAjuste, aplicarAjuste, macrosDe,
  diarioDe, anotarEnDiario, borrarDelDiario, macrosDelDiario,
  guardarProducto, productoGuardado, misProductos, borrarProducto,
  MOMENTOS, nombreMomento, momentoDe, momentoEntrada, anotarCalorias, repetirComida,
  OBJETIVOS,
} from '../engine/nutrition.js';
import { buscarCodigo, buscarNombre, codigoValido, dudoso, tipoDe, macrosDe as macrosProducto } from '../data/off.js';
import { buscarWikipedia } from '../data/wikipedia.js';
import { cargarComidas, buscarEnLista, buscarParecidos, listaPorGrupos, filtrar } from '../lib/buscarComida.js';
import { escanear, contextoSeguro, controlValido } from '../lib/escaner.js';
import { pais, PAISES } from '../lib/pais.js';
import { t, tn, locale } from '../lib/idioma.js';

let ctx = null;
/** Día que se está viendo, y comida a la que va lo siguiente que apuntes. */
let fecha = hoyISO();
let momento = null;

export async function render(c) {
  ctx = c;
  fecha = hoyISO();
  await Promise.all([cargarAlimentos(), cargarComidas()]);
  pintar();
}

function pintar() {
  const obj = objetivos();
  const plan = S.comida.plan;
  const esHoy = fecha === hoyISO();
  const hecho = comidasHechas(fecha);
  const comido = ingeridoHoy(fecha);

  ctx.view.innerHTML = `
    <h2 class="page-title">${t('Comida')}</h2>
    <div class="dia-nav">
      <button class="icon-btn" data-act="dia" data-d="-1" aria-label="${t('Día anterior')}">‹</button>
      <b>${esc(nombreDia())}</b>
      <button class="icon-btn" data-act="dia" data-d="1" aria-label="${t('Día siguiente')}" ${esHoy ? 'disabled' : ''}>›</button>
    </div>

    ${tarjetaMacros(obj, comido)}
    ${tarjetaDiario()}
    ${tarjetaAgua()}

    ${!esHoy ? '' : plan ? planDelDia(plan, hecho) : `
      <div class="card accent">
        <h3>${t('¿No sabes qué comer?')}</h3>
        <p class="muted small">${t('Te propongo las comidas del día con sus cantidades. Puedes cambiar lo que no te guste.')}</p>
        <button class="btn primary block" data-act="generar">${t('Crear mi plan')}</button>
      </div>`}

    <details class="mas">
      <summary>${t('De dónde salen estos números')}</summary>
      <div class="card">
      <div class="stack" style="gap:6px">
        <div class="row small" style="justify-content:space-between"><span class="muted">${t('Lo que gastas en reposo')}</span><span class="mono">${obj.basal} kcal</span></div>
        <div class="row small" style="justify-content:space-between"><span class="muted">${t('Lo que gastas en un día')}</span><span class="mono">${obj.gasto} kcal</span></div>
        <div class="row small" style="justify-content:space-between"><span class="muted">${t('Objetivo')} ${esc((OBJETIVOS[S.perfil.objetivo] ?? OBJETIVOS.mantener).nombre.toLowerCase())}</span><span class="mono">${obj.objetivo.ajuste > 0 ? '+' : ''}${Math.round(obj.objetivo.ajuste * 100)} %</span></div>
        <div class="row small" style="justify-content:space-between"><span class="muted">${t('Peso usado')}</span><span class="mono">${kg(obj.peso)}</span></div>
      </div>
      <button class="btn ghost block mt" data-act="revisar">${t('¿Debo comer más o menos?')}</button>
    </div>
    </details>

    ${plan ? `<button class="btn quiet block" data-act="compra">${t('Lista de la compra')}</button>` : ''}
    <button class="btn quiet block mt" data-act="regenerar" ${plan ? '' : 'hidden'}>${t('Hacer otro plan')}</button>`;

  acts(ctx.view, {
    generar: () => elegirComidas(),
    regenerar: () => elegirComidas(),
    marcar: (n) => {
      const id = n.dataset.id;
      marcarComida(hoyISO(), id, !hecho[id]);
      pintar();
    },
    cambiarAlimento: (n) => cambiarAlimento(n.dataset.comida, n.dataset.rol),
    revisar: () => revisarCalorias(),
    compra: () => listaCompra(),
    detalleComida: (n) => detalleComida(n.dataset.id),
    escanear: () => { momento = null; abrirEscaner(); },
    buscar: (n) => { momento = n.dataset.momento || null; abrirBuscador(); },
    foto: () => ctx.ir('/foto'),
    repetir: (n) => { repetirComida(ayerDe(fecha), fecha, n.dataset.momento); pintar(); toast(t('Anotado'), 'ok'); },
    editar: (n) => editarEntrada(n.dataset.id),
    agua: (n) => {
      const i = Number(n.dataset.i);
      const llevas = S.comida.agua[fecha] || 0;
      S.comida.agua[fecha] = i < llevas ? i : i + 1;
      guardar();
      pintar();
    },
    dia: (n) => { fecha = moverDia(fecha, Number(n.dataset.d)); if (fecha > hoyISO()) fecha = hoyISO(); pintar(); },
  });
}

function moverDia(iso, n) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return isoDe(d);
}
const ayerDe = (iso) => moverDia(iso, -1);

function nombreDia() {
  if (fecha === hoyISO()) return t('Hoy');
  if (fecha === ayerDe(hoyISO())) return t('Ayer');
  return fechaCorta(fecha);
}

/* ---------- Bloques ---------- */

function tarjetaMacros(obj, comido) {
  const fila = (etiqueta, hecho, meta, unidad) => {
    const pct = Math.min(100, (hecho / meta) * 100);
    return `
      <div>
        <div class="row small" style="justify-content:space-between">
          <span>${etiqueta}</span>
          <span class="mono faint">${Math.round(hecho)} / ${meta} ${unidad}</span>
        </div>
        <div class="bar ${pct >= 90 ? 'ok' : ''}" style="margin-top:4px"><i style="width:${pct}%"></i></div>
      </div>`;
  };
  return `
    <div class="card accent">
      <div class="card-head">
        <h3>${comido.kcal <= obj.kcal
    ? t('Te quedan {n} calorías', { n: Math.round(obj.kcal - comido.kcal) })
    : t('Te has pasado {n} calorías', { n: Math.round(comido.kcal - obj.kcal) })}</h3>
      </div>
      <div class="stack" style="gap:11px">
        ${fila(t('Calorías'), comido.kcal, obj.kcal, 'kcal')}
        ${fila(t('Proteína'), comido.p, obj.proteina, 'g')}
        ${fila(t('Carbohidratos'), comido.c, obj.carbo, 'g')}
        ${fila(t('Grasas'), comido.g, obj.grasa, 'g')}
      </div>
    </div>`;
}

function planDelDia(plan, hecho) {
  return `
    <div class="card">
      <div class="card-head">
        <h3>${t('Plan del día')}</h3>
        <span class="tag">${plan.comidas.filter((c) => hecho[c.id]).length}/${plan.comidas.length}</span>
      </div>
      <div class="stack" style="gap:10px">
        ${plan.comidas.map((c) => `
          <div class="card" style="margin:0;padding:12px;${hecho[c.id] ? 'border-color:var(--ok)' : ''}">
            <div class="row" style="justify-content:space-between;align-items:center">
              <div>
                <b class="small">${esc(nombreComida(c))}</b>
                <div class="tiny faint">${esc(c.hora)} · ${Math.round(c.macros.kcal)} kcal · ${t('{n} g de proteína', { n: Math.round(c.macros.p) })}</div>
              </div>
              <button class="icon-btn" data-act="marcar" data-id="${c.id}"
                      style="${hecho[c.id] ? 'border-color:var(--ok);color:var(--ok)' : ''}">
                ${hecho[c.id] ? '✓' : ''}
              </button>
            </div>
            <div class="stack" style="gap:4px;margin-top:9px">
              ${c.items.map((it) => {
    const a = alimento(it.id);
    return `<div class="row tiny" style="justify-content:space-between">
                  <span>${esc(t(a?.nombre || it.id))}</span>
                  <span class="mono faint">${it.gramos} ${a?.unidad || 'g'}${porcionTexto(a, it.gramos)}</span>
                </div>`;
  }).join('')}
            </div>
            <div class="row wrap" style="gap:6px;margin-top:10px">
              <button class="btn sm quiet" data-act="cambiarAlimento" data-comida="${c.id}" data-rol="proteina">${t('Cambiar carne, huevo…')}</button>
              <button class="btn sm quiet" data-act="cambiarAlimento" data-comida="${c.id}" data-rol="carbo">${t('Cambiar arroz, pasta…')}</button>
            </div>
          </div>`).join('')}
      </div>
    </div>`;
}

/** "120 g (1 plátano)" cuando el alimento tiene porción natural. */
/** «Comida» es a la vez la pestaña y la comida del mediodía: en inglés son Food y Lunch. */
const nombreComida = (c) => (c?.id === 'comida' ? t('Comida (almuerzo)') : t(c?.nombre || ''));

function porcionTexto(a, gramos) {
  if (!a?.porcion) return '';
  const n = gramos / a.porcion;
  if (n < 0.4) return '';
  const redondeado = Math.round(n * 2) / 2;
  return ` · ${num(redondeado, 1)} ${esc(t(redondeado === 1 ? a.porcionNombre : `${a.porcionNombre}s`))}`;
}

/* ==========================================================================
   Diario: escanear el código de barras y anotar lo que has comido
   ========================================================================== */

const cuantoTexto = (e) => {
  if (e.gramos == null) return '';
  if (!e.cuanto || e.cuanto.u === 'g') return `${num(e.gramos)} g`;
  return `${num(e.cuanto.n)} × ${esc(t(e.cuanto.u))}`;
};

function tarjetaDiario() {
  const entradas = diarioDe(fecha);
  const ayer = diarioDe(ayerDe(fecha));

  return `
    <div class="card">
      <div class="card-head"><h3>${t('Lo que he comido')}</h3></div>
      <div class="row" style="gap:8px">
        <button class="btn primary grow" data-act="escanear">
          <svg viewBox="0 0 24 24"><path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3"/><path d="M7 12h10"/></svg>
          ${t('Escanear')}
        </button>
        <button class="btn quiet grow" data-act="buscar">
          <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4.5 4.5"/></svg>
          ${t('Buscar')}
        </button>
      </div>
      <button class="btn quiet block" data-act="foto" style="margin-top:8px">
        <svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>
        ${t('Foto')} <span class="tag warn">Beta</span>
      </button>

      ${MOMENTOS.map((m) => {
    const suyas = entradas.filter((e) => momentoEntrada(e) === m.id);
    const deAyer = ayer.filter((e) => momentoEntrada(e) === m.id);
    const kcal = suyas.reduce((s, e) => s + e.macros.kcal, 0);
    return `
        <section class="momento">
          <div class="momento-cab">
            <b>${nombreMomento(m.id)}</b>
            ${suyas.length ? `<span class="mono faint">${Math.round(kcal)} kcal</span>` : ''}
            <button class="icon-btn" data-act="buscar" data-momento="${m.id}" aria-label="${t('Añadir a {x}', { x: nombreMomento(m.id) })}">+</button>
          </div>
          ${suyas.map((e) => `
            <button class="apunte" data-act="editar" data-id="${esc(e.id)}">
              <span><b class="truncate">${esc(e.nombre)}</b><small>${[cuantoTexto(e), t('{n} g de proteína', { n: Math.round(e.macros.p) })].filter(Boolean).join(' · ')}</small></span>
              <span class="mono">${Math.round(e.macros.kcal)}</span>
            </button>`).join('')}
          ${!suyas.length && deAyer.length ? `
            <button class="btn sm quiet" data-act="repetir" data-momento="${m.id}">${t('Repetir lo del día anterior')}</button>` : ''}
        </section>`;
  }).join('')}
    </div>`;
}

const VASOS = 8;

/** Un toque por vaso; tocar uno lleno lo vacía. */
function tarjetaAgua() {
  const n = S.comida.agua[fecha] || 0;
  return `
    <div class="card">
      <div class="card-head"><h3>${t('Agua')}</h3><span class="tag">${t('{a} de {b} vasos', { a: n, b: VASOS })}</span></div>
      <div class="casillas agua" style="--n:${VASOS}">
        ${Array.from({ length: VASOS }, (_, i) => `
          <button class="casilla ${i < n ? 'on' : ''}" data-act="agua" data-i="${i}" aria-label="${t('Vaso {n}', { n: i + 1 })}">
            <svg viewBox="0 0 24 24"><path d="M6 4h12l-1.6 16H7.6z"/></svg></button>`).join('')}
      </div>
    </div>`;
}

/** Tocar algo ya apuntado: cambiar la cantidad o quitarlo. */
function editarEntrada(id) {
  const e = diarioDe(fecha).find((x) => x.id === id);
  if (!e) return;
  if (e.por100) return hojaCantidad({ ...e, ...e.por100, imagen: '' }, { entrada: e });
  const hoja = sheet({
    title: e.nombre,
    body: `<p class="muted">${Math.round(e.macros.kcal)} kcal</p>
      <button class="btn danger block" data-quitar>${t('Quitar')}</button>`,
  });
  hoja.el.querySelector('[data-quitar]').onclick = () => { borrarDelDiario(id, fecha); hoja.close(); pintar(); };
}

/** Escáner con la cámara, con la opción de teclear el código si no hay forma. */
async function abrirEscaner() {
  if (!contextoSeguro()) {
    return hojaCodigoManual(t('La cámara solo funciona en una web con HTTPS. Abre la versión publicada desde el móvil, o escribe el código a mano:'));
  }

  const hoja = sheet({
    title: t('Escanear código de barras'),
    body: `
      <div class="visor">
        <video id="cam" muted playsinline></video>
        <div class="visor-marco"><i></i></div>
        <button class="icon-btn visor-luz" data-luz hidden aria-label="${t('Linterna')}">
          <svg viewBox="0 0 24 24"><path d="M9 2h6l-1 7h4l-8 13 1-9H7z"/></svg>
        </button>
      </div>
      <p class="tiny faint center" style="margin-top:10px" id="cam-estado">${t('Abriendo la cámara…')}</p>
      <button class="btn quiet block" data-manual>${t('Escribir el código a mano')}</button>`,
    onClose: () => { cerrada = true; sesion?.parar(); },
  });

  let sesion = null;
  let cerrada = false;
  let luz = false;
  const estado = hoja.el.querySelector('#cam-estado');

  hoja.el.addEventListener('click', (e) => {
    if (e.target.closest('[data-manual]')) {
      hoja.close();
      hojaCodigoManual(t('Escribe los números que hay debajo de las barras:'));
    }
    const botonLuz = e.target.closest('[data-luz]');
    if (botonLuz && sesion?.linterna) {
      luz = !luz;
      sesion.linterna(luz);
      botonLuz.classList.toggle('on', luz);
    }
  });

  try {
    sesion = await escanear(hoja.el.querySelector('#cam'), (codigo) => {
      hoja.close();
      resolverCodigo(codigo);
    }, null, (aviso) => {
      estado.textContent = aviso;
      estado.style.color = 'var(--warn)';
    });
    // Si cerraste la hoja mientras la cámara arrancaba, hay que apagarla ya:
    // si no, se queda encendida en segundo plano.
    if (cerrada) return sesion.parar();
    estado.textContent = t('Pon el código de barras o el QR dentro del cuadrado.');
    if (sesion.linterna) hoja.el.querySelector('[data-luz]').hidden = false;
  } catch (err) {
    if (cerrada) return;
    estado.textContent = err.message;
    estado.style.color = 'var(--bad)';
  }
}

function hojaCodigoManual(explicacion) {
  const hoja = sheet({
    title: t('Código de barras'),
    body: `
      <p class="muted small">${esc(explicacion)}</p>
      <input class="input num" id="cod" type="text" inputmode="numeric" placeholder="8410188012092"
             style="min-height:56px;font-size:1.2rem;text-align:center;letter-spacing:2px">
      <button class="btn primary block mt" id="cod-ok">${t('Buscar')}</button>
      <button class="btn quiet block mt" id="cod-nuevo">${t('Crear el producto a mano')}</button>`,
  });
  hoja.el.querySelector('#cod-ok').onclick = () => {
    const v = hoja.el.querySelector('#cod').value.replace(/\D/g, '');
    if (!codigoValido(v)) return toast(t('Ese código no parece correcto'), 'bad');
    if (!controlValido(v)) return toast(t('Algún número está mal: revisa el código'), 'bad');
    hoja.close();
    resolverCodigo(v);
  };
  hoja.el.querySelector('#cod-nuevo').onclick = () => { hoja.close(); hojaCrearProducto(); };
}

/**
 * Del código al producto. Primero mira en los tuyos —instantáneo y sin red— y
 * solo si no lo conoce pregunta a Open Food Facts.
 */
async function resolverCodigo(codigo) {
  const conocido = productoGuardado(codigo);
  if (conocido) return hojaCantidad(conocido);

  const hoja = sheet({
    title: t('Buscando…'),
    body: `<p class="muted small center" style="padding:20px 0">${t('Buscando el código')} <b class="mono">${esc(codigo)}</b>.</p>`,
  });

  let cerrada = false;
  hoja.el.addEventListener('click', (e) => { if (e.target === hoja.el) cerrada = true; });
  const { estado, producto } = await buscarCodigo(codigo);
  if (cerrada) return;
  hoja.close();

  if (estado === 'ok') return hojaCantidad(producto, { esNuevo: true });

  const motivo = {
    'no-encontrado': t('Este producto no está en la base de datos. Añádelo una vez y ya lo tendrás siempre.'),
    'sin-datos': t('Conozco el producto, pero le faltan datos. Complétalos con el envase una vez.'),
    'sin-red': t('No he podido conectarme. Puedes meter los datos a mano ahora y seguir.'),
  }[estado];

  hojaCrearProducto(codigo, motivo, producto);
}

/** «Sobre todo carbohidratos»: para saber qué es sin leer números. */
const tipoTexto = (p) => ({
  proteina: t('Sobre todo proteína'),
  carbos: t('Sobre todo carbohidratos'),
  grasa: t('Sobre todo grasa'),
  mezcla: t('Mezcla de todo'),
  ligero: t('Casi sin calorías'),
}[tipoDe(p)]);

const chipsMomento = (elegido) => `
  <div class="field"><label>${t('¿En qué comida?')}</label>
    <div class="chips">${MOMENTOS.map((m) => `<button class="chip ${m.id === elegido ? 'on' : ''}" data-m="${m.id}">${nombreMomento(m.id)}</button>`).join('')}</div>
  </div>`;

/** Marca un chip de su grupo y devuelve el elegido. */
function elegirChip(boton) {
  boton.parentElement.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === boton));
}

/** Un toque y apuntado: una unidad o porción, o 100 g si no se sabe cuánto pesa. */
function anadirYa(producto) {
  const [u, peso] = producto.medidas?.[0] || (producto.racion ? ['porción', producto.racion] : ['g', 1]);
  const n = u === 'g' ? 100 : 1;
  const { texto, grupo, ...limpio } = producto;
  guardarProducto(limpio);
  anotarEnDiario(producto, n * peso, { fecha, momento: momento || momentoDe(new Date().getHours()), cuanto: { n, u } });
  pintar();
  toast(u === 'g' ? t('Anotado: 100 g. Tócalo para cambiar la cantidad.')
    : t('Anotado: 1 {u} ({g} g). Tócalo para cambiar la cantidad.', { u: t(u), g: num(peso) }), 'ok');
}

/**
 * Cuánto te has comido, en unidades de andar por casa (1 taza, 2 rebanadas) o
 * en gramos. Sirve para apuntar algo nuevo y para cambiar lo apuntado.
 */
function hojaCantidad(producto, { esNuevo = false, entrada = null } = {}) {
  const medidas = [...(producto.medidas?.length ? producto.medidas : producto.racion ? [['porción', producto.racion]] : []), ['g', 1]];
  const gramo = medidas.at(-1);
  if (pais() === 'US') medidas.push(['oz', 28.35]);
  const previa = entrada && (entrada.cuanto || { n: entrada.gramos, u: 'g' });
  let medida = medidas.find((m) => previa && m[0] === previa.u) || (previa ? gramo : medidas[0]);
  let cuando = entrada ? momentoEntrada(entrada) : momento || momentoDe(new Date().getHours());
  const inicial = previa ? (medida[0] === previa.u ? previa.n : entrada.gramos) : medida[0] === 'g' ? 100 : 1;

  const hoja = sheet({
    title: producto.nombre,
    body: `
      <div class="row" style="gap:12px;align-items:center">
        ${producto.imagen ? `<img src="${esc(producto.imagen)}" alt="" style="width:56px;height:56px;object-fit:contain;background:#fff;border-radius:var(--r-sm);flex:none">` : ''}
        <div style="min-width:0">
          ${producto.marca ? `<div class="tiny faint">${esc(producto.marca)}</div>` : ''}
          <div class="small"><b>${tipoTexto(producto)}</b></div>
          <div class="tiny faint">${num(producto.kcal)} kcal · ${t('{n} g de proteína', { n: num(producto.p) })} ${t('por 100 g')}</div>
          ${dudoso(producto) ? `<div class="tiny" style="color:var(--warn)">${t('Compáralo con el envase: estos datos no cuadran.')}</div>` : ''}
          ${producto.aprox ? `<div class="tiny faint">${producto.marca ? t('Valor aproximado: compáralo con el envase si lo tienes.') : t('Valor aproximado: depende de cómo se prepare.')}</div>` : ''}
        </div>
      </div>

      <div class="field mt">
        <label>${t('¿Cuánto has comido?')}</label>
        <div class="stepper">
          <button class="icon-btn" data-paso="-1" aria-label="${t('Menos')}">−</button>
          <input class="input num" id="cuanto" type="number" inputmode="decimal" min="0" step="any" value="${inicial}" aria-label="${t('Cantidad')}">
          <button class="icon-btn" data-paso="1" aria-label="${t('Más')}">+</button>
        </div>
      </div>
      <div class="chips" style="margin-bottom:14px">
        ${medidas.map((m, i) => `<button class="chip ${m === medida ? 'on' : ''}" data-medida="${i}">${m[0] === 'g' ? t('gramos') : `${esc(t(m[0]))} (${num(m[1])} g)`}</button>`).join('')}
      </div>

      <div id="previo" class="stat-grid cuatro" style="margin-bottom:14px"></div>
      ${chipsMomento(cuando)}
      <button class="btn primary block lg" id="anadir">${entrada ? t('Guardar') : t('Añadir')}</button>
      ${entrada ? `<button class="btn quiet block mt" id="quitar">${t('Quitar')}</button>` : ''}
      ${!entrada && producto.codigo ? `<button class="btn quiet block mt" id="corregir">${t('¿No coincide con el envase? Corregir')}</button>` : ''}
      ${esNuevo ? `<p class="tiny faint center mt">${t('Se guarda para la próxima vez.')}</p>` : ''}`,
  });

  const campo = hoja.el.querySelector('#cuanto');
  const gramos = () => (Number(campo.value) || 0) * medida[1];
  const refrescar = () => {
    const m = macrosProducto(producto, gramos());
    hoja.el.querySelector('#previo').innerHTML = `
      <div class="stat hi"><b>${Math.round(m.kcal)}</b><span>${t('kcal')}</span></div>
      <div class="stat"><b>${Math.round(m.p)}</b><span>${t('proteína')}</span></div>
      <div class="stat"><b>${Math.round(m.c)}</b><span>${t('carbos')}</span></div>
      <div class="stat"><b>${Math.round(m.g)}</b><span>${t('grasas')}</span></div>`;
  };

  campo.addEventListener('input', refrescar);
  campo.addEventListener('focus', () => campo.select());
  hoja.el.addEventListener('click', (e) => {
    const paso = e.target.closest('[data-paso]');
    if (paso) {
      const salto = medida[0] === 'g' ? 10 : 0.5;
      campo.value = Math.max(salto, Math.round(((Number(campo.value) || 0) + salto * Number(paso.dataset.paso)) * 10) / 10);
      refrescar();
    }
    const nueva = e.target.closest('[data-medida]');
    if (nueva) {
      medida = medidas[Number(nueva.dataset.medida)];
      campo.value = medida[0] === 'g' ? 100 : 1;
      elegirChip(nueva);
      refrescar();
    }
    const m = e.target.closest('[data-m]');
    if (m) { cuando = m.dataset.m; elegirChip(m); }
  });
  hoja.el.querySelector('#anadir').onclick = () => {
    const g = gramos();
    if (!(g > 0)) return toast(t('¿Cuánto has comido?'), 'bad');
    if (!entrada) {
      const { texto, grupo, ...limpio } = producto;
      guardarProducto(limpio);
    }
    anotarEnDiario(producto, g, { fecha, momento: cuando, cuanto: { n: Number(campo.value), u: medida[0] }, id: entrada?.id });
    hoja.close();
    pintar();
    toast(entrada ? t('Guardado') : t('Anotado'), 'ok');
  };
  const corregir = hoja.el.querySelector('#corregir');
  if (corregir) corregir.onclick = () => { hoja.close(); hojaCrearProducto(producto.codigo, t('Copia los datos del envase. Se quedan guardados para la próxima vez.'), producto); };
  const quitar = hoja.el.querySelector('#quitar');
  if (quitar) quitar.onclick = () => { borrarDelDiario(entrada.id, fecha); hoja.close(); pintar(); };
  refrescar();
}

/**
 * Para lo que la base no tiene, que en Ecuador es casi todo lo local. Muchos
 * envases solo traen la tabla por porción, así que se puede copiar tal cual y
 * la app hace la cuenta. `previo` trae lo que ya se sepa del producto y
 * `alGuardar`, qué hacer con él después: si no se dice, preguntar cuánto.
 */
export function hojaCrearProducto(codigo = null, explicacion = null, previo = null, alGuardar = hojaCantidad) {
  let porPorcion = !previo || ['kcal', 'p', 'c', 'g'].every((k) => previo[k] == null);
  const v = (x) => (x == null ? '' : esc(x));
  const campo = (id, nombre, valor) => `
    <div class="field grow"><label for="${id}">${nombre}</label>
      <input class="input num" id="${id}" type="number" inputmode="decimal" min="0" step="any" value="${v(valor)}"></div>`;

  const hoja = sheet({
    title: t('Crear producto'),
    body: `
      ${explicacion ? `<p class="muted small">${esc(explicacion)}</p>` : ''}
      <div class="field"><label for="np">${t('Nombre')}</label>
        <input class="input" id="np" value="${v(previo?.nombre)}" placeholder="${t('Por ejemplo: galletas de avena')}"></div>
      <div class="field"><label>${t('Los datos del envase son')}</label>
        <div class="chips">
          <button class="chip ${porPorcion ? 'on' : ''}" data-por="porcion">${t('Por porción')}</button>
          <button class="chip ${porPorcion ? '' : 'on'}" data-por="100">${t('Por 100 g')}</button>
        </div></div>
      <div id="npor" ${porPorcion ? '' : 'hidden'}>${campo('ng1', t('Una porción pesa (g o ml)'), previo?.racion)}</div>
      <div class="row">${campo('nk', t('Calorías (kcal)'), previo?.kcal)}${campo('npr', t('Proteína (g)'), previo?.p)}</div>
      <div class="row">${campo('nc', t('Carbos (g)'), previo?.c)}${campo('ng', t('Grasas (g)'), previo?.g)}</div>
      <button class="btn primary block lg" id="ncrear">${t('Guardar producto')}</button>`,
  });
  const el = (id) => hoja.el.querySelector(id);
  let avisado = false;

  hoja.el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-por]');
    if (!b) return;
    porPorcion = b.dataset.por === 'porcion';
    el('#npor').hidden = !porPorcion;
    elegirChip(b);
  });

  el('#ncrear').onclick = () => {
    const val = (id) => Math.max(0, Number(el(id).value) || 0);
    const nombre = el('#np').value.trim();
    if (!nombre) return toast(t('Ponle un nombre'), 'bad');
    if (el('#nk').value === '') return toast(t('Faltan las calorías'), 'bad');
    const porcion = val('#ng1');
    if (porPorcion && !porcion) return toast(t('¿Cuánto pesa una porción?'), 'bad');

    const k = porPorcion ? 100 / porcion : 1;
    const a100 = (id) => Math.round(val(id) * k * 10) / 10;
    const producto = {
      codigo,
      nombre,
      marca: previo?.marca || '',
      imagen: previo?.imagen || '',
      kcal: Math.round(val('#nk') * k),
      p: a100('#npr'),
      c: a100('#nc'),
      g: a100('#ng'),
      medidas: porPorcion ? [['porción', porcion]] : previo?.medidas || [],
      origen: 'propio',
    };
    if (producto.kcal > 950 || producto.p + producto.c + producto.g > 105) {
      return toast(t('Esos números no pueden ser. Revisa la porción y que sean kcal, no kJ.'), 'bad');
    }
    // Copiar los kJ en vez de las kcal es el error típico: se avisa una vez.
    const cuenta = producto.p * 4 + producto.c * 4 + producto.g * 9;
    if (!avisado && cuenta > 20 && producto.kcal > cuenta * 2) {
      avisado = true;
      return toast(t('Parecen muchas calorías. ¿Son kcal y no kJ? Si está bien, guarda otra vez.'), 'bad');
    }
    guardarProducto(producto);
    hoja.close();
    alGuardar(producto);
  };
}

/** Apuntar solo las calorías: un plato en la calle, algo que ya sabes. */
function hojaCalorias() {
  let cuando = momento || momentoDe(new Date().getHours());
  const hoja = sheet({
    title: t('Solo las calorías'),
    body: `
      <div class="field"><label for="qn">${t('¿Qué era? (opcional)')}</label><input class="input" id="qn"></div>
      <div class="row">
        <div class="field grow"><label for="qk">${t('Calorías (kcal)')}</label><input class="input num" id="qk" type="number" inputmode="numeric" min="0"></div>
        <div class="field grow"><label for="qp">${t('Proteína (g)')}</label><input class="input num" id="qp" type="number" inputmode="decimal" min="0" step="any"></div>
      </div>
      ${chipsMomento(cuando)}
      <button class="btn primary block lg" id="qok">${t('Añadir')}</button>`,
  });
  hoja.el.addEventListener('click', (e) => {
    const m = e.target.closest('[data-m]');
    if (m) { cuando = m.dataset.m; elegirChip(m); }
  });
  hoja.el.querySelector('#qok').onclick = () => {
    const kcal = Number(hoja.el.querySelector('#qk').value);
    if (!(kcal > 0)) return toast(t('Faltan las calorías'), 'bad');
    anotarCalorias(hoja.el.querySelector('#qn').value.trim() || t('Solo las calorías'), kcal, Math.max(0, Number(hoja.el.querySelector('#qp').value) || 0), cuando, fecha);
    hoja.close();
    pintar();
    toast(t('Anotado'), 'ok');
  };
}

/**
 * Buscar comida: primero lo tuyo, luego la lista de la app (sin conexión) y
 * al final lo que hay en internet, que se pide al dejar de escribir. Si tampoco
 * está ahí, se puede mirar en Google y copiar los datos.
 */
function abrirBuscador() {
  const mios = misProductos();
  const hoja = sheet({
    title: t('¿Qué has comido?'),
    body: `
      <input class="input" id="buscar" type="search" enterkeyhint="search" autocomplete="off" placeholder="${t('Arroz, pollo, yogur…')}">
      <div class="chips" style="margin-top:10px">
        <button class="chip" data-ir="escanear">${t('Escanear')}</button>
        <button class="chip" data-ir="calorias">${t('Solo las calorías')}</button>
        <button class="chip" data-ir="crear">${t('Agregar alimento')}</button>
      </div>
      <div id="lista-prod" class="stack" style="gap:8px;margin:12px 0"></div>`,
  });
  const campo = hoja.el.querySelector('#buscar');
  const cont = hoja.el.querySelector('#lista-prod');
  let visibles = [];
  let espera = null;
  let turno = 0;

  const grupo = (titulo, items, quitar = false) => (items.length ? `
    ${titulo ? `<div class="tiny faint grupo-prod">${titulo}</div>` : ''}
    ${items.map((p) => {
    const m = p.medidas?.[0];
    const kcal = m ? `${Math.round((p.kcal * m[1]) / 100)} kcal · ${esc(t(m[0]))} (${num(m[1])} g)` : `${num(p.kcal)} kcal ${t('por 100 g')}`;
    return `<div class="row" style="gap:6px">
        <button class="list-item grow" data-i="${visibles.push(p) - 1}" style="margin:0;min-width:0">
          <div class="body"><b class="truncate">${esc(p.nombre)}</b><small>${p.marca ? `${esc(p.marca)} · ` : ''}${kcal} · ${tipoTexto(p)}</small></div>
        </button>
        <button class="icon-btn" data-ya="${visibles.length - 1}" aria-label="${t('Añadir {x}', { x: esc(p.nombre) })}" style="flex:none">+</button>
        ${quitar ? `<button class="icon-btn" data-olvidar="${visibles.length - 1}" aria-label="${t('Quitar de la lista')}" style="flex:none">×</button>` : ''}
      </div>`;
  }).join('')}` : '');

  const pintarLista = ({ marcas = [], otros = [], aviso = '' } = {}) => {
    const q = campo.value.trim();
    visibles = [];
    if (!q) {
      cont.innerHTML = grupo(t('Lo que más comes'), misProductos().slice(0, 6), true)
        + listaPorGrupos().map((g) => {
          const titulo = g.region ? t('Platos de {x}', { x: t(g.nombre) }) : t(g.nombre);
          return g.plegado
            ? `<details class="mas grupo-mas"><summary>${titulo}</summary><div class="stack" style="gap:8px">${grupo('', g.items)}</div></details>`
            : grupo(titulo, g.items);
        }).join('');
      return;
    }
    const tuyos = filtrar(mios, q).slice(0, 5);
    const nombres = new Set(tuyos.map((p) => p.nombre));
    const codigos = new Set(tuyos.map((p) => p.codigo).filter(Boolean));
    const exactos = buscarEnLista(q);
    const parecidos = exactos.length ? [] : buscarParecidos(q);
    cont.innerHTML = grupo(t('Tuyos'), tuyos)
      + grupo(t('Alimentos y platos'), exactos.filter((p) => !nombres.has(p.nombre)))
      + grupo(t('Productos de marca'), marcas.filter((p) => !codigos.has(p.codigo)))
      + grupo(t('Encontrado en internet'), otros.filter((p) => !nombres.has(p.nombre) && !codigos.has(p.codigo)))
      + grupo(t('Parecidos: valores aproximados'), parecidos.filter((p) => !nombres.has(p.nombre)));
    const nota = aviso || (visibles.length ? '' : t('Nada con ese nombre.'));
    cont.insertAdjacentHTML('beforeend', `
      ${nota ? `<p class="faint small center">${nota}</p>` : ''}
      <a class="btn quiet block" target="_blank" rel="noopener noreferrer"
         href="https://www.google.com/search?q=${encodeURIComponent(t('{x} calorías proteínas carbohidratos grasas por 100 g', { x: q }))}">${t('Buscar en Google')}</a>
      <button class="btn ghost block" data-ir="crear">${t('¿No está? Agregar «{x}»', { x: esc(q) })}</button>`);
  };

  campo.addEventListener('input', () => {
    clearTimeout(espera);
    const mio = ++turno;
    const q = campo.value.trim();
    if (q.length < 3) return pintarLista();
    const buscando = t('Buscando en internet…');
    pintarLista({ aviso: buscando });
    espera = setTimeout(async () => {
      const r = { marcas: [], otros: [], aviso: buscando };
      // Si has seguido escribiendo, esta respuesta ya no vale.
      const pinta = () => { if (mio === turno) pintarLista(r); };
      let fallos = 0;
      const mirarOtros = async () => {
        try { r.otros = await buscarWikipedia(q); } catch { fallos++; }
        pinta();
      };
      // Lo que no está en la lista se busca también en Wikipedia, a la vez por
      // si la base de productos no contesta.
      const otros = buscarEnLista(q, 1).length ? null : mirarOtros();
      try { r.marcas = await buscarNombre(q, PAISES[pais()]?.[1]); } catch { fallos++; }
      pinta();
      if (mio !== turno) return;
      await otros;
      r.aviso = !fallos || r.marcas.length || r.otros.length ? ''
        : t('No he podido mirar en todas partes. Prueba más tarde o búscalo en Google.');
      pinta();
    }, 700);
  });
  hoja.el.addEventListener('click', (e) => {
    const ir = e.target.closest('[data-ir]');
    const olvidar = e.target.closest('[data-olvidar]');
    const item = e.target.closest('[data-i]');
    const ya = e.target.closest('[data-ya]');
    if (olvidar) {
      const p = visibles[Number(olvidar.dataset.olvidar)];
      borrarProducto(p.codigo || p.nombre);
      return pintarLista();
    }
    if (!ir && !item && !ya) return;
    clearTimeout(espera);
    turno++;
    const nombre = campo.value.trim();
    hoja.close();
    if (ya) return anadirYa(visibles[Number(ya.dataset.ya)]);
    if (item) return hojaCantidad(visibles[Number(item.dataset.i)]);
    ({ escanear: abrirEscaner, calorias: hojaCalorias, crear: () => hojaCrearProducto(null, null, nombre ? { nombre } : null) })[ir.dataset.ir]();
  });
  pintarLista();
}

/* ---------- Acciones ---------- */

function elegirComidas() {
  const actual = S.comida.plan?.nComidas || 4;
  const hoja = sheet({
    title: t('¿Cuántas comidas haces al día?'),
    body: `
      <p class="muted small">${t('Elige lo que te venga mejor.')}</p>
      <div class="chips" style="margin:14px 0">
        ${[2, 3, 4, 5].map((n) => `<button class="chip ${n === actual ? 'on' : ''}" data-n="${n}">${t('{n} comidas', { n })}</button>`).join('')}
      </div>`,
  });
  hoja.el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-n]');
    if (!b) return;
    const plan = generarPlan(Number(b.dataset.n), S.comida.plan?.preferencias || {});
    if (!plan) return toast(t('No se pudo generar el plan'), 'bad');
    guardarPlan(plan);
    hoja.close();
    pintar();
    toast(t('Plan creado'), 'ok');
  });
}

function cambiarAlimento(comidaId, rol) {
  const plan = S.comida.plan;
  const comida = plan.comidas.find((c) => c.id === comidaId);
  const opciones = alimentos().filter((a) => a.rol === rol);

  const hoja = sheet({
    title: `${nombreComida(comida)}: ${rol === 'proteina' ? t('proteína') : t('carbohidrato')}`,
    body: `
      <p class="muted small">${t('Las cantidades se ajustan solas.')}</p>
      <div class="stack" style="gap:8px;margin-top:12px">
        ${opciones.map((a) => `
          <button class="list-item" data-id="${a.id}" style="${comida.elegidos[rol] === a.id ? 'border-color:var(--accent)' : ''}">
            <div class="body">
              <b>${esc(t(a.nombre))}</b>
              <small>${a.kcal} kcal · ${t('{n} g de proteína', { n: num(a.p) })} ${t('por 100 g')}</small>
            </div>
          </button>`).join('')}
      </div>`,
  });

  hoja.el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-id]');
    if (!b) return;
    const prefs = { ...(plan.preferencias || {}), [`${comidaId}.${rol}`]: b.dataset.id };
    guardarPlan(generarPlan(plan.nComidas, prefs));
    hoja.close();
    pintar();
  });
}

function revisarCalorias() {
  const r = revisarAjuste();
  if (!r) return toast(t('Aún no hay datos de peso suficientes'));
  const puedeAjustar = r.estado === 'subir' || r.estado === 'bajar';

  const hoja = sheet({
    title: t('¿Debo comer más o menos?'),
    body: `
      <p class="small">${esc(r.texto)}</p>
      ${puedeAjustar ? `
        <button class="btn primary block mt" data-aplicar>${t('Aplicar {n} calorías al día', { n: (r.delta > 0 ? '+' : '') + r.delta })}</button>` : ''}
      <p class="tiny faint mt">${t('Lo calculo con lo que pesas a lo largo de las semanas. Pésate varios días.')}</p>`,
  });
  hoja.el.addEventListener('click', (e) => {
    if (!e.target.closest('[data-aplicar]')) return;
    aplicarAjuste(r.delta, r.texto);
    hoja.close();
    pintar();
    toast(t('Calorías ajustadas'), 'ok');
  });
}

function listaCompra() {
  const plan = S.comida.plan;
  const total = new Map();
  for (const c of plan.comidas) {
    for (const it of c.items) {
      total.set(it.id, (total.get(it.id) || 0) + it.gramos * 7);
    }
  }
  const filas = [...total.entries()]
    .map(([id, g]) => ({ a: alimento(id), g }))
    .filter((x) => x.a)
    .sort((a, b) => a.a.nombre.localeCompare(b.a.nombre));

  sheet({
    title: t('Compra para 7 días'),
    body: `
      <p class="muted small">${t('Lo que necesitas para una semana.')}</p>
      <div class="stack" style="gap:7px;margin-top:12px">
        ${filas.map((f) => `
          <div class="row small" style="justify-content:space-between">
            <span>${esc(t(f.a.nombre))}</span>
            <span class="mono faint">${f.g >= 1000 ? `${num(f.g / 1000)} kg` : `${Math.round(f.g)} ${f.a.unidad}`}</span>
          </div>`).join('')}
      </div>`,
  });
}

function detalleComida(id) {
  const c = S.comida.plan.comidas.find((x) => x.id === id);
  if (!c) return;
  const m = macrosDe(c.items);
  sheet({
    title: nombreComida(c),
    body: `
      <div class="stat-grid">
        <div class="stat hi"><b>${Math.round(m.kcal)}</b><span>${t('kcal')}</span></div>
        <div class="stat"><b>${Math.round(m.p)}</b><span>${t('proteína')}</span></div>
        <div class="stat"><b>${Math.round(m.c)}</b><span>${t('carbos')}</span></div>
      </div>`,
  });
}
