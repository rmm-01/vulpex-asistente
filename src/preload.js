'use strict';

const { contextBridge, ipcRenderer } = require('electron');

function escuchar(canal, callback) {
  const manejador = (_evento, datos) => callback(datos);
  ipcRenderer.on(canal, manejador);
  return () => ipcRenderer.removeListener(canal, manejador);
}

contextBridge.exposeInMainWorld('vulpex', {
  info: () => ipcRenderer.invoke('app:info'),
  ocultar: () => ipcRenderer.send('ventana:ocultar'),
  alternarTamano: () => ipcRenderer.send('ventana:alternar'),
  notificar: (aviso) => ipcRenderer.send('notificacion:crear', aviso),
  alNuevoChat: (callback) => escuchar('app:nuevo-chat', () => callback()),
  alCambiarModo: (callback) => escuchar('ventana:modo', (modo) => callback(modo)),
});
