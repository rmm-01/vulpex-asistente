'use strict';

const VENTAS = {
  periodo: 'Noviembre 2026',
  moneda: 'USD',
  filas: [
    { linea: 'Línea A', zona: 'Norte', ingreso: 74200 },
    { linea: 'Línea B', zona: 'Centro', ingreso: 58650 },
    { linea: 'Línea C', zona: 'Sur', ingreso: 51400 },
  ],
};

const STOCK_CRITICO = [
  { producto: 'Cable de acero 1/2"', almacen: 'Almacén Central', stock: 8, minimo: 25 },
  { producto: 'Filtro hidráulico HF-7', almacen: 'Taller', stock: 3, minimo: 12 },
  { producto: 'Rodamiento 6205', almacen: 'Almacén Sur', stock: 5, minimo: 20 },
  { producto: 'Aceite ISO 46 (baldes)', almacen: 'Almacén Central', stock: 4, minimo: 10 },
];

const EQUIPOS = [
  { equipo: 'Camión 01', estado: 'En taller', dias: 3, responsable: 'M. Torres' },
  { equipo: 'Cargador 02', estado: 'Operativo', dias: 0, responsable: 'L. Díaz' },
  { equipo: 'Excavadora 03', estado: 'En taller', dias: 7, responsable: 'R. Salas' },
  { equipo: 'Camioneta 04', estado: 'Operativo', dias: 0, responsable: 'P. Gómez' },
];

module.exports = { VENTAS, STOCK_CRITICO, EQUIPOS };
