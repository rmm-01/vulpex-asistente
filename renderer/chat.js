'use strict';

(() => {
  const $ = (selector) => document.querySelector(selector);
  const mensajes = $('#mensajes');
  const bienvenida = $('#bienvenida');
  const formulario = $('#formulario');
  const entrada = $('#entrada');
  const botonEnviar = $('#enviar');
  const toast = $('#toast');
  const plantillaLogo = $('#plantilla-logo');
  const botonVoz = $('#btn-voz');
  const botonLeer = $('#btn-leer');
  const ReconocimientoVoz = window.SpeechRecognition || window.webkitSpeechRecognition;

  let enviando = false;
  let temporizadorToast = null;
  let reconocimiento = null;
  let dictando = false;
  let textoDictado = null;
  let leerRespuestas = localStorage.getItem('vulpex_leer') !== '0';

  function actualizarBotonLeer() {
    botonLeer.classList.toggle('activo', leerRespuestas);
    botonLeer.textContent = leerRespuestas ? 'Leer: sí' : 'Leer: no';
    botonLeer.title = leerRespuestas ? 'Desactivar lectura en voz alta' : 'Activar lectura en voz alta';
    if (!leerRespuestas) window.speechSynthesis?.cancel();
  }

  function hablar(texto) {
    if (!leerRespuestas || !window.speechSynthesis || !texto?.trim()) return;
    window.speechSynthesis.cancel();
    const frase = new SpeechSynthesisUtterance(texto.trim());
    frase.lang = 'es-PE';
    frase.rate = 1.05;
    window.speechSynthesis.speak(frase);
  }

  function configurarVoz() {
    actualizarBotonLeer();
    botonLeer.addEventListener('click', () => {
      leerRespuestas = !leerRespuestas;
      localStorage.setItem('vulpex_leer', leerRespuestas ? '1' : '0');
      actualizarBotonLeer();
    });
    if (!ReconocimientoVoz) {
      botonVoz.disabled = true;
      botonVoz.title = 'El dictado por voz no está disponible en este entorno';
      return;
    }
    botonVoz.addEventListener('click', () => {
      if (dictando) {
        reconocimiento?.stop();
        return;
      }
      window.speechSynthesis?.cancel();
      reconocimiento = new ReconocimientoVoz();
      reconocimiento.lang = 'es-PE';
      reconocimiento.interimResults = true;
      reconocimiento.continuous = false;
      textoDictado = null;
      dictando = true;
      botonVoz.classList.add('activo');
      botonVoz.textContent = 'Escuchando';
      let parcial = '';
      reconocimiento.onresult = (evento) => {
        parcial = '';
        for (let i = evento.resultIndex; i < evento.results.length; i += 1) {
          parcial += evento.results[i][0].transcript;
          if (evento.results[i].isFinal) textoDictado = parcial.trim();
        }
        entrada.value = parcial.trim();
        ajustarAltura();
      };
      reconocimiento.onerror = () => avisar('No se pudo usar el micrófono.');
      reconocimiento.onend = () => {
        dictando = false;
        botonVoz.classList.remove('activo');
        botonVoz.textContent = 'Voz';
        const final = (textoDictado || entrada.value || '').trim();
        textoDictado = null;
        if (final) {
          entrada.value = final;
          ajustarAltura();
          enviar(final);
        }
      };
      try {
        reconocimiento.start();
      } catch {
        dictando = false;
        botonVoz.classList.remove('activo');
        botonVoz.textContent = 'Voz';
      }
    });
  }

  function avisar(texto) {
    toast.textContent = texto;
    toast.hidden = false;
    clearTimeout(temporizadorToast);
    temporizadorToast = setTimeout(() => {
      toast.hidden = true;
    }, 3200);
  }

  function desplazarAbajo() {
    mensajes.scrollTop = mensajes.scrollHeight;
  }

  function agregarBurbujaUsuario(texto) {
    const fila = document.createElement('div');
    fila.className = 'mensaje mensaje-usuario';
    const burbuja = document.createElement('div');
    burbuja.className = 'burbuja-usuario';
    burbuja.textContent = texto;
    fila.appendChild(burbuja);
    mensajes.appendChild(fila);
    desplazarAbajo();
  }

  function crearBurbujaAsistente() {
    const fila = document.createElement('div');
    fila.className = 'mensaje mensaje-asistente';
    fila.appendChild(plantillaLogo.content.cloneNode(true));

    const contenido = document.createElement('div');
    contenido.className = 'contenido-asistente';

    const herramienta = document.createElement('div');
    herramienta.className = 'herramienta';
    herramienta.hidden = true;

    const texto = document.createElement('div');
    texto.className = 'texto-respuesta';

    const extras = document.createElement('div');

    contenido.append(herramienta, texto, extras);
    fila.appendChild(contenido);
    mensajes.appendChild(fila);
    desplazarAbajo();

    return { fila, herramienta, texto, extras };
  }

  function crearTabla(datos) {
    const envoltorio = document.createElement('div');
    envoltorio.className = 'tabla-envoltorio';
    const tabla = document.createElement('table');
    if (datos.titulo) {
      const caption = document.createElement('caption');
      caption.textContent = datos.titulo;
      tabla.appendChild(caption);
    }
    const thead = document.createElement('thead');
    const filaCabecera = document.createElement('tr');
    for (const columna of datos.columnas || []) {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = String(columna);
      filaCabecera.appendChild(th);
    }
    thead.appendChild(filaCabecera);
    tabla.appendChild(thead);

    const tbody = document.createElement('tbody');
    for (const filaDatos of datos.filas || []) {
      const tr = document.createElement('tr');
      for (const celda of filaDatos) {
        const td = document.createElement('td');
        td.textContent = String(celda);
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    tabla.appendChild(tbody);
    envoltorio.appendChild(tabla);
    return envoltorio;
  }

  async function decidirPropuesta(id, decision, tarjeta) {
    const botones = tarjeta.querySelectorAll('button');
    botones.forEach((b) => { b.disabled = true; });
    const estado = tarjeta.querySelector('.propuesta-estado');
    estado.textContent = 'Procesando…';
    try {
      const respuesta = await fetch(`/api/propuestas/${encodeURIComponent(id)}/decidir`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision }),
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) throw new Error(datos.error || 'error');
      tarjeta.dataset.estado = datos.propuesta.estado;
      tarjeta.querySelector('.propuesta-etiqueta').textContent =
        datos.propuesta.estado === 'aprobada' ? 'Propuesta aprobada' : 'Propuesta rechazada';
      estado.textContent = datos.propuesta.estado === 'aprobada' ? 'Aprobada en modo demo' : 'Rechazada';
      avisar(datos.propuesta.estado === 'aprobada' ? 'Propuesta aprobada (demo).' : 'Propuesta rechazada.');
    } catch {
      estado.textContent = 'No se pudo procesar';
      botones.forEach((b) => { b.disabled = false; });
    }
  }

  function crearPropuesta(datos) {
    const tarjeta = document.createElement('article');
    tarjeta.className = 'propuesta';
    tarjeta.dataset.estado = datos.estado || 'pendiente';
    tarjeta.dataset.id = datos.id;

    const cabecera = document.createElement('div');
    cabecera.className = 'propuesta-cabecera';
    const etiqueta = document.createElement('div');
    etiqueta.className = 'propuesta-etiqueta';
    etiqueta.textContent = 'Propuesta pendiente';
    const titulo = document.createElement('h3');
    titulo.textContent = datos.titulo;
    const detalle = document.createElement('p');
    detalle.className = 'propuesta-detalle';
    detalle.textContent = datos.detalle;
    cabecera.append(etiqueta, titulo, detalle);

    const lista = document.createElement('ul');
    lista.className = 'propuesta-items';
    for (const item of datos.items || []) {
      const li = document.createElement('li');
      const descripcion = document.createElement('span');
      descripcion.textContent = `${item.descripcion} · ${item.cantidad} u. `;
      const motivo = document.createElement('small');
      motivo.textContent = item.motivo;
      li.append(descripcion, motivo);
      lista.appendChild(li);
    }

    const acciones = document.createElement('div');
    acciones.className = 'propuesta-acciones';
    const aprobar = document.createElement('button');
    aprobar.type = 'button';
    aprobar.className = 'btn-aprobar';
    aprobar.textContent = 'Aprobar';
    const rechazar = document.createElement('button');
    rechazar.type = 'button';
    rechazar.className = 'btn-rechazar';
    rechazar.textContent = 'Rechazar';
    const estado = document.createElement('span');
    estado.className = 'propuesta-estado';
    estado.textContent = 'Sin acciones reales';

    aprobar.addEventListener('click', () => decidirPropuesta(datos.id, 'aprobar', tarjeta));
    rechazar.addEventListener('click', () => decidirPropuesta(datos.id, 'rechazar', tarjeta));

    acciones.append(aprobar, rechazar, estado);
    tarjeta.append(cabecera);
    if ((datos.items || []).length) tarjeta.appendChild(lista);
    tarjeta.appendChild(acciones);
    return tarjeta;
  }

  function procesarEvento(bloque, burbuja) {
    const lineas = bloque.split(/\r?\n/);
    let evento = 'message';
    const datos = [];
    for (const linea of lineas) {
      if (linea.startsWith('event:')) evento = linea.slice(6).trim();
      else if (linea.startsWith('data:')) datos.push(linea.slice(5).trim());
    }
    if (!datos.length) return;
    let payload;
    try {
      payload = JSON.parse(datos.join('\n'));
    } catch {
      return;
    }

    if (evento === 'herramienta') {
      burbuja.herramienta.hidden = false;
      burbuja.herramienta.textContent = `herramienta: ${payload.nombre}`;
    } else if (evento === 'texto') {
      burbuja.texto.textContent += payload.delta || '';
      desplazarAbajo();
    } else if (evento === 'tabla') {
      burbuja.extras.appendChild(crearTabla(payload));
      desplazarAbajo();
    } else if (evento === 'propuesta') {
      burbuja.extras.appendChild(crearPropuesta(payload));
      desplazarAbajo();
    } else if (evento === 'error') {
      burbuja.texto.textContent += `\n${payload.mensaje || 'Error en la demostración.'}`;
    }
  }

  async function enviar(textoCrudo) {
    const texto = String(textoCrudo || '').trim();
    if (!texto || enviando) return;
    window.speechSynthesis?.cancel();
    enviando = true;
    botonEnviar.disabled = true;
    bienvenida.classList.add('oculto');
    agregarBurbujaUsuario(texto);
    entrada.value = '';
    ajustarAltura();
    const burbuja = crearBurbujaAsistente();

    try {
      const respuesta = await fetch('/api/mensaje', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texto }),
      });
      if (!respuesta.ok || !respuesta.body) throw new Error('respuesta-invalida');
      const lector = respuesta.body.getReader();
      const decodificador = new TextDecoder();
      let restante = '';
      while (true) {
        const { value, done } = await lector.read();
        if (done) break;
        restante += decodificador.decode(value, { stream: true });
        let indice;
        while ((indice = restante.indexOf('\n\n')) >= 0) {
          const bloque = restante.slice(0, indice);
          restante = restante.slice(indice + 2);
          procesarEvento(bloque, burbuja);
        }
      }
      if (restante.trim()) procesarEvento(restante, burbuja);
      hablar(burbuja.texto.textContent);
    } catch {
      burbuja.texto.textContent = 'No pude conectar con el motor de demostración local. Vuelve a intentarlo.';
    } finally {
      enviando = false;
      botonEnviar.disabled = false;
      entrada.focus();
    }
  }

  function ajustarAltura() {
    entrada.style.height = 'auto';
    entrada.style.height = `${Math.min(entrada.scrollHeight, 130)}px`;
  }

  function reiniciarConversacion() {
    if (enviando) return;
    window.speechSynthesis?.cancel();
    mensajes.querySelectorAll('.mensaje').forEach((nodo) => nodo.remove());
    bienvenida.classList.remove('oculto');
    entrada.value = '';
    ajustarAltura();
    entrada.focus();
  }

  configurarVoz();

  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    enviar(entrada.value);
  });

  entrada.addEventListener('input', ajustarAltura);
  entrada.addEventListener('keydown', (evento) => {
    if (evento.key === 'Enter' && !evento.shiftKey && !evento.isComposing) {
      evento.preventDefault();
      enviar(entrada.value);
    }
  });

  document.addEventListener('click', (evento) => {
    const botonConsulta = evento.target.closest('[data-consulta]');
    if (botonConsulta) {
      enviar(botonConsulta.dataset.consulta);
      return;
    }
    if (evento.target.closest('#btn-nuevo') || evento.target.closest('#btn-nuevo-compacto')) {
      reiniciarConversacion();
      return;
    }
    if (evento.target.closest('#btn-aviso')) {
      window.vulpex?.notificar({
        tipo: 'alerta',
        titulo: 'Documento por vencer',
        texto: 'La orden de compra OC-2045 vence en 2 días.',
      });
      avisar('Aviso enviado al orbe nativo.');
      return;
    }
    if (evento.target.closest('#btn-ocultar')) {
      window.vulpex?.ocultar();
      return;
    }
    if (evento.target.closest('#btn-tamano')) {
      window.vulpex?.alternarTamano();
    }
  });

  function aplicarModo(modo) {
    const esExpandido = modo === 'expandido';
    document.body.dataset.modo = esExpandido ? 'expandido' : 'compacto';
    const boton = $('#btn-tamano');
    boton.textContent = esExpandido ? '⤡' : '⤢';
    boton.title = esExpandido ? 'Ventana compacta' : 'Ampliar ventana';
    boton.setAttribute('aria-label', boton.title);
    const nuevoCompacto = $('#btn-nuevo-compacto');
    if (nuevoCompacto) nuevoCompacto.hidden = esExpandido;
  }

  window.vulpex?.alCambiarModo(aplicarModo);
  window.vulpex?.alNuevoChat(reiniciarConversacion);

  (async () => {
    if (window.vulpex) {
      try {
        const info = await window.vulpex.info();
        aplicarModo(info.modo);
        $('#info-version').textContent = `${info.nombre} v${info.version} · demo local`;
      } catch {
        aplicarModo('compacto');
      }
    } else {
      document.body.dataset.modo = 'expandido';
      const btnTamano = $('#btn-tamano');
      const btnOcultar = $('#btn-ocultar');
      if (btnTamano) btnTamano.hidden = true;
      if (btnOcultar) btnOcultar.hidden = true;
      const btnAviso = $('#btn-aviso');
      if (btnAviso) btnAviso.hidden = true;
      const pie = $('#info-version');
      if (pie) pie.textContent = 'Demo web local · sin Electron';
    }
    entrada.focus();
  })();
})();
