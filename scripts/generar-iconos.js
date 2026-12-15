'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const TABLA_CRC = (() => {
  const tabla = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabla[n] = c >>> 0;
  }
  return tabla;
})();

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) c = TABLA_CRC[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function trozo(tipo, datos) {
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length, 0);
  const cuerpo = Buffer.concat([Buffer.from(tipo, 'ascii'), datos]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(cuerpo), 0);
  return Buffer.concat([largo, cuerpo, crc]);
}

function codificarPng(ancho, alto, pixeles) {
  const filas = Buffer.alloc((ancho * 4 + 1) * alto);
  for (let y = 0; y < alto; y += 1) {
    const inicio = y * (ancho * 4 + 1);
    filas[inicio] = 0;
    for (let x = 0; x < ancho; x += 1) {
      const p = (y * ancho + x) * 4;
      const destino = inicio + 1 + x * 4;
      filas[destino] = pixeles[p];
      filas[destino + 1] = pixeles[p + 1];
      filas[destino + 2] = pixeles[p + 2];
      filas[destino + 3] = pixeles[p + 3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(ancho, 0);
  ihdr.writeUInt32BE(alto, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    trozo('IHDR', ihdr),
    trozo('IDAT', zlib.deflateSync(filas, { level: 9 })),
    trozo('IEND', Buffer.alloc(0)),
  ]);
}

function mezclar(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function limitar(valor, minimo, maximo) {
  return Math.min(Math.max(valor, minimo), maximo);
}

function disenarIcono(tamano) {
  const pixeles = Buffer.alloc(tamano * tamano * 4);
  const centro = (tamano - 1) / 2;
  const radio = tamano * 0.47;
  const azul = [91, 140, 255];
  const violeta = [124, 77, 255];
  const blanco = [255, 255, 255];

  for (let y = 0; y < tamano; y += 1) {
    for (let x = 0; x < tamano; x += 1) {
      const dx = x - centro;
      const dy = y - centro;
      const distancia = Math.hypot(dx, dy);
      const cobertura = limitar(radio - distancia + 0.75, 0, 1);
      if (cobertura <= 0) continue;

      const degradado = limitar((dx + dy) / (radio * 2) + 0.5, 0, 1);
      let color = mezclar(azul, violeta, degradado);

      const radioAnillo = tamano * 0.24;
      const grosor = tamano * 0.072;
      const coberturaAnillo = limitar(grosor / 2 - Math.abs(distancia - radioAnillo) + 0.75, 0, 1);
      const radioCentro = tamano * 0.085;
      const coberturaCentro = limitar(radioCentro - distancia + 0.75, 0, 1);
      const satX = centro + tamano * 0.255;
      const satY = centro - tamano * 0.255;
      const coberturaSatelite = limitar(tamano * 0.062 - Math.hypot(x - satX, y - satY) + 0.75, 0, 1);
      const blancoCobertura = Math.max(coberturaAnillo, coberturaCentro, coberturaSatelite) * 0.96;
      if (blancoCobertura > 0) color = mezclar(color, blanco, blancoCobertura);

      const p = (y * tamano + x) * 4;
      pixeles[p] = color[0];
      pixeles[p + 1] = color[1];
      pixeles[p + 2] = color[2];
      pixeles[p + 3] = Math.round(cobertura * 255);
    }
  }
  return codificarPng(tamano, tamano, pixeles);
}

function crearIco(png) {
  const cabecera = Buffer.alloc(6);
  cabecera.writeUInt16LE(0, 0);
  cabecera.writeUInt16LE(1, 2);
  cabecera.writeUInt16LE(1, 4);
  const entrada = Buffer.alloc(16);
  entrada[0] = 0;
  entrada[1] = 0;
  entrada[2] = 0;
  entrada[3] = 0;
  entrada.writeUInt16LE(1, 4);
  entrada.writeUInt16LE(32, 6);
  entrada.writeUInt32LE(png.length, 8);
  entrada.writeUInt32LE(22, 12);
  return Buffer.concat([cabecera, entrada, png]);
}

const carpeta = path.join(__dirname, '..', 'assets');
fs.mkdirSync(carpeta, { recursive: true });
const icono = disenarIcono(256);
fs.writeFileSync(path.join(carpeta, 'icon.png'), icono);
fs.writeFileSync(path.join(carpeta, 'icon.ico'), crearIco(icono));
fs.writeFileSync(path.join(carpeta, 'tray.png'), disenarIcono(32));
fs.writeFileSync(path.join(carpeta, 'tray@2x.png'), disenarIcono(64));
console.log('Iconos generados en assets/');
