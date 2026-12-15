'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { posicionChat, posicionOrbe, posicionGlobo } = require('../src/ventana-logica');

const AREA = { x: 0, y: 0, width: 1920, height: 1040 };

test('ventana compacta se ubica abajo a la derecha', () => {
  const b = posicionChat(AREA, 'compacto');
  assert.equal(b.width, 430);
  assert.equal(b.height, 720);
  assert.equal(b.x + b.width, AREA.width - 16);
  assert.equal(b.y + b.height, AREA.height - 16);
});

test('ventana expandida se centra', () => {
  const b = posicionChat(AREA, 'expandido');
  assert.equal(b.x, Math.round((AREA.width - b.width) / 2));
  assert.equal(b.y, Math.round((AREA.height - b.height) / 2));
});

test('respeta áreas de trabajo más chicas', () => {
  const chica = { x: 10, y: 20, width: 360, height: 480 };
  const b = posicionChat(chica, 'expandido');
  assert.equal(b.width, 360);
  assert.equal(b.height, 480);
  assert.equal(b.x, 10);
  assert.equal(b.y, 20);
});

test('orbe queda dentro del área', () => {
  const b = posicionOrbe(AREA, { ancho: 84, alto: 84, margen: 20 });
  assert.ok(b.x >= AREA.x && b.y >= AREA.y);
  assert.ok(b.x + b.width <= AREA.x + AREA.width);
  assert.ok(b.y + b.height <= AREA.y + AREA.height);
});

test('globo prefiere izquierda del orbe y cambia de lado si no cabe', () => {
  const orbeDerecha = { x: 1816, y: 936, width: 84, height: 84 };
  const globo = { ancho: 300, alto: 96, separacion: 12 };
  const izquierda = posicionGlobo(AREA, orbeDerecha, globo);
  assert.equal(izquierda.x, 1816 - 300 - 12);

  const orbeIzquierda = { x: 0, y: 936, width: 84, height: 84 };
  const derecha = posicionGlobo(AREA, orbeIzquierda, globo);
  assert.equal(derecha.x, 84 + 12);
});
