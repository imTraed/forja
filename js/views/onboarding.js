/* Alta inicial: 7 preguntas + formulario final y sales con perfil y rutina generada. */
import { S, guardar, registrarPeso, guardarRutina } from '../store.js';
import { acts, esc, toast } from '../lib/ui.js';
import { cargar as cargarCatalogo } from '../data/catalog.js';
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
  rutinaAnterior: '',
  objetivo: '',
  actividad: '',
  dias: null,
  categorias: [],
  modo: '',
};

const PREGUNTAS = [
  {
    campo: 'experiencia',
    titulo: t('¿Cuál es tu nivel de experiencia actual en el entrenamiento?'),
    opciones: [
      { valor: 'novato', texto: t('Novato (Nunca he entrenado o lo dejé hace mucho)') },
      { valor: 'principiante', texto: t('Principiante (Llevo menos de 6 meses constantes)') },
      { valor: 'intermedio', texto: t('Intermedio (Llevo entre 1 y 2 años entrenando)') },
      { valor: 'avanzado', texto: t('Avanzado (Más de 2 años sin parar)') }
    ]
  },
  {
    campo: 'rutinaAnterior',
    titulo: t('¿Qué tipo de rutina hacías antes de empezar aquí?'),
    opciones: [
      { valor: 'aleatoria', texto: t('Ninguna, mi entrenamiento era aleatorio') },
      { valor: 'bro_split', texto: t('Hacía 1 músculo por día (Lunes pecho, Martes espalda...)') },
      { valor: 'dividida', texto: t('Hacía rutinas divididas (Torso/Pierna o Empuje/Tirón/Pierna)') },
      { valor: 'fullbody', texto: t('Hacía rutinas de cuerpo entero (Full Body)') }
    ]
  },
  {
    campo: 'objetivo',
    titulo: t('¿Cuál es tu objetivo principal para estas próximas semanas?'),
    opciones: [
      { valor: 'definir', texto: t('Perder grasa (Definición)') },
      { valor: 'volumen', texto: t('Ganar masa muscular (Volumen)') },
      { valor: 'mantener', texto: t('Mantenimiento y salud general (Recomposición)') },
      { valor: 'fuerza', texto: t('Aumentar mi fuerza máxima') }
    ]
  },
  {
    campo: 'actividad',
    titulo: t('¿Cómo es tu actividad diaria (fuera del gimnasio)?'),
    opciones: [
      { valor: 'sedentario', texto: t('Sedentario: Trabajo sentado (oficina/PC) y me muevo muy poco') },
      { valor: 'ligero', texto: t('Ligero: Trabajo sentado pero doy paseos diarios o me muevo en casa') },
      { valor: 'moderado', texto: t('Moderado: Trabajo de pie (dependiente, profesor) o camino +8000 pasos') },
      { valor: 'alto', texto: t('Muy activo: Trabajo físico (construcción, almacén) y no paro en el día') }
    ]
  },
  {
    campo: 'dias',
    titulo: t('¿De cuánto tiempo y días dispones a la semana?'),
    opciones: [
      { valor: 2, texto: t('2 días a la semana (poco tiempo)') },
      { valor: 3, texto: t('3 días a la semana') },
      { valor: 4, texto: t('4 días a la semana') },
      { valor: 5, texto: t('5 o 6 días a la semana') }
    ]
  },
  {
    campo: 'categorias',
    titulo: t('¿Con qué equipamiento cuentas para entrenar?'),
    opciones: [
      { valor: 'corporal', texto: t('Nada, solo mi propio cuerpo (Calistenia/Casa)') },
      { valor: 'mancuernas', texto: t('Un par de mancuernas en casa') },
      { valor: 'maquinas', texto: t('Gimnasio básico (Máquinas y algunas pesas libres)') },
      { valor: 'barra', texto: t('Gimnasio completo (Barras, racks, poleas, máquinas)') }
    ]
  },
  {
    campo: 'modo',
    titulo: t('¿Cómo quieres usar la app?'),
    ayuda: t('Las dos versiones tienen lo mismo. Cambia el detalle que te pido mientras entrenas, y puedes cambiarla cuando quieras desde la pantalla de Hoy.'),
    opciones: [
      { valor: 'lite', texto: t('Lite: solo entrenar. Te guío ejercicio a ejercicio y una vez por semana te pregunto cuatro pesos') },
      { valor: 'pro', texto: t('Pro: anoto cada serie con su peso y su esfuerzo, y la progresión se calcula al detalle') }
    ]
  }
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
    opcion: (n) => {
      leerCampos(ctx.view);
      const { campo, valor } = n.dataset;
      datos[campo] = valor;
      render(ctx);
    },
    responder: (n) => {
      const { campo, valor } = n.dataset;
      
      let val = valor;
      if (campo === 'dias') val = Number(valor);
      
      if (campo === 'categorias') {
        if (val === 'corporal') datos.categorias = ['corporal'];
        else if (val === 'mancuernas') datos.categorias = ['corporal', 'mancuernas'];
        else if (val === 'maquinas') datos.categorias = ['corporal', 'mancuernas', 'maquinas', 'bandas'];
        else if (val === 'barra') datos.categorias = ['corporal', 'mancuernas', 'maquinas', 'bandas', 'barra', 'barbell', 'dumbbell'];
      } else {
        datos[campo] = val;
      }
      
      // Auto-avance con pequeño delay para mostrar selección
      setTimeout(() => {
        paso = Math.min(pasosTotales - 1, paso + 1);
        render(ctx);
      }, 180);
    },
    terminar: async (n) => {
      leerCampos(ctx.view);
      if (!datos.nombre || !datos.peso || !datos.altura || !datos.edad || !datos.sexo) return toast(t('Completa todos los datos básicos'), 'bad');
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
        guardar();
        paso = 0;
        ctx.ir('/hoy', true);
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
  
  const esSeleccionado = (val) => {
    if (p.campo === 'categorias') {
      const equip = datos.categorias;
      if (val === 'corporal' && equip.length === 1 && equip[0] === 'corporal') return true;
      if (val === 'mancuernas' && equip.includes('mancuernas') && !equip.includes('maquinas')) return true;
      if (val === 'maquinas' && equip.includes('maquinas') && !equip.includes('barra')) return true;
      if (val === 'barra' && equip.includes('barra')) return true;
      return false;
    }
    return datos[p.campo] === val || datos[p.campo] === Number(val);
  };

  return `
    <div class="eyebrow">${t('Pregunta {a} de {b}', { a: idx + 1, b: PREGUNTAS.length })}</div>
    <h2 class="page-title" style="margin-bottom: ${p.ayuda ? '10' : '24'}px; font-size: 2rem;">${p.titulo}</h2>
    ${p.ayuda ? `<p class="muted small" style="margin-bottom:20px">${esc(p.ayuda)}</p>` : ''}

    <div class="stack">
      ${p.opciones.map((o) => `
        <button class="list-item" data-act="responder" data-campo="${p.campo}" data-valor="${o.valor}"
                style="${esSeleccionado(o.valor) ? 'border-color:var(--accent);box-shadow:inset 3px 0 0 var(--accent)' : ''}">
          <div class="body">${partirOpcion(o.texto)}</div>
          ${esSeleccionado(o.valor) ? '<span class="tag accent">✓</span>' : ''}
        </button>
      `).join('')}
    </div>
    
    <div class="row mt-lg" style="justify-content: center;">
      ${idx > 0 ? `<button class="btn quiet" data-act="atras">${t('Atrás')}</button>` : ''}
    </div>
  `;
}

function renderFinal() {
  return `
    <div class="eyebrow">${t('Último paso')}</div>
    <h2 class="page-title">${t('Datos Biométricos')}</h2>
    <p class="page-sub">${t('Con esto calculo tus calorías y tus macros. Se quedan en este móvil, no se envían a ningún sitio.')}</p>

    <div class="field">
      <label>${t('Nombre')}</label>
      <input class="input" type="text" data-campo="nombre" value="${datos.nombre}" placeholder="${t('Ingresa tu nombre')}" onfocus="this.dataset.ph=this.placeholder; this.placeholder=''" onblur="this.placeholder=this.dataset.ph">
    </div>
    <div class="field">
      <label>${t('Sexo')}</label>
      <div class="seg">
        <button data-act="opcion" data-campo="sexo" data-valor="hombre" class="${datos.sexo === 'hombre' ? 'on' : ''}">${t('Hombre')}</button>
        <button data-act="opcion" data-campo="sexo" data-valor="mujer" class="${datos.sexo === 'mujer' ? 'on' : ''}">${t('Mujer')}</button>
      </div>
    </div>
    <div class="row">
      <div class="field grow">
        <label>${t('Edad')}</label>
        <input class="input num" type="number" inputmode="numeric" data-campo="edad" value="${datos.edad}" placeholder="21" onfocus="this.dataset.ph=this.placeholder; this.placeholder=''" onblur="this.placeholder=this.dataset.ph">
      </div>
      <div class="field grow">
        <label>${t('Altura (cm)')}</label>
        <input class="input num" type="number" inputmode="numeric" data-campo="altura" value="${datos.altura}" placeholder="168" onfocus="this.dataset.ph=this.placeholder; this.placeholder=''" onblur="this.placeholder=this.dataset.ph">
      </div>
    </div>
    <div class="field">
      <label>${t('Peso actual (kg)')}</label>
      <input class="input num" type="number" inputmode="decimal" step="0.1" data-campo="peso" value="${datos.peso}" placeholder="51.7" onfocus="this.dataset.ph=this.placeholder; this.placeholder=''" onblur="this.placeholder=this.dataset.ph">
    </div>
    <div class="row mt-lg">
      <button class="btn quiet" data-act="atras">${t('Atrás')}</button>
      <button class="btn primary grow lg" data-act="terminar">${t('Crear mi plan')}</button>
    </div>
  `;
}

/** "Novato (Nunca he entrenado…)" se pinta como título y explicación debajo. */
function partirOpcion(texto) {
  const m = /^(.*?)\s*\((.*)\)\s*$/.exec(texto);
  if (!m) return `<b>${esc(texto)}</b>`;
  return `<b>${esc(m[1])}</b><small>${esc(m[2])}</small>`;
}
