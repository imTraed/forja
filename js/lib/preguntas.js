/**
 * Preguntas con las que se hace una rutina. Las comparten el registro y
 * «Hazme una rutina», para que siempre se pregunte lo mismo.
 */
import { ZONAS } from '../data/splits.js';
import { media } from '../data/catalog.js';
import { esc } from './ui.js';
import { t } from './idioma.js';

/** Foto que representa cada zona: un ejercicio con ese músculo marcado. */
const FOTOS = {
  gluteos: '3013-u0cNiij', piernas: '1760-yn8yg1r', abdomen: '0274-TFqbd8t',
  pecho: '0025-EIeI8Vf', espalda: '0198-RVwzP10', hombros: '0405-znQUdHY', brazos: '0294-NbVPDMW',
};

/** Solo cambia el orden: todo el mundo puede elegir cualquier zona. */
const ORDEN = {
  mujer: ['gluteos', 'abdomen', 'piernas', 'espalda', 'brazos', 'hombros', 'pecho'],
  hombre: ['pecho', 'espalda', 'brazos', 'abdomen', 'hombros', 'piernas', 'gluteos'],
};

export const METAS = [
  { valor: 'definir', texto: t('Perder grasa') },
  { valor: 'volumen', texto: t('Ganar músculo') },
  { valor: 'fuerza', texto: t('Tener más fuerza') },
  { valor: 'mantener', texto: t('Estar en forma') },
];

/** Las mismas metas para un desplegable. */
export const metasHTML = (actual) => METAS.map((m) => `<option value="${m.valor}" ${actual === m.valor ? 'selected' : ''}>${esc(m.texto)}</option>`).join('');

export const DIAS = [2, 3, 4, 5, 6].map((n) => ({ valor: n, texto: t('{n} días', { n }) }));

export const MINUTOS = [
  { valor: 30, texto: t('Hasta 30 minutos') },
  { valor: 45, texto: t('Hasta 45 minutos') },
  { valor: 60, texto: t('Hasta 1 hora') },
  { valor: 90, texto: t('Hasta 1 hora y media') },
  { valor: 120, texto: t('Hasta 2 horas') },
];

export const LUGARES = [
  { valor: 'corporal', texto: t('En casa, sin nada'), categorias: ['corporal'] },
  { valor: 'mancuernas', texto: t('En casa, con mancuernas'), categorias: ['corporal', 'mancuernas'] },
  { valor: 'maquinas', texto: t('En un gimnasio pequeño (Máquinas y mancuernas)'), categorias: ['corporal', 'mancuernas', 'maquinas', 'bandas'] },
  { valor: 'barra', texto: t('En un gimnasio completo (También barras y discos)'), categorias: ['corporal', 'mancuernas', 'maquinas', 'bandas', 'barra'] },
];

/** De la lista de material guardada al lugar que se eligió. */
export function lugarDe(categorias = []) {
  return ['barra', 'maquinas', 'mancuernas', 'corporal'].find((id) => categorias.includes(id)) || null;
}

/** «Novato (Nunca he entrenado…)» se pinta como título y explicación debajo. */
export function partirOpcion(texto) {
  const m = /^(.*?)\s*\((.*)\)\s*$/.exec(texto);
  if (!m) return `<b>${esc(texto)}</b>`;
  return `<b>${esc(m[1])}</b><small>${esc(m[2])}</small>`;
}

/** Botones de una sola respuesta. */
export function opcionesHTML(campo, opciones, elegido) {
  return `<div class="stack">${opciones.map((o) => {
    const si = elegido != null && String(elegido) === String(o.valor);
    return `
      <button class="list-item ${si ? 'elegida' : ''}" data-act="responder" data-campo="${campo}" data-valor="${o.valor}" aria-pressed="${si}">
        <div class="body">${partirOpcion(o.texto)}</div>
        ${si ? '<span class="tag accent">✓</span>' : ''}
      </button>`;
  }).join('')}</div>`;
}

/** Zonas con foto. `enfoque` es null si aún no se ha contestado y [] si «todo». */
export function zonasHTML(enfoque, sexo) {
  const boton = (id, nombre, foto) => {
    const si = id === 'todo' ? enfoque?.length === 0 : !!enfoque?.includes(id);
    return `
      <button class="zona ${si ? 'on' : ''} ${foto ? '' : 'ancha'}" data-act="zona" data-zona="${id}" aria-pressed="${si}">
        ${foto ? `<span class="zona-img"><img class="foto-ej" src="${media(`images/${foto}.jpg`)}" alt="" onerror="this.remove()"></span>` : ''}
        <b>${esc(nombre)}</b>${si ? '<i>✓</i>' : ''}
      </button>`;
  };
  return `
    <div class="zonas">
      ${boton('todo', t('Todo el cuerpo por igual'), '')}
      ${(ORDEN[sexo] || ORDEN.mujer).map((id) => boton(id, t(ZONAS[id].nombre), FOTOS[id])).join('')}
    </div>
    <button class="btn primary block lg zonas-seguir" data-act="siguiente" ${enfoque ? '' : 'disabled'}>${t('Siguiente')}</button>`;
}

/** Marca o desmarca una zona. Con dos ya elegidas, la nueva quita la más antigua. */
export function alternarZona(enfoque, id) {
  if (id === 'todo') return [];
  const lista = enfoque || [];
  if (lista.includes(id)) return lista.length > 1 ? lista.filter((z) => z !== id) : null;
  return [...lista, id].slice(-2);
}
