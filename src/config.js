'use strict';

const paquete = require('../package.json');

module.exports = {
  APP_NOMBRE: 'Vulpex Asistente',
  APP_ID: 'com.vulpex.asistente',
  APP_VERSION: paquete.version,
  COLOR_ACENTO: '#5b8cff',
  ORBE: { ancho: 84, alto: 84, margen: 20 },
  GLOBO: { ancho: 300, alto: 96, separacion: 12 },
  MODOS: {
    compacto: { ancho: 430, alto: 720 },
    expandido: { ancho: 1100, alto: 900 },
  },
  ATAJO_MOSTRAR: 'CommandOrControl+Alt+Space',
  AVISOS_DEMO: [
    {
      tipo: 'alerta',
      titulo: 'Documento por vencer',
      texto: 'La orden de compra OC-2045 vence en 2 días.',
    },
    {
      tipo: 'propuesta',
      titulo: 'Propuesta pendiente',
      texto: 'Reposición sugerida de 3 productos con stock crítico.',
    },
    {
      tipo: 'info',
      titulo: 'Reporte listo',
      texto: 'El resumen semanal de ventas ya está disponible.',
    },
  ],
};
