/**
 * Temporizador de descanso.
 *
 * Cuenta contra un instante objetivo en vez de ir restando segundos, así que
 * sobrevive a que se bloquee la pantalla, a que el navegador congele los
 * intervalos en segundo plano y a que se repinte la vista. El instante se
 * guarda en la sesión activa: si el móvil cierra la app en mitad de un
 * descanso, al volver sigue contando donde iba.
 */
import { S, guardar } from '../store.js';
import { t, tn, locale } from '../lib/idioma.js';

let objetivo = null;      // ms epoch en que termina
let total = 0;            // duración configurada, para la barra de progreso
let intervalo = null;
let wakeLock = null;
let ultimoAviso = null;   // segundo en el que sonó el último pitido de cuenta atrás
const oyentes = new Set();

/** Lo que hay que recordar del descanso, dentro de la sesión en curso. */
function persistir() {
  if (!S.sesionActiva) return;
  if (objetivo) S.sesionActiva.descanso = { fin: objetivo, total };
  else delete S.sesionActiva.descanso;
  guardar();
}

export const alTic = (fn) => { oyentes.add(fn); return () => oyentes.delete(fn); };

export const activo = () => objetivo != null;
export const restante = () => (objetivo ? Math.max(0, (objetivo - Date.now()) / 1000) : 0);
export const duracionTotal = () => total;

function avisar(fin = false) {
  const r = restante();
  oyentes.forEach((fn) => fn(r, fin));
}

function bucle() {
  if (!objetivo) return;
  if (Date.now() >= objetivo) {
    parar();
    sonar();
    avisar(true);
    return;
  }
  // Pitido corto en los tres últimos segundos, para ir preparándote.
  const seg = Math.ceil(restante());
  if (seg <= 3 && seg !== ultimoAviso) {
    ultimoAviso = seg;
    tic();
  }
  avisar();
}

function enMarcha() {
  clearInterval(intervalo);
  intervalo = setInterval(bucle, 250);
}

export function arrancar(segundos) {
  total = segundos;
  objetivo = Date.now() + segundos * 1000;
  ultimoAviso = null;
  enMarcha();
  persistir();
  avisar();
}

export function parar() {
  clearInterval(intervalo);
  intervalo = null;
  objetivo = null;
  persistir();
  avisar();
}

export function sumar(segundos) {
  if (!objetivo) return;
  // Nunca por debajo de 5 s: restar no debe dar el descanso por acabado sin aviso.
  objetivo = Math.max(Date.now() + 5000, objetivo + segundos * 1000);
  total = Math.max(total + Math.max(0, segundos), restante());
  ultimoAviso = null;
  persistir();
  avisar();
}

/** Retoma un descanso que quedó a medias al cerrar la app. */
export function retomar() {
  const d = S.sesionActiva?.descanso;
  if (objetivo || !d) return;
  if (d.fin <= Date.now()) {
    delete S.sesionActiva.descanso;
    guardar();
    return;
  }
  objetivo = d.fin;
  total = d.total;
  enMarcha();
  avisar();
}

/* ---------- Aviso ---------- */

let audioCtx = null;

/** Pitido corto con WebAudio: no hace falta ningún fichero de sonido. */
export function sonar() {
  if (S.ajustes.vibrar && navigator.vibrate) navigator.vibrate([180, 90, 180]);
  if (!S.ajustes.sonido) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const t0 = audioCtx.currentTime;
    [0, 0.22, 0.44].forEach((offset, i) => {
      const osc = audioCtx.createOscillator();
      const vol = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = i === 2 ? 1180 : 880;
      vol.gain.setValueAtTime(0.0001, t0 + offset);
      vol.gain.exponentialRampToValueAtTime(0.4, t0 + offset + 0.02);
      vol.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + 0.18);
      osc.connect(vol).connect(audioCtx.destination);
      osc.start(t0 + offset);
      osc.stop(t0 + offset + 0.2);
    });
  } catch { /* el navegador puede bloquear el audio hasta que haya interacción */ }
}

/** Pitido corto y grave de la cuenta atrás. */
function tic() {
  if (!S.ajustes.sonido) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const vol = audioCtx.createGain();
    osc.type = 'square';
    osc.frequency.value = 660;
    vol.gain.setValueAtTime(0.0001, t0);
    vol.gain.exponentialRampToValueAtTime(0.12, t0 + 0.01);
    vol.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.08);
    osc.connect(vol).connect(audioCtx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.1);
  } catch { /* sin audio no pasa nada */ }
}

/** Desbloquea el audio en el primer toque del usuario (política de iOS/Android). */
export function prepararAudio() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch { /* sin audio, queda la vibración */ }
}

/* ---------- Pantalla encendida durante el entreno ---------- */

export async function mantenerPantalla(on) {
  if (!S.ajustes.pantallaActiva || !('wakeLock' in navigator)) return;
  try {
    if (on && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch { /* el navegador puede negarlo, no es crítico */ }
}

// Al volver de segundo plano puede haberse soltado el bloqueo de pantalla.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    if (S.sesionActiva) mantenerPantalla(true);
    if (objetivo) bucle();
  }
});
