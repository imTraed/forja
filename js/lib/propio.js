/**
 * Ejercicios creados por el usuario. Se guardan con el resto de sus datos (y
 * van en la copia de seguridad). Al borrarlos solo dejan de salir en las
 * listas: lo que ya se entrenó con ellos sigue teniendo nombre.
 */
import { S, guardar, uid } from '../store.js';
import { sheet, esc, toast, confirmar } from './ui.js';
import { ejercicio } from '../data/catalog.js';
import { tTarget, tEquipo } from '../data/i18n.js';
import { t } from './idioma.js';

const MUSCULOS = ['pectorals', 'lats', 'upper back', 'delts', 'biceps', 'triceps', 'forearms', 'abs', 'glutes', 'quads', 'hamstrings', 'calves', 'traps'];
const MATERIAL = ['barbell', 'dumbbell', 'leverage machine', 'cable', 'kettlebell', 'band', 'body weight'];

/**
 * @param {object} o
 * @param {string} [o.nombre]  lo que ya había escrito en el buscador
 * @param {string} [o.id]      para cambiar uno que ya existe
 * @param {(ex) => void} o.alGuardar
 */
export function hojaEjercicio({ nombre = '', id = null, alGuardar }) {
  const viejo = id && S.misEjercicios.find((e) => e.id === id);
  const elegido = { target: viejo?.target || null, equipment: viejo?.equipment || null };
  const opciones = (campo, lista, nombreDeOpcion) => `<div class="chips">${lista.map((v) => `
    <button class="chip ${elegido[campo] === v ? 'on' : ''}" data-op="${campo}" data-v="${v}">${esc(nombreDeOpcion(v))}</button>`).join('')}</div>`;

  const hoja = sheet({
    title: viejo ? t('Cambiar mi ejercicio') : t('Crear ejercicio'),
    body: `
      <p class="muted small">${t('Solo lo verás tú. Se guarda en este móvil y va en tu copia de seguridad.')}</p>
      <div class="field"><label for="pr-nombre">${t('Nombre')}</label>
        <input class="input" id="pr-nombre" maxlength="60" autocomplete="off" value="${esc(viejo?.name || nombre)}" placeholder="${t('Por ejemplo: remo en la máquina azul')}"></div>
      <div class="field"><label>${t('Qué trabaja')}</label>${opciones('target', MUSCULOS, tTarget)}</div>
      <div class="field"><label>${t('Con qué se hace')}</label>${opciones('equipment', MATERIAL, tEquipo)}</div>
      <button class="btn primary block lg" id="pr-ok">${t('Guardar')}</button>
      ${viejo ? `<button class="btn danger block mt" id="pr-borrar">${t('Borrar ejercicio')}</button>` : ''}`,
  });

  hoja.el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-op]');
    if (!b) return;
    elegido[b.dataset.op] = b.dataset.v;
    b.parentElement.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === b));
  });

  hoja.el.querySelector('#pr-ok').onclick = () => {
    const name = hoja.el.querySelector('#pr-nombre').value.trim();
    if (!name) return toast(t('Ponle un nombre'), 'bad');
    if (!elegido.target) return toast(t('Elige qué trabaja'), 'bad');
    if (!elegido.equipment) return toast(t('Elige con qué se hace'), 'bad');
    const repetido = S.misEjercicios.some((e) => e.id !== id && !e.borrado && e.name.toLowerCase() === name.toLowerCase());
    if (repetido) return toast(t('Ya tienes un ejercicio con ese nombre'), 'bad');
    const nuevo = { id: viejo?.id || `mio-${uid()}`, name, ...elegido };
    S.misEjercicios = [...S.misEjercicios.filter((e) => e.id !== nuevo.id), nuevo];
    guardar();
    hoja.close();
    toast(t('Ejercicio guardado'), 'ok');
    alGuardar?.(ejercicio(nuevo.id));
  };

  const borrar = hoja.el.querySelector('#pr-borrar');
  if (borrar) borrar.onclick = async () => {
    if (!await confirmar(t('Borrar ejercicio'), t('Deja de salir en las listas. Lo que ya hiciste con él no se pierde.'), t('Borrar'))) return;
    viejo.borrado = true;
    guardar();
    hoja.close();
    alGuardar?.(null);
  };
}
