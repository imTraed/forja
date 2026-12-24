/**
 * La ayuda de cada pantalla: qué se puede hacer en ella, con un ejemplo hecho
 * con los mismos botones y números que se ven en la app.
 */
import { S, guardar, esLite } from '../store.js';
import { sheet } from './ui.js';
import { enLibras, unidad } from './unidades.js';
import { t } from './idioma.js';

const boton = (texto, tipo = 'primary') => `<span class="btn sm ${tipo}">${texto}</span>`;
const dato = (texto) => `<b class="mono">${texto}</b>`;
const casillas = (n, hechas) => `<span class="casillas" style="--n:${n};margin:0;width:150px">${Array.from({ length: n }, (_, i) => `<span class="casilla ${i < hechas ? 'on' : ''}">${i + 1}</span>`).join('')}</span>`;

function pantallas() {
  const u = unidad();
  const lb = enLibras();
  const peso = lb ? 135 : 60;
  const mas = lb ? '+5' : '+2,5';

  const cambiar = [boton(t('Cambiar'), 'quiet'), t('¿La máquina está ocupada?'), t('Toca Cambiar y elige otro ejercicio que trabaja lo mismo.')];
  const nota = [boton(t('Mis notas'), 'quiet'), t('Escribe tus notas'), t('Ejemplo: «La próxima vez, más peso». Te saldrá cada vez que hagas ese ejercicio.')];
  const calentar = [boton(t('Calentar'), 'quiet'), t('Calienta con menos peso'),
    t('Ejemplo: vas a levantar {p} {u}. Te dice que hagas antes unas pocas con {m} {u}, y qué discos poner en la barra.', { p: peso, m: lb ? 70 : 30, u })];

  return {
    hoy: {
      titulo: t('Hoy'),
      frase: t('Aquí está tu entreno de hoy. Toca Empezar y sigue los pasos.'),
      pasos: [
        [boton(t('Empezar')), t('Empieza a entrenar'), t('Los ejercicios salen uno por uno, con su imagen.')],
        ['<span class="casilla on">✓</span>', t('Tu semana'), t('Cada marca es un día que has entrenado.')],
        [boton(t('Cómo se hace'), 'quiet'), t('Mira antes un ejercicio'), t('Toca su foto y verás el movimiento y los pasos.')],
        [boton(t('Cambiar mi rutina'), 'quiet'), t('¿No te gusta esta rutina?'), t('Dime qué quieres mejorar, por ejemplo glúteos o espalda, y te hago otra.')],
      ],
    },
    entreno: {
      titulo: t('Entrenar'),
      frase: t('Elige qué entrenar hoy. Lo de arriba es lo que te toca.'),
      pasos: [
        [boton(t('Empezar')), t('Lo que te toca'), t('Es el día de tu rutina que llevas más tiempo sin hacer.')],
        [boton(t('Otro día'), 'quiet'), t('¿Prefieres otra cosa?'), t('Ejemplo: te toca pierna pero quieres pecho. Toca el día de pecho.')],
        [dato(lb ? '154 lb' : '70 kg'), t('Tu peso'), t('Apúntalo por la mañana una o dos veces por semana.')],
      ],
    },
    sesion: {
      titulo: t('Durante el entreno'),
      frase: t('Haz las repeticiones, apunta el peso y toca Serie hecha.'),
      pasos: [
        [dato(`${peso} ${u} × 10`), t('Esto es una serie'), t('Levantas {p} {u} diez veces seguidas y paras. Cada vez que lo levantas es una repetición.', { p: peso, u })],
        [`${boton('−', 'quiet')} ${dato(peso)} ${boton(mas, 'quiet')}`, t('Pon el peso que usaste'), t('Con los botones o escribiéndolo. La próxima vez te digo cuánto poner.')],
        [`${boton('1', 'quiet')} ${boton('2')} ${boton('3', 'quiet')}`, t('¿Cuántas más habrías podido hacer?'), t('Ejemplo: has hecho 10 y crees que llegabas a 12. Toca 2.')],
        [dato('1:30'), t('Descansa'), t('El reloj empieza solo y pita al acabar. Puedes saltarlo o sumarle tiempo.')],
        calentar, cambiar, nota,
        [boton(t('editar'), 'quiet'), t('¿Te equivocaste?'), t('Toca la serie que ya hiciste para corregirla o borrarla.')],
      ],
    },
    sesionFacil: {
      titulo: t('Durante el entreno'),
      frase: t('Haz las repeticiones que pone y toca el botón.'),
      pasos: [
        [casillas(3, 1), t('Cada número es una serie'), t('Ejemplo: «3 series de 10» es hacerlo diez veces, descansar, y repetirlo dos veces más.')],
        [dato('1:30'), t('Descansa'), t('El reloj empieza solo y pita al acabar. Puedes saltarlo o sumarle tiempo.')],
        calentar, cambiar, nota,
        [casillas(3, 2), t('¿Te equivocaste?'), t('Toca un número para corregir la cuenta.')],
      ],
    },
    comida: {
      titulo: t('Comida'),
      frase: t('Apunta lo que comes y verás cuánto te queda hoy.'),
      pasos: [
        [boton(t('Escanear')), t('Si tiene envase, escanéalo'), t('Pon el código dentro del cuadrado. La app lo lee sola y te pregunta cuánto has comido.')],
        [`${boton(t('Foto'), 'quiet')} <span class="tag warn">Beta</span>`, t('O hazle una foto'), t('Te digo cuánta proteína, carbohidratos y grasa lleva tu plato.')],
        [boton(t('Buscar'), 'quiet'), t('Si no tiene envase, búscalo'), t('Ejemplo: escribe «huevo», elige 2 y toca Añadir.')],
        [boton('+', 'quiet'), t('Ponlo en su comida'), t('Toca el + de Desayuno, por ejemplo, para apuntar algo ahí.')],
        ['<span class="vaso" style="width:96px;min-height:92px"><u style="height:60%"></u><b>90<em>g</em></b></span>', t('Los vasos'), t('Se llenan con lo que comes. La de proteína es la que más ayuda al músculo.')],
        [`<span class="casillas agua" style="--n:3;margin:0;width:120px">${[1, 1, 0].map((x) => `<span class="casilla ${x ? 'on' : ''}"><svg viewBox="0 0 24 24"><path d="M6 4h12l-1.6 16H7.6z"/></svg></span>`).join('')}</span>`, t('Agua'), t('Toca un vaso cada vez que bebas uno.')],
        [boton(t('Crear mi plan'), 'quiet'), t('¿No sabes qué comer?'), t('Te preparo las comidas del día con cantidades y la lista de la compra.')],
      ],
    },
    foto: {
      titulo: t('Foto de tu plato'),
      frase: t('Haz una foto a tu plato y te digo cuánta proteína, carbohidratos, grasa y calorías lleva.'),
      pasos: [
        [boton(t('Hacer foto')), t('Desde arriba y con luz'), t('Que se vea el plato entero. Mejor un solo plato por foto.')],
        [boton(t('Escribir qué es'), 'quiet'), t('¿Se equivocó?'), t('Toca otra opción o escribe el nombre. Lo recordará para la próxima vez.')],
        [`${boton('−', 'quiet')} ${dato('1 ×')} ${boton('+', 'quiet')}`, t('Ajusta la porción'), t('Ejemplo: si comes medio plato, toca − una vez.')],
        [boton(t('Hay algo más en el plato'), 'quiet'), t('¿Lleva varias cosas?'), t('Ejemplo: arroz, pollo y ensalada. Añádelas una por una y se suman.')],
      ],
    },
    yo: {
      titulo: t('Progreso'),
      frase: t('Aquí ves si estás mejorando.'),
      pasos: [
        ['<span class="cal-dia on" style="width:40px">21</span>', t('Calendario'), t('Los días marcados entrenaste. Toca uno para ver qué hiciste y compartirlo.')],
        [dato(lb ? '154 → 151 lb' : '70 → 68,5 kg'), t('Tu peso'), t('Pésate siempre a la misma hora. Un día suelto no importa: mira la línea.')],
        [dato(lb ? '32 → 31 in' : '81 → 79 cm'), t('Tus medidas'), t('Ejemplo: si el peso no baja pero la cintura sí, vas bien.')],
        [dato(`${lb ? 175 : 80} ${u}`), t('Máximo aproximado'), t('Lo que podrías levantar una sola vez. Si sube, tienes más fuerza.')],
      ],
    },
    rutinas: {
      titulo: t('Rutinas'),
      frase: t('Una rutina es la lista de ejercicios de cada día.'),
      pasos: [
        [boton(t('Hazme una rutina')), t('Que te la haga la app'), t('Eliges qué mejorar, cuántos días y cuánto tiempo.')],
        [boton(t('Copiar la que ya hago'), 'quiet'), t('¿Ya tienes una?'), t('Pasa la de tu entrenador o la tuya, día por día.')],
        [boton(t('Editar'), 'quiet'), t('Cámbiala a tu gusto'), t('Añade, quita o mueve ejercicios y cambia series y descanso.')],
        [boton(t('Crear ejercicio'), 'quiet'), t('¿Falta un ejercicio?'), t('Búscalo primero. Si no está, créalo con su nombre, el músculo y el material.')],
      ],
    },
    ajustes: {
      titulo: t('Ajustes'),
      frase: t('Cambia la app a tu gusto. Todo se guarda solo.'),
      pasos: [
        [`${boton(t('kg y cm'), lb ? 'quiet' : 'primary')} ${boton(t('lb y pies'), lb ? 'primary' : 'quiet')}`, t('Kilos o libras'), t('Puedes cambiarlo cuando quieras: tus datos se convierten solos.')],
        [boton(t('Guardar una copia'), 'quiet'), t('¿Cambias de móvil?'), t('Guarda una copia, mándatela y ábrela en el nuevo.')],
        [boton(t('Guardar imágenes'), 'quiet'), t('¿Sin internet en el gimnasio?'), t('Guarda las imágenes en casa y verás todo sin datos.')],
      ],
    },
  };
}

