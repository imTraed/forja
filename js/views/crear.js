/* «Hazme una rutina»: cinco preguntas, y se enseña la semana antes de usarla. */
import { S, guardar, guardarRutina, rutinaActiva, llevaPeso, ponerMeta } from '../store.js';
import { acts, esc, toast } from '../lib/ui.js';
import { nombreDia, pistaDia } from '../lib/dias.js';
import { cargar as cargarCatalogo, ejercicio, imagenDe, nombreDe } from '../data/catalog.js';
import { ZONAS } from '../data/splits.js';
import { metaDe } from '../data/reps.js';
import { generarRutina, minutosDe, duracionDe } from '../engine/generator.js';
import { verEjercicio } from '../lib/ejercicio.js';
import { METAS, DIAS, MINUTOS, LUGARES, lugarDe, opcionesHTML, zonasHTML, alternarZona } from '../lib/preguntas.js';
import { t, tn } from '../lib/idioma.js';

let paso = 0;
let datos = null;
let propuesta = null;

const PASOS = [
  { campo: 'meta', titulo: t('¿Qué quieres conseguir?'), opciones: METAS },
  { campo: 'enfoque', titulo: t('¿Qué quieres mejorar más?'), ayuda: t('Elige una o dos zonas. El resto del cuerpo también se entrena.') },
  { campo: 'dias', titulo: t('¿Cuántos días a la semana puedes entrenar?'), ayuda: t('Si dudas, 3 es un buen comienzo.'), opciones: DIAS },
  { campo: 'minutos', titulo: t('¿Cuánto tiempo tienes cada día?'), opciones: MINUTOS },
  { campo: 'lugar', titulo: t('¿Dónde vas a entrenar?'), opciones: LUGARES },
];

export async function render(ctx) {
  // Al acabar el registro se llega aquí con la rutina ya en uso.
  if (ctx.params[0] === 'ver') {
    if (!rutinaActiva()) return ctx.ir('/crear', true);
    await cargarCatalogo();
    return resultado(ctx, rutinaActiva(), true);
  }
  const p = S.perfil;
  datos ??= {
    meta: metaDe(p), enfoque: p.enfoque ?? null, dias: p.dias || null, minutos: p.minutos || null, lugar: lugarDe(p.categorias),
  };
  if (propuesta) return resultado(ctx, propuesta, false);
  pregunta(ctx);
}

function pregunta(ctx) {
  const q = PASOS[paso];
  ctx.view.innerHTML = `
    <div class="bar" style="margin-bottom:22px"><i style="width:${((paso + 1) / PASOS.length) * 100}%"></i></div>
    <h2 class="page-title">${q.titulo}</h2>
    ${q.ayuda ? `<p class="page-sub">${q.ayuda}</p>` : '<div style="height:16px"></div>'}
    ${q.campo === 'enfoque' ? zonasHTML(datos.enfoque, p().sexo) : opcionesHTML(q.campo, q.opciones, datos[q.campo])}
    <button class="btn quiet block mt" data-act="atras">${paso ? t('Atrás') : t('Cancelar')}</button>`;

  acts(ctx.view, {
    zona: (n) => { datos.enfoque = alternarZona(datos.enfoque, n.dataset.zona); pregunta(ctx); },
    siguiente: () => avanzar(ctx),
    responder: (n) => {
      const { campo, valor } = n.dataset;
      datos[campo] = campo === 'lugar' || campo === 'meta' ? valor : Number(valor);
      avanzar(ctx);
    },
    atras: () => {
      if (!paso) return ctx.ir('/hoy');
      paso--;
      pregunta(ctx);
      scrollTo(0, 0);
    },
  });
}

const p = () => S.perfil;

async function avanzar(ctx) {
  if (paso < PASOS.length - 1) {
    paso++;
    pregunta(ctx);
    scrollTo(0, 0);
    return;
  }
  try {
    await cargarCatalogo();
    propuesta = generarRutina({
      meta: datos.meta,
      dias: datos.dias,
      enfoque: datos.enfoque,
      minutos: datos.minutos,
      categorias: LUGARES.find((l) => l.valor === datos.lugar).categorias,
      experiencia: p().experiencia,
    });
    resultado(ctx, propuesta, false);
    scrollTo(0, 0);
  } catch (e) {
    toast(e.message, 'bad');
  }
}

