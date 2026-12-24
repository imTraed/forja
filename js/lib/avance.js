/** Cuánto llevas de cada ejercicio de la sesión, de 0 a 1. */
export const avanceDe = (s) => s.ejercicios.map((e, i) => {
  if (s.modo === 'simple') return i < s.idx ? 1 : (e.hechas || 0) / e.series;
  return e.sets.filter((x) => x.reps > 0).length / e.series;
});
