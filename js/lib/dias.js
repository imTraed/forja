/**
 * Cómo se llama cada día de la rutina en pantalla.
 *
 * El generador guarda nombres como «Parte de arriba 1», que no dicen qué se
 * entrena. Aquí se cambian por los músculos del día, sacados de sus ejercicios:
 * «Pecho, espalda y hombros». Los nombres puestos a mano no se tocan.
 */
import { t } from './idioma.js';
import { nombreDe } from '../data/catalog.js';

const GRUPOS = {
  pectorals: 'Pecho', 'serratus anterior': 'Pecho',
  lats: 'Espalda', 'upper back': 'Espalda', traps: 'Espalda', spine: 'Espalda',
  delts: 'Hombros',
  biceps: 'Brazos', triceps: 'Brazos', forearms: 'Brazos',
  quads: 'Piernas', hamstrings: 'Piernas', calves: 'Piernas', adductors: 'Piernas',
  glutes: 'Glúteos', abductors: 'Glúteos',
  abs: 'Abdomen',
};

const POCO_CLARO = /^((.+ y )?parte de arriba( y .+)?( \d)?|(torso|empuje|tirón)( [ab])? \(.+\))$/i;
const CON_NUMERO = /^((glúteos|piernas|abdomen|pecho|espalda|hombros|brazos|cuerpo entero)( y .+)? \d|(full body|pierna)( [abc])? \(.+\))$/i;

/**
 * Hasta tres grupos, en el orden en que se entrenan. Si el día se hizo para
 * mejorar una zona, esa no puede faltar: va la primera (el abdomen, al final).
 */
function musculos(ejercicios = [], nombre = '') {
  const grupos = [...new Set(ejercicios.map((e) => GRUPOS[e.target]).filter(Boolean))];
  const zona = grupos.find((g) => nombre.toLowerCase().includes(g.toLowerCase()) && !nombre.includes('('));
  const otros = grupos.filter((g) => g !== zona && (g !== 'Abdomen' || grupos.length < 3));
  if (!zona) return otros.slice(0, 3);
  return zona === 'Abdomen' ? [...otros.slice(0, 2), zona] : [zona, ...otros.slice(0, 2)];
}

/** @param {{nombre: string, ejercicios: object[]}} dia  un día de rutina o un entreno */
export function nombreDia(dia) {
  const nombre = dia?.nombre || '';
  if (POCO_CLARO.test(nombre)) {
    const m = musculos(dia.ejercicios, nombre).map((g, i) => (i ? t(g).toLowerCase() : t(g)));
    if (m.length === 1) return m[0];
    if (m.length) return t('{a} y {b}', { a: m.slice(0, -1).join(', '), b: m.at(-1) });
  }
  return POCO_CLARO.test(nombre) || CON_NUMERO.test(nombre) ? t(nombre).replace(/ \d$/, '') : t(nombre);
}

/** Dos días pueden trabajar lo mismo: entonces se distinguen por cómo empiezan. */
export function pistaDia(dia, dias) {
  const repetido = dias.some((d) => d !== dia && nombreDia(d) === nombreDia(dia));
  return repetido && dia.ejercicios[0] ? t('Empieza con: {ej}', { ej: nombreDe(dia.ejercicios[0]) }) : '';
}
