/* Foto de tu plato (beta): reconoce la comida y dice cuánta proteína, carbohidratos y grasa lleva. */
import { S, guardar } from '../store.js';
import { acts, esc, toast, sheet, num } from '../lib/ui.js';
import { anotarEnDiario, guardarProducto, misProductos, objetivos, ingeridoHoy, MOMENTOS, nombreMomento, momentoDe } from '../engine/nutrition.js';
import { buscarNombre, macrosDe } from '../data/off.js';
import { buscarWikipedia } from '../data/wikipedia.js';
import { cargarComidas, buscarEnLista, buscarParecidos, filtrar, llano, porClave } from '../lib/buscarComida.js';
import { reconocer, aprender, soltarIA, MEGAS } from '../lib/fotoIA.js';
import { pais, PAISES } from '../lib/pais.js';
import { t } from '../lib/idioma.js';
import { hojaCrearProducto } from './comida.js';

let ctx = null;
/** Lo que se ve: 'inicio', 'mirando', 'plato' o 'error'. */
let fase = 'inicio';
let foto = '';
let avance = null;
let fallo = '';
let visto = null;      // lo que contestó la IA
let platos = [];       // [{ comida, n }], con n en porciones
let activo = 0;        // cuál cambian las opciones de abajo
let cuando = null;
let turno = 0;

export async function render(c) {
  ctx = c;
  limpiar();
  await cargarComidas();
  pintar();
  if (!S.ajustes.vistos?.foto) avisoBeta();
}

export function salir() {
  limpiar();
  soltarIA();
}

function limpiar() {
  turno++;
  if (foto) URL.revokeObjectURL(foto);
  foto = '';
  fase = 'inicio';
  avance = visto = null;
  platos = [];
  activo = 0;
  cuando = momentoDe(new Date().getHours());
}

/* ---------- Aviso de la primera vez ---------- */

function avisoBeta() {
  const visto1 = () => {
    if (S.ajustes.vistos?.foto) return;
    S.ajustes.vistos = { ...(S.ajustes.vistos || {}), foto: true };
    guardar();
    document.querySelector('#pista').innerHTML = '';
  };
  const hoja = sheet({
    title: t('Foto de tu plato'),
    onClose: visto1,
    body: `
      <p><span class="tag warn">${t('Fase beta')}</span></p>
      <p>${t('Haz una foto a tu plato y te digo cuánta proteína, carbohidratos, grasa y calorías lleva.')}</p>
      <div class="stack" style="gap:12px;margin:16px 0">
        <div><b>${t('Todavía está en pruebas')}</b><div class="muted small">${t('Puede confundirse de plato. Mira siempre si acertó antes de apuntarlo.')}</div></div>
        <div><b>${t('Los números son aproximados')}</b><div class="muted small">${t('Son los de una porción normal. La foto no mide el tamaño ni ve el aceite: ajústalo con − y +.')}</div></div>
        <div><b>${t('Aprende de ti')}</b><div class="muted small">${t('Si falla, dile qué era. La próxima vez que fotografíes ese plato acertará mejor.')}</div></div>
        <div><b>${t('Tus fotos no salen del móvil')}</b><div class="muted small">${t('La primera vez se descargan unos {n} MB: mejor con wifi. Después ya no.', { n: MEGAS })}</div></div>
      </div>
      <button class="btn primary block lg" data-ok>${t('Entendido')}</button>`,
  });
  hoja.el.querySelector('[data-ok]').onclick = () => hoja.close();
}

/* ---------- Pantalla ---------- */

const CAMARA = '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';

const botonesFoto = (principal = true) => `
  <label class="btn ${principal ? 'primary lg' : 'quiet'} block">${CAMARA} ${principal ? t('Hacer foto') : t('Hacer otra foto')}
    <input type="file" accept="image/*" capture="environment" data-foto class="oculto"></label>
  <label class="btn quiet block mt">${t('Elegir de la galería')}
    <input type="file" accept="image/*" data-foto class="oculto"></label>`;

