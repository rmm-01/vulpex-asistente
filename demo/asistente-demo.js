'use strict';

const { VENTAS, STOCK_CRITICO, EQUIPOS } = require('./datos');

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
  const tabla = {
    titulo: `Ventas por línea · ${VENTAS.periodo}`,
    columnas: ['Línea', 'Zona', `Ingresos (${VENTAS.moneda})`],
    filas: VENTAS.filas.map((f) => [f.linea, f.zona, formatoNumero(f.ingreso)]),
  };
  return {
    herramienta: 'ventas_por_periodo',
    texto: `En ${VENTAS.periodo} las ventas suman ${formatoNumero(total)} ${VENTAS.moneda}. La Línea A concentra la mayor parte de los ingresos.`,
    tabla,
  };
}

function responderStock() {
  const tabla = {
    titulo: 'Productos con stock bajo el mínimo',
    columnas: ['Producto', 'Almacén', 'Stock', 'Mínimo'],
    filas: STOCK_CRITICO.map((s) => [s.producto, s.almacen, String(s.stock), String(s.minimo)]),
  };
  return {
    herramienta: 'stock_critico',
    texto: `Hay ${STOCK_CRITICO.length} productos por debajo del stock mínimo. Los casos más urgentes son el Filtro hidráulico HF-7 y el Aceite ISO 46.`,
    tabla,
  };
}

function responderEquipos(consulta) {
  const soloTaller = /taller|reparacion|mantenimiento|averi/.test(consulta);
  const lista = soloTaller ? EQUIPOS.filter((e) => e.estado === 'En taller') : EQUIPOS;
  const tabla = {
    titulo: soloTaller ? 'Equipos en taller' : 'Estado de equipos',
    columnas: ['Equipo', 'Estado', 'Días en taller', 'Responsable'],
    filas: lista.map((e) => [e.equipo, e.estado, String(e.dias), e.responsable]),
  };
  return {
    herramienta: soloTaller ? 'equipos_en_taller' : 'estado_equipos',
    texto: soloTaller
      ? `Hay ${lista.length} equipos en taller. Excavadora 03 es el caso con más días acumulados.`
      : `La flota tiene ${EQUIPOS.length} equipos registrados: ${lista.filter((e) => e.estado === 'Operativo').length} operativos y ${lista.filter((e) => e.estado === 'En taller').length} en taller.`,
    tabla,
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
    texto:
      'Soy un asistente de demostración. Puedo consultar ventas del mes, stock crítico, equipos en taller y crear una propuesta de reposición. Escribe, por ejemplo: "¿Cuánto vendimos este mes?"',
  };
}

function responder(texto) {
  const consulta = normalizar(texto);
  if (!consulta) return responderAyuda();
  if (/(propuesta|reponer|reposicion|comprar|compra)/.test(consulta)) return responderPropuesta();
  if (/(venta|vend|ingreso|factur)/.test(consulta)) return responderVentas();
  if (/(stock|inventario|almacen|critico|minimo)/.test(consulta)) return responderStock();
  if (/(equipo|taller|mantenimiento|reparacion|flota|vehiculo|averi)/.test(consulta)) {
    return responderEquipos(consulta);
  }
  return responderAyuda();
}

module.exports = { normalizar, responder };
