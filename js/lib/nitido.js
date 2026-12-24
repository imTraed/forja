/**
 * Los gifs miden 180 píxeles y un móvil los enseña a 900: estirados se ven
 * borrosos. Aquí se abren, y cada fotograma se amplía en la gráfica del propio
 * teléfono afinando los bordes. Los archivos no se tocan, y si algo falla se
 * queda el gif de siempre.
 */
import { abrirGif } from './gif.js';

const MAXIMO = 960;
const GUARDADOS = 3;
const abiertos = new Map();   // dirección → fotogramas
const lienzos = new WeakMap();   // <img> → su lienzo
const vivos = new Set();

/* ---------- La gráfica ---------- */

const VERTICES = 'attribute vec2 p; varying vec2 v; void main() { v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }';

/** Primera pasada: amplía con una curva bicúbica, que no deja escalones. */
const AMPLIAR = `precision highp float; varying vec2 v; uniform sampler2D t; uniform vec2 n;
vec4 w(float x) { return vec4(((-.5*x+1.)*x-.5)*x, (1.5*x-2.5)*x*x+1., ((-1.5*x+2.)*x+.5)*x, (.5*x-.5)*x*x); }
void main() {
  vec2 q = v * n - .5, f = fract(q); q -= f; vec4 a = w(f.x), b = w(f.y); vec3 s = vec3(0.);
  for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) {
    float k = (i == 0 ? a.x : i == 1 ? a.y : i == 2 ? a.z : a.w) * (j == 0 ? b.x : j == 1 ? b.y : j == 2 ? b.z : b.w);
    s += k * texture2D(t, (q + vec2(float(i), float(j)) - .5) / n).rgb;
  }
  gl_FragColor = vec4(s, 1.);
}`;

/**
 * Segunda pasada: mira hacia dónde va cada línea y la alisa a lo largo, no a lo
 * ancho. Quita los escalones de las diagonales sin emborronar el dibujo.
 */
const ALISAR = `precision highp float; varying vec2 v; uniform sampler2D t; uniform vec2 n;
float l(vec2 p) { return dot(texture2D(t, p).rgb, vec3(.3, .59, .11)); }
void main() {
  vec2 u = 1. / n; float xx = 0., yy = 0., xy = 0.;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 o = vec2(float(i), float(j)) * .8, p = v + o * u;
    vec2 g = vec2(l(p + vec2(.6, 0.) * u) - l(p - vec2(.6, 0.) * u), l(p + vec2(0., .6) * u) - l(p - vec2(0., .6) * u));
    float k = exp(-dot(o, o) * .45); xx += k * g.x * g.x; yy += k * g.y * g.y; xy += k * g.x * g.y;
  }
  float d = sqrt((xx - yy) * (xx - yy) + 4. * xy * xy), coh = d / (xx + yy + .002);
  float a = .5 * atan(2. * xy, xx - yy); vec2 s = vec2(-sin(a), cos(a)) * u * coh * coh * .55;
  vec3 c = texture2D(t, v).rgb; float m = 1.;
  for (int i = 1; i <= 4; i++) {
    float q = float(i), k = exp(-q * q * .11); c += k * (texture2D(t, v + s * q).rgb + texture2D(t, v - s * q).rgb); m += 2. * k;
  }
  gl_FragColor = vec4(c / m, 1.);
}`;

/**
 * Tercera pasada: busca dónde está el centro de cada borde y toma el color un
 * poco más allá, así el borde se estrecha en vez de quedarse difuminado.
 */
const AFINAR = `precision highp float; varying vec2 v; uniform sampler2D t; uniform vec2 n;
float l(vec2 p) { return dot(texture2D(t, p).rgb, vec3(.3, .59, .11)); }
float e(vec2 p, vec2 d) { return length(vec2(l(p + vec2(d.x, 0.)) - l(p - vec2(d.x, 0.)), l(p + vec2(0., d.y)) - l(p - vec2(0., d.y)))); }
void main() {
  vec2 d = .55 / n, g = .5 / n;
  vec2 h = vec2(e(v + vec2(g.x, 0.), d) - e(v - vec2(g.x, 0.), d), e(v + vec2(0., g.y), d) - e(v - vec2(0., g.y), d));
  vec2 m = -h * 1.5; float k = length(m); if (k > .5) m *= .5 / k;
  vec2 q = v + m / n; vec3 c = texture2D(t, q).rgb;
  vec2 r = .6 / n;
  vec3 a = texture2D(t, q + vec2(r.x, 0.)).rgb, b = texture2D(t, q - vec2(r.x, 0.)).rgb, x = texture2D(t, q + vec2(0., r.y)).rgb, y = texture2D(t, q - vec2(0., r.y)).rgb;
  vec3 lo = min(c, min(min(a, b), min(x, y))), hi = max(c, max(max(a, b), max(x, y)));
  gl_FragColor = vec4(clamp(c + (c - (a + b + x + y) * .25) * .9, lo, hi), 1.);
}`;

let grafica;

