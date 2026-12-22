/**
 * Plantillas de rutina. Cada día es una lista de patrones de movimiento, no de
 * ejercicios concretos: el generador resuelve cada patrón contra el catálogo
 * usando el material que el usuario tenga, cayendo a la siguiente preferencia
 * cuando algo no está disponible.
 */

/**
 * Biblioteca de patrones. `pref` va de mejor a peor; `target` es el respaldo.
 * Al final de cada lista van las versiones de peso corporal, para quien
 * entrena en casa: sin ellas el respaldo acababa eligiendo cosas como un
 * gancho de boxeo para el hombro.
 */
export const PATRONES = {
  empujeHorizontal: {
    nombre: 'Empuje horizontal', tipo: 'fuerza', series: 4, repMin: 12, repMax: 15,
    pref: ['press de banca con barra', 'press de banca con mancuernas', 'prensa de pecho con palanca', 'press de banca smith', 'flexión'],
    target: 'pectorals',
  },
  empujeInclinado: {
    nombre: 'Pecho superior', tipo: 'hipertrofia', series: 3, repMin: 12, repMax: 15,
    pref: ['press de banca inclinado con mancuernas', 'press de banca inclinado con barra', 'press de pecho inclinado con palanca', 'flexión inclinada'],
    target: 'pectorals',
  },
  aperturaPecho: {
    nombre: 'Apertura de pecho', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['mosca media del cable', 'mosca con mancuernas', 'mosca sentada con palanca', 'cable de vuelo bajo', 'flexión de mano ancha hacia arriba'],
    target: 'pectorals',
  },
  empujeVertical: {
    nombre: 'Empuje vertical', tipo: 'fuerza', series: 4, repMin: 12, repMax: 15,
    pref: ['press de hombros sentado con mancuernas', 'press de hombros sentado con barra', 'press de hombros con palanca', 'press de hombros de pie con mancuernas', 'flexión de hombros'],
    target: 'delts',
  },
  traccionVertical: {
    nombre: 'Tracción vertical', tipo: 'hipertrofia', series: 4, repMin: 12, repMax: 15,
    pref: ['cable desplegable', 'remo en cuclillas con peso corporal (con toalla)', 'levantarse', 'dominadas', 'dominadas asistidas', 'palanca de agarre inverso fila vertical'],
    target: 'lats',
  },
  traccionHorizontal: {
    nombre: 'Remo', tipo: 'hipertrofia', series: 4, repMin: 12, repMax: 15,
    pref: ['barra inclinada sobre remo', 'mancuerna inclinada sobre la fila', 'fila baja sentada con cable', 'palanca de agarre estrecho fila sentada', 'remo de pie con peso corporal (con toalla)', 'fila invertida', 'fila invertida en banco'],
    target: 'upper back',
  },
  sentadilla: {
    nombre: 'Sentadilla', tipo: 'fuerza', series: 4, repMin: 12, repMax: 15,
    pref: ['sentadilla completa con barra', 'sentadilla completa smith', 'prensa de piernas en trineo a 45°', 'prensa de piernas smith', 'sentadilla con mancuernas', 'sentadillas divididas'],
  },
  bisagra: {
    nombre: 'Bisagra de cadera', tipo: 'fuerza', series: 3, repMin: 12, repMax: 15,
    pref: ['peso muerto rumano con barra', 'peso muerto rumano con mancuernas', 'peso muerto con barra', 'peso muerto con pierna recta y barra', 'puente bajo de glúteos en el suelo.', 'marcha del puente de glúteos', 'extensión de cadera en banco'],
    target: 'glutes',
  },
  zancada: {
    nombre: 'Zancada', tipo: 'hipertrofia', series: 3, repMin: 12, repMax: 15,
    pref: ['estocada con mancuernas', 'estocada con barra', 'estocada trasera con mancuernas', 'estocada caminando'],
    target: 'quads',
  },
  extensionRodilla: {
    nombre: 'Extensión de rodilla', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['extensión de pierna de palanca', 'extensión de pierna con banda de resistencia', 'sentadillas divididas', 'sentadilla mariquita'],
  },
  curlFemoral: {
    nombre: 'Curl femoral', tipo: 'hipertrofia', series: 3, repMin: 12, repMax: 15,
    pref: ['curl de piernas sentado con palanca', 'curl de piernas acostado con palanca', 'curl de piernas arrodillado con palanca', 'curl de piernas inverso autoasistido (en el suelo)'],
    target: 'hamstrings',
  },
  gemelo: {
    nombre: 'Gemelo', tipo: 'accesorio', series: 4, repMin: 12, repMax: 15,
    pref: ['elevación de pantorrilla sentado con palanca', 'elevación de pantorrilla de pie con palanca', 'elevación de pantorrilla de pie con mancuernas', 'elevación de pantorrilla de pie con barra', 'levantamiento de pantorrillas de pie con peso corporal'],
    target: 'calves',
  },
  lateral: {
    nombre: 'Elevación lateral', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['elevación lateral con mancuernas', 'elevación lateral del cable', 'elevación lateral de la palanca', 'flexión de hombros'],
    target: 'delts',
  },
  deltoidePosterior: {
    nombre: 'Deltoide posterior', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['remo delt trasero con cable (con cuerda)', 'remo delt trasero con mancuernas hombro', 'cable cruzado invertido volar', 'mosca inversa de banda'],
    target: 'delts',
  },
  biceps: {
    nombre: 'Bíceps', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['curl con barra', 'curl de bíceps con mancuernas', 'curl con barra ez', 'enrollamiento del cable', 'curl de concentración de piernas con bíceps', 'dominadas de bíceps'],
    target: 'biceps',
  },
  triceps: {
    nombre: 'Tríceps', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['empuje del cable', 'extensión de tríceps tumbado con mancuernas', 'extensión de tríceps tumbado con barra', 'flexión de diamantes', 'flexión de brazos con agarre cerrado'],
    target: 'triceps',
  },
  trapecio: {
    nombre: 'Trapecio', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['encogimiento de hombros con barra', 'encogimiento de hombros con mancuernas', 'encogimiento de hombros'],
  },
  core: {
    nombre: 'Core', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['crujido de cable de rodillas', 'piso crujiente', 'insecto muerto', 'elevación de piernas colgando', 'tabla frontal ponderada'],
    target: 'abs',
  },

  // Extra para quien quiere mejorar una zona. Van por id del catálogo y sin
  // respaldo: si no hay material para ninguno, ese hueco lo ocupa otro patrón.
  puenteGluteo: {
    nombre: 'Puente de glúteos', tipo: 'hipertrofia', series: 3, repMin: 12, repMax: 15,
    pref: ['1409', '3013', '3561'],
  },
  patadaGluteo: {
    nombre: 'Patada de glúteo', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['0228', '2286', '3645'],
  },
  abduccion: {
    nombre: 'Abrir piernas', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['0597', '3006', '0710'],
  },
  subidaBanco: {
    nombre: 'Subir a un banco', tipo: 'hipertrofia', series: 3, repMin: 12, repMax: 15,
    pref: ['0431', '0114', '3769'],
  },
  unaPierna: {
    nombre: 'Sentadilla a una pierna', tipo: 'hipertrofia', series: 3, repMin: 12, repMax: 15,
    pref: ['0410', '2368'],
  },
  sumo: {
    nombre: 'Sumo', tipo: 'hipertrofia', series: 3, repMin: 12, repMax: 15,
    pref: ['2808', '0117', '3769'],
  },
  pechoExtra: {
    nombre: 'Pecho extra', tipo: 'hipertrofia', series: 3, repMin: 12, repMax: 15,
    pref: ['0577', '0289', '0279'],
  },
  remoUnBrazo: {
    nombre: 'Remo a un brazo', tipo: 'hipertrofia', series: 3, repMin: 12, repMax: 15,
    pref: ['0292', '0588', '0180'],
  },
  espaldaBrazosRectos: {
    nombre: 'Jalón con brazos rectos', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['0238'],
  },
  hombroFrontal: {
    nombre: 'Hombro delantero', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['2137', '0310', '0162'],
  },
  bicepsMartillo: {
    nombre: 'Curl martillo', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['0313', '0165'],
  },
  bicepsInclinado: {
    nombre: 'Curl inclinado', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['0318', '0868'],
  },
  tricepsCabeza: {
    nombre: 'Tríceps sobre la cabeza', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['0194', '0333', '0259'],
  },
  tricepsFondos: {
    nombre: 'Fondos', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['0351', '0061', '1399'],
  },
  coreBajo: {
    nombre: 'Abdomen bajo', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['0872'],
  },
  coreGiro: {
    nombre: 'Abdomen lateral', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['0003', '0687'],
  },
  coreEstable: {
    nombre: 'Abdomen profundo', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['0276'],
  },
  coreSubida: {
    nombre: 'Subida de piernas', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['0865'],
  },
  coreOblicuo: {
    nombre: 'Oblicuos', tipo: 'accesorio', series: 3, repMin: 12, repMax: 15,
    pref: ['0635'],
  },
};

