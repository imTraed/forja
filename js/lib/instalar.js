/**
 * Instalar FORJA en la pantalla de inicio.
 *
 * Android (Chrome, Edge, Samsung Internet) avisa con `beforeinstallprompt`:
 * se guarda el evento y el botón «Instalar» abre el diálogo nativo.
 * iPhone y iPad no tienen ese diálogo: solo se puede desde Safari con
 * Compartir → Añadir a pantalla de inicio, así que ahí se enseñan los pasos.
 *
 * Instalada, la app abre a pantalla completa, funciona sin conexión y en
 * iPhone sus datos no caducan a los siete días como los de una web normal.
 */
import { sheet, esc } from './ui.js';
import { t } from './idioma.js';

let aviso = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  aviso = e;
  window.dispatchEvent(new Event('forja:instalable'));
});
window.addEventListener('appinstalled', () => {
  aviso = null;
  localStorage.setItem('forja.instalada', '1');
});

export const instalada = () => matchMedia('(display-mode: standalone)').matches
  || navigator.standalone === true
  || localStorage.getItem('forja.instalada') === '1';

const ua = navigator.userAgent;
export const esIOS = () => /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const esSafari = () => /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);

/** Si tiene sentido ofrecer la instalación aquí y ahora. */
export function ofrecerInstalar() {
  if (instalada()) return false;
  return Boolean(aviso) || esIOS() || /Android/.test(ua);
}

/** Abre el diálogo nativo o, si no lo hay, explica cómo hacerlo a mano. */
export async function instalar() {
  if (aviso) {
    aviso.prompt();
    const { outcome } = await aviso.userChoice;
    if (outcome === 'accepted') localStorage.setItem('forja.instalada', '1');
    aviso = null;
    return;
  }
  mostrarPasos();
}

const ICONO_COMPARTIR = '<svg viewBox="0 0 24 24" style="width:18px;height:18px;vertical-align:-3px"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M5 11v9h14v-9"/></svg>';
const ICONO_MAS = '<svg viewBox="0 0 24 24" style="width:18px;height:18px;vertical-align:-3px"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg>';
const ICONO_MENU = '<svg viewBox="0 0 24 24" style="width:18px;height:18px;vertical-align:-3px"><circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/></svg>';

function mostrarPasos() {
  let pasos;
  if (esIOS()) {
    pasos = esSafari()
      ? [t('ios.compartir', { icono: ICONO_COMPARTIR }), t('ios.anadir', { icono: ICONO_MAS }), t('ios.confirmar')]
      : [t('ios.abreSafari'), t('ios.compartir', { icono: ICONO_COMPARTIR }), t('ios.anadir', { icono: ICONO_MAS })];
  } else {
    pasos = [t('android.menu', { icono: ICONO_MENU }), t('android.instalar'), t('android.confirmar')];
  }
  sheet({
    title: t('instalar.titulo'),
    body: `
      <p class="muted small">${esc(t('instalar.porque'))}</p>
      <ol class="pasos">${pasos.map((p) => `<li>${p}</li>`).join('')}</ol>`,
  });
}
