# FORJA

[English](README.md) · **Español**

**En vivo:** [itraed.com/forja](https://itraed.com/forja/)

Entrenador personal en el navegador: rutinas, progresión de pesos, descansos cronometrados y comidas con cantidades concretas. Gratis y de código abierto, sin cuentas, sin servidor y sin anuncios. Funciona en español y en inglés, y también sin conexión.

La idea: dejar de preguntarle a una IA genérica qué peso poner. Apuntas tus series y la app decide por ti, siempre con la misma regla y explicando el porqué.

La rutina se hace a tu medida: eliges una o dos zonas que quieras mejorar (glúteos, piernas, abdomen, pecho, espalda, hombros o brazos), los días y minutos que tienes y con qué material. Ves la semana entera antes de usarla. Las repeticiones también dependen de tu objetivo: pocas y con más peso para la fuerza, más para perder grasa o estar en forma.

<p align="center">
  <img src="docs/screenshots/es-hoy.jpg" width="240" alt="Pantalla Hoy: tu semana y el entreno que toca">
  <img src="docs/screenshots/es-zonas.jpg" width="240" alt="Elegir qué zonas quieres mejorar">
  <img src="docs/screenshots/es-entreno.jpg" width="240" alt="Entreno en modo oscuro: animación del ejercicio, casillas de series y descanso en marcha">
  <img src="docs/screenshots/es-comida.jpg" width="240" alt="Comida: calorías que te quedan, macros y lo que has comido">
</p>

## Instalarla en el móvil

FORJA es una app web (PWA): se instala desde el navegador, sin pasar por ninguna tienda. Instalada se abre a pantalla completa, funciona sin internet y tu progreso está más seguro, porque el móvil la trata como una app y no le borra los datos.

Abre **[itraed.com/forja](https://itraed.com/forja/)** en el móvil y después:

**Android (Chrome, Edge, Samsung Internet)**

1. Toca el botón **Instalar** en **Ajustes → Instalar FORJA**.
2. Si no aparece, abre el menú del navegador **⋮** (arriba a la derecha) y toca **Instalar aplicación** o **Añadir a pantalla de inicio**.
3. Confirma con **Instalar**. FORJA aparece en tu pantalla de inicio como cualquier otra app.

**iPhone y iPad (Safari)**

1. Abre el enlace en **Safari**. En iPhone solo Safari puede instalar apps web.
2. Toca el botón **Compartir** (el cuadrado con una flecha, en la barra de abajo).
3. Baja y toca **Añadir a pantalla de inicio**, y luego **Añadir**.

> En iPhone merece la pena instalarla: Safari puede borrar los datos de una web si no la abres en unas semanas, pero no lo hace con las apps añadidas a la pantalla de inicio.

Para tener las animaciones de los ejercicios en el gimnasio sin datos, entra en **Ajustes → Usar sin internet → Guardar imágenes**.

## Tus datos se quedan en tu móvil

No hay registro: la abres y la usas. Todo se guarda en el propio dispositivo y no se envía a ningún sitio.

- **Dos copias a la vez.** Cada cambio se guarda en `localStorage` y también en IndexedDB. Si el navegador borra una, al abrir la app se recupera sola de la otra.
- **Fotos diarias.** Guarda cómo estaba todo al final de cada uno de los últimos 7 días. Si borras algo sin querer, **Ajustes → Volver a un día anterior**.
- **Almacenamiento protegido.** La app le pide al navegador que no borre sus datos por su cuenta (`navigator.storage.persist`). En Ajustes ves si está protegida.
- **Cambiar de móvil.** **Ajustes → Guardar una copia** descarga un `.json` con todo, y **Abrir una copia** lo devuelve en el móvil nuevo.

## Qué más tiene

- **Kilos o libras.** Al empezar eliges tu país y si usas kg y cm, o libras, pies y pulgadas. Se cambia en Ajustes y todo el historial se convierte solo.
- **Calentar.** Qué series hacer antes con menos peso y qué discos poner a cada lado de la barra.
- **Más de 1.300 ejercicios, y los tuyos.** Si falta uno, lo creas con su nombre, el músculo y el material.
- **Notas.** Escribes lo que quieras de un ejercicio, por ejemplo «la próxima vez, más peso», y sale cada vez que lo haces.
- **Progreso.** Calendario de entrenos, semanas seguidas, peso, medidas del cuerpo y tu máximo aproximado en cada ejercicio.
- **Compartir.** Tu entreno en una imagen, hecha en el propio móvil.
- **Agua.** Un toque por vaso.
- **Ayuda con ejemplos** en cada pantalla.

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

**Dos formas de entrenar.** En **Solo seguir los ejercicios** marcas las series y ya. En **Apuntar mis pesos** anotas cada serie y la app te dice cuándo subir. Se cambia cuando quieras en **Ajustes**. La primera vez sale una guía visual corta, que luego sigue en **Ayuda**.

**Comida.** Gasto por Mifflin-St Jeor × factor de actividad, ajustado por objetivo. Proteína 2 g/kg (2,2 en definición), grasa 0,8 g/kg, el resto carbohidrato. El plan reparte esos macros entre tus comidas con gramos concretos. Con el peso corporal de varias semanas, ajusta las calorías solo si la tendencia no va donde debería.

## Comida

Hay tres formas de apuntar lo que comes, y todo queda repartido en desayuno, almuerzo, entre horas y cena:

- **Escanear** el código de barras del envase.
- **Foto** (beta): haz una foto al plato y la app propone qué es y cuánta proteína, carbohidratos, grasa y calorías lleva una porción normal. La foto se analiza en el propio teléfono con [SigLIP 2](https://huggingface.co/onnx-community/siglip2-base-patch16-224-ONNX) (Google, Apache 2.0) y no se sube a ningún sitio. La primera vez descarga unos 60 MB desde Hugging Face; después funciona sin conexión. No mide el tamaño del plato y puede confundirse: siempre ofrece otras opciones, y recuerda tus correcciones en el teléfono. Si no reconoce el plato, pregunta qué es; si no está en la lista, lo agregas con tus números o con los de un plato parecido.
- **Buscar** por nombre: más de 330 alimentos y platos de España, Estados Unidos y Latinoamérica vienen dentro de la app y funcionan sin conexión, con medidas de casa (1 taza, 1 rebanada, 1 plato). También vienen unos 200 productos de marca (Oreo, Pingüino, Manicho, Toni, Doritos…), casi todos con los valores de su etiqueta según Open Food Facts; los estimados avisan de que son aproximados. El botón **+** apunta una unidad con un toque. Con conexión busca además en Open Food Facts y en las tablas nutricionales de Wikipedia, sin claves ni cuentas, y cada alimento dice si es sobre todo proteína, carbohidratos o grasa. A esos servicios solo les llega lo que escribes en el buscador. Si no aparece, un botón lo busca en Google para copiar los datos.
- **Solo las calorías**, cuando no sabes el detalle.

Los valores de la lista salen de [USDA FoodData Central](https://fdc.nal.usda.gov) (dominio público). Los platos típicos, como la paella, el encebollado o la bandeja paisa, están calculados a partir de sus ingredientes y son aproximados.

**País.** La app deduce el país por la zona horaria, sin pedir la ubicación, y se puede cambiar en Ajustes. Con eso usa los nombres de cada sitio (fresas o frutillas, aguacate o palta), enseña primero sus platos y busca antes las marcas que se venden allí. En Estados Unidos también se puede apuntar en onzas.

### Código de barras

El código de barras no guarda calorías: solo un número (EAN-13 o UPC). Ese número es la llave para buscar en una base de datos.

1. **Leer.** La cámara decodifica el código en el propio móvil con `BarcodeDetector`, que Chrome en Android trae de serie; en Safari e iOS se carga [ZXing](vendor/zxing-library.min.js) desde `vendor/`, así que también funciona sin conexión. Si la cámara falla, siempre puedes teclear el número.
2. **Consultar.** Con ese número se pregunta a [Open Food Facts](https://world.openfoodfacts.org), que es gratis y no pide clave.
3. **Completar.** Si al producto le falta un dato que se puede calcular con los demás, se calcula.
4. **Escalar.** La base da los valores por 100 g; tú dices cuántas porciones o gramos y se anota en el diario del día.

**QR de envase.** Algunos envases traen un QR con un enlace *GS1 Digital Link* que lleva dentro el mismo código del producto: la app lo lee igual que el código de barras. Un QR sin producto (una promoción, una web) se ignora con un aviso. Además se comprueba el dígito de control, así que una lectura borrosa no busca un producto equivocado. En móviles que lo permiten, el visor tiene linterna.

**Muchos productos locales no están** en Open Food Facts (hay más de un millón de Estados Unidos y 364.000 de España, pero unos 19.000 de México o 2.400 de Ecuador). Cuando no aparece, lo creas una vez copiando la tabla del envase, por porción o por 100 g, y el siguiente escaneo es instantáneo y sin conexión. La base la escriben voluntarios: si un dato no coincide con el envase, se corrige desde la propia ficha.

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
css/app.css           sistema visual (crema y vino, claro y oscuro; Climate Crisis, Dela Gothic One y Figtree)
assets/               iconos y fuentes locales, para que se vea igual sin conexión
js/app.js             enrutado por hash, arranque y recuperación desde la copia
js/store.js           estado, guardado y consultas al historial
js/lib/               ui · idioma (ES/EN) · unidades (kg/lb) · ayuda · discos · cuerpo · propio · compartir · respaldo (IndexedDB) · instalar · escaner · modo
js/engine/            progression · coach · nutrition · timer · generator · chequeo
js/views/             una vista por pestaña
js/data/              catálogo, nombres claros (nombres.js), traducciones (en.js), alimentos, splits
vendor/               ZXing (móviles sin lector nativo) y ONNX Runtime Web (foto del plato, MIT)
tools/build-dataset.mjs   regenera el catálogo desde el repo original
sw.js                 caché offline
```

Los colores siguen el modo claro u oscuro del sistema, o el que se elija en Ajustes. Las dos paletas son variables al principio de `css/app.css`.

**Traducir.** El código está escrito en español y todo texto visible pasa por `t('…')`. `js/data/en.js` asocia cada frase en español con su versión en inglés; lo que falte ahí sale en español en vez de romperse.

## Datos y créditos

Datos de ejercicios: [hasaneyldrm/exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset). Animaciones © [gymvisual.com](https://gymvisual.com/). Datos de alimentos: [Open Food Facts](https://world.openfoodfacts.org) (licencia ODbL) y [USDA FoodData Central](https://fdc.nal.usda.gov).

## Licencia

Código abierto bajo licencia [MIT](LICENSE): úsala, cópiala y modifícala como quieras. Los datos de ejercicios y las animaciones tienen sus propias condiciones (ver arriba).
