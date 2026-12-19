# FORJA

[English](README.md) · **Español**

**En vivo:** [forja-peach.vercel.app](https://forja-peach.vercel.app) · espejo en [imtraed.github.io/forja](https://imtraed.github.io/forja/)

Entrenador personal en el navegador: rutinas, progresión de pesos, descansos cronometrados y comidas con cantidades concretas. Gratis y de código abierto, sin cuentas, sin servidor y sin anuncios. Funciona en español y en inglés, y también sin conexión.

La idea: dejar de preguntarle a una IA genérica qué peso poner. Apuntas tus series y la app decide por ti, siempre con la misma regla y explicando el porqué.

<p align="center">
  <img src="docs/screenshots/es-hoy.jpg" width="240" alt="Pantalla Hoy: chequeo, consejo del entrenador y sesión del día">
  <img src="docs/screenshots/es-entreno.jpg" width="240" alt="Entreno en versión Lite: animación del ejercicio, casillas de series y descanso en marcha">
  <img src="docs/screenshots/es-comida.jpg" width="240" alt="Comida: plan del día con cantidades">
</p>

## Instalarla en el móvil

FORJA es una app web (PWA): se instala desde el navegador, sin pasar por ninguna tienda. Instalada se abre a pantalla completa, funciona sin internet y tu progreso está más seguro, porque el móvil la trata como una app y no le borra los datos.

Abre **[forja-peach.vercel.app](https://forja-peach.vercel.app)** en el móvil y después:

**Android (Chrome, Edge, Samsung Internet)**

1. Toca el botón **Instalar** que FORJA muestra en la pantalla Hoy, o entra en **Ajustes → Instalar FORJA**.
2. Si no aparece, abre el menú del navegador **⋮** (arriba a la derecha) y toca **Instalar aplicación** o **Añadir a pantalla de inicio**.
3. Confirma con **Instalar**. FORJA aparece en tu pantalla de inicio como cualquier otra app.

**iPhone y iPad (Safari)**

1. Abre el enlace en **Safari**. En iPhone solo Safari puede instalar apps web.
2. Toca el botón **Compartir** (el cuadrado con una flecha, en la barra de abajo).
3. Baja y toca **Añadir a pantalla de inicio**, y luego **Añadir**.

> En iPhone merece la pena instalarla: Safari puede borrar los datos de una web si no la abres en unas semanas, pero no lo hace con las apps añadidas a la pantalla de inicio.

Para tener las animaciones de los ejercicios en el gimnasio sin datos, entra en **Ajustes → Sin conexión → Descargar GIFs de mi rutina**.

## Tus datos se quedan en tu móvil

No hay registro: la abres y la usas. Todo se guarda en el propio dispositivo y no se envía a ningún sitio.

- **Dos copias a la vez.** Cada cambio se guarda en `localStorage` y también en IndexedDB. Si el navegador borra una, al abrir la app se recupera sola de la otra.
- **Fotos diarias.** Guarda cómo estaba todo al final de cada uno de los últimos 7 días. Si borras algo sin querer, **Ajustes → Volver a un día anterior**.
- **Almacenamiento protegido.** La app le pide al navegador que no borre sus datos por su cuenta (`navigator.storage.persist`). En Ajustes ves si está protegida.
- **Cambiar de móvil.** **Ajustes → Exportar respaldo** descarga un `.json` con todo, e **Importar respaldo** lo devuelve en el móvil nuevo.

## Idioma

La app sigue el idioma del móvil (español si está en español, inglés si no). Puedes cambiarlo en la primera pantalla o en **Ajustes → Idioma**. Los nombres y las instrucciones de los ejercicios también vienen en los dos idiomas.

## Cómo funciona el entrenador

**Semanas 1 y 2: calibración.** No sube nada. Mide con qué pesos te mueves y cuántas reps aguantas de verdad. Al terminar emite un informe con tus 1RM estimados, el volumen por grupo muscular y qué le falta a tu reparto.

**Semana 3 en adelante: doble progresión.** Cada ejercicio tiene un rango de reps (por ejemplo 8-12):

- Cierras todas las series en el tope del rango con RIR ≤ 1 → sube el peso un incremento y vuelves al fondo del rango.
- Llegas al rango pero no al tope → mismo peso, una rep más por serie.
- Dos sesiones seguidas por debajo del mínimo → baja un 10 % y vuelve a subir desde ahí.
- Tres sesiones sin mover el 1RM estimado → aviso de estancamiento con salida: descarga o cambio de ejercicio (te propone alternativas del mismo músculo con otro material).

El 1RM estimado sale de Epley contando el RIR como reps que quedaban: `peso × (1 + (reps + RIR) / 30)`.

**Volumen.** Cada serie cuenta entera para el músculo objetivo y media para sus dos secundarios principales, comparado contra un rango semanal por grupo. Así una sentadilla también suma a cuádriceps, no solo a glúteo.

**Lite y Pro.** Las dos tienen lo mismo. En **Lite** solo sigues los ejercicios y marcas las series; una vez por semana te pregunta cuatro pesos. En **Pro** anotas cada serie con su peso y su esfuerzo. Se cambia cuando quieras desde la pantalla Hoy.

**Comida.** Gasto por Mifflin-St Jeor × factor de actividad, ajustado por objetivo. Proteína 2 g/kg (2,2 en definición), grasa 0,8 g/kg, el resto carbohidrato. El plan reparte esos macros entre tus comidas con gramos concretos. Con el peso corporal de varias semanas, ajusta las calorías solo si la tendencia no va donde debería.

## Comidas por código de barras

El código de barras no guarda calorías: solo un número (EAN-13 o UPC). Ese número es la llave para buscar en una base de datos.

1. **Leer.** La cámara decodifica el código en el propio móvil con `BarcodeDetector`, que Chrome en Android trae de serie; en Safari e iOS se carga [ZXing](vendor/zxing-library.min.js) desde `vendor/`, así que también funciona sin conexión. Si la cámara falla, siempre puedes teclear el número.
2. **Consultar.** Con ese número se pregunta a [Open Food Facts](https://world.openfoodfacts.org), que es gratis y no pide clave.
3. **Escalar.** La base da los valores por 100 g; tú dices los gramos y se anota en el diario del día.

**QR de envase.** Algunos envases traen un QR con un enlace *GS1 Digital Link* que lleva dentro el mismo código del producto: la app lo lee igual que el código de barras. Un QR sin producto (una promoción, una web) se ignora con un aviso. Además se comprueba el dígito de control, así que una lectura borrosa no busca un producto equivocado. En móviles que lo permiten, el visor tiene linterna.

**Los productos locales casi nunca están** en Open Food Facts. Cuando no aparece, lo creas una vez con los datos del envase y se guarda en *Mis productos*, así que el siguiente escaneo es instantáneo y sin conexión.

> La cámara solo funciona con HTTPS. Desde el móvil hay que abrir la web publicada, no un archivo local.

## Publicar tu propia copia

Es un sitio estático sin compilación: subir los archivos ya es desplegar.

**GitHub Pages:** haz un fork y, en *Settings → Pages*, elige la rama `main` y la carpeta `/ (root)`.

**Vercel**

```bash
npx vercel --prod
```

`vercel.json` ya deja el service worker sin caché y el catálogo con caché larga.

**En local**

```bash
npx serve -l 4173 .
```

## Estructura

```
index.html            shell y barra inferior
css/app.css           sistema visual (hierro oscuro, rojo vivo, Barlow Condensed + JetBrains Mono)
assets/               iconos y fuentes locales, para que se vea igual sin conexión
js/app.js             enrutado por hash, arranque y recuperación desde la copia
js/store.js           estado, guardado y consultas al historial
js/lib/               ui · idioma (ES/EN) · respaldo (IndexedDB) · instalar · escaner · modo
js/engine/            progression · coach · nutrition · timer · generator · chequeo
js/views/             una vista por pestaña
js/data/              catálogo, nombres en inglés, traducciones (en.js), alimentos, splits
vendor/               ZXing, solo para móviles sin lector nativo
tools/build-dataset.mjs   regenera el catálogo desde el repo original
sw.js                 caché offline
```

El acento del tema es una sola variable: `--accent` en `css/app.css`.

**Traducir.** El código está escrito en español y todo texto visible pasa por `t('…')`. `js/data/en.js` asocia cada frase en español con su versión en inglés; lo que falte ahí sale en español en vez de romperse.

## Datos y créditos

Datos de ejercicios: [hasaneyldrm/exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset). Animaciones © [gymvisual.com](https://gymvisual.com/). Datos de alimentos: [Open Food Facts](https://world.openfoodfacts.org).

## Licencia

Código abierto bajo licencia [MIT](LICENSE): úsala, cópiala y modifícala como quieras. Los datos de ejercicios y las animaciones tienen sus propias condiciones (ver arriba).
