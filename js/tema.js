/**
 * Claro u oscuro. Va suelto y antes que los estilos para que la app no se pinte
 * primero en un color y luego en otro.
 *
 * No basta con el CSS: en iOS, una app añadida a la pantalla de inicio se queda
 * con el modo que tenía al abrirse (bugs 262212 y 266853 de WebKit). Por eso se
 * vuelve a preguntar cada vez que regresas a ella y se puede fijar en Ajustes.
 */
(function () {
  var CLAVE = 'forja.tema';
  var FONDO = { claro: '#ead9b8', oscuro: '#170b0c' };

  function elegido() {
    try { var v = localStorage.getItem(CLAVE); return FONDO[v] ? v : 'auto'; } catch (e) { return 'auto'; }
  }
  function aplicar() {
    var v = elegido();
    if (v === 'auto') v = matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro';
    if (document.documentElement.dataset.tema === v) return;
    document.documentElement.dataset.tema = v;
    document.querySelector('meta[name="theme-color"]').content = FONDO[v];
  }

  window.tema = {
    elegido: elegido,
    elegir: function (v) {
      try { localStorage.setItem(CLAVE, v); } catch (e) { /* sin permiso para guardar: vale hasta que se cierre */ }
      aplicar();
    },
  };

  aplicar();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aplicar);
  addEventListener('pageshow', aplicar);
  addEventListener('focus', aplicar);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    aplicar();
    setTimeout(aplicar, 400);   // iOS a veces tarda en enterarse al volver
  });
}());
