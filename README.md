# Vulpex Asistente · escritorio

Asistente de escritorio para Windows hecho con **Electron**, con una interfaz de chat, bandeja del sistema, orbe flotante con avisos, globo de notificaciones, atajos globales y un **motor de demostración local** que no necesita API keys ni datos externos.

Proyecto de portafolio: código y datos ficticios, creado desde cero con una marca genérica.

[![CI](https://github.com/rmm-01/vulpex-asistente/actions/workflows/ci.yml/badge.svg)](https://github.com/rmm-01/vulpex-asistente/actions/workflows/ci.yml)
[![Demo web](https://img.shields.io/badge/demo%20web-GitHub%20Pages-2F80ED?style=flat-square&logo=githubpages&logoColor=white)](https://rmm-01.github.io/vulpex-asistente/)

## Probar ahora

- **Demo web en línea**: [rmm-01.github.io/vulpex-asistente](https://rmm-01.github.io/vulpex-asistente/). Corre 100 % en el navegador con el motor de demostración simulado y datos ficticios.
- **Windows**: descarga [`Vulpex.Asistente.1.1.0.exe`](https://github.com/rmm-01/vulpex-asistente/releases/latest/download/Vulpex.Asistente.1.1.0.exe) (portable) o [`Vulpex.Asistente.Setup.1.1.0.exe`](https://github.com/rmm-01/vulpex-asistente/releases/latest/download/Vulpex.Asistente.Setup.1.1.0.exe) (instalador NSIS). Si SmartScreen avisa, entra en **Más información → Ejecutar de todas formas** (build sin firma de código).
- **En el navegador**: `npm install && npm run demo` y abre `http://127.0.0.1:4173`.
- **Desde código**: `npm install && npm start` (Electron); `npm test` corre las pruebas.

![Recorrido por el asistente: ventas, propuesta de reposición y aprobación](docs/demo.gif)

![Chat del asistente con ventas del mes y tabla](docs/captura-chat.png)

![Arquitectura](docs/arquitectura.svg)

## Descargar demo para Windows

[Última release](https://github.com/rmm-01/vulpex-asistente/releases/latest)

- **`Vulpex.Asistente.1.1.0.exe`**: versión portable, no requiere instalación.
- **`Vulpex.Asistente.Setup.1.1.0.exe`**: instalador NSIS para Windows x64.

La demo corre 100 % local con datos ficticios y sin API keys. Es un build sin firma de código, así que Windows SmartScreen puede mostrar un aviso: entra en **Más información → Ejecutar de todas formas**. Incluye `SHA256SUMS.txt`.

## Qué incluye

- **Chat con streaming SSE**: respuestas por partes, indicador de herramienta ejecutada, tablas dinámicas y tarjetas de propuesta con Aprobar / Rechazar.
- **Motor de demostración local**: interpreta preguntas sobre ventas, stock crítico, equipos en taller y propuestas de reposición sobre un conjunto de datos ficticio.
- **Ventana nativa sin marco**: modo compacto (430×720, esquina inferior derecha) y modo expandido (1100×900, centrado), con cabecera arrastrable.
- **Bandeja de Windows**: abrir el asistente, nueva conversación, simular avisos, cambiar de modo o salir.
- **Orbe flotante siempre encima**: anillo animado, color según la prioridad del aviso y badge de no leídos. Al pasar el mouse muestra un globo con el último aviso; al hacer clic abre el chat.
- **Notificaciones**: globo nativo + notificación de Windows cuando la ventana no está enfocada.
- **Atajos globales**: `Ctrl+Alt+Espacio` muestra u oculta la ventana.
- **Modo orbe**: al ocultar o minimizar el chat aparece el zorro azul flotante con badge, globo de avisos y clic para volver a abrir el asistente.
- **Voz**: dictado por micrófono (Web Speech API) y lectura en voz alta opcional de las respuestas.
- **Preferencias persistentes**: recuerda el modo de ventana y la opción de inicio automático.
- **Seguridad**: `contextIsolation`, `sandbox`, preload acotado, CSP estricta, sin contenido remoto, navegación bloqueada y validación de remitentes IPC.
- **Tests** con `node:test`: motor de demo, servidor HTTP/SSE, notificaciones, preferencias y geometría de ventanas.

## Cómo correrlo

Requisitos: Node.js 20 o superior (probado con Node 24) y Windows.

```bash
npm install
npm start
```

La app abre con el chat en modo compacto. El orbe queda en la esquina inferior derecha y la app permanece en la bandeja aunque se oculte la ventana.

### Demo web sin Electron

El mismo frontend se puede abrir en cualquier navegador con el servidor local:

```bash
npm run demo
# http://127.0.0.1:4173
```

### Tests

```bash
npm test
```

### Empaquetar para Windows

```bash
npm run dist
```

Genera el instalador NSIS en `dist/`. El certificado de firma de código no está incluido.

## Arquitectura

```
src/main.js            Proceso principal Electron: ventanas, bandeja, orbe, globo, atajos, IPC
src/preload.js         Puente seguro del chat (API acotada expuesta como window.vulpex)
src/orbe-preload.js    Puente seguro del orbe y del globo (window.vulpexOrbe)
src/notificaciones.js  Estado de avisos, prioridad, color y badge (lógica pura)
src/preferencias.js    Persistencia validada de preferencias
src/ventana-logica.js  Cálculo de posiciones y tamaños de ventanas (lógica pura)
demo/servidor.js       Servidor HTTP local: estáticos, API de chat SSE y propuestas
demo/asistente-demo.js Enrutador de intenciones y respuestas de demostración
demo/datos.js          Datos ficticios
renderer/chat.*        Interfaz del chat
renderer/orbe.*        Orbe flotante y globo de aviso
scripts/               Generador reproducible de iconos PNG/ICO sin dependencias
test/                  Pruebas automáticas con node:test
```

Flujo de una pregunta:

1. El renderer envía `POST /api/mensaje` al servidor local.
2. El servidor elige una herramienta de demostración y responde `text/event-stream` con eventos `herramienta`, `texto`, `tabla`, `propuesta` y `fin`.
3. El chat pinta cada evento; si hay propuesta, los botones llaman a `POST /api/propuestas/:id/decidir`.
4. El proceso principal administra el orbe, el globo y las notificaciones nativas mediante IPC validado.

## Privacidad y alcance

- Todos los datos son ficticios y viven en `demo/datos.js`.
- El servidor escucha solo en `127.0.0.1` en un puerto efímero cuando corre dentro de Electron.
- No hay telemetría, cuentas, API keys ni llamadas a servicios externos.
- El motor de demo es determinista: no es un modelo de lenguaje. La arquitectura está preparada para reemplazar `demo/asistente-demo.js` por un backend real con tool-calling.

## Lo que queda fuera

- Auto-actualización, firma de código, adjuntos y persistencia del historial de conversaciones.
- El orbe tiene posición fija en la esquina inferior derecha (no se arrastra todavía).

## Licencia

MIT. Ver [LICENSE](LICENSE).
