/**
 * Lector de códigos de barras con la cámara.
 *
 * Dos caminos:
 *  1. `BarcodeDetector`, que Chrome en Android trae de serie. Cero descargas.
 *  2. ZXing en local (328 KB) para Safari e iOS, que no tienen el nativo.
 *     Se carga solo cuando hace falta, así que quien tenga el nativo no lo paga.
 *
 * La cámara solo funciona en HTTPS o en localhost: es una regla del navegador,
 * no algo que podamos saltarnos. En el móvil hay que abrir la web desplegada.
 */
import { t } from './idioma.js';
import { ampliarUpcE } from '../data/off.js';

const FORMATOS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'qr_code'];

export const hayCamara = () => !!navigator.mediaDevices?.getUserMedia;
export const contextoSeguro = () => window.isSecureContext || location.hostname === 'localhost';

/**
 * Hay navegadores que traen `BarcodeDetector` pero sin soporte para EAN (Chrome
 * de escritorio en Windows, por ejemplo): ahí también hay que tirar de ZXing.
 */
async function hayNativo() {
  if (!('BarcodeDetector' in window)) return false;
  try {
    const soportados = await window.BarcodeDetector.getSupportedFormats();
    return soportados.includes('ean_13');
  } catch {
    return false;
  }
}

/**
 * Comprueba el dígito de control de EAN-8, UPC-A y EAN-13. Con poca luz los
 * lectores a veces devuelven un número con un dígito cambiado: mejor seguir
 * leyendo que buscar un producto que no es.
 */
export function controlValido(codigo) {
  // Un código corto (UPC-E) se comprueba con su forma larga, no con la suya.
  const largo = ampliarUpcE(String(codigo));
  return sumaValida(String(codigo)) || (!!largo && sumaValida(largo));
}

function sumaValida(d) {
  if (![8, 12, 13].includes(d.length)) return true;   // otros formatos no llevan esta suma
  const cifras = [...d].map(Number);
  const control = cifras.pop();
  const suma = cifras.reverse().reduce((acc, n, i) => acc + n * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (suma % 10)) % 10 === control;
}

/**
 * Del texto leído al código del producto.
 *
 * Un código de barras ya es el número. Un QR de envase suele ser un enlace
 * «GS1 Digital Link» (https://…/01/05449000000996/…) que lleva dentro el GTIN
 * del producto; de ahí se saca. Un QR que no lleve producto devuelve null.
 */
