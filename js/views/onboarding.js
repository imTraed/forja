/* Alta inicial: preguntas de un toque, tus datos, y sales con la rutina hecha. */
import { S, guardar, registrarPeso, guardarRutina } from '../store.js';
import { acts, esc, toast } from '../lib/ui.js';
import { cargar as cargarCatalogo } from '../data/catalog.js';
import { DIAS, MINUTOS, LUGARES, lugarDe, opcionesHTML, zonasHTML, alternarZona } from '../lib/preguntas.js';
import { generarRutina } from '../engine/generator.js';
import { t, tn, locale, IDIOMAS, idioma, cambiarIdioma } from '../lib/idioma.js';

let paso = 0;
const datos = {
  // Datos básicos (paso final)
  nombre: '',
  sexo: '',
  edad: '',
  altura: '',
  peso: '',

  // Encuesta
  experiencia: '',
  objetivo: '',
  actividad: '',
  enfoque: null,
  dias: null,
  minutos: null,
  categorias: [],
  modo: '',
};

const PREGUNTAS = [
  {
    campo: 'sexo',
    titulo: t('Empecemos. ¿Eres…?'),
    ayuda: t('Sirve para calcular cuánto te conviene comer. No sale de tu móvil.'),
    opciones: [{ valor: 'mujer', texto: t('Mujer') }, { valor: 'hombre', texto: t('Hombre') }],
  },
  {
    campo: 'experiencia',
    titulo: t('¿Has entrenado antes?'),
    opciones: [
      { valor: 'novato', texto: t('Nunca o casi nunca') },
      { valor: 'principiante', texto: t('Llevo unos meses') },
      { valor: 'intermedio', texto: t('Llevo 1 o 2 años') },
      { valor: 'avanzado', texto: t('Llevo más de 2 años') },
    ],
  },
  {
    campo: 'objetivo',
    titulo: t('¿Qué quieres conseguir?'),
    opciones: [
      { valor: 'definir', texto: t('Perder grasa') },
      { valor: 'volumen', texto: t('Ganar músculo') },
      { valor: 'fuerza', texto: t('Tener más fuerza') },
      { valor: 'mantener', texto: t('Estar en forma') },
    ],
  },
  {
    campo: 'enfoque',
    titulo: t('¿Qué quieres mejorar más?'),
    ayuda: t('Elige una o dos zonas. El resto del cuerpo también se entrena.'),
  },
  {
    campo: 'dias',
    titulo: t('¿Cuántos días a la semana puedes entrenar?'),
    ayuda: t('Si dudas, 3 es un buen comienzo.'),
    opciones: DIAS,
  },
  {
    campo: 'minutos',
    titulo: t('¿Cuánto tiempo tienes cada día?'),
    opciones: MINUTOS,
  },
  {
    campo: 'categorias',
    titulo: t('¿Dónde vas a entrenar?'),
    opciones: LUGARES,
  },
  {
    campo: 'actividad',
    titulo: t('¿Te mueves mucho durante el día?'),
    opciones: [
      { valor: 'sedentario', texto: t('Poco (Paso casi todo el día sentado)') },
      { valor: 'ligero', texto: t('Algo (Camino un poco cada día)') },
      { valor: 'moderado', texto: t('Bastante (Estoy de pie o camino mucho)') },
      { valor: 'alto', texto: t('Mucho (Mi trabajo es físico)') },
    ],
  },
  {
    campo: 'modo',
    titulo: t('¿Quieres apuntar los pesos que levantas?'),
    ayuda: t('Puedes cambiarlo cuando quieras.'),
    opciones: [
      { valor: 'lite', texto: t('No, solo guíame (Lo más fácil. Sigues los ejercicios y ya)') },
      { valor: 'pro', texto: t('Sí, quiero apuntarlos (Te digo cuándo subir de peso)') },
    ],
  },
];

