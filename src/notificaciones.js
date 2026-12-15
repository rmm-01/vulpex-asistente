'use strict';

const TIPOS = new Set(['alerta', 'propuesta', 'info']);
const PRIORIDAD = { alerta: 3, propuesta: 2, info: 1 };
const COLORES = { alerta: '#ff5b6e', propuesta: '#f5a524', info: '#46c7ff', reposo: '#5b8cff' };
const MAXIMO = 50;

function crearEstadoNotificaciones() {
  return { noLeidas: [], leidas: [], secuencia: 0 };
}

function normalizarAviso(aviso) {
  if (!aviso || typeof aviso !== 'object') return null;
  const titulo = typeof aviso.titulo === 'string' ? aviso.titulo.trim().slice(0, 80) : '';
  const texto = typeof aviso.texto === 'string' ? aviso.texto.trim().slice(0, 240) : '';
  if (!titulo) return null;
  return {
    tipo: TIPOS.has(aviso.tipo) ? aviso.tipo : 'info',
    titulo,
    texto,
  };
}

function agregarNotificacion(estado, entrada, ahora = Date.now()) {
  const aviso = normalizarAviso(entrada);
  if (!aviso) return null;
  estado.secuencia += 1;
  const item = { ...aviso, id: String(estado.secuencia), fecha: ahora, leida: false };
  estado.noLeidas.unshift(item);
  return item;
}

function marcarTodasLeidas(estado) {
  if (!estado.noLeidas.length) return estado;
  const leidas = estado.noLeidas.map((n) => ({ ...n, leida: true }));
  estado.leidas = [...leidas, ...estado.leidas].slice(0, MAXIMO);
  estado.noLeidas = [];
  return estado;
}

function resumenNotificaciones(estado) {
  const cantidad = estado.noLeidas.length;
  const ultima = estado.noLeidas[0] || estado.leidas[0] || null;
  let tipoPrincipal = null;
  let prioridad = 0;
  for (const n of estado.noLeidas) {
    const p = PRIORIDAD[n.tipo] || 0;
    if (p > prioridad) {
      prioridad = p;
      tipoPrincipal = n.tipo;
    }
  }
  return {
    cantidad,
    tipoPrincipal,
    color: COLORES[tipoPrincipal] || COLORES.reposo,
    ultima,
  };
}

module.exports = {
  COLORES,
  crearEstadoNotificaciones,
  normalizarAviso,
  agregarNotificacion,
  marcarTodasLeidas,
  resumenNotificaciones,
};