export function extraerCodigo(texto) {
  const t = String(texto || '').trim();
  if (/^\d+$/.test(t)) return normalizarGtin(t);
  const enlace = t.match(/\/01\/(\d{8,14})(?:[/?#]|$)/);
  if (enlace) return normalizarGtin(enlace[1]);
  const ai = t.match(/^\(?01\)?(\d{14})/);   // formato GS1 «(01)05449000000996…»
  if (ai) return normalizarGtin(ai[1]);
  return null;
}

/** GTIN-14 con ceros delante -> EAN-13, que es como lo guarda Open Food Facts. */
function normalizarGtin(codigo) {
  let c = codigo;
  while (c.length > 13 && c.startsWith('0')) c = c.slice(1);
  return c;
}

/** Traduce los fallos de la cámara a algo que se entienda. */
function errorCamara(e) {
  const nombre = e?.name || '';
  if (nombre === 'NotAllowedError' || nombre === 'SecurityError') {
    return new Error(t('No hay permiso para usar la cámara. Actívalo en los ajustes del navegador para esta web, o escribe el código a mano.'));
  }
  if (nombre === 'NotFoundError' || nombre === 'OverconstrainedError') {
    return new Error(t('No encuentro ninguna cámara en este dispositivo. Escribe el código a mano.'));
  }
  if (nombre === 'NotReadableError') {
    return new Error(t('La cámara la está usando otra app. Ciérrala y vuelve a intentarlo.'));
  }
  return new Error(t('No se pudo abrir la cámara. Escribe el código a mano.'));
}

let zxingCargado = null;

function cargarZxing() {
  if (zxingCargado) return zxingCargado;
  zxingCargado = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'vendor/zxing-library.min.js';
    s.onload = () => (window.ZXing ? resolve(window.ZXing) : reject(new Error('ZXing no cargó')));
    s.onerror = () => reject(new Error(t('No se pudo cargar el lector')));
    document.head.appendChild(s);
  });
  return zxingCargado;
}

/**
 * Arranca la cámara sobre un <video> y avisa con el primer código que lea.
 * @returns {Promise<{parar: () => void, linterna: null | ((on: boolean) => Promise<void>)}>}
 */
export async function escanear(video, alLeer, alFallar, alAvisar) {
  if (!contextoSeguro()) throw new Error(t('La cámara necesita HTTPS. Abre la web publicada, no el archivo local.'));
  if (!hayCamara()) throw new Error(t('Este navegador no da acceso a la cámara.'));

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false,
    });
  } catch (e) {
    throw errorCamara(e);
  }

  video.srcObject = stream;
  video.setAttribute('playsinline', '');   // iOS: sin esto abre el vídeo a pantalla completa
  video.muted = true;
  try {
    await video.play();
  } catch { /* algunos navegadores ya lo reproducen solos */ }

  let vivo = true;
  let lector = null;

  const parar = () => {
    if (!vivo) return;
    vivo = false;
    stream.getTracks().forEach((t) => t.stop());
    try { lector?.reset(); } catch { /* el lector ya estaba parado */ }
    video.srcObject = null;
  };

  // Linterna: solo algunos móviles (sobre todo Android) dejan encenderla.
  const pista = stream.getVideoTracks()[0];
  const capacidades = pista?.getCapabilities?.() || {};
  const linterna = capacidades.torch
    ? (on) => pista.applyConstraints({ advanced: [{ torch: on }] }).catch(() => {})
    : null;

  let avisado = '';
  const acertar = (texto) => {
    if (!vivo) return;
    const codigo = extraerCodigo(texto);
    if (!codigo) {
      // Un QR sin producto (una web, una promo…): se avisa una vez y se sigue leyendo.
      if (texto !== avisado) { avisado = texto; alAvisar?.(t('Ese QR no lleva el código del producto. Prueba con el código de barras.')); }
      return;
    }
    if (!controlValido(codigo)) return;   // lectura dudosa: se sigue intentando
    navigator.vibrate?.(60);
    parar();
    alLeer(codigo);
  };

  if (await hayNativo()) {
    const soportados = await window.BarcodeDetector.getSupportedFormats();
    const detector = new window.BarcodeDetector({ formats: FORMATOS.filter((f) => soportados.includes(f)) });
    const bucle = async () => {
      if (!vivo) return;
      try {
        const codigos = await detector.detect(video);
        if (codigos.length) return acertar(codigos[0].rawValue);
      } catch { /* un fotograma ilegible no es un error: se intenta con el siguiente */ }
      requestAnimationFrame(bucle);
    };
    requestAnimationFrame(bucle);
    return { parar, linterna };
  }

  try {
    const ZXing = await cargarZxing();
    // El código puede venir girado: TRY_HARDER también lo busca en vertical.
    const F = ZXing.BarcodeFormat;
    const pistas = new Map([
      [ZXing.DecodeHintType.POSSIBLE_FORMATS, [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.QR_CODE]],
      [ZXing.DecodeHintType.TRY_HARDER, true],
    ]);
    lector = new ZXing.MultiFormatReader();
    lector.setHints(pistas);

    // Se lee solo el cuadrado central, que es lo que se encuadra: menos
    // píxeles que mirar y nada de lo que haya alrededor.
    const lienzo = document.createElement('canvas');
    const pincel = lienzo.getContext('2d', { willReadFrequently: true });
    const mirar = () => {
      if (!vivo) return;
      const lado = Math.min(video.videoWidth, video.videoHeight);
      if (lado) {
        lienzo.width = lienzo.height = Math.min(lado, 900);
        pincel.drawImage(video, (video.videoWidth - lado) / 2, (video.videoHeight - lado) / 2, lado, lado, 0, 0, lienzo.width, lienzo.height);
        try {
          const luz = new ZXing.HTMLCanvasElementLuminanceSource(lienzo);
          acertar(lector.decodeWithState(new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(luz))).getText());
        } catch { /* nada legible en este fotograma: se mira el siguiente */ }
      }
      if (vivo) setTimeout(mirar, 120);
    };
    mirar();
  } catch (e) {
    parar();
    alFallar?.(e);
    throw e;
  }

  return { parar, linterna };
}
