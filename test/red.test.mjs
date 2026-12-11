// Pruebas de la v1.1 (verla desde el celular) con un HOME FALSO: --host y la llave.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(RAIZ, 'dist', 'cli.js');
// En Linux todo 127.0.0.0/8 es del equipo: con 127.0.0.2 se ve que NO escucha en 127.0.0.1.
const IP = process.platform === 'linux' ? '127.0.0.2' : '127.0.0.1';

let HOME;
before(() => {
  HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-office-red-'));
  const proy = path.join(HOME, '.claude', 'projects', '-trabajo-tienda');
  fs.mkdirSync(proy, { recursive: true });
  fs.writeFileSync(
    path.join(proy, 's1.jsonl'),
    JSON.stringify({ type: 'user', cwd: '/trabajo/tienda', timestamp: new Date().toISOString(), message: { content: 'Arregla el carrito' } }) + '\n',
  );
});
after(() => fs.rmSync(HOME, { recursive: true, force: true }));

const env = () => ({ ...process.env, HOME, XDG_CONFIG_HOME: '', CLAUDE_CONFIG_DIR: '' });

function arrancar(args) {
  return new Promise((ok, mal) => {
    const p = spawn(process.execPath, [CLI, '--puerto', '0', ...args], { env: env() });
    let salida = '';
    p.stdout.on('data', (d) => {
      salida += d;
      const m = salida.match(/http:\/\/([^\s/]+):(\d+)\/#llave=([A-Za-z0-9_-]+)/);
      if (m) ok({ p, ip: m[1], puerto: Number(m[2]), llave: m[3], salida });
    });
    p.on('exit', (c) => mal(new Error(`salió con ${c}: ${salida}`)));
  });
}

/** Una petición con la cabecera Host, la llave y las cabeceras que se quieran (fetch no deja cambiar Host). */
function pedir(ip, puerto, ruta, { host = `${ip}:${puerto}`, cookie, llave, extra = {}, metodo = 'GET' } = {}) {
  return new Promise((ok, mal) => {
    const headers = { Host: host, ...extra };
    if (cookie) headers.Cookie = cookie;
    if (llave) headers['X-Pets-Office-Key'] = llave;
    const req = http.request({ host: ip, port: puerto, path: ruta, method: metodo, headers }, (r) => {
      let cuerpo = '';
      r.setEncoding('utf8');
      if (r.headers['content-type']?.startsWith('text/event-stream')) {
        req.destroy();
        return ok({ status: r.statusCode, headers: r.headers, cuerpo });
      }
      r.on('data', (d) => (cuerpo += d));
      r.on('end', () => ok({ status: r.statusCode, headers: r.headers, cuerpo }));
    });
    req.on('error', mal);
    req.end();
  });
}

test('v1.1: con --host, sin la llave los datos responden 401 (API y eventos), y la página no trae datos', async () => {
  const { p, ip, puerto, llave } = await arrancar(['--host', IP]);
  try {
    assert.equal(ip, IP);
    for (const ruta of ['/api/estado', '/api/eventos', '/api/estado?llave=', `/api/estado?llave=${llave}`, '/api/otra']) {
      const r = await pedir(ip, puerto, ruta);
      assert.equal(r.status, 401, `${ruta} respondió ${r.status}`);
      assert.doesNotMatch(r.cuerpo, /agentes|tienda|<html/i, `${ruta} dejó ver algo sin llave`);
    }
    assert.equal((await pedir(ip, puerto, '/api/estado', { llave: 'mala' })).status, 401);
    assert.equal((await pedir(ip, puerto, '/api/estado', { metodo: 'POST' })).status, 401);
    // la página es la misma del paquete: se ve sin llave, pero sin un solo dato de las sesiones
    for (const ruta of ['/', '/index.html', `/?llave=${llave}`]) {
      const r = await pedir(ip, puerto, ruta);
      assert.equal(r.status, 200, ruta);
      assert.doesNotMatch(r.cuerpo, /tienda|carrito|agentes/, `${ruta} trae datos`);
    }
  } finally {
    p.kill();
  }
});

test('privacidad 1.0: la llave va en una cabecera, no en una cookie (las cookies llegan a otros puertos de la misma IP)', async () => {
  const { p, ip, puerto, llave, salida } = await arrancar(['--host', IP]);
  try {
    // el enlace lleva la llave después del #: el navegador no la manda al servidor ni a un proxy
    assert.doesNotMatch(salida, /\?llave=/);
    const respuestas = [];
    for (const ruta of ['/', `/?llave=${llave}`, '/api/estado']) respuestas.push(await pedir(ip, puerto, ruta, { llave }));
    for (const r of respuestas) assert.equal(r.headers['set-cookie'], undefined, 'mandó una cookie');
    const f = JSON.parse(respuestas[2].cuerpo);
    assert.equal(f.agentes.length, 1);
    assert.equal((await pedir(ip, puerto, '/api/eventos', { llave })).status, 200);
    // una cookie con la llave (como la que vería otro servicio del mismo equipo) no abre nada
    for (const cookie of [`pets_office_llave=${llave}`, `pets_office_llave_${puerto}=${llave}`, `x-pets-office-key=${llave}`]) {
      assert.equal((await pedir(ip, puerto, '/api/estado', { cookie })).status, 401, cookie);
    }
  } finally {
    p.kill();
  }
});

test('v1.1: con la llave, una Host ajena sigue siendo rechazada', async () => {
  const { p, ip, puerto, llave } = await arrancar(['--host', IP]);
  try {
    for (const host of ['malo.example', `malo.example:${puerto}`, `localhost:${puerto}`, `127.0.0.1:${puerto}`].filter((h) => h !== `${IP}:${puerto}`)) {
      for (const ruta of ['/api/estado', '/']) {
        const r = await pedir(ip, puerto, ruta, { host, llave });
        assert.equal(r.status, 403, `Host ${host} en ${ruta} respondió ${r.status}`);
      }
    }
  } finally {
    p.kill();
  }
});

test('privacidad 1.0: sin llave, lo que llega por un proxy (aunque reescriba el Host a 127.0.0.1) recibe 403', async () => {
  const p = spawn(process.execPath, [CLI, '--puerto', '0'], { env: env() });
  try {
    const puerto = await new Promise((ok, mal) => {
      let s = '';
      p.stdout.on('data', (d) => {
        s += d;
        const m = s.match(/127\.0\.0\.1:(\d+)/);
        if (m) ok(Number(m[1]));
      });
      p.on('exit', (c) => mal(new Error(`salió con ${c}: ${s}`)));
    });
    // el navegador de este equipo: entra
    assert.equal((await pedir('127.0.0.1', puerto, '/api/estado')).status, 200);
    assert.equal((await pedir('127.0.0.1', puerto, '/')).status, 200);
    // lo que agregan nginx, Caddy, Traefik, cloudflared, ngrok o `tailscale serve`: no entra
    const proxys = [
      { 'X-Forwarded-For': '203.0.113.7' },
      { Forwarded: 'for=203.0.113.7' },
      { Via: '1.1 caddy' },
      { 'X-Real-IP': '203.0.113.7' },
      { 'X-Forwarded-Host': 'oficina.example.com' },
      { 'X-Forwarded-Proto': 'https' },
      { 'CF-Connecting-IP': '203.0.113.7' },
      { 'Tailscale-User-Login': 'alguien@example.com' },
      { 'ngrok-skip-browser-warning': '1' },
    ];
    for (const extra of proxys) {
      for (const ruta of ['/api/estado', '/api/eventos', '/']) {
        const r = await pedir('127.0.0.1', puerto, ruta, { extra });
        assert.equal(r.status, 403, `${JSON.stringify(extra)} en ${ruta} respondió ${r.status}`);
        assert.doesNotMatch(r.cuerpo, /tienda|agentes/);
      }
    }
    // nginx, por defecto, no agrega cabeceras de reenvío, pero habla HTTP/1.0 (o 1.1 desde 1.29.7) con "Connection: close"
    assert.match(await cruda('127.0.0.1', puerto, 'GET /api/estado HTTP/1.0', `127.0.0.1:${puerto}`), /^HTTP\/1\.1 403/);
    assert.match(await cruda('127.0.0.1', puerto, 'GET /api/estado HTTP/1.1', `127.0.0.1:${puerto}`, 'Connection: close\r\n'), /^HTTP\/1\.1 403/);
    assert.match(await cruda('127.0.0.1', puerto, 'GET /api/estado HTTP/1.1', `127.0.0.1:${puerto}`, 'Connection: keep-alive\r\n'), /^HTTP\/1\.1 200/);
    assert.match(await cruda('127.0.0.1', puerto, 'GET /api/estado HTTP/1.1', `127.0.0.1:${puerto}`), /^HTTP\/1\.1 200/);
  } finally {
    p.kill();
  }
});

test('privacidad 1.0: con llave, `tailscale serve` (que agrega X-Forwarded-For) sigue andando', async () => {
  const { p, ip, puerto, llave } = await arrancar(['--allowed-host', 'mi-pc.mi-red.ts.net']);
  try {
    assert.equal(ip, '127.0.0.1');
    const extra = { 'X-Forwarded-For': '100.64.0.1', 'X-Forwarded-Proto': 'https', 'Tailscale-User-Login': 'alguien@example.com' };
    assert.equal((await pedir(ip, puerto, '/api/estado', { host: 'mi-pc.mi-red.ts.net', llave, extra })).status, 200);
    assert.equal((await pedir(ip, puerto, '/api/estado', { host: 'mi-pc.mi-red.ts.net', extra })).status, 401);
  } finally {
    p.kill();
  }
});

test('privacidad 1.0: pareceProxy mira las cabeceras de reenvío, HTTP/1.0 y que la conexión sea de este equipo', async () => {
  const { pareceProxy } = await import(path.join(RAIZ, 'dist', 'servidor.js'));
  const req = (headers, httpVersion = '1.1', remoteAddress = '127.0.0.1') => ({ headers, httpVersion, socket: { remoteAddress } });
  assert.equal(pareceProxy(req({ host: '127.0.0.1:4747', 'user-agent': 'x', accept: '*/*', cookie: 'a=b' })), false);
  assert.equal(pareceProxy(req({}, '1.1', '::ffff:127.0.0.1')), false);
  assert.equal(pareceProxy(req({}, '1.1', '::1')), false);
  assert.equal(pareceProxy(req({ connection: 'keep-alive' })), false);
  assert.equal(pareceProxy(req({}, '1.0')), true);
  assert.equal(pareceProxy(req({ connection: 'close' })), true);
  assert.equal(pareceProxy(req({ connection: 'Upgrade, Close' })), true);
  assert.equal(pareceProxy(req({}, '1.1', '100.64.0.1')), true);
  for (const h of ['forwarded', 'via', 'x-forwarded-for', 'x-forwarded-port', 'x-real-ip', 'true-client-ip', 'cf-ray', 'fly-client-ip', 'tailscale-user-name', 'x-ngrok-agent']) {
    assert.equal(pareceProxy(req({ [h]: '1' })), true, h);
  }
});

test('privacidad 1.0: la página separa bien los eventos del stream (también cortados a la mitad)', async () => {
  const { separarEventos } = await import('../src/web/conexion.ts');
  assert.deepEqual(separarEventos('data: {"a":1}\n\n: sigo aquí\n\ndata: {"b"'), { datos: ['{"a":1}'], resto: 'data: {"b"' });
  assert.deepEqual(separarEventos('data: {"b":2}\r\n\r\n'), { datos: ['{"b":2}'], resto: '' });
  assert.deepEqual(separarEventos(''), { datos: [], resto: '' });
});

test('v1.1: escucha SOLO en la IP de --host', { skip: process.platform !== 'linux' && 'solo en Linux hay 127.0.0.2' }, async () => {
  const { p, puerto } = await arrancar(['--host', IP]);
  try {
    await assert.rejects(fetch(`http://127.0.0.1:${puerto}/`, { signal: AbortSignal.timeout(2000) }));
  } finally {
    p.kill();
  }
});

test('v1.1: --host rechaza 0.0.0.0, :: y lo que no es una IP', () => {
  for (const malo of ['0.0.0.0', '::', '[::]', 'mi-equipo.local', '']) {
    const r = spawnSync(process.execPath, [CLI, '--host', malo], { env: env(), encoding: 'utf8', timeout: 5000 });
    assert.equal(r.status, 1, `--host ${malo} no falló`);
    assert.match(r.stderr, /--host/);
  }
});

test('v1.1: --host solo acepta IPs concretas de este equipo (o de loopback), en su forma corta', async () => {
  const { ipDeHost } = await import(path.join(RAIZ, 'dist', 'servidor.js'));
  const interfaces = { tailscale0: [{ address: 'fd7a:115c:a1e0::1', family: 'IPv6' }, { address: '100.101.102.103', family: 'IPv4' }] };
  for (const malo of ['::0.0.0.0', '0:0::0.0.0.0', '::ffff:0.0.0.0', '224.0.0.1', '255.255.255.255', '8.8.8.8', 'fe80::1%eth0']) {
    assert.throws(() => ipDeHost(malo, interfaces), /--host/, `aceptó ${malo}`);
  }
  assert.equal(ipDeHost('100.101.102.103', interfaces), '100.101.102.103');
  assert.equal(ipDeHost('FD7A:115C:A1E0:0:0::1', interfaces), 'fd7a:115c:a1e0::1', 'la IPv6 queda como la escribe el navegador');
  assert.equal(ipDeHost('[::1]', interfaces), '::1');
  assert.equal(ipDeHost('127.0.0.2', interfaces), '127.0.0.2');
});

/** Manda una petición cruda (sin pasar por fetch, que arregla las URL) y devuelve la primera línea de la respuesta. */
function cruda(ip, puerto, linea, host, extra = '') {
  return new Promise((ok) => {
    // sin "Connection: close": así habla nginx con lo que tiene detrás, y sin llave eso recibe 403
    const s = net.connect(puerto, ip, () => s.write(`${linea}\r\nHost: ${host}\r\n${extra}\r\n`));
    let r = '';
    const fin = () => (s.destroy(), ok(r.split('\r\n')[0]));
    s.on('data', (d) => ((r += d), r.includes('\r\n') && fin()));
    s.on('close', fin);
    s.on('error', () => ok(''));
  });
}

for (const [modo, args] of [['con --host', ['--host', IP]], ['sin --host', []]]) {
  test(`v1.1: una petición mal formada no tumba la oficina (${modo})`, async () => {
    const p = spawn(process.execPath, [CLI, '--puerto', '0', ...args], { env: env() });
    let salio = false;
    p.on('exit', () => (salio = true));
    try {
      const { ip, puerto } = await new Promise((ok, mal) => {
        let s = '';
        p.stdout.on('data', (d) => {
          s += d;
          const m = s.match(/http:\/\/([^\s/:]+):(\d+)/);
          if (m) ok({ ip: m[1], puerto: Number(m[2]) });
        });
        p.on('exit', (c) => mal(new Error(`salió con ${c}: ${s}`)));
      });
      for (const linea of ['GET http://[:: HTTP/1.1', 'GET /%E0%A4%A HTTP/1.1', 'GET /%00 HTTP/1.1', 'GET /a%00b.js HTTP/1.1', 'HEAD /api/eventos HTTP/1.1']) {
        const r = await cruda(ip, puerto, linea, `${ip}:${puerto}`);
        assert.match(r, /^HTTP\/1\.1 (400|401|404|200)/, `${linea} → ${r}`);
      }
      await new Promise((ok) => setTimeout(ok, 200));
      assert.equal(salio, false, 'la oficina se cayó');
      assert.match(await cruda(ip, puerto, 'GET /api/estado HTTP/1.1', `${ip}:${puerto}`), /^HTTP\/1\.1 (200|401)/, 'después ya no respondía');
    } finally {
      p.kill();
    }
  });
}

/** Abre /api/eventos y devuelve el primer evento; con `ms`, deja la conexión abierta ese rato antes de cerrarla. */
function primerEvento(puerto, ms = 0) {
  return new Promise((ok, mal) => {
    const req = http.request({ host: '127.0.0.1', port: puerto, path: '/api/eventos', headers: { Host: `127.0.0.1:${puerto}` } }, (r) => {
      let buf = '';
      r.setEncoding('utf8');
      r.on('data', (d) => {
        buf += d;
        const i = buf.indexOf('\n\n');
        if (i >= 0 && !buf.startsWith('listo')) {
          const primero = buf.slice(0, i);
          buf = 'listo';
          setTimeout(() => (req.destroy(), ok(primero)), ms);
        }
      });
    });
    req.on('error', (e) => (e.code === 'ECONNRESET' ? undefined : mal(e)));
    req.end();
  });
}

test('revisión v3: quien abre la página recibe la foto de ahora, no la última que vio otro', async () => {
  const { iniciarServidor } = await import(path.join(RAIZ, 'dist', 'servidor.js'));
  const { cargarConfig } = await import(path.join(RAIZ, 'dist', 'config.js'));
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-office-foto-'));
  const sesion = path.join(home, '.claude', 'projects', '-trabajo-tienda', 's1.jsonl');
  fs.mkdirSync(path.dirname(sesion), { recursive: true });
  const linea = (o) => fs.appendFileSync(sesion, JSON.stringify({ cwd: '/trabajo/tienda', timestamp: new Date().toISOString(), ...o }) + '\n');
  linea({ type: 'user', message: { content: 'Arregla el carrito' } });
  const cfg = cargarConfig({ home, env: {} });
  const s = await iniciarServidor(cfg, path.join(RAIZ, 'dist', 'web'), 0, { intervaloMs: 30 });
  try {
    await primerEvento(s.puerto, 200); // alguien mira un rato y se va
    await new Promise((ok) => setTimeout(ok, 100));
    linea({ type: 'assistant', message: { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'Edit', input: { file_path: '/trabajo/tienda/nuevo.ts' } }] } });
    assert.match(await primerEvento(s.puerto), /nuevo\.ts/, 'el que llega después vio una foto vieja');
  } finally {
    await s.cerrar();
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('revisión v3: a un cliente de eventos que no lee se le corta, sin llenar la memoria', async () => {
  const { repartir } = await import(path.join(RAIZ, 'dist', 'servidor.js'));
  const cliente = (pendiente) => ({ writableLength: pendiente, escrito: '', cortado: false, write(t) { this.escrito += t; return true; }, end() {}, destroy() { this.cortado = true; } });
  const lee = cliente(0);
  const dormido = cliente(5000);
  const clientes = new Set([lee, dormido]);
  repartir(clientes, 'data: x\n\n', 1000);
  assert.equal(lee.escrito, 'data: x\n\n');
  assert.equal(dormido.escrito, '', 'al dormido no se le encola más');
  assert.ok(dormido.cortado, 'el dormido no se cortó');
  assert.deepEqual([...clientes], [lee]);
});

test('revisión v3: en el puerto 80 se acepta la cabecera Host sin puerto (y solo la propia)', async () => {
  const { hostPermitido } = await import(path.join(RAIZ, 'dist', 'servidor.js'));
  assert.ok(hostPermitido('127.0.0.1', 80));
  assert.ok(hostPermitido('localhost:80', 80));
  assert.ok(hostPermitido('100.101.102.103', 80, '100.101.102.103'));
  assert.ok(!hostPermitido('127.0.0.1', 80, '100.101.102.103'));
  assert.ok(!hostPermitido('127.0.0.1', 4747), 'fuera del 80, sin puerto no vale');
  assert.ok(!hostPermitido('malo.example', 80));
});

test('v1.1: sin --host no hay llave y sigue solo en este equipo', async () => {
  const p = spawn(process.execPath, [CLI, '--puerto', '0'], { env: env() });
  try {
    const salida = await new Promise((ok, mal) => {
      let s = '';
      p.stdout.on('data', (d) => {
        s += d;
        if (/Ctrl\+C/.test(s)) ok(s);
      });
      p.on('exit', (c) => mal(new Error(`salió con ${c}: ${s}`)));
    });
    assert.doesNotMatch(salida, /llave=/);
    const puerto = Number(salida.match(/127\.0\.0\.1:(\d+)/)[1]);
    assert.equal((await pedir('127.0.0.1', puerto, '/api/estado')).status, 200);
  } finally {
    p.kill();
  }
});

// ---------- v5: el modo celular (tailscale serve + identidad del dueño) y la llave fija ----------

const DUENO = 'dueno@example.com';
const NOMBRE = 'mi-pc.mi-red.ts.net';

/**
 * Un `tailscale` falso en el PATH: responde `status --json` y `serve status --json` con lo que se le dé y anota
 * con qué lo llamaron. Así las pruebas nunca tocan el Tailscale de verdad y se ve que la oficina solo lo lee.
 */
function tailscaleFalso({ status = {}, serve = {} } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-office-ts-'));
  fs.writeFileSync(path.join(dir, 'status.json'), JSON.stringify(status));
  fs.writeFileSync(path.join(dir, 'serve.json'), JSON.stringify(serve));
  const guion = `#!/bin/sh\necho "$@" >> "${dir}/llamadas"\nif [ "$1" = status ]; then cat "${dir}/status.json"; elif [ "$1" = serve ]; then cat "${dir}/serve.json"; else exit 3; fi\n`;
  fs.writeFileSync(path.join(dir, 'tailscale'), guion, { mode: 0o755 });
  return { dir, llamadas: () => fs.readFileSync(path.join(dir, 'llamadas'), 'utf8').trim().split('\n') };
}

/** Arranca el modo celular y espera hasta "Ctrl+C"; devuelve el puerto local y lo que dijo. */
function arrancarCelular(args, { path: ruta = process.env.PATH } = {}) {
  return new Promise((ok, mal) => {
    const p = spawn(process.execPath, [CLI, 'phone', '--port', '0', '--lang', 'en', ...args], { env: { ...env(), PATH: ruta } });
    let salida = '';
    p.stdout.on('data', (d) => {
      salida += d;
      if (/Ctrl\+C/.test(salida)) ok({ p, salida, puerto: Number(salida.match(/127\.0\.0\.1:(\d+)/)[1]) });
    });
    p.on('exit', (c) => mal(new Error(`salió con ${c}: ${salida}`)));
  });
}

const comoServe = (login, extra = {}) => ({ 'X-Forwarded-For': '100.101.102.103', 'X-Forwarded-Proto': 'https', 'Tailscale-User-Login': login, 'Tailscale-User-Name': 'Dueño', ...extra });

test('v5 celular: entra sin llave solo el dueño, por `tailscale serve`; todo lo demás recibe 403', async () => {
  const ts = tailscaleFalso();
  const { p, puerto, salida } = await arrancarCelular(['--owner', DUENO, '--allowed-host', NOMBRE], { path: `${ts.dir}:${process.env.PATH}` });
  const host = `${NOMBRE}:4747`;
  try {
    // el dueño, con el Host que manda serve --https=4747 (y también en el 443): ve la página, los datos y el manifest
    for (const ruta of ['/api/estado', '/api/eventos', '/', '/manifest.webmanifest', '/icono-180.png']) {
      assert.equal((await pedir('127.0.0.1', puerto, ruta, { host, extra: comoServe(DUENO) })).status, 200, ruta);
    }
    const f = JSON.parse((await pedir('127.0.0.1', puerto, '/api/estado', { host, extra: comoServe(DUENO) })).cuerpo);
    assert.equal(f.agentes.length, 1);
    assert.equal((await pedir('127.0.0.1', puerto, '/api/estado', { host: NOMBRE, extra: comoServe('Dueno@Example.COM') })).status, 200, 'el login no distingue mayúsculas');
    // lo que no es el dueño por serve: otra persona, sin cabecera, dos logins, la cabecera vacía, solo el nombre
    const malos = [
      ['otra persona', comoServe('otra@example.com')],
      ['parecida', comoServe(`${DUENO}.evil.com`)],
      ['sin cabecera', { 'X-Forwarded-For': '100.101.102.103' }],
      ['nada', {}],
      ['dos logins', { 'Tailscale-User-Login': [DUENO, 'otra@example.com'] }],
      ['vacía', { 'Tailscale-User-Login': '' }],
      ['solo el nombre', { 'Tailscale-User-Name': 'Dueño' }],
      ['una llave', { 'X-Pets-Office-Key': 'A'.repeat(32) }],
    ];
    for (const [caso, extra] of malos) {
      for (const ruta of ['/api/estado', '/api/eventos', '/', '/manifest.webmanifest']) {
        const r = await pedir('127.0.0.1', puerto, ruta, { host, extra });
        assert.equal(r.status, 403, `${caso} en ${ruta} respondió ${r.status}`);
        assert.doesNotMatch(r.cuerpo, /tienda|carrito|agentes/);
      }
    }
    // una Host ajena no pasa ni con el dueño
    for (const h of ['malo.example', `malo.example:4747`, `${NOMBRE}:4748`, `otro.${NOMBRE}:4747`]) {
      assert.equal((await pedir('127.0.0.1', puerto, '/api/estado', { host: h, extra: comoServe(DUENO) })).status, 403, h);
    }
    // la terminal: el link fijo sin llave, el QR y el comando de serve para pegar (sin correrlo)
    assert.match(salida, /https:\/\/mi-pc\.mi-red\.ts\.net:4747\//);
    assert.doesNotMatch(salida, /llave=/);
    assert.match(salida, /[▀▄█]{20,}/, 'no hay QR');
    assert.ok(salida.includes(`tailscale serve --bg --https=4747 http://127.0.0.1:${puerto}`), 'no dice el comando de serve');
    assert.match(salida, /tailscale serve status/);
    assert.deepEqual(ts.llamadas(), ['serve status --json'], 'la oficina corrió algo más que leer Tailscale');
  } finally {
    p.kill();
    fs.rmSync(ts.dir, { recursive: true, force: true });
  }
});

test('v5 celular: escucha solo en 127.0.0.1, y el nombre y el dueño salen de `tailscale status --json`', async () => {
  const ts = tailscaleFalso({
    status: { Self: { DNSName: 'victus.ejemplo.ts.net.', UserID: 77 }, User: { 77: { LoginName: 'yo@example.com' }, 5: { LoginName: 'otro@example.com' } } },
  });
  const { p, puerto, salida } = await arrancarCelular([], { path: `${ts.dir}:${process.env.PATH}` });
  try {
    assert.match(salida, /https:\/\/victus\.ejemplo\.ts\.net:4747\//);
    assert.match(salida, /yo@example\.com/);
    assert.equal((await pedir('127.0.0.1', puerto, '/api/estado', { host: 'victus.ejemplo.ts.net:4747', extra: comoServe('yo@example.com') })).status, 200);
    assert.equal((await pedir('127.0.0.1', puerto, '/api/estado', { host: 'victus.ejemplo.ts.net:4747', extra: comoServe('otro@example.com') })).status, 403);
    if (process.platform === 'linux') await assert.rejects(fetch(`http://127.0.0.2:${puerto}/`, { signal: AbortSignal.timeout(2000) }));
    assert.deepEqual(ts.llamadas(), ['status --json', 'serve status --json']);
  } finally {
    p.kill();
    fs.rmSync(ts.dir, { recursive: true, force: true });
  }
});

test('v5 celular: si `serve` ya apunta a la oficina, lo dice; sin Tailscale ni --owner, o con --host, no arranca', async () => {
  // el puerto fijo: con serve apuntando a él, la terminal dice que está listo
  const libre = await new Promise((ok) => {
    const s = net.createServer().listen(0, '127.0.0.1', () => {
      const n = s.address().port;
      s.close(() => ok(n));
    });
  });
  const ts = tailscaleFalso({ serve: { TCP: { 4747: { HTTPS: true } }, Web: { [`${NOMBRE}:4747`]: { Handlers: { '/': { Proxy: `http://127.0.0.1:${libre}` } } } } } });
  const r = spawn(process.execPath, [CLI, 'phone', '--owner', DUENO, '--allowed-host', NOMBRE, '--port', String(libre), '--lang', 'en'], { env: { ...env(), PATH: `${ts.dir}:${process.env.PATH}` } });
  try {
    const salida = await new Promise((ok, mal) => {
      let s = '';
      r.stdout.on('data', (d) => ((s += d), /Ctrl\+C/.test(s) && ok(s)));
      r.on('exit', (c) => mal(new Error(`salió con ${c}: ${s}`)));
    });
    assert.match(salida, /✓ tailscale serve is ready/);
    assert.doesNotMatch(salida, /tailscale serve --bg/);
    // con el puerto ocupado (por esa misma oficina) no prueba otro: serve apunta a ese
    const otra = spawnSync(process.execPath, [CLI, 'phone', '--owner', DUENO, '--allowed-host', NOMBRE, '--port', String(libre), '--lang', 'en'], { env: { ...env(), PATH: `${ts.dir}:${process.env.PATH}` }, encoding: 'utf8', timeout: 10_000 });
    assert.equal(otra.status, 1);
    assert.match(otra.stderr, new RegExp(`port ${libre} is busy`));
  } finally {
    r.kill();
    fs.rmSync(ts.dir, { recursive: true, force: true });
  }
  // sin Tailscale en el PATH y sin --owner: explica qué falta
  const vacio = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-office-sin-ts-'));
  try {
    const sin = spawnSync(process.execPath, [CLI, 'phone', '--port', '0', '--lang', 'en'], { env: { ...env(), PATH: vacio }, encoding: 'utf8', timeout: 10_000 });
    assert.equal(sin.status, 1);
    assert.match(sin.stderr, /--owner/);
  } finally {
    fs.rmSync(vacio, { recursive: true, force: true });
  }
  const conHost = spawnSync(process.execPath, [CLI, 'phone', '--owner', DUENO, '--allowed-host', NOMBRE, '--host', IP], { env: env(), encoding: 'utf8', timeout: 10_000 });
  assert.equal(conHost.status, 1);
  assert.match(conHost.stderr, /127\.0\.0\.1/);
});

test('v5: las cabeceras de Tailscale no abren nada con --host (ni con la llave) ni en el modo de siempre', async () => {
  const { p, ip, puerto, llave } = await arrancar(['--host', IP]);
  try {
    assert.equal((await pedir(ip, puerto, '/api/estado', { llave })).status, 200);
    for (const extra of [comoServe(DUENO), { 'Tailscale-User-Login': DUENO }, { 'Tailscale-Headers-Info': 'x' }]) {
      for (const ruta of ['/api/estado', '/api/eventos', '/']) {
        assert.equal((await pedir(ip, puerto, ruta, { llave, extra })).status, 403, `${JSON.stringify(extra)} con llave en ${ruta}`);
        assert.equal((await pedir(ip, puerto, ruta, { extra })).status, 403, `${JSON.stringify(extra)} sin llave en ${ruta}`);
      }
    }
  } finally {
    p.kill();
  }
  // el modo de siempre (sin llave, solo este equipo): el dueño "por serve" tampoco entra
  const q = spawn(process.execPath, [CLI, '--puerto', '0'], { env: env() });
  try {
    const puertoLocal = await new Promise((ok, mal) => {
      let s = '';
      q.stdout.on('data', (d) => ((s += d), /Ctrl\+C/.test(s) && ok(Number(s.match(/127\.0\.0\.1:(\d+)/)[1]))));
      q.on('exit', (c) => mal(new Error(`salió con ${c}: ${s}`)));
    });
    for (const ruta of ['/api/estado', '/']) assert.equal((await pedir('127.0.0.1', puertoLocal, ruta, { extra: { 'Tailscale-User-Login': DUENO } })).status, 403, ruta);
  } finally {
    q.kill();
  }
});

test('v5 celular: esDelDueno pide un solo login igual al del dueño y que la conexión sea de este equipo', async () => {
  const { esDelDueno, iniciarServidor } = await import(path.join(RAIZ, 'dist', 'servidor.js'));
  const req = (login, remoteAddress = '127.0.0.1') => ({ headers: login === undefined ? {} : { 'tailscale-user-login': login }, socket: { remoteAddress } });
  assert.equal(esDelDueno(req(DUENO), DUENO), true);
  assert.equal(esDelDueno(req(` ${DUENO.toUpperCase()} `, '::ffff:127.0.0.1'), DUENO), true);
  assert.equal(esDelDueno(req(DUENO, '100.101.102.103'), DUENO), false, 'desde otra IP no es serve de este equipo');
  assert.equal(esDelDueno(req(undefined), DUENO), false);
  assert.equal(esDelDueno(req(`${DUENO}, ${DUENO}`), DUENO), false);
  assert.equal(esDelDueno(req(['a', 'b']), DUENO), false);
  assert.equal(esDelDueno(req('otra@example.com'), DUENO), false);
  // el servidor no deja armar el modo celular escuchando fuera de 127.0.0.1, sin nombre o con llave
  const cfg = { cuentas: [], minutos: 60 };
  assert.throws(() => iniciarServidor(cfg, '.', 0, { dueno: DUENO, nombres: [NOMBRE], host: '100.101.102.103' }), /127\.0\.0\.1/);
  assert.throws(() => iniciarServidor(cfg, '.', 0, { dueno: DUENO }), /name/);
  assert.throws(() => iniciarServidor(cfg, '.', 0, { dueno: DUENO, nombres: [NOMBRE], llave: 'x'.repeat(32) }), /key/);
});

test('v5 celular (revisión): otra persona con cuenta en este equipo no entra mandando la cabecera directo a 127.0.0.1', async () => {
  const { uidDelOtroLado, conexionDeConfianza } = await import(path.join(RAIZ, 'dist', 'servidor.js'));
  // /proc/net/tcp: la conexión de 127.0.0.1:51000 (el cliente) a 127.0.0.1:4748 (la oficina, puerto 0x128C)
  const tabla = (uidCliente) => [
    '  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode',
    '   0: 0100007F:128C 00000000:0000 0A 00000000:00000000 00:00000000 00000000  1000        0 11 1',
    // una conexión vieja con los mismos puertos, en TIME_WAIT (06): uid 0 e inodo 0, no cuenta
    '   9: 0100007F:C738 0100007F:128C 06 00000000:00000000 03:00000000 00000000     0        0 0 3',
    `   1: 0100007F:C738 0100007F:128C 01 00000000:00000000 00:00000000 00000000  ${uidCliente}        0 12 1`,
    '   2: 0100007F:128C 0100007F:C738 01 00000000:00000000 00:00000000 00000000  1000        0 13 1',
  ].join('\n');
  assert.equal(uidDelOtroLado(tabla(0), 51000, 4748), 0);
  assert.equal(uidDelOtroLado(tabla(1001), 51000, 4748), 1001);
  assert.equal(uidDelOtroLado(tabla(0), 51001, 4748), undefined);
  const socket = () => ({ remotePort: 51000, localPort: 4748 });
  assert.equal(conexionDeConfianza(socket(), () => tabla(0), 1000, 'linux'), true, 'tailscaled (root) no entró');
  assert.equal(conexionDeConfianza(socket(), () => tabla(1000), 1000, 'linux'), true, 'el mismo usuario no entró');
  assert.equal(conexionDeConfianza(socket(), () => tabla(1001), 1000, 'linux'), false, 'otro usuario entró');
  assert.equal(conexionDeConfianza(socket(), () => '', 1000, 'linux'), false, 'sin la fila, entró');
  assert.equal(conexionDeConfianza(socket(), () => { throw new Error('sin /proc'); }, 1000, 'linux'), false);
  // y la conexión de verdad de esta prueba (el mismo usuario) sí se reconoce en el /proc real
  if (process.platform === 'linux') {
    const srv = http.createServer((req, res) => res.end(String(conexionDeConfianza(req.socket))));
    await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
    try {
      const r = await pedir('127.0.0.1', srv.address().port, '/');
      assert.equal(r.cuerpo, 'true');
    } finally {
      srv.close();
    }
  }
});

test('v5: la llave fija se crea una vez con permisos 0600, sirve en el siguiente arranque y --rotate la cambia', { skip: process.platform === 'win32' && 'permisos de Unix' }, async () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-office-llave-'));
  const archivo = path.join(home, '.config', 'pets-office', 'llave');
  const con = async (args) => {
    const { p, llave, salida } = await new Promise((ok, mal) => {
      const p = spawn(process.execPath, [CLI, '--puerto', '0', '--host', IP, '--lang', 'en', ...args], { env: { ...env(), HOME: home } });
      let s = '';
      p.stdout.on('data', (d) => {
        s += d;
        const m = s.match(/#llave=([A-Za-z0-9_-]+)/);
        if (m && /Ctrl\+C/.test(s)) ok({ p, llave: m[1], salida: s });
      });
      p.on('exit', (c) => mal(new Error(`salió con ${c}: ${s}`)));
    });
    p.kill();
    return { llave, salida };
  };
  try {
    const a = await con([]);
    assert.equal(fs.readFileSync(archivo, 'utf8').trim(), a.llave);
    assert.equal(fs.statSync(archivo).mode & 0o777, 0o600);
    assert.equal(fs.statSync(path.dirname(archivo)).mode & 0o777, 0o700);
    assert.ok(a.llave.length >= 32);
    assert.match(a.salida, /fixed/);
    assert.equal((await con([])).llave, a.llave, 'la llave cambió sin --rotate');
    const b = await con(['--rotate']);
    assert.notEqual(b.llave, a.llave);
    assert.match(b.salida, /New key/);
    assert.equal((await con([])).llave, b.llave);
    // si quedó legible para otros, se cierra a 0600 sin cambiarla
    fs.chmodSync(archivo, 0o644);
    assert.equal((await con([])).llave, b.llave);
    assert.equal(fs.statSync(archivo).mode & 0o777, 0o600);
    // una llave rota (o vacía) se cambia por una buena
    fs.writeFileSync(archivo, 'corta\n');
    assert.match((await con([])).llave, /^[A-Za-z0-9_-]{32,}$/);
    // si es un enlace, no se sigue: se reemplaza el enlace y el archivo al que apuntaba queda igual
    const ajeno = path.join(home, 'ajeno.txt');
    fs.writeFileSync(ajeno, 'B'.repeat(40));
    fs.rmSync(archivo);
    fs.symlinkSync(ajeno, archivo);
    const c = await con([]);
    assert.notEqual(c.llave, 'B'.repeat(40));
    assert.equal(fs.readFileSync(ajeno, 'utf8'), 'B'.repeat(40));
    assert.ok(!fs.lstatSync(archivo).isSymbolicLink());
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('v5 (revisión): varios primeros arranques a la vez terminan con la misma llave', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-office-carrera-'));
  const archivo = path.join(dir, 'pets-office', 'llave');
  const guion = `import { llaveFija } from ${JSON.stringify(path.join(RAIZ, 'dist', 'llave.js'))};\nconsole.log(llaveFija({ archivo: ${JSON.stringify(archivo)} }).llave);`;
  try {
    for (let vuelta = 0; vuelta < 3; vuelta++) {
      fs.rmSync(path.dirname(archivo), { recursive: true, force: true });
      const salidas = await Promise.all(
        Array.from({ length: 6 }, () => new Promise((ok, mal) => {
          const p = spawn(process.execPath, ['--input-type=module', '-e', guion]);
          let s = '';
          p.stdout.on('data', (d) => (s += d));
          p.on('exit', (c) => (c === 0 ? ok(s.trim()) : mal(new Error(`salió con ${c}`))));
        })),
      );
      assert.equal(new Set(salidas).size, 1, `quedaron llaves distintas: ${salidas.join(' ')}`);
      assert.equal(fs.readFileSync(archivo, 'utf8').trim(), salidas[0]);
      assert.deepEqual(fs.readdirSync(path.dirname(archivo)), ['llave'], 'quedaron temporales');
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('v5: el manifest y el ícono para la pantalla de inicio, sin ningún secreto en la dirección que abren', async () => {
  const web = path.join(RAIZ, 'dist', 'web');
  const m = JSON.parse(fs.readFileSync(path.join(web, 'manifest.webmanifest'), 'utf8'));
  assert.equal(m.display, 'standalone');
  assert.equal(m.start_url, './');
  assert.doesNotMatch(JSON.stringify(m), /llave|key|token/i);
  for (const u of [m.start_url, m.scope]) assert.doesNotMatch(u, /[#?]/, 'la dirección del ícono lleva algo más');
  for (const i of m.icons) assert.ok(fs.readFileSync(path.join(web, i.src)).subarray(1, 4).toString() === 'PNG', i.src);
  const html = fs.readFileSync(path.join(web, 'index.html'), 'utf8');
  assert.match(html, /rel="manifest" href="\.\/manifest\.webmanifest"/);
  assert.match(html, /rel="apple-touch-icon" href="\.\/icono-180\.png"/);
  assert.equal(fs.readFileSync(path.join(web, 'icono-180.png')).readUInt32BE(16), 180);
  // se sirve con su tipo, y con llave también se ve sin ella (no trae datos, como la página)
  const { p, ip, puerto } = await arrancar(['--host', IP]);
  try {
    const r = await pedir(ip, puerto, '/manifest.webmanifest');
    assert.equal(r.status, 200);
    assert.equal(r.headers['content-type'], 'application/manifest+json');
  } finally {
    p.kill();
  }
});