const preguntas = () => [
  [t('¿Con cuánto peso empiezo?'), t('Con poco. Ejemplo: si tocan 10 repeticiones, el peso bueno es el que te deja hacer 10 y acabar pudiendo hacer 2 más.')],
  [t('¿Cuándo subo de peso?'), esLite()
    ? t('Cuando llegues al número más alto de repeticiones en todas las series. Ejemplo: si pone de 8 a 12 y haces 12 en todas, sube un poco.')
    : t('Te lo digo yo. Cuando haces el número más alto de repeticiones en todas las series, la próxima vez te propongo un poco más.')],
  [t('¿Y si un día no puedo ir?'), t('No pasa nada. La app te guarda el entreno que tocaba para el próximo día.')],
  [t('El escáner no lee el código'), t('Acércalo o aléjalo hasta que se vea nítido, con luz. Si no sale, toca «Escribir el código a mano».')],
  [t('El producto no está o los datos están mal'), t('Puedes crearlo o corregirlo copiando la tabla del envase. Se queda guardado para la próxima.')],
  [t('¿Dónde se guardan mis datos?'), t('En este móvil. Nadie más los ve. Por eso, si cambias de móvil, guarda antes una copia en Ajustes.')],
  [t('¿Funciona sin internet?'), t('Sí. Solo hace falta para buscar o escanear comida nueva, para la primera foto de un plato y para ver imágenes que no hayas abierto antes.')],
];

