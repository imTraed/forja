# FORJA

**English** · [Español](README.es.md)

**Live:** [itraed.com/forja](https://itraed.com/forja/)

A personal gym coach that runs in your browser: routines, weight progression, timed rest and meals with exact amounts. Free and open source, with no accounts, no server and no ads. It works in English and Spanish and keeps working offline.

The idea: stop asking a generic AI what weight to use. You log your sets and the app decides for you, always by the same rule, and tells you why.

Your routine is built around you: pick one or two areas to improve (glutes, legs, abs, chest, back, shoulders or arms), how many days and minutes you have, and what equipment. You see the whole week before you start using it. Reps follow your goal too: few and heavy for strength, more for losing fat or staying fit.

<p align="center">
  <img src="docs/screenshots/en-today.jpg" width="200" alt="Today screen: your week and the workout that is next">
  <img src="docs/screenshots/en-focus.jpg" width="200" alt="Choosing which areas to improve">
  <img src="docs/screenshots/en-workout.jpg" width="200" alt="Workout in dark mode: exercise animation, set number, weight and reps">
  <img src="docs/screenshots/en-rest.jpg" width="200" alt="Full-screen rest timer between sets">
  <img src="docs/screenshots/en-food.jpg" width="200" alt="Food: calories left, macros and what you have eaten today">
</p>

## Install it on your phone

FORJA is a web app (PWA): you install it from the browser, with no app store. Once installed it opens full screen, works without internet and your progress is safer, because the phone treats it as an app and doesn't clear its data.

Open **[itraed.com/forja](https://itraed.com/forja/)** on your phone, then:

**Android (Chrome, Edge, Samsung Internet)**

1. Tap the **Install** button in **Settings → Install FORJA**.
2. If that button doesn't appear, open the browser menu **⋮** (top right) and tap **Install app** or **Add to home screen**.
3. Confirm with **Install**. FORJA appears on your home screen like any other app.

**iPhone and iPad (Safari)**

1. Open the link in **Safari**. On iPhone, only Safari can install web apps.
2. Tap the **Share** button (the square with an arrow, in the bottom bar).
3. Scroll down and tap **Add to Home Screen**, then **Add**.

> On iPhone it's worth installing it: Safari can clear a website's data if you don't open it for a few weeks, but it doesn't do that to apps added to the home screen.

To have the exercise animations available at the gym without mobile data, go to **Settings → Use without internet → Save images**.

## Your data stays on your phone

There's no sign-up: you open it and use it. Everything is saved on the device itself, and nothing is sent anywhere.

- **Two copies at once.** Every change is saved in `localStorage` and also in IndexedDB. If the browser wipes one of them, the app restores itself from the other when it opens.
- **Daily snapshots.** It keeps how everything looked at the end of each of the last 7 days. If you delete something by mistake, **Settings → Go back to an earlier day**.
- **Protected storage.** The app asks the browser not to delete its data on its own (`navigator.storage.persist`). Settings shows whether it's protected.
- **Moving to a new phone.** **Settings → Save a copy** downloads a `.json` file with everything; **Open a copy** on the new phone brings it back.

## What else it does

- **Kilograms or pounds.** When you start, you choose your country and whether you use kg and cm, or pounds, feet and inches. You can switch in Settings and your whole history converts.
- **Warm-up.** Which lighter sets to do first, and which plates to put on each side of the bar.
- **Over 1,300 exercises, plus your own.** If one is missing, you create it with a name, muscle and equipment.
- **Notes.** Write anything about an exercise, like "more weight next time", and it shows every time you do it.
- **Progress.** Workout calendar, weeks in a row, weight, body measurements and your approximate max on each exercise.
- **Sharing.** Your workout as an image, made on the phone itself.
- **Water.** One tap per glass.
- **Help with examples** on every screen.

## Language

The app follows your phone's language (Spanish if it's in Spanish, English otherwise). You can change it on the first screen or in **Settings → Language**. Exercise names and instructions also come in both languages.

## How the coach works

**Weeks 1 and 2: calibration.** Nothing goes up. It measures what weights you move and how many reps you really manage. At the end it gives you a report with your estimated 1RMs, the volume per muscle group and what your split is missing.

**Week 3 onwards: double progression.** Each exercise has a rep range (for example 8–12):

- You hit the top of the range on every set with RIR ≤ 1 → the weight goes up one increment and you go back to the bottom of the range.
- You're in the range but not at the top → same weight, one more rep per set.
- Two sessions in a row below the minimum → it drops 10% and builds back up from there.
- Three sessions without moving the estimated 1RM → a plateau warning with a way out: deload or swap the exercise (it suggests alternatives for the same muscle with other equipment).

The estimated 1RM uses Epley, counting RIR as reps left: `weight × (1 + (reps + RIR) / 30)`.

**Volume.** Each set counts fully for the target muscle and half for its two main secondary muscles, compared against a weekly range per group. That way a squat also counts for quads, not just glutes.

**Two ways to train.** With **Just follow the exercises** you tick off sets and that's it. With **Log my weights** you log every set and the app tells you when to go up. You can switch any time in **Settings**. A short visual guide opens the first time and stays under **Help**.

**Food.** Energy expenditure from Mifflin-St Jeor × activity factor, adjusted for your goal. Protein 2 g/kg (2.2 when cutting), fat 0.8 g/kg, the rest carbs. The plan splits those macros across your meals with exact grams. With several weeks of body weight data, it adjusts calories on its own if the trend isn't going where it should.

## Food

There are three ways to log what you eat, and everything is split into breakfast, lunch, snacks and dinner:

- **Scan** the barcode on the package.
- **Photo** (beta): take a photo of your plate and the app suggests what it is and how much protein, carbs, fat and calories a normal portion has. The photo is analysed on the phone itself with [SigLIP 2](https://huggingface.co/onnx-community/siglip2-base-patch16-224-ONNX) (Google, Apache 2.0) and is never uploaded. The first time it downloads about 60 MB from Hugging Face; after that it works offline. It can't measure portion size and can get dishes wrong: it always offers other options, and remembers your corrections on the phone. If it doesn't recognise the dish, it asks what it is; if it isn't on the list, you add it with your own numbers or those of a similar dish.
- **Search** by name: over 330 foods and dishes from Spain, the United States and Latin America ship with the app and work offline, with household measures (1 cup, 1 slice, 1 plate). About 200 brand products are built in too (Oreo, Pingüino, Manicho, Toni, Doritos…), nearly all with their label values from Open Food Facts; estimated ones say they're approximate. The **+** button logs one unit with a single tap. When you're online it also searches Open Food Facts and Wikipedia's nutrition tables, with no keys or accounts, and every food says whether it's mostly protein, carbs or fat. Those services only receive what you type in the search box. If it still isn't found, a button looks it up on Google so you can copy the values.
- **Just the calories**, when you don't know the details.

The built-in values come from [USDA FoodData Central](https://fdc.nal.usda.gov) (public domain). Traditional dishes such as paella, encebollado or bandeja paisa are calculated from their ingredients and are approximate.

**Country.** The app works out the country from the time zone, without asking for your location, and you can change it in Settings. It uses that to pick local food names, show local dishes first and search the brands sold there. In the United States you can also log in ounces.

### Barcodes

A barcode doesn't store calories, just a number (EAN-13 or UPC). That number is the key to look the product up in a database.

1. **Read.** The camera decodes the code on the phone itself, using the built-in `BarcodeDetector` in Chrome on Android. On Safari and iOS it loads [ZXing](vendor/zxing-library.min.js) from `vendor/`, so it also works offline. If the camera fails, you can always type the number.
2. **Look up.** That number is sent to [Open Food Facts](https://world.openfoodfacts.org), which is free and needs no key.
3. **Complete.** If a product is missing one value that can be worked out from the others, the app calculates it.
4. **Scale.** The database gives values per 100 g; you enter servings or grams and it's added to today's log.

**Package QR codes.** Some packages carry a QR code with a *GS1 Digital Link* that contains the same product code, and the app reads it just like the barcode. A QR code without a product (a promotion, a website) is skipped with a message. The check digit is also validated, so a blurry read never looks up the wrong product. On phones that support it, the viewfinder has a flashlight.

**Many local products are missing** from Open Food Facts (it has over a million from the United States and 364,000 from Spain, but about 19,000 from Mexico or 2,400 from Ecuador). When a product isn't found, you create it once by copying the package label, per serving or per 100 g, and the next scan is instant and works offline. The database is written by volunteers: if a value doesn't match the package, you can fix it from the product itself.

> The camera only works over HTTPS. On your phone, open the published site, not a local file.

## Publish your own copy

It's a static site with no build step: uploading the files is deploying.

**GitHub Pages:** fork the repo and, in *Settings → Pages*, choose the `main` branch and the `/ (root)` folder.

**Vercel**

```bash
npx vercel --prod
```

`vercel.json` already serves the service worker without caching and the catalog with long caching.

**Locally**

```bash
npx serve -l 4173 .
```

## Structure

```
index.html            shell and bottom bar
css/app.css           visual system (cream and wine, light and dark; Climate Crisis, Dela Gothic One and Figtree)
assets/               icons and local fonts, so it looks the same offline
js/app.js             hash routing, startup and recovery from the backup copy
js/store.js           state, saving and history queries
js/lib/               ui · idioma (ES/EN) · respaldo (IndexedDB) · instalar · escaner · modo
js/engine/            progression · coach · nutrition · timer · generator · chequeo
js/views/             one view per tab
js/data/              exercise catalog, clear names (nombres.js), translations (en.js), foods, splits
vendor/               ZXing (phones without a native reader) and ONNX Runtime Web (plate photo, MIT)
tools/build-dataset.mjs   rebuilds the catalog from the original repo
sw.js                 offline cache
```

The colours follow the system's light or dark mode, or the one chosen in Settings. Both palettes are variables at the top of `css/app.css`.

**Translating.** The code is written in Spanish and every visible text goes through `t('…')`. `js/data/en.js` maps each Spanish sentence to its English version; anything missing there shows in Spanish instead of breaking.

## Data and credits

Exercise data: [hasaneyldrm/exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset). Animations © [gymvisual.com](https://gymvisual.com/). Food data: [Open Food Facts](https://world.openfoodfacts.org) (ODbL license) and [USDA FoodData Central](https://fdc.nal.usda.gov).

## License

Open source under the [MIT](LICENSE) license: use it, copy it and change it however you like. The exercise data and animations have their own terms (see above).
