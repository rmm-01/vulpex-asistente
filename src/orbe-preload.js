'use strict';

const { contextBridge, ipcRenderer } = require('electron');

function escuchar(canal, callback) {
  const manejador = (_evento, datos) => callback(datos);
  ipcRenderer.on(canal, manejador);
  return () => ipcRenderer.removeListener(canal, manejador);
}

contextBridge.exposeInMainWorld('vulpexOrbe', {
  abrir: () => ipcRenderer.send('orbe:abrir'),
  hover: (activo) => ipcRenderer.send('orbe:hover', Boolean(activo)),
  estado: () => ipcRenderer.invoke('orbe:estado'),
  alEstado: (callback) => escuchar('orbe:estado', (resumen) => callback(resumen)),
  alAviso: (callback) => escuchar('globo:aviso', (aviso) => callback(aviso)),
});
