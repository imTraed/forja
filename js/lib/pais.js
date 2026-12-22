/**
 * De qué país es quien usa la app. Solo sirve para la comida: cómo se llaman
 * los alimentos, qué platos salen primero y qué marcas buscar antes.
 *
 * Se deduce de la zona horaria del dispositivo, sin pedir la ubicación ni
 * enviar nada, y se puede cambiar en Ajustes.
 */
import { S } from '../store.js';
import { t } from './idioma.js';

/** id: [nombre, cómo lo llama Open Food Facts, grupo de platos propio]. */
export const PAISES = {
  AR: ['Argentina', 'argentina', 'Argentina, Chile y Uruguay'],
  BO: ['Bolivia', 'bolivia', null],
  CL: ['Chile', 'chile', 'Argentina, Chile y Uruguay'],
  CO: ['Colombia', 'colombia', 'Colombia'],
  CR: ['Costa Rica', 'costa-rica', 'Venezuela, Centroamérica y Caribe'],
  CU: ['Cuba', 'cuba', 'Venezuela, Centroamérica y Caribe'],
  EC: ['Ecuador', 'ecuador', 'Ecuador'],
  SV: ['El Salvador', 'el-salvador', 'Venezuela, Centroamérica y Caribe'],
  ES: ['España', 'spain', 'España'],
  US: ['Estados Unidos', 'united-states', 'Estados Unidos'],
  GT: ['Guatemala', 'guatemala', 'Venezuela, Centroamérica y Caribe'],
  HN: ['Honduras', 'honduras', 'Venezuela, Centroamérica y Caribe'],
  MX: ['México', 'mexico', 'México'],
  NI: ['Nicaragua', 'nicaragua', 'Venezuela, Centroamérica y Caribe'],
  PA: ['Panamá', 'panama', 'Venezuela, Centroamérica y Caribe'],
  PY: ['Paraguay', 'paraguay', 'Argentina, Chile y Uruguay'],
  PE: ['Perú', 'peru', 'Perú'],
  PR: ['Puerto Rico', 'puerto-rico', 'Venezuela, Centroamérica y Caribe'],
  DO: ['República Dominicana', 'dominican-republic', 'Venezuela, Centroamérica y Caribe'],
  UY: ['Uruguay', 'uruguay', 'Argentina, Chile y Uruguay'],
  VE: ['Venezuela', 'venezuela', 'Venezuela, Centroamérica y Caribe'],
};

const ZONAS = {
  AR: 'Argentina Buenos_Aires Catamarca Cordoba Jujuy Mendoza Rosario',
  BO: 'La_Paz',
  CL: 'Santiago Punta_Arenas Coyhaique Easter',
  CO: 'Bogota',
  CR: 'Costa_Rica',
  CU: 'Havana',
  EC: 'Guayaquil Galapagos',
  SV: 'El_Salvador',
  ES: 'Madrid Canary Ceuta',
  US: 'New_York Chicago Denver Los_Angeles Phoenix Detroit Boise Anchorage Juneau Sitka Nome Yakutat Metlakatla Adak Honolulu Indiana Indianapolis Kentucky Louisville Menominee North_Dakota Fort_Wayne',
  GT: 'Guatemala',
  HN: 'Tegucigalpa',
  MX: 'Mexico_City Cancun Merida Monterrey Matamoros Mazatlan Chihuahua Ciudad_Juarez Ojinaga Hermosillo Tijuana Bahia_Banderas Ensenada Santa_Isabel',
  NI: 'Managua',
  PA: 'Panama',
  PY: 'Asuncion',
  PE: 'Lima',
  PR: 'Puerto_Rico',
  DO: 'Santo_Domingo',
  UY: 'Montevideo',
  VE: 'Caracas',
};

/** Opciones del desplegable de país, con el actual marcado. */
export function opcionesPais() {
  const actual = pais();
  const lista = Object.entries(PAISES).map(([id, [n]]) => [id, t(n)]).sort((a, b) => a[1].localeCompare(b[1]));
  return [['otro', t('Otro')], ...lista]
    .map(([id, n]) => `<option value="${id}" ${(actual || 'otro') === id ? 'selected' : ''}>${n}</option>`).join('');
}

export function paisDeZona(zona) {
  const partes = String(zona || '').split('/').slice(1);
  return Object.keys(ZONAS).find((p) => partes.some((x) => ZONAS[p].split(' ').includes(x))) || null;
}

/** El elegido en Ajustes; si no, el de la zona horaria; si no, ninguno. */
export function pais() {
  if (S.ajustes?.pais) return PAISES[S.ajustes.pais] ? S.ajustes.pais : null;
  try { return paisDeZona(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch { return null; }
}
