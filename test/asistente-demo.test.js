'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { responder, normalizar } = require('../demo/asistente-demo');

test('normaliza tildes y mayúsculas', () => {
  assert.equal(normalizar('  ¿QUÉ stock Crítico? '), '¿que stock critico?');
});

test('responde ventas con tabla y total', () => {
  const r = responder('¿Cuánto vendimos este mes?');
  assert.equal(r.herramienta, 'ventas_por_periodo');
  assert.equal(r.tabla.filas.length, 3);
  assert.match(r.texto, /184,250/);
});

test('responde stock crítico sin tildes', () => {
  const r = responder('productos con stock critico');
  assert.equal(r.herramienta, 'stock_critico');
  assert.equal(r.tabla.filas.length, 4);
});

test('filtra equipos en taller', () => {
  const r = responder('¿Qué equipos están en taller?');
  assert.equal(r.herramienta, 'equipos_en_taller');
  assert.equal(r.tabla.filas.length, 2);
  assert.ok(r.tabla.filas.every((fila) => fila[1] === 'En taller'));
});

test('crea propuesta de reposición con items', () => {
  const r = responder('Genera una propuesta para reponer stock');
  assert.equal(r.herramienta, 'proponer_compra');
  assert.equal(r.propuesta.items.length, 3);
  assert.ok(r.propuesta.items.every((item) => item.cantidad > 0));
});

test('consulta desconocida devuelve ayuda', () => {
  const r = responder('hola');
  assert.equal(r.herramienta, null);
  assert.match(r.texto, /demostración/);
});