/**
 * Zonas que se pueden elegir para mejorar. `mitad` dice en qué días caben;
 * `patrones` va de lo más importante a lo menos y se reparte entre los días,
 * para no repetir siempre lo mismo.
 */
export const ZONAS = {
  gluteos: { nombre: 'Glúteos', mitad: 'abajo', patrones: ['puenteGluteo', 'bisagra', 'unaPierna', 'patadaGluteo', 'abduccion', 'subidaBanco', 'sumo'] },
  piernas: { nombre: 'Piernas', mitad: 'abajo', patrones: ['sentadilla', 'curlFemoral', 'extensionRodilla', 'zancada', 'bisagra', 'unaPierna', 'gemelo'] },
  abdomen: { nombre: 'Abdomen', mitad: 'todo', patrones: ['core', 'coreBajo', 'coreGiro', 'coreEstable', 'coreSubida', 'coreOblicuo'] },
  pecho: { nombre: 'Pecho', mitad: 'arriba', patrones: ['empujeHorizontal', 'empujeInclinado', 'aperturaPecho', 'pechoExtra'] },
  espalda: { nombre: 'Espalda', mitad: 'arriba', patrones: ['traccionVertical', 'traccionHorizontal', 'espaldaBrazosRectos', 'remoUnBrazo'] },
  hombros: { nombre: 'Hombros', mitad: 'arriba', patrones: ['empujeVertical', 'lateral', 'deltoidePosterior', 'hombroFrontal'] },
  brazos: { nombre: 'Brazos', mitad: 'arriba', patrones: ['biceps', 'triceps', 'bicepsMartillo', 'tricepsCabeza', 'bicepsInclinado', 'tricepsFondos'] },
};

