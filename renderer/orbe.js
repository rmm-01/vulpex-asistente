'use strict';

(() => {
  const parametros = new URLSearchParams(window.location.search);
  const vista = parametros.get('vista') === 'globo' ? 'globo' : 'orbe';
  document.body.dataset.vista = vista;

  const bridge = window.vulpexOrbe;
  const vistaOrbe = document.getElementById('vista-orbe');
  const vistaGlobo = document.getElementById('vista-globo');

  if (vista === 'orbe') {
    vistaGlobo.hidden = true;
    vistaOrbe.hidden = false;
    const orbe = document.getElementById('orbe');
    const badge = document.getElementById('badge');

    const pintar = (resumen) => {
      const color = resumen?.color || '#5b8cff';
      document.documentElement.style.setProperty('--color-orbe', color);
      const cantidad = Number(resumen?.cantidad || 0);
      badge.hidden = cantidad === 0;
      badge.textContent = cantidad > 99 ? '99+' : String(cantidad);
      orbe.title = cantidad > 0
        ? `${resumen.ultima?.titulo || 'Avisos'} · ${cantidad} sin leer`
        : 'Abrir Vulpex Asistente';
    };

    orbe.addEventListener('click', () => bridge?.abrir());
    orbe.addEventListener('mouseenter', () => bridge?.hover(true));
    orbe.addEventListener('mouseleave', () => bridge?.hover(false));

    bridge?.alEstado(pintar);
    bridge?.estado().then(pintar).catch(() => {});
  } else {
    vistaOrbe.hidden = true;
    vistaGlobo.hidden = false;
    const titulo = document.getElementById('globo-titulo');
    const texto = document.getElementById('globo-texto');
    const barra = document.querySelector('.globo-barra');

    bridge?.alAviso((aviso) => {
      if (!aviso) return;
      titulo.textContent = aviso.titulo || 'Vulpex Asistente';
      texto.textContent = aviso.texto || '';
      const colores = { alerta: '#ff5b6e', propuesta: '#f5a524', info: '#46c7ff' };
      barra.style.background = colores[aviso.tipo] || '#5b8cff';
    });
  }
})();
