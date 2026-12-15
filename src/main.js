'use strict';

const {
  app,
  BrowserWindow,
  Notification,
  Tray,
  Menu,
  globalShortcut,
  ipcMain,
  nativeImage,
  screen,
} = require('electron');
const path = require('path');
const config = require('./config');
const notificaciones = require('./notificaciones');
const { leerPreferencias, guardarPreferencias, preferenciasPorDefecto } = require('./preferencias');
const { posicionChat, posicionOrbe, posicionGlobo } = require('./ventana-logica');
const { iniciarServidor } = require('../demo/servidor');

let servidorDemo = null;
let urlServidor = '';
let ventanaChat = null;
let ventanaOrbe = null;
let ventanaGlobo = null;
let bandeja = null;
let cerrando = false;
let modoActual = 'compacto';
let rutaPreferencias = '';
let preferencias = preferenciasPorDefecto();
let estadoNotificaciones = notificaciones.crearEstadoNotificaciones();
let ultimoAvisoGlobo = null;
let temporizadorGlobo = null;
let temporizadorOcultarGlobo = null;

const inicioOculto = process.argv.includes('--oculto');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => mostrarChat());
  app.whenReady().then(iniciar).catch((error) => {
    console.error('No se pudo iniciar Vulpex Asistente:', error);
    app.quit();
  });
}

function esRemitenteValido(evento) {
  try {
    return evento.sender.getURL().startsWith(`${urlServidor}/`);
  } catch {
    return false;
  }
}

function asegurarNavegacionLocal(ventana) {
  ventana.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  ventana.webContents.on('will-navigate', (evento, url) => {
    if (!url.startsWith(`${urlServidor}/`)) evento.preventDefault();
  });
  ventana.webContents.on('will-attach-webview', (evento) => evento.preventDefault());
}

async function iniciar() {
  app.setAppUserModelId(config.APP_ID);
  rutaPreferencias = path.join(app.getPath('userData'), 'preferencias.json');
  preferencias = leerPreferencias(rutaPreferencias);
  modoActual = preferencias.modo;

  servidorDemo = await iniciarServidor({ puerto: 0, demora: 220 });
  urlServidor = servidorDemo.url;

  crearVentanaChat();
  crearVentanaOrbe();
  crearVentanaGlobo();
  crearBandeja();
  registrarIpc();
  registrarAtajos();

  aplicarmodoInicial();

  screen.on('display-added', posicionarFlotantes);
  screen.on('display-removed', posicionarFlotantes);
  screen.on('display-metrics-changed', posicionarFlotantes);

  ventanaChat.once('ready-to-show', () => {
    if (inicioOculto) mostrarOrbe();
    else mostrarChat();
  });
}

function aplicarmodoInicial() {
  const area = screen.getPrimaryDisplay().workArea;
  ventanaChat.setBounds(posicionChat(area, modoActual));
  if (ventanaOrbe && !ventanaOrbe.isDestroyed()) {
    ventanaOrbe.setBounds(posicionOrbe(area, config.ORBE));
  }
}

