// Pruebas de la v1 con sesiones FALSAS en un HOME temporal (nunca con sesiones reales).
// Cada prueba corresponde a un criterio de "listo cuando" de la ficha.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(RAIZ, 'dist', 'cli.js');
const ahora = Date.now();
const iso = (msAtras = 0) => new Date(ahora - msAtras).toISOString();

function escribir(archivo, lineas) {
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  fs.writeFileSync(archivo, lineas.map((l) => JSON.stringify(l)).join('\n') + '\n');
}

const base = (extra) => ({ cwd: '/trabajo/tienda', gitBranch: 'dev', sessionId: 'x', timestamp: iso(), entrypoint: 'cli', ...extra });
const pedido = (t) => base({ type: 'user', message: { role: 'user', content: t } });
const herramienta = (name, input) =>
  base({ type: 'assistant', message: { model: 'modelo-falso', stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name, input }] } });
const dice = (t, stop = 'end_turn') => base({ type: 'assistant', message: { model: 'modelo-falso', stop_reason: stop, content: [{ type: 'text', text: t }] } });

function diaCodex(home) {
  const f = new Date(ahora);
  const p = (n) => String(n).padStart(2, '0');
  return path.join(home, '.codex', 'sessions', String(f.getFullYear()), p(f.getMonth() + 1), p(f.getDate()));
}
const cx = (type, payload) => ({ timestamp: iso(), type, payload });