export async function render(ctx) {
  const pasosTotales = PREGUNTAS.length + 1; // preguntas + formulario final
  
  ctx.view.innerHTML = `
    <div class="onb" style="display:flex; flex-direction:column; justify-content:center; min-height: 85vh; padding-top: 20px;">
      <div class="row" style="justify-content:space-between;align-items:center;margin-bottom:28px">
        <h1 class="brand" style="font-size:2rem;margin:0">FORJA<span>.</span></h1>
        ${paso === 0 ? `<div class="seg" style="width:auto">
          ${Object.keys(IDIOMAS).map((id) => `<button class="${idioma() === id ? 'on' : ''}" data-act="idioma" data-id="${id}" style="padding:0 14px">${id.toUpperCase()}</button>`).join('')}
        </div>` : ''}
      </div>
      <div class="bar mt" style="margin-bottom:22px"><i style="width:${((paso + 1) / pasosTotales) * 100}%"></i></div>
      ${paso < PREGUNTAS.length ? renderPregunta(paso) : renderFinal()}
    </div>`;

  acts(ctx.view, {
    idioma: (n) => cambiarIdioma(n.dataset.id),
    siguiente: () => {
      leerCampos(ctx.view);
      paso = Math.min(pasosTotales - 1, paso + 1);
      render(ctx);
    },
    atras: () => {
      leerCampos(ctx.view);
      paso = Math.max(0, paso - 1);
      render(ctx);
    },
    zona: (n) => {
      datos.enfoque = alternarZona(datos.enfoque, n.dataset.zona);
      render(ctx);
    },
    responder: (n) => {
      const { campo, valor } = n.dataset;
      
      if (campo === 'categorias') datos.categorias = LUGARES.find((l) => l.valor === valor).categorias;
      else datos[campo] = campo === 'dias' || campo === 'minutos' ? Number(valor) : valor;

      // Auto-avance con pequeño delay para mostrar selección
      setTimeout(() => {
        paso = Math.min(pasosTotales - 1, paso + 1);
        render(ctx);
      }, 180);
    },
    terminar: async (n) => {
      leerCampos(ctx.view);
      if (!datos.peso || !datos.altura || !datos.edad || !datos.sexo) return toast(t('Falta algún dato'), 'bad');
      if (!datos.categorias.length) datos.categorias = ['corporal', 'mancuernas', 'maquinas', 'bandas', 'barra'];
      
      n.disabled = true;
      n.textContent = t('Preparando tu plan…');
      
      try {
        await cargarCatalogo();
        
        // La nutrición solo conoce tres objetivos (definir, mantener, volumen): fuerza va con volumen
        const objReal = datos.objetivo === 'fuerza' ? 'volumen' : datos.objetivo;
        datos.objetivo = objReal;

        // Si no llegó a elegir versión, la deducimos de su experiencia.
        if (!datos.modo) datos.modo = datos.experiencia === 'novato' ? 'lite' : 'pro';
        
        S.perfil = { ...datos, creado: new Date().toISOString() };
        registrarPeso(datos.peso);
        // La rutina sale ya hecha: quien tenga la suya puede copiarla en Rutinas.
        if (!S.rutinas.length) {
          const rutina = generarRutina(datos);
          guardarRutina(rutina);
          S.rutinaActiva = rutina.id;
        }
        guardar();
        paso = 0;
        ctx.ir('/crear/ver', true);
        location.reload();
      } catch (e) {
        n.disabled = false;
        n.textContent = t('Crear mi plan');
        toast(e.message, 'bad');
      }
    },
  });
}

function leerCampos(root) {
  root.querySelectorAll('[data-campo]').forEach((el) => {
    if (el.value.trim() === '') return;
    const v = el.type === 'number' ? Number(el.value) : el.value;
    if (!Number.isNaN(v)) datos[el.dataset.campo] = v;
  });
}

function renderPregunta(idx) {
  const p = PREGUNTAS[idx];
  
  return `
    <div class="eyebrow">${t('Paso {a} de {b}', { a: idx + 1, b: PREGUNTAS.length + 1 })}</div>
    <h2 class="page-title" style="margin-bottom: ${p.ayuda ? '10' : '24'}px; font-size: 2rem;">${p.titulo}</h2>
    ${p.ayuda ? `<p class="muted small" style="margin-bottom:20px">${esc(p.ayuda)}</p>` : ''}

    ${p.campo === 'enfoque'
    ? zonasHTML(datos.enfoque, datos.sexo)
    : opcionesHTML(p.campo, p.opciones, p.campo === 'categorias' ? lugarDe(datos.categorias) : datos[p.campo])}

    <div class="row mt-lg" style="justify-content: center;">
      ${idx > 0 ? `<button class="btn quiet" data-act="atras">${t('Atrás')}</button>` : ''}
    </div>
  `;
}

function renderFinal() {
  return `
    <div class="eyebrow">${t('Último paso')}</div>
    <h2 class="page-title">${t('Un poco sobre ti')}</h2>
    <p class="page-sub">${t('Para decirte cuánto te conviene comer. No sale de tu móvil.')}</p>

    <div class="field">
      <label>${t('Nombre')}</label>
      <input class="input" type="text" data-campo="nombre" value="${datos.nombre}" placeholder="${t('Si quieres')}" onfocus="this.dataset.ph=this.placeholder; this.placeholder=''" onblur="this.placeholder=this.dataset.ph">
    </div>
    <div class="row">
      <div class="field grow">
        <label>${t('Edad')}</label>
        <input class="input num" type="number" inputmode="numeric" data-campo="edad" value="${datos.edad}" placeholder="25" onfocus="this.dataset.ph=this.placeholder; this.placeholder=''" onblur="this.placeholder=this.dataset.ph">
      </div>
      <div class="field grow">
        <label>${t('Altura (cm)')}</label>
        <input class="input num" type="number" inputmode="numeric" data-campo="altura" value="${datos.altura}" placeholder="170" onfocus="this.dataset.ph=this.placeholder; this.placeholder=''" onblur="this.placeholder=this.dataset.ph">
      </div>
    </div>
    <div class="field">
      <label>${t('Peso actual (kg)')}</label>
      <input class="input num" type="number" inputmode="decimal" step="0.1" data-campo="peso" value="${datos.peso}" placeholder="70" onfocus="this.dataset.ph=this.placeholder; this.placeholder=''" onblur="this.placeholder=this.dataset.ph">
    </div>
    <div class="row mt-lg">
      <button class="btn quiet" data-act="atras">${t('Atrás')}</button>
      <button class="btn primary grow lg" data-act="terminar">${t('Crear mi plan')}</button>
    </div>
  `;
}
