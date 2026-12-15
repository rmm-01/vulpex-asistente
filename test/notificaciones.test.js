'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  crearEstadoNotificaciones,
  normalizarAviso,
  agregarNotificacion,
  marcarTodasLeidas,
  resumenNotificaciones,
} = require('../src/notificaciones');

test('normaliza avisos y descarta entradas sin título', () => {
  assert.equal(normalizarAviso(null), null);
  assert.equal(normalizarAviso({ titulo: '   ' }), null);
  assert.deepEqual(normalizarAviso({ tipo: 'desconocido', titulo: ' Hola ', texto: ' Mundo ' }), {
    tipo: 'info',
    titulo: 'Hola',
    texto: 'Mundo',
  });
});

test('acumula no leídas y prioriza color por tipo', () => {
  const estado = crearEstadoNotificaciones();
  agregarNotificacion(estado, { tipo: 'info', titulo: 'Uno' }, 1);
  agregarNotificacion(estado, { tipo: 'propuesta', titulo: 'Dos' }, 2);
  let resumen = resumenNotificaciones(estado);
  assert.equal(resumen.cantidad, 2);
  assert.equal(resumen.tipoPrincipal, 'propuesta');
  assert.equal(resumen.ultima.titulo, 'Dos');
  assert.equal(resumen.color, '#f5a524');

  agregarNotificacion(estado, { tipo: 'alerta', titulo: 'Tres' }, 3);
  resumen = resumenNotificaciones(estado);
  assert.equal(resumen.tipoPrincipal, 'alerta');
  assert.equal(resumen.color, '#ff5b6e');
});

test('marcar leídas vacía badge y conserva la última', () => {
  const estado = crearEstadoNotificaciones();
  agregarNotificacion(estado, { tipo: 'info', titulo: 'Uno' }, 1);
  agregarNotificacion(estado, { tipo: 'alerta', titulo: 'Dos' }, 2);
  marcarTodasLeidas(estado);
  const resumen = resumenNotificaciones(estado);
  assert.equal(resumen.cantidad, 0);
  assert.equal(resumen.color, '#5b8cff');
  assert.equal(resumen.ultima.titulo, 'Dos');
  assert.equal(estado.leidas.length, 2);
});
