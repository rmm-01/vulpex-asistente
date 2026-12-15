'use strict';

const fs = require('fs');
const path = require('path');

function preferenciasPorDefecto() {
  return { modo: 'compacto', inicioAuto: false };
}

function normalizarPreferencias(valor) {
  const base = preferenciasPorDefecto();
  if (!valor || typeof valor !== 'object') return base;
  return {
    modo: valor.modo === 'expandido' ? 'expandido' : 'compacto',
    inicioAuto: Boolean(valor.inicioAuto),
  };
}

function leerPreferencias(ruta) {
  try {
    return normalizarPreferencias(JSON.parse(fs.readFileSync(ruta, 'utf8')));
  } catch {
    return preferenciasPorDefecto();
  }
}

function guardarPreferencias(ruta, valor) {
  const datos = normalizarPreferencias(valor);
  fs.mkdirSync(path.dirname(ruta), { recursive: true });
  fs.writeFileSync(ruta, JSON.stringify(datos, null, 2), 'utf8');
  return datos;
}

module.exports = {
  preferenciasPorDefecto,
  normalizarPreferencias,
  leerPreferencias,
  guardarPreferencias,
};