function prepararGrafica() {
  if (grafica !== undefined) return grafica;
  grafica = null;
  const lienzo = document.createElement('canvas');
  const gl = lienzo.getContext('webgl', { antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const programa = (fuente) => {
    const p = gl.createProgram();
    for (const [tipo, codigo] of [[gl.VERTEX_SHADER, VERTICES], [gl.FRAGMENT_SHADER, fuente]]) {
      const s = gl.createShader(tipo);
      gl.shaderSource(s, codigo);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'p');
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? { p, n: gl.getUniformLocation(p, 'n') } : null;
  };
  const textura = () => {
    const x = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, x);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return x;
  };
  const ampliar = programa(AMPLIAR);
  const alisar = programa(ALISAR);
  const afinar = programa(AFINAR);
  if (!ampliar || !alisar || !afinar) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const origen = textura();
  // Dos pasos intermedios: lo que sale de uno entra en el siguiente.
  const pasos = [0, 1].map(() => ({ textura: textura(), marco: gl.createFramebuffer() }));
  // Si el sistema retira la gráfica, vuelven los gifs normales.
  lienzo.addEventListener('webglcontextlost', () => { grafica = null; [...vivos].forEach(soltar); });
  grafica = { gl, lienzo, ampliar, alisar, afinar, origen, pasos, an: 0, al: 0 };
  return grafica;
}

function dibujar(destino, gif, i) {
  const { gl, lienzo, ampliar, alisar, afinar, origen, pasos } = grafica;
  const { width: an, height: al } = destino.c.canvas;
  if (lienzo.width !== an || lienzo.height !== al) { lienzo.width = an; lienzo.height = al; }
  if (grafica.an !== an || grafica.al !== al) {
    pasos.forEach((p) => {
      gl.bindTexture(gl.TEXTURE_2D, p.textura);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, an, al, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, p.marco);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, p.textura, 0);
    });
    grafica.an = an;
    grafica.al = al;
  }
  gl.viewport(0, 0, an, al);
  gl.bindTexture(gl.TEXTURE_2D, origen);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gif.ancho, gif.alto, 0, gl.RGBA, gl.UNSIGNED_BYTE, gif.cuadros[i].px);
  const pasada = (programa, entra, sale) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, sale);
    gl.bindTexture(gl.TEXTURE_2D, entra);
    gl.useProgram(programa.p);
    gl.uniform2f(programa.n, gif.ancho, gif.alto);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  pasada(ampliar, origen, pasos[0].marco);
  pasada(alisar, pasos[0].textura, pasos[1].marco);
  pasada(afinar, pasos[1].textura, null);
  // La gráfica cuenta las filas desde abajo.
  destino.c.setTransform(1, 0, 0, -1, 0, al);
  destino.c.drawImage(lienzo, 0, 0);
}

/* ---------- Reproducir ---------- */

let andando = false;

function paso(ahora) {
  andando = false;
  for (const d of vivos) {
    if (!d.img.isConnected) { vivos.delete(d); d.lienzo.remove(); continue; }
    if (ahora < d.toca) continue;
    try { dibujar(d, d.gif, d.i); } catch { soltar(d); continue; }
    d.toca = Math.max(d.toca + d.gif.cuadros[d.i].ms, ahora);
    d.i = (d.i + 1) % d.gif.cuadros.length;
  }
  andar();
}
function andar() {
  if (andando || !vivos.size) return;
  andando = true;
  requestAnimationFrame(paso);
}

function soltar(d) {
  vivos.delete(d);
  d.lienzo.remove();
  d.img.classList.remove('con-lienzo');
  lienzos.delete(d.img);
}

async function gifAbierto(src) {
  if (!abiertos.has(src)) {
    abiertos.set(src, fetch(src).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('gif')))).then((b) => abrirGif(new Uint8Array(b))));
    if (abiertos.size > GUARDADOS) abiertos.delete(abiertos.keys().next().value);
  }
  return abiertos.get(src).catch((e) => { abiertos.delete(src); throw e; });
}

async function mejorar(img) {
  if (!img.isConnected) return;
  let d = lienzos.get(img);
  if (!d) {
    if (!prepararGrafica()) return;
    const { src } = img;
    let gif;
    try { gif = await gifAbierto(src); } catch { return; }
    if (!grafica || !img.isConnected || img.src !== src || lienzos.has(img)) return;
    const caja = img.getBoundingClientRect();
    const escala = Math.min(MAXIMO / gif.ancho, Math.max(1, ((Math.min(caja.width, caja.height) || 320) * devicePixelRatio) / Math.min(gif.ancho, gif.alto)));
    const lienzo = document.createElement('canvas');
    lienzo.className = 'gif-nitido';
    lienzo.setAttribute('aria-hidden', 'true');
    lienzo.width = Math.round(gif.ancho * escala);
    lienzo.height = Math.round(gif.alto * escala);
    d = { img, lienzo, gif, i: 0, toca: 0, c: lienzo.getContext('2d') };
    lienzos.set(img, d);
    try { dibujar(d, gif, 0); } catch { return; }
  }
  img.after(d.lienzo);
  img.classList.add('con-lienzo');
  vivos.add(d);
  andar();
}

/** Vigila la app: cada animación que aparece se cambia por su versión nítida. */
export function afinarGifs() {
  const mirar = (nodo) => {
    if (nodo.nodeType !== 1) return;
    const lista = nodo.matches('img[src*=".gif"]') ? [nodo] : nodo.querySelectorAll('img[src*=".gif"]');
    lista.forEach((img) => (img.complete && img.naturalWidth ? mejorar(img) : img.addEventListener('load', () => mejorar(img), { once: true })));
  };
  new MutationObserver((cambios) => cambios.forEach((c) => c.addedNodes.forEach(mirar))).observe(document.body, { childList: true, subtree: true });
  mirar(document.body);
}
