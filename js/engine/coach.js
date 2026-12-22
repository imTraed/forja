/**
 * El entrenador: lee el historial y saca conclusiones en castellano.
 * Cubre el informe de calibración de las dos primeras semanas y el repaso
 * semanal a partir de ahí.
 */
import {
  S, semanaPrograma, sesionesDeSemana, historial, rutinaActiva,
  ejerciciosEntrenados, tendenciaPeso, SEMANAS_CALIBRACION, guardar,
} from '../store.js';

import { grupoDe, gruposSecundarios, VOLUMEN_OBJETIVO } from '../data/i18n.js';
import { ejercicio, nombreDe } from '../data/catalog.js';
import { t, tn } from '../lib/idioma.js';
import { diagnostico, marcas } from './progression.js';
import { num, hoyISO, diasEntre } from '../lib/ui.js';

/**
 * Series efectivas por grupo muscular en una semana del programa.
 * El músculo objetivo se lleva la serie entera; los dos secundarios más
 * relevantes, media serie cada uno — así una sentadilla cuenta también para
 * cuádriceps y no solo para glúteo, que es como está etiquetada en el dataset.
 */
export function volumenSemanal(sem) {
  const out = {};
  const sumar = (grupo, n) => { out[grupo] = (out[grupo] || 0) + n; };

  for (const s of sesionesDeSemana(sem)) {
    for (const e of s.ejercicios) {
      const hechas = (e.sets || []).filter((x) => x.reps > 0).length;
      if (!hechas) continue;
      sumar(grupoDe(e.target), hechas);
      const ex = ejercicio(e.exId);
      for (const g of gruposSecundarios(ex?.secondary, e.target)) sumar(g, hechas * 0.5);
    }
  }
  for (const k of Object.keys(out)) out[k] = Math.round(out[k] * 2) / 2;
  return out;
}

/** Tonelaje total (kg movidos) de una semana. */
export function tonelajeSemanal(sem) {
  let t = 0;
  for (const s of sesionesDeSemana(sem)) {
    for (const e of s.ejercicios) {
      for (const x of e.sets || []) t += (x.peso || 0) * (x.reps || 0);
    }
  }
  return t;
}

/** Grupos por debajo del mínimo útil, con cuántas series les faltan. */
export function gruposFlojos(vol) {
  const out = [];
  for (const [grupo, [min]] of Object.entries(VOLUMEN_OBJETIVO)) {
    const hechas = vol[grupo] || 0;
    if (hechas < min) out.push({ grupo, hechas, min, faltan: min - hechas });
  }
  return out.sort((a, b) => b.faltan - a.faltan);
}

/** Grupos pasados de vueltas. */
export function gruposPasados(vol) {
  const out = [];
  for (const [grupo, [, max]] of Object.entries(VOLUMEN_OBJETIVO)) {
    const hechas = vol[grupo] || 0;
    if (hechas > max) out.push({ grupo, hechas, max });
  }
  return out.sort((a, b) => b.hechas - a.hechas);
}

/* ==========================================================================
   Informe de calibración (al terminar la semana 2)
   ========================================================================== */

export function informeCalibracionDisponible() {
  return semanaPrograma() > SEMANAS_CALIBRACION
    && !S.coach.informes.some((i) => i.tipo === 'calibracion')
    && S.sesiones.length >= 2;
}

export function generarInformeCalibracion() {
  const ejercicios = ejerciciosEntrenados().map(({ exId, nombre }) => {
    const h = historial(exId);
    return { exId, nombre, ...marcas(h), sesiones: h.length };
  }).filter((e) => e.e1rm);

  const vol = {};
  for (let sem = 1; sem <= SEMANAS_CALIBRACION; sem++) {
    for (const [g, n] of Object.entries(volumenSemanal(sem))) vol[g] = (vol[g] || 0) + n;
  }
  // Media por semana de las dos de calibración.
  const volMedio = Object.fromEntries(Object.entries(vol).map(([g, n]) => [g, Math.round((n / SEMANAS_CALIBRACION) * 2) / 2]));

  const sesiones = S.sesiones.length;
  const rutina = rutinaActiva();
  const previstas = (rutina?.dias?.length || 0) * SEMANAS_CALIBRACION;

  const notas = [];
  notas.push(previstas && sesiones < previstas
    ? t('Hiciste {a} de {b} entrenos. Ir siempre es lo que más se nota.', { a: sesiones, b: previstas })
    : t('Hiciste los {n} entrenos. ¡Muy bien!', { n: sesiones }));

  const flojos = gruposFlojos(volMedio).slice(0, 3);
  if (flojos.length) {
    notas.push(t('Has trabajado poco: {lista}.', {
      lista: flojos.map((f) => t('{grupo}', { grupo: t(f.grupo), n: num(f.hechas), min: f.min })).join(', '),
    }));
  }
  const pasados = gruposPasados(volMedio).slice(0, 2);
  if (pasados.length) {
    notas.push(t('Has trabajado mucho: {lista}. Descansar también cuenta.', {
      lista: pasados.map((p) => `${t(p.grupo)} (${num(p.hechas)})`).join(', '),
    }));
  }

  const sinRir = S.sesiones.some((s) => s.ejercicios.some((e) => (e.sets || []).some((x) => x.reps > 0 && x.rir == null)));
  if (sinRir) notas.push(t('Marca cuántas repeticiones más podrías haber hecho: así acierto con el peso.'));

  const informe = {
    id: `cal-${Date.now()}`,
    tipo: 'calibracion',
    fecha: hoyISO(),
    titulo: t('Tus dos primeras semanas'),
    sesiones,
    previstas,
    ejercicios: ejercicios.sort((a, b) => b.e1rm - a.e1rm),
    volumen: volMedio,
    notas,
  };
  S.coach.informes.unshift(informe);
  guardar();
  return informe;
}

