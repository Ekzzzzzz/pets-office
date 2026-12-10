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
