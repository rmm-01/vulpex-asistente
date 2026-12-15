'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { iniciarServidor } = require('../demo/servidor');

let servidor;

before(async () => {
  servidor = await iniciarServidor({ puerto: 0, demora: 0 });
});

after(async () => {
  await servidor.cerrar();
});

function parsearSse(texto) {
  return texto
    .trim()
    .split('\n\n')
    .filter(Boolean)
    .map((bloque) => {
      let evento = 'message';
      const datos = [];
      for (const linea of bloque.split('\n')) {
        if (linea.startsWith('event:')) evento = linea.slice(6).trim();
        if (linea.startsWith('data:')) datos.push(linea.slice(5).trim());
      }
      return { evento, datos: JSON.parse(datos.join('\n')) };
    });
}

async function enviarMensaje(texto) {
  const respuesta = await fetch(`${servidor.url}/api/mensaje`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texto }),
  });
  assert.equal(respuesta.status, 200);
  assert.match(respuesta.headers.get('content-type'), /text\/event-stream/);
  return parsearSse(await respuesta.text());
}

test('expone salud y acceso de demo', async () => {
  const salud = await fetch(`${servidor.url}/api/salud`).then((r) => r.json());
  assert.equal(salud.ok, true);
  assert.equal(salud.modo, 'demo');
  const acceso = await fetch(`${servidor.url}/api/acceso`).then((r) => r.json());
  assert.equal(acceso.usuario.rol, 'demo');
});

test('sirve el chat con cabeceras de seguridad', async () => {
  const respuesta = await fetch(`${servidor.url}/chat.html`);
  assert.equal(respuesta.status, 200);
  assert.match(respuesta.headers.get('content-type'), /text\/html/);
  assert.match(respuesta.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(respuesta.headers.get('x-content-type-options'), 'nosniff');
});

test('transmite por SSE herramienta, texto y tabla', async () => {
  const eventos = await enviarMensaje('¿Cuánto vendimos este mes?');
  const nombres = eventos.map((e) => e.evento);
  assert.ok(nombres.includes('herramienta'));
  assert.ok(nombres.includes('texto'));
  assert.ok(nombres.includes('tabla'));
  assert.equal(nombres[nombres.length - 1], 'fin');
  const herramienta = eventos.find((e) => e.evento === 'herramienta');
  assert.equal(herramienta.datos.nombre, 'ventas_por_periodo');
  const tabla = eventos.find((e) => e.evento === 'tabla');
  assert.equal(tabla.datos.filas.length, 3);
});

test('permite aprobar una propuesta una sola vez', async () => {
  const eventos = await enviarMensaje('Genera una propuesta para reponer stock');
  const propuesta = eventos.find((e) => e.evento === 'propuesta').datos;
  assert.equal(propuesta.estado, 'pendiente');

  const aprobar = await fetch(`${servidor.url}/api/propuestas/${propuesta.id}/decidir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision: 'aprobar' }),
  });
  assert.equal(aprobar.status, 200);
  const resultado = await aprobar.json();
  assert.equal(resultado.propuesta.estado, 'aprobada');

  const repetir = await fetch(`${servidor.url}/api/propuestas/${propuesta.id}/decidir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision: 'rechazar' }),
  });
  assert.equal(repetir.status, 409);
});

test('rechaza mensajes inválidos y rutas no permitidas', async () => {
  const vacio = await fetch(`${servidor.url}/api/mensaje`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texto: '   ' }),
  });
  assert.equal(vacio.status, 400);

  const inexistente = await fetch(`${servidor.url}/api/no-existe`);
  assert.equal(inexistente.status, 404);

  const traversal = await fetch(`${servidor.url}/..%2f..%2fpackage.json`);
  assert.equal(traversal.status, 404);

  const decisionInvalida = await fetch(`${servidor.url}/api/propuestas/PROP-9999/decidir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision: 'borrar' }),
  });
  assert.equal(decisionInvalida.status, 400);
});
