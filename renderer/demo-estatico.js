/*
 * Demo web estática de Vulpex Asistente para GitHub Pages (o ?demo=1 en local).
 * Intercepta /api/mensaje y /api/propuestas/:id/decidir y simula el servidor demo
 * en el navegador con los mismos datos ficticios del motor local.
 */
(function () {
  'use strict';

  const esGitHubPages = /(^|\.)github\.io$/i.test(location.hostname);
  const forzarDemo = new URLSearchParams(location.search).get('demo') === '1' || location.protocol === 'file:';
  if (!esGitHubPages && !forzarDemo) return;

  const VENTAS = {
    periodo: 'Noviembre 2026',
    moneda: 'USD',
    filas: [
      { linea: 'Línea A', zona: 'Norte', ingreso: 74200 },
      { linea: 'Línea B', zona: 'Centro', ingreso: 58650 },
      { linea: 'Línea C', zona: 'Sur', ingreso: 51400 },
    ],
  };
  const STOCK_CRITICO = [
    { producto: 'Cable de acero 1/2"', almacen: 'Almacén Central', stock: 8, minimo: 25 },
    { producto: 'Filtro hidráulico HF-7', almacen: 'Taller', stock: 3, minimo: 12 },
    { producto: 'Rodamiento 6205', almacen: 'Almacén Sur', stock: 5, minimo: 20 },
    { producto: 'Aceite ISO 46 (baldes)', almacen: 'Almacén Central', stock: 4, minimo: 10 },
  ];
  const EQUIPOS = [
    { equipo: 'Camión 01', estado: 'En taller', dias: 3, responsable: 'M. Torres' },
    { equipo: 'Cargador 02', estado: 'Operativo', dias: 0, responsable: 'L. Díaz' },
    { equipo: 'Excavadora 03', estado: 'En taller', dias: 7, responsable: 'R. Salas' },
    { equipo: 'Camioneta 04', estado: 'Operativo', dias: 0, responsable: 'P. Gómez' },
  ];

  function normalizar(texto) {
    return String(texto || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();
  }

  function formatoNumero(valor) {
    return new Intl.NumberFormat('es-PE', { maximumFractionDigits: 0 }).format(valor);
  }

  function responderVentas() {
    const total = VENTAS.filas.reduce((suma, fila) => suma + fila.ingreso, 0);
    return {
      herramienta: 'ventas_por_periodo',
      texto: `En ${VENTAS.periodo} las ventas suman ${formatoNumero(total)} ${VENTAS.moneda}. La Línea A concentra la mayor parte de los ingresos.`,
      tabla: {
        titulo: `Ventas por línea · ${VENTAS.periodo}`,
        columnas: ['Línea', 'Zona', `Ingresos (${VENTAS.moneda})`],
        filas: VENTAS.filas.map((f) => [f.linea, f.zona, formatoNumero(f.ingreso)]),
      },
    };
  }

  function responderStock() {
    return {
      herramienta: 'stock_critico',
      texto: `Hay ${STOCK_CRITICO.length} productos por debajo del stock mínimo. Los casos más urgentes son el Filtro hidráulico HF-7 y el Aceite ISO 46.`,
      tabla: {
        titulo: 'Productos con stock bajo el mínimo',
        columnas: ['Producto', 'Almacén', 'Stock', 'Mínimo'],
        filas: STOCK_CRITICO.map((s) => [s.producto, s.almacen, String(s.stock), String(s.minimo)]),
      },
    };
  }

  function responderEquipos(consulta) {
    const soloTaller = /taller|reparacion|mantenimiento|averi/.test(consulta);
    const lista = soloTaller ? EQUIPOS.filter((e) => e.estado === 'En taller') : EQUIPOS;
    return {
      herramienta: soloTaller ? 'equipos_en_taller' : 'estado_equipos',
      texto: soloTaller
        ? `Hay ${lista.length} equipos en taller. Excavadora 03 es el caso con más días acumulados.`
        : `La flota tiene ${EQUIPOS.length} equipos registrados: ${lista.filter((e) => e.estado === 'Operativo').length} operativos y ${lista.filter((e) => e.estado === 'En taller').length} en taller.`,
      tabla: {
        titulo: soloTaller ? 'Equipos en taller' : 'Estado de equipos',
        columnas: ['Equipo', 'Estado', 'Días en taller', 'Responsable'],
        filas: lista.map((e) => [e.equipo, e.estado, String(e.dias), e.responsable]),
      },
    };
  }

  function responderPropuesta() {
    const items = STOCK_CRITICO.slice(0, 3).map((s) => ({
      descripcion: s.producto,
      cantidad: Math.max(s.minimo - s.stock, s.minimo),
      motivo: `Stock ${s.stock} / mínimo ${s.minimo}`,
    }));
    return {
      herramienta: 'proponer_compra',
      texto: 'Preparé una propuesta de reposición para los productos con stock crítico. Queda pendiente de tu aprobación en la tarjeta.',
      propuesta: {
        titulo: 'Reposición de stock crítico',
        detalle: 'Borrador generado a partir de las alertas de almacén del periodo actual.',
        items,
      },
    };
  }

  function responderAyuda() {
    return {
      herramienta: null,
      texto: 'Soy un asistente de demostración. Puedo consultar ventas del mes, stock crítico, equipos en taller y crear una propuesta de reposición. Escribe, por ejemplo: "¿Cuánto vendimos este mes?"',
    };
  }

  function responder(texto) {
    const consulta = normalizar(texto);
    if (!consulta) return responderAyuda();
    if (/(propuesta|reponer|reposicion|comprar|compra)/.test(consulta)) return responderPropuesta();
    if (/(venta|vend|ingreso|factur)/.test(consulta)) return responderVentas();
    if (/(stock|inventario|almacen|critico|minimo)/.test(consulta)) return responderStock();
    if (/(equipo|taller|mantenimiento|reparacion|flota|vehiculo|averi)/.test(consulta)) return responderEquipos(consulta);
    return responderAyuda();
  }

  const propuestas = new Map();
  let secuenciaPropuesta = 0;
  const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function respuestaSse(texto) {
    const encoder = new TextEncoder();
    const resultado = responder(texto);
    const eventos = [['inicio', { herramienta: resultado.herramienta }]];
    if (resultado.propuesta) {
      secuenciaPropuesta += 1;
      const id = `PROP-${String(secuenciaPropuesta).padStart(4, '0')}`;
      resultado.propuesta = { id, estado: 'pendiente', ...resultado.propuesta };
      propuestas.set(id, resultado.propuesta);
    }
    const stream = new ReadableStream({
      async start(controller) {
        const emitir = (evento, datos) => controller.enqueue(encoder.encode(`event: ${evento}\ndata: ${JSON.stringify(datos)}\n\n`));
        for (const [evento, datos] of eventos) emitir(evento, datos);
        await esperar(260);
        if (resultado.herramienta) {
          emitir('herramienta', { nombre: resultado.herramienta });
          await esperar(260);
        }
        const partes = String(resultado.texto).match(/.{1,34}(\s|$)/g) || [resultado.texto];
        for (const parte of partes) {
          emitir('texto', { delta: parte });
          await esperar(120);
        }
        if (resultado.tabla) {
          await esperar(120);
          emitir('tabla', resultado.tabla);
        }
        if (resultado.propuesta) {
          await esperar(120);
          emitir('propuesta', resultado.propuesta);
        }
        emitir('fin', { ok: true });
        controller.close();
      },
    });
    return new Response(stream, {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' },
    });
  }

  const json = (datos, status = 200) =>
    new Response(JSON.stringify(datos), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
    });

  const fetchOriginal = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const url = new URL(typeof input === 'string' ? input : input && input.url ? input.url : String(input), location.href);
    if (!url.pathname.startsWith('/api/')) return fetchOriginal(input, init);
    const metodo = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    if (url.pathname === '/api/salud' && metodo === 'GET') {
      return json({ ok: true, modo: 'demo', nombre: 'Vulpex Asistente' });
    }
    if (url.pathname === '/api/mensaje' && metodo === 'POST') {
      let cuerpo = {};
      try {
        cuerpo = init && init.body ? JSON.parse(init.body) : await input.json();
      } catch {
        cuerpo = {};
      }
      const texto = typeof cuerpo.texto === 'string' ? cuerpo.texto.trim() : '';
      if (!texto || texto.length > 2000) return json({ error: 'texto-requerido' }, 400);
      return respuestaSse(texto);
    }
    const decisionRuta = url.pathname.match(/^\/api\/propuestas\/([\w-]+)\/decidir$/);
    if (decisionRuta && metodo === 'POST') {
      let cuerpo = {};
      try {
        cuerpo = init && init.body ? JSON.parse(init.body) : await input.json();
      } catch {
        return json({ error: 'json-invalido' }, 400);
      }
      if (cuerpo.decision !== 'aprobar' && cuerpo.decision !== 'rechazar') return json({ error: 'decision-invalida' }, 400);
      const propuesta = propuestas.get(decisionRuta[1]);
      if (!propuesta) return json({ error: 'propuesta-no-encontrada' }, 404);
      if (propuesta.estado !== 'pendiente') return json({ error: 'propuesta-ya-decidida', propuesta }, 409);
      propuesta.estado = cuerpo.decision === 'aprobar' ? 'aprobada' : 'rechazada';
      return json({ ok: true, propuesta });
    }
    return json({ error: 'no-encontrado' }, 404);
  };
})();