/** Cuántos días de la rutina llevan ejercicios de esa zona. */
function diasDeZona(rutina, zona) {
  const nombre = ZONAS[zona].nombre.toLowerCase();
  return rutina.dias.filter((d) => d.nombre.toLowerCase().includes(nombre)).length;
}

function resultado(ctx, rutina, enUso) {
  const zonas = rutina.enfoque || [];
  const fuerza = (enUso ? metaDe(p()) : datos.meta) === 'fuerza';
  const pesas = rutina.dias.some((d) => d.ejercicios.some(llevaPeso));
  ctx.view.innerHTML = `
    <h2 class="page-title">${t('Esta es tu semana')}</h2>
    ${zonas.length ? `<ul class="resumen">${zonas.map((z) => `<li><b>${esc(t(ZONAS[z].nombre))}</b> ${tn(diasDeZona(rutina, z), '{n} día por semana', '{n} días por semana')}</li>`).join('')}</ul>` : `<p class="page-sub">${t('Todo el cuerpo por igual')}</p>`}
    ${zonas.includes('abdomen') ? `<p class="muted small">${t('Esto fortalece el abdomen. La grasa de la barriga baja sobre todo comiendo bien: mira Comida.')}</p>` : ''}
    ${fuerza ? `<p class="muted small">${pesas ? t('Pocas repeticiones y con más peso: así se gana fuerza.') : t('Para ganar mucha fuerza ayudan las pesas. Sin ellas, harás más repeticiones.')}</p>` : ''}
    <div class="stack">
      ${rutina.dias.map((d, i) => `
        <div class="card dia" style="margin:0">
          <div class="eyebrow">${t('Día {n}', { n: i + 1 })}</div>
          <h3>${esc(nombreDia(d))}</h3>
          <p class="muted small">${tn(d.ejercicios.length, '{n} ejercicio', '{n} ejercicios')} · ${duracionDe(d)}${pistaDia(d, rutina.dias) ? `<br>${esc(pistaDia(d, rutina.dias))}` : ''}</p>
          <div class="dia-fotos">
            ${d.ejercicios.map((e) => `
              <button data-act="verEj" data-id="${e.exId}" aria-label="${esc(nombreDe(e))}">
                <img class="foto-ej" src="${imagenDe(ejercicio(e.exId))}" alt="" loading="lazy" onerror="this.remove()">
              </button>`).join('')}
          </div>
        </div>`).join('')}
    </div>
    ${rutina.minutos - Math.max(...rutina.dias.map(minutosDe)) >= 25 ? `<p class="muted small center mt">${t('Con esto tienes suficiente, aunque te sobre tiempo.')}</p>` : ''}
    <p class="muted small center mt">${t('Toca una foto para ver el ejercicio.')}</p>
    <div class="fijo">
      <button class="btn primary block lg" data-act="usar">${enUso ? t('Siguiente') : t('Usar esta rutina')}</button>
      ${enUso ? '' : `<button class="btn quiet block" data-act="cambiar">${t('Cambiar respuestas')}</button>`}
    </div>`;

  acts(ctx.view, {
    verEj: (n) => verEjercicio(n.dataset.id).catch((e) => toast(e.message, 'bad')),
    cambiar: () => { propuesta = null; paso = 0; pregunta(ctx); scrollTo(0, 0); },
    usar: () => {
      if (!enUso) {
        ponerMeta(datos.meta);
        Object.assign(S.perfil, {
          enfoque: datos.enfoque,
          dias: datos.dias,
          minutos: datos.minutos,
          categorias: LUGARES.find((l) => l.valor === datos.lugar).categorias,
        });
        guardarRutina(rutina);
        S.rutinaActiva = rutina.id;
        guardar();
        toast(t('Rutina lista'), 'ok');
      }
      ctx.ir('/hoy', true);
    },
  });
}

export function salir() {
  paso = 0;
  datos = null;
  propuesta = null;
}
