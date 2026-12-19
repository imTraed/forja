/**
 * Segunda copia del progreso, en IndexedDB.
 *
 * El estado vive en localStorage, que es rápido y síncrono, pero el navegador
 * puede vaciarlo: al limpiar datos de navegación, por falta de espacio, o en
 * Safari de iPhone tras siete días sin abrir una web que no está instalada.
 * Por eso:
 *
 *  1. Se pide almacenamiento persistente: con él, el navegador ya no borra los
 *     datos de la app por su cuenta (Chrome lo concede sobre todo a las webs
 *     instaladas o muy usadas).
 *  2. Cada cambio se copia también a IndexedDB, junto con una foto por día de
 *     los últimos siete. Si al abrir la app localStorage está vacío pero aquí
 *     hay datos, se restauran solos.
 *
 * Nada sale del dispositivo: todo sigue siendo local.
 */

const BD = 'forja';
const ALMACEN = 'respaldo';
const DIAS_GUARDADOS = 7;

let conexion = null;

function abrir() {
  if (conexion) return conexion;
  conexion = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('Sin IndexedDB'));
    const pet = indexedDB.open(BD, 1);
    pet.onupgradeneeded = () => pet.result.createObjectStore(ALMACEN);
    pet.onsuccess = () => resolve(pet.result);
    pet.onerror = () => reject(pet.error);
  });
  conexion.catch(() => { conexion = null; });
  return conexion;
}

async function operar(modo, fn) {
  const db = await abrir();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ALMACEN, modo);
    const res = fn(tx.objectStore(ALMACEN));
    tx.oncomplete = () => resolve(res?.result);
    tx.onerror = () => reject(tx.error);
  });
}

const hoy = () => new Date().toLocaleDateString('sv');

/** Guarda el estado actual y la foto del día; borra las fotos de más de una semana. */
export async function copiar(estado) {
  try {
    const json = JSON.stringify(estado);
    await operar('readwrite', (st) => {
      st.put(json, 'actual');
      st.put(json, `dia-${hoy()}`);
      const claves = st.getAllKeys();
      claves.onsuccess = () => {
        const dias = claves.result.filter((k) => String(k).startsWith('dia-')).sort();
        dias.slice(0, Math.max(0, dias.length - DIAS_GUARDADOS)).forEach((k) => st.delete(k));
      };
    });
  } catch { /* sin IndexedDB (modo privado en algunos navegadores): queda localStorage */ }
}

/** El último estado copiado, o null. */
export async function leer() {
  try {
    const json = await operar('readonly', (st) => st.get('actual'));
    return json ? JSON.parse(json) : null;
  } catch {
    return null;
  }
}

/** Fechas de las fotos diarias disponibles, de la más reciente a la más antigua. */
export async function fotos() {
  try {
    const claves = await operar('readonly', (st) => st.getAllKeys());
    return claves.filter((k) => String(k).startsWith('dia-')).map((k) => k.slice(4)).sort().reverse();
  } catch {
    return [];
  }
}

export async function leerFoto(fecha) {
  try {
    const json = await operar('readonly', (st) => st.get(`dia-${fecha}`));
    return json ? JSON.parse(json) : null;
  } catch {
    return null;
  }
}

/**
 * Pide al navegador que no borre los datos de la app. Devuelve si quedan
 * protegidos. En iPhone la protección de verdad es instalarla en la pantalla
 * de inicio: las apps instaladas no tienen el borrado de los siete días.
 */
export async function pedirPersistencia() {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function estaProtegido() {
  try {
    return Boolean(await navigator.storage?.persisted?.());
  } catch {
    return false;
  }
}

/** Para «Empezar de cero»: si no, la copia devolvería lo borrado al recargar. */
export async function borrarTodo() {
  try {
    await operar('readwrite', (st) => st.clear());
  } catch { /* nada que borrar */ }
}