function pintar() {
  ctx.view.innerHTML = `
    <div class="row" style="align-items:center;justify-content:space-between;margin-bottom:14px">
      <h2 class="page-title mb0">${t('Foto de tu plato')}</h2>
      <button class="tag warn" data-act="beta">Beta</button>
    </div>
    ${foto ? `<img class="foto-plato" src="${foto}" alt="${t('Tu foto')}">` : ''}
    ${{ inicio: pantallaInicio, mirando: pantallaMirando, plato: pantallaPlato, error: pantallaError }[fase]()}
    <button class="btn quiet block mt" data-act="volver">${t('Volver a Comida')}</button>`;

  ctx.view.querySelectorAll('[data-foto]').forEach((i) => {
    i.onchange = () => { if (i.files[0]) analizar(i.files[0]); };
  });
  acts(ctx.view, {
    beta: () => avisoBeta(),
    volver: () => ctx.ir('/comida'),
    escribir: () => preguntar(false),
    otro: () => preguntar(true),
    opcion: (n) => { ponerPlato(comidaDe(n.dataset.clave)); pintar(); },
    activar: (n) => { activo = Number(n.dataset.i); pintar(); },
    mas: (n) => cambiarPorcion(n, 0.5),
    menos: (n) => cambiarPorcion(n, -0.5),
    quitar: (n) => { platos.splice(Number(n.dataset.i), 1); activo = 0; pintar(); },
    momento: (n) => { cuando = n.dataset.m; pintar(); },
    anadir: () => apuntar(),
  });
}

const pantallaInicio = () => `
  <div class="card accent">
    <h3>${t('¿Cuánta proteína lleva tu plato?')}</h3>
    <p class="muted">${t('Haz una foto desde arriba, con luz y que se vea el plato entero.')}</p>
    ${botonesFoto()}
  </div>
  <div class="card">
    <div class="row small" style="gap:10px"><b class="mono" style="color:var(--accent)">1</b><span>${t('Haz la foto.')}</span></div>
    <div class="row small" style="gap:10px;margin-top:8px"><b class="mono" style="color:var(--accent)">2</b><span>${t('Mira si acertó el plato. Si no, toca otra opción.')}</span></div>
    <div class="row small" style="gap:10px;margin-top:8px"><b class="mono" style="color:var(--accent)">3</b><span>${t('Ajusta la porción y apúntalo.')}</span></div>
  </div>
  <p class="tiny faint center">${t('¿Tiene envase? El código de barras es más exacto.')}</p>`;

const pantallaMirando = () => `
  <div class="card" aria-live="polite">
    <h3 id="foto-estado">${textoAvance()}</h3>
    <div class="bar"><i id="foto-barra" style="width:${avance ?? 0}%"></i></div>
    <p class="muted small mt mb0">${t('La primera vez tarda más. No cierres esta pantalla.')}</p>
  </div>`;

const textoAvance = () => (avance != null && avance < 100
  ? t('Descargando: {n} %', { n: avance }) : t('Mirando tu plato…'));

const pantallaError = () => `
  <div class="card">
    <h3>${t('No he podido mirar la foto')}</h3>
    <p class="muted">${fallo}</p>
    ${botonesFoto()}
    <button class="btn quiet block mt" data-act="escribir">${t('Escribir qué es')}</button>
  </div>`;

/** Con qué se recuerda un alimento: los tuyos, por su nombre. */
const MIO = 'mio:';
const claveDe = (c) => c.clave || MIO + c.nombre;
const comidaDe = (clave) => (clave.startsWith(MIO)
  ? misProductos().find((p) => p.nombre === clave.slice(MIO.length)) || null
  : porClave(clave));

/** Lo que pesa una porción normal: 1 plato, 1 unidad… */
const medidaDe = (c) => c.medidas?.[0] || ['g', 100];
const gramosDe = (p) => p.n * medidaDe(p.comida)[1];
const cantidad = (p) => {
  const [u, peso] = medidaDe(p.comida);
  return u === 'g' ? `${num(p.n * peso)} g` : `${num(p.n)} × ${esc(t(u))} (${num(p.n * peso, 0)} g)`;
};

