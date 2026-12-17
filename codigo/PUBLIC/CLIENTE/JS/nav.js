(function () {
  'use strict';
  var header = document.querySelector('.nav');
  var burger = document.querySelector('.nav__burger');
  var menu = document.getElementById('menu-principal');
  if (!header || !burger || !menu) return;

  var MOBILE = window.matchMedia('(max-width: 900px)');

  function abrir(estado) {
    header.classList.toggle('nav--abierto', estado);
    burger.setAttribute('aria-expanded', String(estado));
    burger.setAttribute('aria-label', estado ? 'Cerrar menú' : 'Abrir menú');
    burger.innerHTML = estado ? '&#10005;' : '&#9776;';
  }

  burger.addEventListener('click', function () {
    abrir(!header.classList.contains('nav--abierto'));
  });

  // Al pulsar un enlace del menú (ancla o página) se cierra
  menu.addEventListener('click', function (e) {
    if (e.target.closest('a')) abrir(false);
  });

  // Al tocar fuera de la cabecera se cierra
  document.addEventListener('click', function (e) {
    if (header.classList.contains('nav--abierto') && !header.contains(e.target)) abrir(false);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && header.classList.contains('nav--abierto')) {
      abrir(false);
      burger.focus();
    }
  });

  // Si se pasa a escritorio con el menú abierto, se restablece
  var alCambiar = function (e) { if (!e.matches) abrir(false); };
  if (MOBILE.addEventListener) MOBILE.addEventListener('change', alCambiar);
  else MOBILE.addListener(alCambiar);
})();
