'use strict';

const { MODOS } = require('./config');

function tamanoModo(modo) {
  return MODOS[modo === 'expandido' ? 'expandido' : 'compacto'];
}

function limitar(valor, minimo, maximo) {
  return Math.min(Math.max(valor, minimo), maximo);
}

function posicionChat(area, modo) {
  const { ancho, alto } = tamanoModo(modo);
  const anchoReal = Math.min(ancho, area.width);
  const altoReal = Math.min(alto, area.height);
  if (modo === 'expandido') {
    return {
      x: Math.round(area.x + Math.max(0, (area.width - anchoReal) / 2)),
      y: Math.round(area.y + Math.max(0, (area.height - altoReal) / 2)),
      width: anchoReal,
      height: altoReal,
    };
  }
  return {
    x: Math.round(area.x + Math.max(0, area.width - anchoReal - 16)),
    y: Math.round(area.y + Math.max(0, area.height - altoReal - 16)),
    width: anchoReal,
    height: altoReal,
  };
}

function posicionOrbe(area, orbe) {
  const ancho = Math.min(orbe.ancho, area.width);
  const alto = Math.min(orbe.alto, area.height);
  return {
    x: Math.round(limitar(area.x + area.width - ancho - orbe.margen, area.x, area.x + area.width - ancho)),
    y: Math.round(limitar(area.y + area.height - alto - orbe.margen, area.y, area.y + area.height - alto)),
    width: ancho,
    height: alto,
  };
}

function posicionGlobo(area, orbeBounds, globo) {
  const ancho = Math.min(globo.ancho, area.width);
  const alto = Math.min(globo.alto, area.height);
  let x = orbeBounds.x - ancho - globo.separacion;
  if (x < area.x) x = orbeBounds.x + orbeBounds.width + globo.separacion;
  x = limitar(x, area.x, area.x + area.width - ancho);
  const y = limitar(
    Math.round(orbeBounds.y + orbeBounds.height / 2 - alto / 2),
    area.y,
    area.y + area.height - alto,
  );
  return { x: Math.round(x), y: Math.round(y), width: ancho, height: alto };
}

module.exports = { tamanoModo, posicionChat, posicionOrbe, posicionGlobo };