function crearVentanaChat() {
  ventanaChat = new BrowserWindow({
    width: config.MODOS.compacto.ancho,
    height: config.MODOS.compacto.alto,
    minWidth: 380,
    minHeight: 520,
    frame: false,
    show: false,
    backgroundColor: '#0b1020',
    title: config.APP_NOMBRE,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  asegurarNavegacionLocal(ventanaChat);
  ventanaChat.loadURL(`${urlServidor}/chat.html`);

  ventanaChat.on('close', (evento) => {
    if (!cerrando) {
      evento.preventDefault();
      ocultarChat();
    }
  });
  ventanaChat.on('hide', () => mostrarOrbe());
  ventanaChat.on('minimize', () => ocultarChat());
  ventanaChat.on('show', () => ocultarOrbe());
}

function crearVentanaOrbe() {
  ventanaOrbe = new BrowserWindow({
    width: config.ORBE.ancho,
    height: config.ORBE.alto,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    show: false,
    backgroundColor: '#00000000',
    title: config.APP_NOMBRE,
    webPreferences: {
      preload: path.join(__dirname, 'orbe-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  ventanaOrbe.setAlwaysOnTop(true, 'floating');
  ventanaOrbe.setIgnoreMouseEvents(false);
  asegurarNavegacionLocal(ventanaOrbe);
  const mostrarCuandoCargue = () => {
    if (!ventanaChat || ventanaChat.isDestroyed() || !ventanaChat.isVisible()) mostrarOrbe();
  };
  ventanaOrbe.once('ready-to-show', mostrarCuandoCargue);
  ventanaOrbe.webContents.once('did-finish-load', mostrarCuandoCargue);
  ventanaOrbe.loadURL(`${urlServidor}/orbe.html?vista=orbe`);
}

function crearVentanaGlobo() {
  ventanaGlobo = new BrowserWindow({
    width: config.GLOBO.ancho,
    height: config.GLOBO.alto,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    focusable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    show: false,
    backgroundColor: '#00000000',
    title: config.APP_NOMBRE,
    webPreferences: {
      preload: path.join(__dirname, 'orbe-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  ventanaGlobo.setAlwaysOnTop(true, 'floating');
  ventanaGlobo.setIgnoreMouseEvents(true);
  asegurarNavegacionLocal(ventanaGlobo);
  ventanaGlobo.webContents.on('did-finish-load', () => {
    if (ultimoAvisoGlobo && ventanaGlobo && !ventanaGlobo.isDestroyed()) {
      ventanaGlobo.webContents.send('globo:aviso', ultimoAvisoGlobo);
    }
  });
  ventanaGlobo.loadURL(`${urlServidor}/orbe.html?vista=globo`);
}

function crearBandeja() {
  const icono = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'tray.png'));
  bandeja = new Tray(icono);
  bandeja.setToolTip(config.APP_NOMBRE);
  bandeja.on('click', () => mostrarChat());
  bandeja.on('double-click', () => mostrarChat());
  actualizarMenuBandeja();
}

function actualizarMenuBandeja() {
  if (!bandeja || bandeja.isDestroyed()) return;
  const menu = Menu.buildFromTemplate([
    { label: `${config.APP_NOMBRE} ${config.APP_VERSION}`, enabled: false },
    { type: 'separator' },
    { label: 'Abrir asistente', click: () => mostrarChat() },
    { label: 'Mostrar orbe', click: () => ocultarChat() },
    {
      label: 'Nueva conversación',
      click: () => {
        mostrarChat();
        ventanaChat?.webContents.send('app:nuevo-chat');
      },
    },
    {
      label: 'Simular aviso',
      submenu: config.AVISOS_DEMO.map((aviso) => ({
        label: aviso.titulo,
        click: () => emitirAviso(aviso),
      })),
    },
    { type: 'separator' },
    {
      label: 'Ventana expandida',
      type: 'checkbox',
      checked: modoActual === 'expandido',
      click: () => aplicarModo(modoActual === 'expandido' ? 'compacto' : 'expandido'),
    },
    {
      label: 'Iniciar con Windows',
      type: 'checkbox',
      checked: preferencias.inicioAuto,
      click: (item) => cambiarInicioAuto(item.checked),
    },
    { type: 'separator' },
    {
      label: 'Salir',
      click: () => {
        cerrando = true;
        app.quit();
      },
    },
  ]);
  bandeja.setContextMenu(menu);
}

function cambiarInicioAuto(activo) {
  preferencias = guardarPreferencias(rutaPreferencias, { ...preferencias, inicioAuto: activo });
  if (app.isPackaged) {
    app.setLoginItemSettings({ openAtLogin: activo, args: activo ? ['--oculto'] : [] });
  }
  actualizarMenuBandeja();
}

function aplicarModo(modo, avisarRenderer = true) {
  modoActual = modo === 'expandido' ? 'expandido' : 'compacto';
  if (!ventanaChat || ventanaChat.isDestroyed()) return;
  const pantalla = screen.getDisplayMatching(ventanaChat.getBounds());
  ventanaChat.setBounds(posicionChat(pantalla.workArea, modoActual));
  if (avisarRenderer) ventanaChat.webContents.send('ventana:modo', modoActual);
  preferencias = guardarPreferencias(rutaPreferencias, { ...preferencias, modo: modoActual });
  actualizarMenuBandeja();
}

function mostrarOrbe() {
  if (!ventanaOrbe || ventanaOrbe.isDestroyed()) return;
  ventanaOrbe.showInactive();
}

function ocultarOrbe() {
  if (ventanaOrbe && !ventanaOrbe.isDestroyed() && ventanaOrbe.isVisible()) ventanaOrbe.hide();
}

function ocultarChat() {
  if (!ventanaChat || ventanaChat.isDestroyed()) return;
  if (ventanaChat.isVisible()) ventanaChat.hide();
  mostrarOrbe();
}

function mostrarChat() {
  if (!ventanaChat || ventanaChat.isDestroyed()) return;
  if (ventanaChat.isMinimized()) ventanaChat.restore();
  ocultarOrbe();
  ventanaChat.show();
  ventanaChat.focus();
  marcarLeidas();
  ocultarGlobo();
}

function marcarLeidas() {
  if (!estadoNotificaciones.noLeidas.length) return;
  notificaciones.marcarTodasLeidas(estadoNotificaciones);
  actualizarOrbe();
}

function actualizarOrbe() {
  const resumen = notificaciones.resumenNotificaciones(estadoNotificaciones);
  if (ventanaOrbe && !ventanaOrbe.isDestroyed()) {
    ventanaOrbe.webContents.send('orbe:estado', resumen);
  }
  if (bandeja && !bandeja.isDestroyed()) {
    bandeja.setToolTip(
      resumen.cantidad > 0
        ? `${config.APP_NOMBRE} · ${resumen.cantidad} aviso${resumen.cantidad === 1 ? '' : 's'} sin leer`
        : config.APP_NOMBRE,
    );
  }
  return resumen;
}

function emitirAviso(entrada) {
  const aviso = notificaciones.agregarNotificacion(estadoNotificaciones, entrada);
  if (!aviso) return null;
  actualizarOrbe();
  mostrarGlobo(aviso);

  const chatVisible = ventanaChat && ventanaChat.isVisible() && ventanaChat.isFocused();
  if (Notification.isSupported() && !chatVisible) {
    const notificacion = new Notification({ title: aviso.titulo, body: aviso.texto, silent: true });
    notificacion.on('click', () => mostrarChat());
    notificacion.show();
  }
  return aviso;
}

function posicionarFlotantes() {
  if (!ventanaOrbe || ventanaOrbe.isDestroyed()) return;
  const area = screen.getPrimaryDisplay().workArea;
  ventanaOrbe.setBounds(posicionOrbe(area, config.ORBE));
  posicionarGlobo(area);
}

function posicionarGlobo(areaParametro) {
  if (!ventanaGlobo || ventanaGlobo.isDestroyed()) return;
  if (!ventanaOrbe || ventanaOrbe.isDestroyed()) return;
  const area = areaParametro || screen.getPrimaryDisplay().workArea;
  const bounds = posicionGlobo(area, ventanaOrbe.getBounds(), config.GLOBO);
  ventanaGlobo.setBounds(bounds);
}

function mostrarGlobo(aviso) {
  ultimoAvisoGlobo = aviso;
  if (!ventanaGlobo || ventanaGlobo.isDestroyed()) return;
  posicionarGlobo();
  if (!ventanaGlobo.webContents.isLoading()) {
    ventanaGlobo.webContents.send('globo:aviso', aviso);
  }
  ventanaGlobo.showInactive();
  clearTimeout(temporizadorGlobo);
  temporizadorGlobo = setTimeout(() => ocultarGlobo(), 6500);
}

function ocultarGlobo() {
  clearTimeout(temporizadorGlobo);
  if (ventanaGlobo && !ventanaGlobo.isDestroyed()) ventanaGlobo.hide();
}

function registrarAtajos() {
  globalShortcut.register(config.ATAJO_MOSTRAR, () => {
    if (ventanaChat && !ventanaChat.isDestroyed() && ventanaChat.isVisible()) {
      ocultarChat();
    } else {
      mostrarChat();
    }
  });
}

function registrarIpc() {
  ipcMain.handle('app:info', (evento) => {
    if (!esRemitenteValido(evento)) throw new Error('remitente-no-valido');
    return {
      nombre: config.APP_NOMBRE,
      version: config.APP_VERSION,
      modo: modoActual,
      demo: true,
    };
  });

  ipcMain.handle('orbe:estado', (evento) => {
    if (!esRemitenteValido(evento)) throw new Error('remitente-no-valido');
    return notificaciones.resumenNotificaciones(estadoNotificaciones);
  });

  ipcMain.on('ventana:ocultar', (evento) => {
    if (!esRemitenteValido(evento)) return;
    ocultarChat();
  });

  ipcMain.on('ventana:alternar', (evento) => {
    if (!esRemitenteValido(evento)) return;
    aplicarModo(modoActual === 'expandido' ? 'compacto' : 'expandido');
  });

  ipcMain.on('notificacion:crear', (evento, aviso) => {
    if (!esRemitenteValido(evento)) return;
    emitirAviso(aviso);
  });

  ipcMain.on('orbe:abrir', (evento) => {
    if (!esRemitenteValido(evento)) return;
    mostrarChat();
  });

  ipcMain.on('orbe:hover', (evento, activo) => {
    if (!esRemitenteValido(evento)) return;
    clearTimeout(temporizadorOcultarGlobo);
    if (activo) {
      const resumen = notificaciones.resumenNotificaciones(estadoNotificaciones);
      if (resumen.ultima) mostrarGlobo(resumen.ultima);
    } else {
      temporizadorOcultarGlobo = setTimeout(() => ocultarGlobo(), 300);
    }
  });
}

app.on('before-quit', () => {
  cerrando = true;
  clearTimeout(temporizadorGlobo);
  clearTimeout(temporizadorOcultarGlobo);
  globalShortcut.unregisterAll();
  if (servidorDemo) {
    servidorDemo.cerrar().catch(() => {});
    servidorDemo = null;
  }
});

app.on('window-all-closed', () => {
  // La app vive en la bandeja de Windows hasta que se elige "Salir".
});

app.on('activate', () => mostrarChat());
