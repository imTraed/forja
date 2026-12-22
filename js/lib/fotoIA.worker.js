/**
 * La IA que mira la foto, en su propio hilo para que la pantalla no se quede
 * parada. Todo pasa en el teléfono: la foto no se manda a ningún sitio.
 *
 * Es la parte de imagen de SigLIP 2 (Google, licencia Apache 2.0). Da una lista
 * de números que describe la foto; `fotoIA.js` la compara con la de cada comida.
 */
import * as ort from '../../vendor/ort/ort.wasm.min.mjs';

const MODELO = 'https://huggingface.co/onnx-community/siglip2-base-patch16-224-ONNX/resolve/dedd1e35000301332db9d8d769b3c0f9d5af72ad/onnx/vision_model_q4f16.onnx';
const HUELLA = 'a0740d409b91ba59c273efa530b238efcf603fd968c7940bf313f071a5de27ed';
const PESO = 54630849;
/** El mismo nombre está en `sw.js`: si no, cada versión nueva lo borraría. */
const CACHE = 'forja-ia-v1';

ort.env.wasm.wasmPaths = new URL('../../vendor/ort/', import.meta.url).href;
ort.env.wasm.numThreads = 1;   // varios hilos piden cabeceras que GitHub Pages no manda

const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

async function bajar() {
  const cache = await caches.open(CACHE).catch(() => null);
  const hay = await cache?.match(MODELO);
  if (hay) return new Uint8Array(await hay.arrayBuffer());

  const res = await fetch(MODELO, { credentials: 'omit' });
  if (!res.ok) throw new Error('red');
  const datos = new Uint8Array(PESO);
  const lector = res.body.getReader();
  let n = 0;
  let ultimo = -1;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    if (n + value.length > PESO) throw new Error('red');
    datos.set(value, n);
    n += value.length;
    const pct = Math.floor((n / PESO) * 100);
    if (pct !== ultimo) postMessage({ pct: ultimo = pct });
  }
  // Un archivo a medias o cambiado no se guarda ni se usa.
  if (n !== PESO || hex(await crypto.subtle.digest('SHA-256', datos)) !== HUELLA) throw new Error('red');
  await cache?.put(MODELO, new Response(datos)).catch(() => null);
  return datos;
}

let sesion = null;
const preparar = () => (sesion ??= bajar()
  .then((datos) => { postMessage({ pct: 100 }); return ort.InferenceSession.create(datos, { executionProviders: ['wasm'] }); })
  .catch((e) => { sesion = null; throw e; }));

onmessage = async ({ data }) => {
  try {
    const s = await preparar();
    const salida = await s.run({ pixel_values: new ort.Tensor('float32', data.pixeles, [1, 3, 224, 224]) });
    postMessage({ id: data.id, vector: Float32Array.from(salida.pooler_output.data) });
  } catch (e) {
    postMessage({ id: data.id, error: e.message === 'red' || e instanceof TypeError ? 'red' : String(e.message || e) });
  }
};