function pantallaPlato() {
  if (!platos.length) {
    return `
      <div class="card">
        <h3>${visto && !visto.esComida ? t('No veo comida en la foto') : t('¿Qué hay en el plato?')}</h3>
        <p class="muted">${t('Prueba con otra foto más cerca y con luz, o dime qué es.')}</p>
        ${opciones()}
        <button class="btn primary block" data-act="escribir">${t('Escribir qué es')}</button>
      </div>
      ${botonesFoto(false)}`;
  }
  const suma = platos.reduce((s, p) => {
    const m = macrosDe(p.comida, gramosDe(p));
    return { kcal: s.kcal + m.kcal, p: s.p + m.p, c: s.c + m.c, g: s.g + m.g };
  }, { kcal: 0, p: 0, c: 0, g: 0 });
  const falta = Math.round(objetivos().proteina - ingeridoHoy().p - suma.p);

  return `
    <div class="card accent">
      <h3>${platos.length > 1 ? t('Tu plato lleva')
    : platos[0].supuesto ? t('Parece {x}', { x: esc(platos[0].comida.nombre) }) : esc(platos[0].comida.nombre)}</h3>
      <div class="stat-grid two">
        <div class="stat hi"><b>${num(suma.p, 0)} g</b><span>${t('proteína')}</span></div>
        <div class="stat"><b>${num(suma.c, 0)} g</b><span>${t('carbos')}</span></div>
        <div class="stat"><b>${num(suma.g, 0)} g</b><span>${t('grasas')}</span></div>
        <div class="stat"><b>${num(suma.kcal, 0)}</b><span>${t('kcal')}</span></div>
      </div>
      <p class="small muted" style="margin:10px 0 0">${falta > 0
    ? t('Si te lo comes, hoy te faltarán {n} g de proteína.', { n: falta })
    : t('Con esto llegas a tu proteína de hoy.')}</p>
      <p class="tiny faint" style="margin:4px 0 0">${t('Valores aproximados de una porción normal.')}</p>
    </div>

    <div class="card">
      <h3>${t('¿Cuánto hay?')}</h3>
      ${platos.map((p, i) => `
        <div class="foto-fila">
          <button class="foto-nombre" data-act="activar" data-i="${i}">
            <b>${esc(p.comida.nombre)}</b><small class="faint">${cantidad(p)}</small></button>
          <button class="icon-btn" data-act="menos" data-i="${i}" aria-label="${t('Menos')}" ${p.n <= 0.5 ? 'disabled' : ''}>−</button>
          <button class="icon-btn" data-act="mas" data-i="${i}" aria-label="${t('Más')}">+</button>
          ${platos.length > 1 ? `<button class="icon-btn" data-act="quitar" data-i="${i}" aria-label="${t('Quitar')}">×</button>` : ''}
        </div>`).join('')}
      <button class="btn quiet block mt" data-act="otro">${t('Hay algo más en el plato')}</button>
    </div>

    <div class="card">
      <h3>${platos.length > 1 ? t('¿No es {x}?', { x: esc(platos[activo].comida.nombre) }) : t('¿No es eso?')}</h3>
      ${opciones()}
      <button class="btn quiet block" data-act="escribir">${t('Escribir qué es')}</button>
    </div>

    <div class="field"><label>${t('¿En qué comida?')}</label>
      <div class="chips">${MOMENTOS.map((m) => `<button class="chip ${m.id === cuando ? 'on' : ''}" data-act="momento" data-m="${m.id}">${nombreMomento(m.id)}</button>`).join('')}</div>
    </div>
    <button class="btn primary block lg" data-act="anadir">${t('Apuntar en mi diario')}</button>
    <div class="mt">${botonesFoto(false)}</div>`;
}

function opciones() {
  if (!visto?.esComida) return '';   // sin reconocer nada, serían al azar
  const puestas = new Set(platos.map((p) => claveDe(p.comida)));
  const otras = visto.claves.map(comidaDe).filter((c) => c && !puestas.has(claveDe(c))).slice(0, platos.length ? 4 : 3);
  if (!otras.length) return '';
  return `<div class="stack" style="gap:8px;margin-bottom:12px">${otras.map((c) => {
    const m = macrosDe(c, medidaDe(c)[1]);
    return `<button class="list-item" data-act="opcion" data-clave="${esc(claveDe(c))}" style="margin:0">
      <div class="body"><b>${esc(c.nombre)}</b><small>${num(m.kcal, 0)} kcal · ${t('{n} g de proteína', { n: num(m.p, 0) })}</small></div></button>`;
  }).join('')}</div>`;
}

/* ---------- Acciones ---------- */