let HOME;
before(() => {
  HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-office-prueba-'));
  const proy = path.join(HOME, '.claude', 'projects', '-trabajo-tienda');
  escribir(path.join(proy, 's-trabaja.jsonl'), [
    pedido('<system-reminder>ruido</system-reminder>Arregla el carrito de compras'),
    herramienta('Bash', { command: 'npm test' }),
  ]);
  escribir(path.join(proy, 's-espera.jsonl'), [pedido('Escribe el README'), dice('Listo, ¿lo reviso?')]);
  escribir(path.join(proy, 's-piensa.jsonl'), [pedido('Revisa el login')]);
  // subagente terminado de s-trabaja
  const sub = path.join(proy, 's-trabaja', 'subagents');
  escribir(path.join(sub, 'agent-a1.jsonl'), [
    base({ type: 'user', isSidechain: true, message: { role: 'user', content: 'Busca precios' } }),
    dice('Encontré 3 precios', 'end_turn'),
  ]);
  fs.writeFileSync(path.join(sub, 'agent-a1.meta.json'), JSON.stringify({ agentType: 'buscador', description: 'Buscar precios', finished: true }));
  // otra cuenta de Claude, sin cupo
  escribir(path.join(HOME, '.claude-b', 'projects', '-trabajo-tienda', 's-b.jsonl'), [
    pedido('Reparte el trabajo'),
    base({ type: 'assistant', isApiErrorMessage: true, error: 'rate_limit', message: { model: '<synthetic>', content: [{ type: 'text', text: "You've hit your session limit · resets 3am" }] } }),
  ]);
  fs.mkdirSync(path.join(HOME, '.config', 'pets-office'), { recursive: true });
  fs.writeFileSync(
    path.join(HOME, '.config', 'pets-office', 'config.json'),
    JSON.stringify({ cuentas: [{ tipo: 'claude', carpeta: '~/.claude-b', nombre: 'Claude B', mascota: 'perro' }] }),
  );
  // Codex: uno trabajando (con un ayudante) y uno terminado
  const dia = diaCodex(HOME);
  escribir(path.join(dia, 'rollout-1.jsonl'), [
    cx('session_meta', { id: 'c1', cwd: '/trabajo/tienda', source: 'exec' }),
    cx('response_item', { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Haz la pieza del panel' }] }),
    cx('response_item', { type: 'custom_tool_call', name: 'exec', call_id: 'k1', input: 'tools.exec_command({cmd:"npm run build"})' }),
    cx('event_msg', { type: 'token_count', rate_limits: { primary: { used_percent: 40, window_minutes: 300, resets_at: Math.floor(ahora / 1000) + 3600 } } }),
  ]);
  escribir(path.join(dia, 'rollout-2.jsonl'), [
    cx('session_meta', { id: 'c2', cwd: '/trabajo/tienda', source: { subagent: { thread_spawn: { parent_thread_id: 'c1', agent_nickname: 'Kepler' } } } }),
    cx('response_item', { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Revisa la pieza' }] }),
    cx('event_msg', { type: 'task_complete', last_agent_message: 'Todo bien' }),
  ]);
  // una sesión vieja que NO debe aparecer
  const vieja = path.join(proy, 's-vieja.jsonl');
  escribir(vieja, [pedido('algo de ayer')]);
  const t = new Date(ahora - 5 * 3600_000);
  fs.utimesSync(vieja, t, t);
});
after(() => fs.rmSync(HOME, { recursive: true, force: true }));

const env = () => ({ ...process.env, HOME, XDG_CONFIG_HOME: '', CLAUDE_CONFIG_DIR: '' });
function foto() {
  const r = spawnSync(process.execPath, [CLI, '--una-vez'], { env: env(), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
}
const por = (f, fin) => f.agentes.find((a) => a.id.endsWith(fin));

test('criterio 2: encuentra solas ~/.claude y ~/.codex y suma la cuenta del archivo de configuración', () => {
  const f = foto();
  assert.deepEqual(f.cuentas.map((c) => c.nombre).sort(), ['Claude', 'Claude B', 'Codex']);
  assert.equal(f.cuentas.find((c) => c.nombre === 'Codex').mascota, 'hamster');
  assert.equal(f.cuentas.find((c) => c.nombre === 'Claude B').mascota, 'perro');
});

test('criterio 3: cada sesión tiene el estado correcto', () => {
  const f = foto();
  assert.equal(por(f, 's-trabaja').estado, 'trabajando');
  assert.equal(por(f, 's-trabaja').detalle, 'npm test');
  assert.equal(por(f, 's-espera').estado, 'esperando');
  assert.equal(por(f, 's-piensa').estado, 'pensando');
  assert.equal(por(f, 'agent-a1').estado, 'termino');
  assert.equal(por(f, 'agent-a1').padre, por(f, 's-trabaja').id);
  assert.equal(por(f, 's-b').estado, 'sin_cupo');
  assert.match(por(f, 's-b').cupo.texto, /session limit/);
  assert.equal(por(f, ':c1').estado, 'trabajando');
  assert.equal(por(f, ':c1').detalle, 'npm run build');
  assert.equal(por(f, ':c1').cupo.usadoPct, 40);
  assert.equal(por(f, ':c2').estado, 'termino');
  assert.equal(por(f, ':c2').apodo, 'Kepler');
  assert.equal(por(f, ':c2').padre, por(f, ':c1').id);
  assert.equal(f.agentes.some((a) => a.id.endsWith('s-vieja')), false, 'la sesión vieja no debe aparecer');
});

test('criterio 4: la ficha trae el encargo limpio, el proyecto y los pasos', () => {
  const a = por(foto(), 's-trabaja');
  assert.equal(a.encargo, 'Arregla el carrito de compras');
  assert.equal(a.proyecto, 'tienda');
  assert.equal(a.rama, 'dev');
  assert.equal(a.pasos.at(-1).etiqueta, 'v_comando');
  assert.match(a.pasos.at(-1).texto, /^npm test/);
});

test('criterio 3: si el cupo de Codex se acaba, todos los Codex duermen juntos', () => {
  const dia = diaCodex(HOME);
  const extra = path.join(dia, 'rollout-3.jsonl');
  escribir(extra, [
    cx('session_meta', { id: 'c3', cwd: '/trabajo/tienda', source: 'exec' }),
    cx('event_msg', { type: 'token_count', rate_limits: { primary: { used_percent: 100, resets_at: Math.floor(ahora / 1000) + 3600 } } }),
  ]);
  try {
    const f = foto();
    assert.equal(por(f, ':c1').estado, 'sin_cupo');
    assert.equal(por(f, ':c3').estado, 'sin_cupo');
    assert.equal(por(f, ':c2').estado, 'termino', 'el que ya terminó sigue en el café');
  } finally {
    fs.rmSync(extra);
  }
});

function huella(dir) {
  const out = [];
  const recorrer = (d) => {
    for (const n of fs.readdirSync(d).sort()) {
      const p = path.join(d, n);
      const st = fs.statSync(p);
      if (st.isDirectory()) recorrer(p);
      else out.push(`${p} ${st.mtimeMs} ${crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')}`);
    }
  };
  recorrer(dir);
  return out.join('\n');
}

function arrancar() {
  return new Promise((ok, mal) => {
    const p = spawn(process.execPath, [CLI, '--puerto', '0'], { env: env() });
    let salida = '';
    p.stdout.on('data', (d) => {
      salida += d;
      const m = salida.match(/http:\/\/127\.0\.0\.1:(\d+)/);
      if (m) ok({ p, puerto: Number(m[1]) });
    });
    p.on('exit', (c) => mal(new Error(`salió con ${c}: ${salida}`)));
  });
}

test('criterios 1, 3 y 5: arranca, avisa en menos de 5 s, solo lee y solo responde en este equipo', async () => {
  const antes = huella(HOME);
  const { p, puerto } = await arrancar();
  try {
    const url = `http://127.0.0.1:${puerto}`;
    // la página
    const html = await fetch(url).then((r) => r.text());
    assert.match(html, /Pets Office/);
    // la foto
    const f = await fetch(`${url}/api/estado`).then((r) => r.json());
    assert.ok(f.agentes.length >= 6);
    // otra cabecera Host (DNS rebinding) → 403
    const http = await import('node:http');
    const codigo = await new Promise((ok) =>
      http.get({ host: '127.0.0.1', port: puerto, path: '/api/estado', headers: { Host: 'malo.example:80' } }, (r) => ok(r.statusCode)),
    );
    assert.equal(codigo, 403);
    // solo GET
    assert.equal((await fetch(`${url}/api/estado`, { method: 'POST' })).status, 405);
    // no sale de la carpeta de la página
    assert.equal((await fetch(`${url}/..%2f..%2fpackage.json`)).status, 404);
    // no responde por otra IP del equipo
    const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal);
    for (const ip of ips) {
      await assert.rejects(fetch(`http://${ip.address}:${puerto}/api/estado`, { signal: AbortSignal.timeout(2000) }));
    }
    // solo lee: nada cambió en el HOME de prueba
    assert.equal(huella(HOME), antes, 'Pets Office escribió o tocó algo en las carpetas de los agentes');

    // aviso en vivo: una sesión cambia y la página se entera en menos de 5 s
    const ctrl = new AbortController();
    const res = await fetch(`${url}/api/eventos`, { signal: ctrl.signal });
    const lector = res.body.getReader();
    await lector.read(); // la primera foto
    const t0 = Date.now();
    fs.appendFileSync(
      path.join(HOME, '.claude', 'projects', '-trabajo-tienda', 's-piensa.jsonl'),
      JSON.stringify(herramienta('Edit', { file_path: '/trabajo/tienda/login.ts' })) + '\n',
    );
    let visto = false;
    let buf = '';
    while (Date.now() - t0 < 5000 && !visto) {
      const { value } = await lector.read();
      buf += new TextDecoder().decode(value);
      if (/"detalle":"\/trabajo\/tienda\/login.ts"/.test(buf)) visto = true;
    }
    ctrl.abort();
    assert.ok(visto, 'la página no se enteró del cambio en 5 s');
  } finally {
    p.kill();
  }
});

test('criterio 5: no hay rutas ni datos personales en el código', () => {
  // Rutas de una persona en cualquier sistema. Quien publique puede sumar sus propios datos
  // (nombre, usuario…) con PETS_OFFICE_PRIVADO="regex": así no quedan escritos en el repo.
  const patron = ['/home/[a-z]', '/Users/[A-Za-z]', 'C:\\\\Users\\\\', process.env.PETS_OFFICE_PRIVADO].filter(Boolean).join('|');
  // -I: salta los binarios (las capturas se revisan a ojo; su HOME falso va a la carpeta temporal del sistema)
  // todo lo que va en el paquete o en el repo: también las traducciones del README y la licencia
  const readmes = fs.readdirSync(RAIZ).filter((f) => /^README(\..+)?\.md$/.test(f));
  assert.ok(readmes.length >= 6, 'faltan README por revisar');
  const r = spawnSync('grep', ['-rniIE', patron, 'src', 'dist', 'scripts', 'test', 'docs', 'package.json', ...readmes, 'AGENTS.md', 'LICENSE'], { cwd: RAIZ, encoding: 'utf8' });
  assert.equal(r.stdout, '', `Encontré datos personales:\n${r.stdout}`);
  assert.equal(r.status, 1, `grep no corrió bien (¿falta un archivo?): ${r.stderr}`);
});

test('revisión v3: una FIFO o un .meta.json enorme no dejan la oficina colgada', { skip: process.platform === 'win32' && 'sin mkfifo' }, () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-office-fifo-'));
  try {
    const proy = path.join(home, '.claude', 'projects', '-trabajo-tienda');
    escribir(path.join(proy, 's1.jsonl'), [pedido('Arregla el carrito')]);
    const sub = path.join(proy, 's1', 'subagents');
    escribir(path.join(sub, 'agent-a.jsonl'), [pedido('Mira el carrito')]);
    for (const f of [path.join(proy, 'fifo.jsonl'), path.join(sub, 'agent-b.jsonl'), path.join(sub, 'agent-a.meta.json')]) {
      assert.equal(spawnSync('mkfifo', [f]).status, 0, 'no pude crear la FIFO');
    }
    // un .meta.json de 2 MiB (JSON válido): no se lee
    escribir(path.join(sub, 'agent-c.jsonl'), [pedido('Mira la caja')]);
    fs.writeFileSync(path.join(sub, 'agent-c.meta.json'), JSON.stringify({ description: 'enorme ' + 'x'.repeat(2 * 1024 * 1024), agentType: 'enorme' }));
    const r = spawnSync(process.execPath, [CLI, '--once'], { env: { ...process.env, HOME: home, XDG_CONFIG_HOME: '', CLAUDE_CONFIG_DIR: '' }, encoding: 'utf8', timeout: 5000 });
    assert.equal(r.status, 0, `se colgó o falló: ${r.signal ?? ''} ${r.stderr}`);
    const agentes = JSON.parse(r.stdout).agentes;
    assert.equal(agentes.length, 3, 'las sesiones de verdad tienen que seguir viéndose');
    assert.ok(agentes.every((a) => a.apodo !== 'enorme' && !a.descripcion), 'leyó el .meta.json enorme');
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('revisión v3: --minutes sin un número mayor que 0 da un error claro (no muestra todas las sesiones)', () => {
  for (const malo of ['abc', '0', '-5', 'Infinity']) {
    const r = spawnSync(process.execPath, [CLI, '--minutes', malo, '--once'], { env: { ...process.env, HOME, XDG_CONFIG_HOME: '', CLAUDE_CONFIG_DIR: '' }, encoding: 'utf8', timeout: 5000 });
    assert.equal(r.status, 1, `--minutes ${malo} no falló`);
    assert.match(r.stderr, /--minutes/);
  }
});
