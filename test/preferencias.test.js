'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { normalizarPreferencias, leerPreferencias, guardarPreferencias } = require('../src/preferencias');

test('normaliza valores inválidos', () => {
  assert.deepEqual(normalizarPreferencias(null), { modo: 'compacto', inicioAuto: false });
  assert.deepEqual(normalizarPreferencias({ modo: 'expandido', inicioAuto: 1 }), {
    modo: 'expandido',
    inicioAuto: true,
  });
  assert.equal(normalizarPreferencias({ modo: 'otro' }).modo, 'compacto');
});

test('guarda y lee preferencias, y tolera un archivo corrupto', () => {
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'vulpex-prefs-'));
  const ruta = path.join(carpeta, 'preferencias.json');
  try {
    guardarPreferencias(ruta, { modo: 'expandido', inicioAuto: true });
    assert.deepEqual(leerPreferencias(ruta), { modo: 'expandido', inicioAuto: true });
    fs.writeFileSync(ruta, '{roto', 'utf8');
    assert.deepEqual(leerPreferencias(ruta), { modo: 'compacto', inicioAuto: false });
    assert.deepEqual(leerPreferencias(path.join(carpeta, 'no-existe.json')), {
      modo: 'compacto',
      inicioAuto: false,
    });
  } finally {
    fs.rmSync(carpeta, { recursive: true, force: true });
  }
});
