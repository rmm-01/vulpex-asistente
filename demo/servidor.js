'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { responder } = require('./asistente-demo');

const RAIZ_ESTATICOS = path.join(__dirname, '..', 'renderer');
const ESTATICOS = new Map([
  ['/', ['chat.html', 'text/html; charset=utf-8']],
  ['/chat.html', ['chat.html', 'text/html; charset=utf-8']],
  ['/chat.css', ['chat.css', 'text/css; charset=utf-8']],
  ['/chat.js', ['chat.js', 'text/javascript; charset=utf-8']],
  ['/orbe.html', ['orbe.html', 'text/html; charset=utf-8']],
  ['/orbe.css', ['orbe.css', 'text/css; charset=utf-8']],
  ['/orbe.js', ['orbe.js', 'text/javascript; charset=utf-8']],
]);

const CABECERAS_SEGURIDAD = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'no-store',
};

function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

function leerCuerpo(req, limite = 64 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const partes = [];
    req.on('data', (parte) => {
      total += parte.length;
      if (total > limite) {
        reject(new Error('cuerpo-demasado-grande'));
        req.destroy();
        return;
      }
      partes.push(parte);
    });
    req.on('end', () => {
      try {
        resolve(partes.length ? JSON.parse(Buffer.concat(partes).toString('utf8')) : {});
      } catch {
        reject(new Error('json-invalido'));
      }
    });
    req.on('error', reject);
  });
}

function enviarJson(res, codigo, datos) {
  const cuerpo = JSON.stringify(datos);
  res.writeHead(codigo, {
    ...CABECERAS_SEGURIDAD,
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(cuerpo),
  });
  res.end(cuerpo);
}

async function servirEstatico(res, ruta, metodo) {
  const entrada = ESTATICOS.get(ruta);
  if (!entrada) return enviarJson(res, 404, { error: 'no-encontrado' });
  if (metodo !== 'GET' && metodo !== 'HEAD') return enviarJson(res, 405, { error: 'metodo-no-permitido' });
  const [archivo, tipo] = entrada;
  try {
    const contenido = await fs.promises.readFile(path.join(RAIZ_ESTATICOS, archivo));
    res.writeHead(200, {
      ...CABECERAS_SEGURIDAD,
      'Content-Type': tipo,
      'Content-Length': contenido.length,
    });
    res.end(metodo === 'HEAD' ? undefined : contenido);
  } catch {
    enviarJson(res, 500, { error: 'sin-archivo' });
  }
}

function crearEstadoDemo() {
  return { propuestas: new Map(), secuenciaPropuesta: 0 };
}

