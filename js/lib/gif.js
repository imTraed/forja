/** Abre un gif y devuelve sus fotogramas ya compuestos, en RGBA. */
export function abrirGif(b) {
  let p = 6;
  const u16 = () => { const v = b[p] | (b[p + 1] << 8); p += 2; return v; };
  if (b[0] !== 71 || b[1] !== 73 || b[2] !== 70) throw new Error('no es un gif');
  const ancho = u16();
  const alto = u16();
  const marcas = b[p];
  p += 3;
  const paleta = (bits) => { const x = b.subarray(p, p + 3 * (2 << bits)); p += x.length; return x; };
  const general = marcas & 128 ? paleta(marcas & 7) : null;
  const saltar = () => { while (b[p]) p += b[p] + 1; p += 1; };

  const lienzo = new Uint8Array(ancho * alto * 4).fill(255);
  const cuadros = [];
  let ms = 100;
  let hueco = -1;
  let despues = 0;

  while (p < b.length) {
    const tipo = b[p];
    p += 1;
    if (tipo === 0x3b) break;
    if (tipo === 0x21) {
      const clase = b[p];
      p += 1;
      if (clase === 0xf9) {
        const m = b[p + 1];
        ms = (b[p + 2] | (b[p + 3] << 8)) * 10;
        if (ms < 20) ms = 100;   // como hacen los navegadores
        hueco = m & 1 ? b[p + 4] : -1;
        despues = (m >> 2) & 7;
      }
      saltar();
      continue;
    }
    if (tipo !== 0x2c) throw new Error('gif dañado');
    const x0 = u16();
    const y0 = u16();
    const an = u16();
    const al = u16();
    const m = b[p];
    p += 1;
    const colores = m & 128 ? paleta(m & 7) : general;
    const minimo = b[p];
    p += 1;
    const indices = descomprimir(minimo, an * al);
    const antes = despues === 3 ? lienzo.slice() : null;
    const filas = m & 64 ? entrelazado(al) : null;
    for (let y = 0, k = 0; y < al; y++) {
      let o = ((y0 + (filas ? filas[y] : y)) * ancho + x0) * 4;
      for (let x = 0; x < an; x++, k++, o += 4) {
        const c = indices[k];
        if (c === hueco) continue;
        lienzo[o] = colores[c * 3];
        lienzo[o + 1] = colores[c * 3 + 1];
        lienzo[o + 2] = colores[c * 3 + 2];
      }
    }
    cuadros.push({ px: lienzo.slice(), ms });
    if (antes) lienzo.set(antes);
    else if (despues === 2) for (let y = y0; y < y0 + al; y++) lienzo.fill(255, (y * ancho + x0) * 4, (y * ancho + x0 + an) * 4);
    hueco = -1;
    despues = 0;
  }
  if (!cuadros.length) throw new Error('gif vacío');
  return { ancho, alto, cuadros };

  /** LZW: cada código es una tira de píxeles ya vista más uno nuevo. */
  function descomprimir(minimo, total) {
    const sal = new Uint8Array(total);
    const previo = new Uint16Array(4096);
    const ultimo = new Uint8Array(4096);
    const pila = new Uint8Array(4097);
    const limpiar = 1 << minimo;
    for (let i = 0; i < limpiar; i++) ultimo[i] = i;
    let bits = minimo + 1;
    let sig = limpiar + 2;
    let viejo = -1;
    let primero = 0;
    let datos = 0;
    let n = 0;
    let o = 0;
    let resto = b[p];
    p += 1;
    while (resto) {
      datos |= b[p] << n;
      p += 1;
      n += 8;
      resto -= 1;
      if (!resto) { resto = b[p]; p += 1; }
      while (n >= bits) {
        const codigo = datos & ((1 << bits) - 1);
        datos >>= bits;
        n -= bits;
        if (codigo === limpiar) { bits = minimo + 1; sig = limpiar + 2; viejo = -1; continue; }
        if (codigo === limpiar + 1) { if (resto) { p += resto; saltar(); } return sal; }
        let c = codigo;
        let k = 0;
        if (viejo >= 0 && codigo >= sig) { pila[k++] = primero; c = viejo; }
        while (c > limpiar) { pila[k++] = ultimo[c]; c = previo[c]; }
        primero = ultimo[c];
        pila[k++] = primero;
        while (k && o < total) sal[o++] = pila[--k];
        if (viejo >= 0 && sig < 4096) {
          previo[sig] = viejo;
          ultimo[sig] = primero;
          sig += 1;
          if (sig === 1 << bits && bits < 12) bits += 1;
        }
        viejo = codigo;
      }
    }
    return sal;
  }

  function entrelazado(al) {
    const f = [];
    for (const [ini, paso] of [[0, 8], [4, 8], [2, 4], [1, 2]]) for (let y = ini; y < al; y += paso) f.push(y);
    return f;
  }
}