function ponerPlato(comida, nuevo = false) {
  if (!comida) return;
  if (nuevo || !platos.length) activo = platos.push({ comida, n: 1 }) - 1;
  else platos[activo] = { comida, n: 1 };
}

function cambiarPorcion(boton, salto) {
  const p = platos[Number(boton.dataset.i)];
  p.n = Math.max(0.5, p.n + salto);
  pintar();
}

async function analizar(archivo) {
  limpiar();
  const mio = turno;
  foto = URL.createObjectURL(archivo);
  fase = 'mirando';
  pintar();
  scrollTo(0, 0);
  try {
    const img = new Image();
    img.src = foto;
    await img.decode().catch(() => { throw new Error('imagen'); });
    const r = await reconocer(img, (pct) => {
      if (mio !== turno) return;
      avance = pct;
      const estado = document.querySelector('#foto-estado');
      if (!estado) return;
      estado.textContent = textoAvance();
      document.querySelector('#foto-barra').style.width = `${pct}%`;
    });
    if (mio !== turno) return;
    visto = r;
    if (r.esComida) {
      ponerPlato(r.claves.map(comidaDe).find(Boolean));
      if (platos[0]) platos[0].supuesto = true;
    }
    fase = 'plato';
  } catch (e) {
    if (mio !== turno) return;
    console.error(e);
    fallo = {
      red: t('Hace falta internet la primera vez para descargar la función. Comprueba la conexión y prueba otra vez.'),
      imagen: t('Este archivo no se puede abrir. Prueba con otra foto.'),
    }[e.message] || t('Puede que este móvil no tenga memoria suficiente. Cierra otras apps y prueba otra vez, o escribe qué es.');
    fase = 'error';
  }
  pintar();
  if (fase === 'plato' && !platos.length) preguntar(false, t('No lo reconozco. ¿Qué es?'));
}

/**
 * La app pregunta qué es: para corregirla, para sumar otra cosa del plato o
 * cuando no reconoce la foto. Si no está en la lista ni en internet, se agrega.
 */
function preguntar(nuevo, titulo = nuevo ? t('¿Qué más hay?') : t('¿Qué es?')) {
  const hoja = sheet({
    title: titulo,
    body: `
      <p class="muted small">${t('Escribe el nombre. Si no está, lo agregas y lo recordaré.')}</p>
      <input class="input" id="foto-buscar" type="search" autocomplete="off" placeholder="${t('Arroz, pollo, yogur…')}">
      <div id="foto-lista" class="stack" style="gap:8px;margin:12px 0;min-height:200px"></div>`,
  });
  const campo = hoja.el.querySelector('#foto-buscar');
  const cont = hoja.el.querySelector('#foto-lista');
  let hay = [];
  let espera = null;
  let vez = 0;
  const usar = (comida) => {
    ponerPlato(comida, nuevo);
    fase = 'plato';
    pintar();
  };

  const listar = (deInternet = [], buscando = false) => {
    const q = campo.value.trim();
    if (q.length < 2) { cont.innerHTML = ''; return; }
    const lista = buscarEnLista(q);
    const nombres = new Set(lista.map((c) => c.nombre));
    const tuyos = filtrar(misProductos(), q).filter((c) => !nombres.has(c.nombre)).slice(0, 5);
    // Sin nada con ese nombre, lo que se escriba parecido: puede ser una errata.
    const casi = lista.length ? [] : buscarParecidos(q, 4);
    hay = [...tuyos, ...lista, ...deInternet.slice(0, 6), ...casi]
      .filter((c, i, todos) => todos.findIndex((o) => o.nombre === c.nombre && o.marca === c.marca) === i);
    const exacto = hay.some((c) => llano(c.nombre) === llano(q));
    cont.innerHTML = `${hay.map((c, i) => `
      <button class="list-item" data-i="${i}" style="margin:0"><div class="body"><b>${esc(c.nombre)}</b><small>${c.marca ? `${esc(c.marca)} · ` : ''}${num(c.kcal)} kcal ${t('por 100 g')}</small></div></button>`).join('')}
      ${buscando ? `<p class="faint small center">${t('Buscando en internet…')}</p>` : ''}
      ${exacto || q.length < 3 ? '' : `<button class="btn ${hay.length || buscando ? 'ghost' : 'primary'} block" data-agregar>${t('¿No está? Agregar «{x}»', { x: esc(q) })}</button>`}`;
  };

  campo.oninput = () => {
    clearTimeout(espera);
    const mio = ++vez;
    const q = campo.value.trim();
    const mirar = q.length > 2 && !buscarEnLista(q, 1).length;
    listar([], mirar);
    if (!mirar) return;
    espera = setTimeout(async () => {
      const encontrado = [];
      let faltan = 2;
      const pedir = (promesa) => promesa.then((r) => encontrado.push(...r), () => null).then(() => {
        faltan--;
        if (mio === vez && cont.isConnected) listar(encontrado, faltan > 0);
      });
      pedir(buscarNombre(q, PAISES[pais()]?.[1]));
      pedir(buscarWikipedia(q));
    }, 500);
  };
  cont.onclick = (e) => {
    const b = e.target.closest('[data-i]');
    const elegida = b && hay[Number(b.dataset.i)];
    const nombre = campo.value.trim();
    if (!b && !e.target.closest('[data-agregar]')) return;
    vez++;
    clearTimeout(espera);
    hoja.close();
    if (b) usar(elegida);
    else agregar(nombre[0].toUpperCase() + nombre.slice(1), usar);
  };
  campo.focus();
}