/** Lo que completa cada día para no descuidar el resto. Se alterna. */
export const BASE = {
  abajo: [
    ['sentadilla', 'curlFemoral', 'zancada', 'core', 'gemelo', 'extensionRodilla'],
    ['bisagra', 'extensionRodilla', 'curlFemoral', 'gemelo', 'core', 'zancada'],
  ],
  arriba: [
    ['empujeHorizontal', 'traccionVertical', 'empujeVertical', 'traccionHorizontal', 'lateral', 'biceps', 'triceps'],
    ['traccionHorizontal', 'empujeInclinado', 'lateral', 'traccionVertical', 'triceps', 'biceps', 'deltoidePosterior'],
  ],
  entero: [
    ['sentadilla', 'empujeHorizontal', 'traccionVertical', 'curlFemoral', 'empujeVertical', 'core', 'biceps', 'triceps'],
    ['traccionHorizontal', 'bisagra', 'empujeVertical', 'zancada', 'biceps', 'triceps', 'core'],
    ['empujeInclinado', 'sentadilla', 'traccionVertical', 'lateral', 'curlFemoral', 'gemelo', 'core'],
  ],
};

/** Qué días tocan según dónde esté la zona elegida. A: abajo, R: arriba, E: entero. */
export const SEMANAS = {
  abajo: { 2: 'EE', 3: 'ARA', 4: 'ARAE', 5: 'ARARA', 6: 'ARARAR' },
  arriba: { 2: 'EE', 3: 'RAR', 4: 'RARE', 5: 'RARAR', 6: 'RARARA' },
  mixta: { 2: 'EE', 3: 'EEE', 4: 'RARA', 5: 'RARAE', 6: 'RARARA' },
};

