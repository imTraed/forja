/**
 * Cuántas repeticiones según lo que busca cada persona. Pocas y con más peso
 * para la fuerza; un rango medio para el músculo; más altas para quien quiere
 * perder grasa o estar en forma, que no necesita cargar tanto.
 *
 * El tipo es el del ejercicio: los grandes («fuerza») van más pesados que los
 * pequeños («accesorio»), donde cargar mucho solo castiga la articulación.
 */
const RANGOS = {
  fuerza: { fuerza: [4, 6], hipertrofia: [6, 10], accesorio: [10, 12] },
  volumen: { fuerza: [6, 10], hipertrofia: [8, 12], accesorio: [10, 15] },
  definir: { fuerza: [8, 12], hipertrofia: [10, 15], accesorio: [12, 15] },
};
RANGOS.mantener = RANGOS.definir;

/** Quien empieza aprende el movimiento antes de cargar de verdad. */
const NOVATO = {
  fuerza: { fuerza: [6, 8], hipertrofia: [8, 10], accesorio: [10, 12] },
  volumen: { fuerza: [8, 12], hipertrofia: [10, 12], accesorio: [12, 15] },
};

/** Sin peso que subir solo queda hacer más; y el abdomen también va mejor así. */
const SIN_CARGA = [12, 15];
const conCarga = (e) => /barbell|dumbbell|kettlebell|machine|cable/.test(e.equipment || '') && e.target !== 'abs';

/** @returns {[number, number]} repeticiones mínimas y máximas */
export function rangoDe(ej, meta, experiencia) {
  if (!conCarga(ej)) return SIN_CARGA;
  const tabla = (experiencia === 'novato' && NOVATO[meta]) || RANGOS[meta] || RANGOS.volumen;
  return tabla[ej.tipo] || tabla.hipertrofia;
}

/** La comida solo distingue tres objetivos; la fuerza come como el músculo. */
export const metaDe = (perfil) => (perfil?.fuerza && perfil.objetivo === 'volumen' ? 'fuerza' : perfil?.objetivo || 'volumen');