/**
 * Un alimento que no está en ningún sitio. Casi nadie sabe los gramos de un
 * plato casero, así que basta con decir a qué se parece; quien tenga los
 * números los puede poner.
 */
function agregar(nombre, usar) {
  const deLaFoto = visto?.esComida ? visto.claves.map(comidaDe).filter(Boolean) : [];
  const parecidas = [...new Set([...buscarParecidos(nombre, 4), ...deLaFoto])].slice(0, 5);
  let opcionesDe = parecidas;
  const hoja = sheet({
    title: t('Agregar «{x}»', { x: esc(nombre) }),
    body: `
      <button class="btn primary block" data-numeros>${t('Sé los números: ponerlos')}</button>
      <p class="mt mb0"><b>${t('¿No los sabes? Dime a qué se parece')}</b></p>
      <p class="muted small">${t('Se guarda con tu nombre y con los valores de ese plato, aproximados.')}</p>
      <input class="input" id="foto-parecido" type="search" autocomplete="off" placeholder="${t('Arroz, pollo, yogur…')}">
      <div id="foto-parecidas" class="stack" style="gap:8px;margin:12px 0;min-height:160px"></div>`,
  });
  const cont = hoja.el.querySelector('#foto-parecidas');
  const campo = hoja.el.querySelector('#foto-parecido');
  const listar = () => {
    const q = campo.value.trim();
    opcionesDe = q.length < 2 ? parecidas : buscarEnLista(q, 8);
    cont.innerHTML = opcionesDe.map((c, i) => {
      const m = macrosDe(c, medidaDe(c)[1]);
      return `<button class="list-item" data-i="${i}" style="margin:0"><div class="body"><b>${esc(c.nombre)}</b><small>${num(m.kcal, 0)} kcal · ${t('{n} g de proteína', { n: num(m.p, 0) })}</small></div></button>`;
    }).join('');
  };
  campo.oninput = listar;
  cont.onclick = (e) => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    const { kcal, p, c, g, medidas } = opcionesDe[Number(b.dataset.i)];
    const mio = { codigo: null, nombre, marca: '', imagen: '', kcal, p, c, g, medidas, aprox: true, origen: 'propio' };
    guardarProducto(mio);
    hoja.close();
    usar(mio);
  };
  hoja.el.querySelector('[data-numeros]').onclick = () => {
    hoja.close();
    hojaCrearProducto(null, null, { nombre }, usar);
  };
  listar();
}

function apuntar() {
  // Solo se aprende si la foto era de una sola cosa: si no, no se sabe cuál es cuál.
  if (visto && platos.length === 1) aprender(claveDe(platos[0].comida), visto.vector);
  for (const p of platos) {
    const { texto, grupo, clave, ...limpio } = p.comida;
    const [u, peso] = medidaDe(p.comida);
    guardarProducto(limpio);
    anotarEnDiario(limpio, gramosDe(p), { momento: cuando, cuanto: u === 'g' ? { n: p.n * peso, u } : { n: p.n, u } });
  }
  toast(t('Anotado'), 'ok');
  ctx.ir('/comida');
}