/** Plantillas por número de días a la semana. */
export const PLANTILLAS = {
  2: {
    nombre: 'Cuerpo entero (2 días)',
    descripcion: 'Dos sesiones de cuerpo entero. Con 2 días es lo único que da estímulo suficiente a todo.',
    dias: [
      { nombre: 'Full body A (Cuerpo entero)', patrones: ['sentadilla', 'empujeHorizontal', 'traccionHorizontal', 'curlFemoral', 'lateral', 'core'] },
      { nombre: 'Full body B (Cuerpo entero)', patrones: ['bisagra', 'empujeVertical', 'traccionVertical', 'zancada', 'biceps', 'triceps'] },
    ],
  },
  3: {
    nombre: 'Cuerpo entero (3 días)',
    descripcion: 'Cuerpo entero tres veces por semana: cada músculo recibe estímulo 3 veces, ideal para progresar rápido al principio.',
    dias: [
      { nombre: 'Full body A (Cuerpo entero)', patrones: ['sentadilla', 'empujeHorizontal', 'traccionHorizontal', 'curlFemoral', 'lateral', 'core'] },
      { nombre: 'Full body B (Cuerpo entero)', patrones: ['bisagra', 'empujeVertical', 'traccionVertical', 'extensionRodilla', 'biceps', 'triceps'] },
      { nombre: 'Full body C (Cuerpo entero)', patrones: ['sentadilla', 'empujeInclinado', 'traccionHorizontal', 'curlFemoral', 'deltoidePosterior', 'gemelo'] },
    ],
  },
  4: {
    nombre: 'Torso y Pierna (Pecho, Espalda, Brazos, Piernas)',
    descripcion: 'Dos días de torso y dos de pierna. El reparto clásico cuando ya tienes algo de base.',
    dias: [
      { nombre: 'Torso A (Pecho, Espalda, Hombro, Brazos)', patrones: ['empujeHorizontal', 'traccionHorizontal', 'empujeVertical', 'traccionVertical', 'lateral', 'triceps'] },
      { nombre: 'Pierna A (Cuádriceps, Femoral, Gemelo)', patrones: ['sentadilla', 'curlFemoral', 'zancada', 'gemelo', 'core'] },
      { nombre: 'Torso B (Pecho, Espalda, Hombro, Brazos)', patrones: ['empujeInclinado', 'traccionVertical', 'aperturaPecho', 'deltoidePosterior', 'biceps', 'trapecio'] },
      { nombre: 'Pierna B (Cuádriceps, Femoral, Gemelo)', patrones: ['bisagra', 'extensionRodilla', 'curlFemoral', 'gemelo', 'core'] },
    ],
  },
  5: {
    nombre: 'Pecho/Tríceps, Espalda/Bíceps y Pierna (5 días)',
    descripcion: 'Cinco días con frecuencia alta en los grupos que más cuesta subir.',
    dias: [
      { nombre: 'Empuje (Pecho, Hombro, Tríceps)', patrones: ['empujeHorizontal', 'empujeVertical', 'empujeInclinado', 'lateral', 'triceps'] },
      { nombre: 'Tirón (Espalda, Bíceps, Trapecio)', patrones: ['traccionVertical', 'traccionHorizontal', 'deltoidePosterior', 'biceps', 'trapecio'] },
      { nombre: 'Pierna (Cuádriceps, Femoral, Gemelo)', patrones: ['sentadilla', 'curlFemoral', 'zancada', 'gemelo', 'core'] },
      { nombre: 'Torso (Pecho, Espalda, Hombro, Brazos)', patrones: ['empujeInclinado', 'traccionHorizontal', 'lateral', 'biceps', 'triceps'] },
      { nombre: 'Pierna y core (Cuádriceps, Femoral, Gemelo, Abs)', patrones: ['bisagra', 'extensionRodilla', 'curlFemoral', 'gemelo', 'core'] },
    ],
  },
  6: {
    nombre: 'Pecho/Tríceps, Espalda/Bíceps y Pierna (6 días)',
    descripcion: 'Seis días. Solo tiene sentido si duermes y comes bien: es mucho volumen semanal.',
    dias: [
      { nombre: 'Empuje A (Pecho, Hombro, Tríceps)', patrones: ['empujeHorizontal', 'empujeVertical', 'aperturaPecho', 'lateral', 'triceps'] },
      { nombre: 'Tirón A (Espalda, Bíceps, Trapecio)', patrones: ['traccionVertical', 'traccionHorizontal', 'deltoidePosterior', 'biceps', 'trapecio'] },
      { nombre: 'Pierna A (Cuádriceps, Femoral, Gemelo)', patrones: ['sentadilla', 'curlFemoral', 'zancada', 'gemelo', 'core'] },
      { nombre: 'Empuje B (Pecho, Hombro, Tríceps)', patrones: ['empujeInclinado', 'empujeVertical', 'aperturaPecho', 'lateral', 'triceps'] },
      { nombre: 'Tirón B (Espalda, Bíceps, Trapecio)', patrones: ['traccionHorizontal', 'traccionVertical', 'deltoidePosterior', 'biceps', 'core'] },
      { nombre: 'Pierna B (Cuádriceps, Femoral, Gemelo)', patrones: ['bisagra', 'extensionRodilla', 'curlFemoral', 'gemelo', 'core'] },
    ],
  },
};