export function abrirAyuda(clave) {
  marcarVista(clave);
  const p = pantallas()[clave] || pantallas().hoy;
  const hoja = sheet({
    title: p.titulo,
    body: `
      <p class="muted">${p.frase}</p>
      ${p.pasos.map(([dibujo, titulo, texto]) => `
        <div class="ay">
          <div class="ay-dibujo" aria-hidden="true">${dibujo}</div>
          <b>${titulo}</b><p>${texto}</p>
        </div>`).join('')}
      <h3 class="seccion">${t('Dudas de todos')}</h3>
      ${preguntas().map(([q, r]) => `<details class="duda"><summary>${q}</summary><p>${r}</p></details>`).join('')}
      <button class="btn quiet block mt" data-novedades>${t('Ver las novedades')}</button>
      <button class="btn quiet block mt" data-guia>${t('Ver la guía del principio')}</button>`,
  });
  hoja.el.querySelector('[data-novedades]').onclick = async () => {
    hoja.close();
    (await import('./novedades.js')).abrirNovedades();
  };
  hoja.el.querySelector('[data-guia]').onclick = async () => {
    hoja.close();
    (await import('./guia.js')).abrirGuia();
  };
}

/* ---------- La primera vez en cada pantalla ---------- */

function marcarVista(clave) {
  document.querySelector('#pista').innerHTML = '';
  if (S.ajustes.vistos?.[clave]) return;
  S.ajustes.vistos = { ...(S.ajustes.vistos || {}), [clave]: true };
  guardar();
}

/** Una frase arriba, solo hasta que se cierra o se abre la ayuda. */
export function ponerPista(clave) {
  const sitio = document.querySelector('#pista');
  const p = pantallas()[clave];
  // En Hoy la guía del principio ya lo cuenta todo.
  if (!p || clave === 'hoy' || !S.ajustes.vistos?.guia || S.ajustes.vistos?.[clave]) { sitio.innerHTML = ''; return; }
  sitio.innerHTML = `
    <div class="pista">
      <p>${p.frase}</p>
      <div class="row" style="gap:8px">
        <button class="btn sm primary grow" data-ver>${t('Ver ejemplos')}</button>
        <button class="btn sm quiet" data-ok>${t('Entendido')}</button>
      </div>
    </div>`;
  sitio.querySelector('[data-ver]').onclick = () => abrirAyuda(clave);
  sitio.querySelector('[data-ok]').onclick = () => marcarVista(clave);
}