/* ==========================================================================
   Repaso semanal
   ========================================================================== */

export function informeSemanal(sem = semanaPrograma() - 1) {
  if (sem < 1) return null;
  const vol = volumenSemanal(sem);
  const sesiones = sesionesDeSemana(sem);
  if (!sesiones.length) return null;

  const avisos = [];
  const rutina = rutinaActiva();
  const previstas = rutina?.dias?.length || 0;
  if (previstas && sesiones.length < previstas) {
    avisos.push({ tono: 'warn', texto: t('Hiciste {a} de {b} entrenos. Esta semana, ¡a por todos!', { sem, a: sesiones.length, b: previstas }) });
  }

  for (const f of gruposFlojos(vol).slice(0, 3)) {
    avisos.push({ tono: 'warn', texto: t('Has trabajado poco: {grupo}. Te vendrían bien {faltan} series más por semana.', { grupo: t(f.grupo), n: num(f.hechas), min: f.min, faltan: Math.ceil(f.faltan) }) });
  }
  for (const p of gruposPasados(vol).slice(0, 2)) {
    avisos.push({ tono: 'info', texto: t('Has trabajado mucho: {grupo}. Con {max} series por semana basta.', { grupo: t(p.grupo), n: num(p.hechas), max: p.max }) });
  }

  const estancados = [];
  for (const { exId, nombre } of ejerciciosEntrenados()) {
    const h = historial(exId);
    if (h.length >= 3 && diagnostico(h).estancado) estancados.push({ exId, nombre, e1rm: h.at(-1).e1rm });
  }
  for (const e of estancados.slice(0, 4)) {
    avisos.push({ tono: 'bad', texto: t('{ej}: llevas 3 entrenos igual. Prueba a cambiarlo por otro parecido.', { ej: nombreDe(e), kg: num(e.e1rm) }) });
  }

  const subidas = [];
  for (const { exId, nombre } of ejerciciosEntrenados()) {
    const h = historial(exId, 4);
    if (h.length >= 2 && h.at(-1).e1rm > h[0].e1rm * 1.02) {
      subidas.push({ nombre: nombreDe({ exId, nombre }), pct: ((h.at(-1).e1rm - h[0].e1rm) / h[0].e1rm) * 100 });
    }
  }

  return {
    sem,
    sesiones: sesiones.length,
    previstas,
    volumen: vol,
    tonelaje: tonelajeSemanal(sem),
    avisos,
    subidas: subidas.sort((a, b) => b.pct - a.pct).slice(0, 4),
    estancados,
  };
}

/* ==========================================================================
   Consejo corto para la pantalla de Hoy
   ========================================================================== */

export function consejosDelDia() {
  const sem = semanaPrograma();
  const consejos = [];

  if (!S.sesiones.length) {
    return [{
      tono: 'info',
      general: true,
      titulo: t('Empieza con poco peso'),
      texto: t('Los primeros días son para aprender los movimientos. Toca la imagen de cada ejercicio para ver cómo se hace.'),
    }];
  }

  // Solo tiene sentido si ya has entrenado alguna vez: a quien acaba de
  // instalar la app no se le puede decir que lleva 99 días parado.
  const ultimo = S.sesiones.at(-1);
  const diasParado = ultimo ? diasEntre(ultimo.fecha, hoyISO()) : 0;
  if (diasParado >= 7) {
    consejos.push({
      tono: 'warn',
      titulo: t('{n} días sin entrenar', { n: diasParado }),
      texto: t('Vuelve con calma: hoy usa algo menos de peso que la última vez.'),
    });
  }

  const previa = informeSemanal(sem - 1);
  if (previa?.avisos.length) {
    const a = previa.avisos[0];
    consejos.push({ tono: a.tono, titulo: t('Repaso de la semana {n}', { n: previa.sem }), texto: a.texto });
  }

  const tendencia = tendenciaPeso();
  const objetivo = S.perfil?.objetivo;
  if (tendencia && objetivo && Math.abs(tendencia.porSemana) < 0.1) {
    consejos.push({
      tono: 'info',
      titulo: t('Tu peso no cambia'),
      texto: objetivo === 'definir'
        ? t('Para perder grasa hay que comer un poco menos. Mira en Comida.')
        : t('Para ganar músculo hay que comer un poco más. Mira en Comida.'),
    });
  }

  if (previa?.subidas.length) {
    const s = previa.subidas[0];
    consejos.push({
      tono: 'ok',
      titulo: t('Cada vez más fuerte'),
      texto: t('Has mejorado un {pct} % en {ej}. ¡Sigue así!', { ej: s.nombre, pct: num(s.pct) }),
    });
  }

  // Al final, uno general que va cambiando cada día.
  const generales = [
    { titulo: t('Duerme bien'), texto: t('El músculo crece mientras descansas. Intenta dormir 7 u 8 horas.') },
    { titulo: t('Lo importante es ir'), texto: t('Un entreno corto siempre es mejor que ninguno.') },
    { titulo: t('Primero, la técnica'), texto: t('Mejor menos peso y bien hecho que mucho y a tirones.') },
    { titulo: t('Calienta un poco'), texto: t('Haz la primera serie con menos peso para preparar el cuerpo.') },
  ];
  consejos.push({ tono: 'info', general: true, ...generales[new Date().getDate() % generales.length] });

  return consejos;
}