async function manejarMensaje(req, res, estado, demora) {
  let cuerpo;
  try {
    cuerpo = await leerCuerpo(req);
  } catch (error) {
    const codigo = error.message === 'cuerpo-demasado-grande' ? 413 : 400;
    return enviarJson(res, codigo, { error: error.message });
  }
  const texto = typeof cuerpo.texto === 'string' ? cuerpo.texto.trim() : '';
  if (!texto || texto.length > 2000) {
    return enviarJson(res, 400, { error: 'texto-requerido' });
  }

  res.writeHead(200, {
    ...CABECERAS_SEGURIDAD,
    'Content-Type': 'text/event-stream; charset=utf-8',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  let cerrado = false;
  req.on('close', () => {
    cerrado = true;
  });
  const enviar = (evento, datos) => {
    if (cerrado || res.writableEnded) return;
    res.write(`event: ${evento}\ndata: ${JSON.stringify(datos)}\n\n`);
  };

  try {
    const resultado = responder(texto);
    enviar('inicio', { herramienta: resultado.herramienta });
    await esperar(demora);
    if (resultado.herramienta) {
      enviar('herramienta', { nombre: resultado.herramienta });
      await esperar(demora);
    }

    const partes = String(resultado.texto).match(/.{1,34}(\s|$)/g) || [resultado.texto];
    for (const parte of partes) {
      enviar('texto', { delta: parte });
      await esperar(demora / 2);
    }

    if (resultado.tabla) {
      await esperar(demora / 2);
      enviar('tabla', resultado.tabla);
    }

    if (resultado.propuesta) {
      estado.secuenciaPropuesta += 1;
      const id = `PROP-${String(estado.secuenciaPropuesta).padStart(4, '0')}`;
      const propuesta = { id, estado: 'pendiente', ...resultado.propuesta };
      estado.propuestas.set(id, propuesta);
      await esperar(demora / 2);
      enviar('propuesta', propuesta);
    }

    enviar('fin', { ok: true });
  } catch {
    enviar('error', { mensaje: 'No se pudo completar la respuesta de demostración.' });
  } finally {
    if (!res.writableEnded) res.end();
  }
}

async function manejarDecision(req, res, estado, id) {
  let cuerpo;
  try {
    cuerpo = await leerCuerpo(req);
  } catch {
    return enviarJson(res, 400, { error: 'json-invalido' });
  }
  const decision = cuerpo.decision;
  if (decision !== 'aprobar' && decision !== 'rechazar') {
    return enviarJson(res, 400, { error: 'decision-invalida' });
  }
  const propuesta = estado.propuestas.get(id);
  if (!propuesta) return enviarJson(res, 404, { error: 'propuesta-no-encontrada' });
  if (propuesta.estado !== 'pendiente') return enviarJson(res, 409, { error: 'propuesta-ya-decidida', propuesta });
  propuesta.estado = decision === 'aprobar' ? 'aprobada' : 'rechazada';
  return enviarJson(res, 200, { ok: true, propuesta });
}

async function iniciarServidor({ puerto = 0, host = '127.0.0.1', demora = 220 } = {}) {
  const estado = crearEstadoDemo();
  const servidor = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${host}`);
    const ruta = url.pathname;
    try {
      if (req.method === 'GET' && ruta === '/api/salud') {
        return enviarJson(res, 200, { ok: true, modo: 'demo', nombre: 'Vulpex Asistente' });
      }
      if (req.method === 'GET' && ruta === '/api/acceso') {
        return enviarJson(res, 200, {
          usuario: { nombre: 'Visitante', rol: 'demo' },
          asistente: { nombre: 'Vulpex', modo: 'demo' },
        });
      }
      if (req.method === 'POST' && ruta === '/api/mensaje') {
        return await manejarMensaje(req, res, estado, demora);
      }
      const decision = ruta.match(/^\/api\/propuestas\/([\w-]+)\/decidir$/);
      if (req.method === 'POST' && decision) {
        return await manejarDecision(req, res, estado, decision[1]);
      }
      if (ruta.startsWith('/api/')) {
        return enviarJson(res, 404, { error: 'no-encontrado' });
      }
      return await servirEstatico(res, ruta, req.method);
    } catch {
      if (!res.headersSent) enviarJson(res, 500, { error: 'error-interno' });
      else if (!res.writableEnded) res.end();
    }
  });

  await new Promise((resolve, reject) => {
    servidor.once('error', reject);
    servidor.listen(puerto, host, resolve);
  });
  const direccion = servidor.address();
  const urlBase = `http://${host}:${direccion.port}`;
  const cerrar = () =>
    new Promise((resolve) => {
      servidor.closeAllConnections?.();
      servidor.close(() => resolve());
    });
  return { url: urlBase, puerto: direccion.port, host, estado, cerrar };
}

if (require.main === module) {
  const puerto = Number(process.env.VULPEX_PUERTO || 4173);
  iniciarServidor({ puerto, demora: Number(process.env.VULPEX_DEMORA_MS || 220) })
    .then(({ url }) => {
      console.log(`Vulpex Asistente (demo local) en ${url}`);
      console.log('Abre esa direccion en el navegador o ejecuta "npm start" para la app de escritorio.');
    })
    .catch((error) => {
      console.error('No se pudo iniciar la demo:', error.message);
      process.exitCode = 1;
    });
}

module.exports = { iniciarServidor, crearEstadoDemo };
