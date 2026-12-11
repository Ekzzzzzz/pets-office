// Pruebas del adaptador de Gemini CLI con sesiones FALSAS en un HOME temporal (nunca con sesiones reales).
// El formato es el de chatRecordingService: <carpeta>/tmp/<slug>/chats/session-*.jsonl, líneas de mensaje con el mismo id
// repetido, $rewindTo, $patch, subagentes en chats/<sesión del padre>/ y los session-*.json viejos.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(RAIZ, 'dist', 'cli.js');
const ahora = Date.now();
const iso = (minAtras = 0) => new Date(ahora - minAtras * 60_000).toISOString();

function escribir(archivo, lineas, minQuieto = 0) {
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  fs.writeFileSync(archivo, lineas.map((l) => JSON.stringify(l)).join('\n') + '\n');
  if (minQuieto) {
    const t = new Date(ahora - minQuieto * 60_000);
    fs.utimesSync(archivo, t, t);
  }
}

const SID = (c) => `${c}${c}${c}${c}${c}${c}${c}${c}-1111-4222-8333-444455556666`; // el sessionId completo
const meta = (sid, extra = {}) => ({ sessionId: sid, projectHash: 'h', startTime: iso(30), lastUpdated: iso(0), ...extra });
const user = (id, t, min = 5) => ({ id, timestamp: iso(min), type: 'user', content: [{ text: t }] });
const gemini = (id, t, tools, min = 1, extra = {}) => ({ id, timestamp: iso(min), type: 'gemini', content: t, model: 'gemini-2.5-pro', ...(tools ? { toolCalls: tools } : {}), ...extra });
const tool = (id, name, args, status = 'success', extra = {}) => ({ id, name, args, status, timestamp: iso(1), ...extra });
const resp = (out) => [{ functionResponse: { id: 'x', name: 'x', response: out } }];

const nombreArchivo = (sid) => `session-2026-12-11T10-30-${sid.slice(0, 8)}.jsonl`;

/** Arma ~/.gemini con todas las sesiones de la prueba; devuelve el HOME. */
function armar(home) {
  const tienda = path.join(home, '.gemini', 'tmp', 'tienda');
  fs.mkdirSync(tienda, { recursive: true });
  fs.writeFileSync(path.join(tienda, '.project_root'), '/trabajo/tienda\n');
  const chats = path.join(tienda, 'chats');
  const ses = (c, lineas, minQuieto = 0) => escribir(path.join(chats, nombreArchivo(SID(c))), [meta(SID(c)), ...lineas], minQuieto);

  // a: trabajando; los mensajes se reescriben (mismo id) al llegar el resultado y los tokens
  ses('a', [
    user('u1', 'Arregla el carrito de compras'),
    gemini('g1', 'Voy a leer el código.', [tool('t1', 'read_file', { file_path: 'src/carrito.ts' }, 'executing')], 4),
    gemini('g1', 'Voy a leer el código.', [tool('t1', 'read_file', { file_path: 'src/carrito.ts' }, 'success', { result: resp({ output: 'ok' }) })], 4),
    gemini('g2', '', [tool('t2', 'replace', { file_path: 'src/carrito.ts' }, 'success')], 3),
    gemini('g2', '', [tool('t2', 'replace', { file_path: 'src/carrito.ts' }, 'success')], 3, { tokens: { input: 1, output: 1, cached: 0, total: 2 } }),
    gemini('g3', '', [tool('t3', 'run_shell_command', { command: 'npm test', description: 'Run tests' }, 'executing')], 0),
  ]);

  // b: un $rewindTo borra el mensaje u2 y todo lo que sigue; termina con una respuesta de texto: esperando
  ses('b', [
    user('u1', 'Primer pedido', 9),
    gemini('g1', 'Primera respuesta', null, 8),
    user('u2', 'Segundo pedido', 7),
    gemini('g2', 'Respuesta que se borra', null, 6),
    { $rewindTo: 'u2' },
    user('u3', 'Tercer pedido', 3),
    gemini('g3', 'Listo, ¿lo reviso?', null, 0),
  ]);

  // c: pensando (el último mensaje es de la persona)
  ses('c', [user('u1', 'Revisa el login', 0)]);

  // d: esperando hace más de 10 minutos: terminó
  ses('d', [user('u1', 'Escribe el README', 40), gemini('g1', 'Listo.', null, 20)], 20);

  // e: pide permiso para un comando: esperando
  ses('e', [user('u1', 'Limpia la carpeta', 3), gemini('g1', '', [tool('t1', 'run_shell_command', { command: 'rm -rf dist' }, 'awaiting_approval')], 0)]);

  // f: una herramienta falló y el modelo piensa qué hacer: pensando con error
  ses('f', [
    user('u1', 'Corre las pruebas', 5),
    gemini('g1', '', [tool('t1', 'run_shell_command', { command: 'npm test' }, 'error', { result: resp({ error: 'Exit Code: 1\nFAIL cobros.test.js' }) })], 1),
  ]);

  // g: falló, pero una herramienta pedida después salió bien: sin error
  ses('g', [
    user('u1', 'Corre las pruebas otra vez', 5),
    gemini('g1', '', [tool('t1', 'run_shell_command', { command: 'npm test' }, 'error', { result: resp({ error: 'Exit Code: 1' }) })], 3),
    gemini('g2', '', [tool('t2', 'run_shell_command', { command: 'npm run build' }, 'success')], 1),
  ]);

  // h: se acabó el cupo (un mensaje de error de la API)
  ses('h', [user('u1', 'Construye la portada', 5), { id: 'e1', timestamp: iso(1), type: 'error', content: '[API Error: 429 RESOURCE_EXHAUSTED: You have exhausted your capacity on this model. Your quota will reset after 2h.]' }]);

  // i: un error que no es de cupo: no es sin_cupo; la persona tiene que decidir
  ses('i', [user('u1', 'Mira el reporte', 5), { id: 'e1', timestamp: iso(1), type: 'error', content: 'Network connection lost' }]);

  // j: racha de ediciones (una lista de tareas en medio no la corta)
  ses('j', [
    user('u1', 'Cambia los textos', 9),
    gemini('g1', '', [tool('t1', 'replace', { file_path: 'a.ts' }), tool('t2', 'write_file', { file_path: 'b.ts' })], 4),
    gemini('g2', '', [tool('t3', 'write_todos', { todos: [] })], 3),
    gemini('g3', '', [tool('t4', 'replace', { file_path: 'c.ts' }, 'executing')], 0),
  ]);

  // k: la respuesta trae texto y herramientas ya terminadas: pensando
  ses('k', [user('u1', 'Busca precios', 4), gemini('g1', 'Busco en el código.', [tool('t1', 'grep_search', { pattern: 'precio' })], 0)]);

  // l: la persona canceló la herramienta: espera
  ses('l', [user('u1', 'Instala algo', 4), gemini('g1', '', [tool('t1', 'run_shell_command', { command: 'npm i' }, 'cancelled')], 0)]);

  // m: archivo grande (más que cabeza + cola): lee solo el principio y el final
  const relleno = 'x'.repeat(600);
  const muchos = [];
  for (let i = 0; i < 2500; i++) muchos.push(gemini(`m${i}`, `paso ${i} ${relleno}`, null, 8));
  muchos.push({ $rewindTo: 'un-id-que-no-esta-a-la-vista' });
  muchos.push(gemini('mfin', '', [tool('tf', 'glob', { pattern: 'src/**/*.ts' }, 'executing')], 0));
  ses('m', [user('u1', 'Ordena el proyecto grande', 9), ...muchos]);

  // subagente de a: lo lanzó con invoke_agent
  const sub = path.join(chats, SID('a'));
  escribir(path.join(sub, 'sub-uno.jsonl'), [
    meta('sub-uno', { kind: 'subagent' }),
    user('u1', 'Busca precios en el sitio', 3),
    gemini('g1', 'Encontré 3 precios', null, 0),
  ]);

  // un archivo viejo: todo en un solo JSON
  fs.writeFileSync(
    path.join(chats, 'session-2025-10-01T09-00-nnnnnnnn.json'),
    JSON.stringify({
      sessionId: SID('n'),
      projectHash: 'h',
      startTime: iso(20),
      lastUpdated: iso(0),
      messages: [user('u1', 'Un pedido de la versión vieja', 6), gemini('g1', '', [tool('t1', 'read_many_files', { paths: ['a.md', 'b.md'] })], 4), gemini('g2', 'Ya los leí.', null, 0)],
    }),
  );

  // una carpeta con el identificador viejo (sha256 de la ruta), sin .project_root
  const hash = crypto.createHash('sha256').update('/trabajo/otra').digest('hex');
  escribir(path.join(home, '.gemini', 'tmp', hash, 'chats', nombreArchivo(SID('p'))), [
    meta(SID('p')),
    user('u1', 'Un pedido sin proyecto', 2),
    gemini('g1', '', [tool('t1', 'google_web_search', { query: 'pixel art' }, 'executing')], 0),
  ]);

  // una sesión fuera de la ventana de 60 minutos: no aparece
  ses('z', [user('u1', 'algo de ayer')], 5 * 60);
}

function claudeYCodex(home) {
  const base = (e) => ({ cwd: '/trabajo/tienda', gitBranch: 'dev', sessionId: 'x', timestamp: iso(), entrypoint: 'cli', ...e });
  escribir(path.join(home, '.claude', 'projects', '-trabajo-tienda', 's1.jsonl'), [
    base({ type: 'user', message: { role: 'user', content: 'Haz algo' } }),
    base({ type: 'assistant', message: { model: 'm', stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't', name: 'Bash', input: { command: 'ls' } }] } }),
  ]);
  const f = new Date(ahora);
  const p = (n) => String(n).padStart(2, '0');
  escribir(path.join(home, '.codex', 'sessions', String(f.getFullYear()), p(f.getMonth() + 1), p(f.getDate()), 'rollout-1.jsonl'), [
    { timestamp: iso(), type: 'session_meta', payload: { id: 'c1', cwd: '/trabajo/tienda', source: 'exec' } },
    { timestamp: iso(), type: 'event_msg', payload: { type: 'task_complete', last_agent_message: 'Listo' } },
  ]);
}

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

function foto(home) {
  const r = spawnSync(process.execPath, [CLI, '--once'], { env: { ...process.env, HOME: home, XDG_CONFIG_HOME: '', CLAUDE_CONFIG_DIR: '' }, encoding: 'utf8', timeout: 20_000 });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stderr, '', 'no debe haber errores en la salida de errores');
  return JSON.parse(r.stdout);
}

const dirs = [];
const nuevoHome = () => {
  const h = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-office-gemini-'));
  dirs.push(h);
  return h;
};
after(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

let HOME;
let F;
before(() => {
  HOME = nuevoHome();
  armar(HOME);
  claudeYCodex(HOME);
  F = foto(HOME);
});

const por = (fin) => F.agentes.find((a) => a.tipo === 'gemini' && a.id.endsWith(fin));
const ses = (c) => por(`:${SID(c)}`);

test('Gemini: aparece una cuenta "Gemini" con su mascota y un agente por sesión (sin la vieja)', () => {
  const cuenta = F.cuentas.find((c) => c.tipo === 'gemini');
  assert.equal(cuenta.nombre, 'Gemini');
  assert.equal(cuenta.mascota, 'buho');
  const g = F.agentes.filter((a) => a.tipo === 'gemini');
  assert.ok(g.every((a) => a.cuenta === 'Gemini'));
  // a b c d e f g h i j k l m + subagente + archivo viejo + hash = 16
  assert.equal(g.length, 16, g.map((a) => a.id).join('\n'));
  assert.equal(ses('z'), undefined, 'la sesión fuera de la ventana no debe aparecer');
});

test('Gemini: trabajando, con la herramienta y el detalle; sus pasos salen sin repetir y en orden', () => {
  const a = ses('a');
  assert.equal(a.estado, 'trabajando');
  assert.equal(a.herramienta, 'run_shell_command');
  assert.equal(a.detalle, 'npm test');
  assert.deepEqual(
    a.pasos.map((p) => [p.etiqueta, p.texto]),
    [
      ['v_dijo', 'Voy a leer el código.'],
      ['v_leyo', 'src/carrito.ts'],
      ['v_edito', 'src/carrito.ts'],
      ['v_comando', 'npm test'],
    ],
  );
  assert.equal(a.encargo, 'Arregla el carrito de compras');
  assert.equal(a.proyecto, 'tienda');
  assert.equal(a.cwd, '/trabajo/tienda');
  assert.equal(a.modelo, 'gemini-2.5-pro');
  assert.equal(a.tipo, 'gemini');
  assert.equal(a.padre, undefined);
});

test('Gemini: un $rewindTo borra ese mensaje y los que siguen', () => {
  const b = ses('b');
  assert.equal(b.estado, 'esperando');
  assert.equal(b.encargo, 'Primer pedido');
  assert.equal(b.ultimoMensaje, 'Listo, ¿lo reviso?');
  assert.ok(!b.pasos.some((p) => /se borra/.test(p.texto)), 'quedó un paso del mensaje borrado');
  assert.deepEqual(b.pasos.map((p) => p.texto), ['Primera respuesta', 'Listo, ¿lo reviso?']);
  assert.equal(b.desde, iso(3), 'el encargo actual empezó con el tercer pedido');
});

test('Gemini: pensando, esperando (permiso y cancelación) y terminó', () => {
  assert.equal(ses('c').estado, 'pensando');
  assert.equal(ses('k').estado, 'pensando', 'una respuesta con herramientas ya terminadas sigue pensando');
  assert.equal(ses('e').estado, 'esperando', 'pide permiso');
  assert.equal(ses('e').herramienta, undefined);
  assert.equal(ses('l').estado, 'esperando', 'la persona canceló');
  assert.equal(ses('d').estado, 'termino', 'esperando más de 10 minutos');
});

test('Gemini: sin cupo con 429 o RESOURCE_EXHAUSTED; otro error no es cupo', () => {
  const h = ses('h');
  assert.equal(h.estado, 'sin_cupo');
  assert.equal(h.cupo.usadoPct, 100);
  assert.match(h.cupo.texto, /exhausted your capacity/);
  const i = ses('i');
  assert.equal(i.estado, 'esperando');
  assert.equal(i.cupo, undefined);
  assert.equal(i.ultimoMensaje, 'Network connection lost');
});

test('Gemini: una herramienta con error deja el error; una posterior que sale bien (o un pedido nuevo) lo borra', () => {
  const f = ses('f');
  assert.equal(f.estado, 'pensando');
  assert.equal(f.error.etiqueta, 'v_comando');
  assert.match(f.error.texto, /FAIL cobros/);
  assert.equal(ses('g').error, undefined);
  assert.equal(ses('g').estado, 'pensando');
});

test('Gemini: racha de ediciones (replace y write_file; la lista de tareas no la corta)', () => {
  const j = ses('j');
  assert.equal(j.racha, 3);
  assert.equal(j.estado, 'trabajando');
  assert.equal(j.herramienta, 'replace');
  assert.equal(ses('a').racha, undefined, 'un comando corta la racha');
});

test('Gemini: un archivo más grande que cabeza + cola se lee por partes', () => {
  const m = ses('m');
  assert.equal(m.estado, 'trabajando');
  assert.equal(m.herramienta, 'glob');
  assert.equal(m.detalle, 'src/**/*.ts');
  assert.equal(m.encargo, 'Ordena el proyecto grande');
  assert.equal(m.pasos.length, 8);
});

test('Gemini: el subagente cuelga de su padre y termina', () => {
  const s = por(':sub-uno');
  assert.equal(s.padre, ses('a').id);
  assert.equal(s.estado, 'termino');
  assert.equal(s.encargo, 'Busca precios en el sitio');
  assert.equal(s.id, `${ses('a').id}:sub-uno`);
});

test('Gemini: el archivo .json viejo se lee igual', () => {
  const n = ses('n');
  assert.equal(n.estado, 'esperando');
  assert.equal(n.encargo, 'Un pedido de la versión vieja');
  assert.deepEqual(n.pasos.map((p) => [p.etiqueta, p.texto]), [['v_leyo', 'a.md b.md'], ['v_dijo', 'Ya los leí.']]);
  assert.equal(n.proyecto, 'tienda');
});

test('Gemini: con el identificador viejo (hash) no hay .project_root y el proyecto queda vacío', () => {
  const p = ses('p');
  assert.equal(p.proyecto, '');
  assert.equal(p.cwd, undefined);
  assert.equal(p.estado, 'trabajando');
  assert.equal(p.herramienta, 'google_web_search');
  assert.equal(p.detalle, 'pixel art');
});

test('Gemini: solo lee, no cambia nada en ~/.gemini', () => {
  const antes = huella(HOME);
  foto(HOME);
  assert.equal(huella(HOME), antes);
});

test('Gemini: sin ~/.gemini la oficina sigue igual que antes, y con ~/.gemini vacío tampoco falla', () => {
  const sin = nuevoHome();
  claudeYCodex(sin);
  const f0 = foto(sin);
  assert.deepEqual(f0.cuentas.map((c) => c.nombre).sort(), ['Claude', 'Codex']);
  assert.equal(f0.agentes.length, 2);
  assert.ok(f0.agentes.every((a) => a.tipo !== 'gemini'));

  // con la carpeta vacía (o sin tmp/) aparece la cuenta, sin agentes y sin errores
  fs.mkdirSync(path.join(sin, '.gemini'));
  const f1 = foto(sin);
  assert.deepEqual(f1.cuentas.map((c) => c.nombre).sort(), ['Claude', 'Codex', 'Gemini']);
  assert.deepEqual(f1.agentes.map((a) => a.id).sort(), f0.agentes.map((a) => a.id).sort());

  // y los agentes de Claude y Codex son los mismos con o sin Gemini
  const quitar = (f) => f.agentes.filter((a) => a.tipo !== 'gemini').map((a) => a.id).sort();
  assert.deepEqual(quitar(F), quitar(f0));
});

test('Gemini: archivos rotos o raros no tumban la oficina', () => {
  const h = nuevoHome();
  const chats = path.join(h, '.gemini', 'tmp', 'raro', 'chats');
  fs.mkdirSync(chats, { recursive: true });
  fs.writeFileSync(path.join(chats, 'session-a.jsonl'), '{no es json\n[1,2]\n\n{"id":5,"type":"gemini"}\n');
  fs.writeFileSync(path.join(chats, 'session-b.json'), '{"messages": 7}');
  fs.writeFileSync(path.join(chats, 'session-c.json'), 'basura');
  fs.mkdirSync(path.join(chats, 'carpeta-sin-nada'));
  fs.writeFileSync(path.join(h, '.gemini', 'tmp', 'raro', '.project_root'), '');
  const f = foto(h);
  assert.ok(f.agentes.every((a) => a.tipo === 'gemini' && a.proyecto === ''));
});

test('Gemini revisión: un $patch con miles de resultados no bloquea (trabajo acotado) y aplica lo que sí cabe', () => {
  const h = nuevoHome();
  const chats = path.join(h, '.gemini', 'tmp', 'tienda', 'chats');
  // lo más chico posible por llamada, para que todo el archivo quepa en lo que se lee (cabeza + cola)
  const N = 14_000;
  const llamadas = Array.from({ length: N }, (_, i) => ({ id: i }));
  const sid = SID('q');
  escribir(path.join(chats, nombreArchivo(sid)), [
    meta(sid),
    user('u1', 'Lee todo', 5),
    gemini('g1', 'Leyendo', llamadas, 1),
    { $patch: { updates: [{ id: 'g1', toolCalls: llamadas.map((t) => ({ id: t.id, result: 1 })) }] } },
  ]);
  const t0 = Date.now();
  const f = foto(h);
  assert.ok(Date.now() - t0 < 1000, `tardó ${Date.now() - t0} ms`);
  const a = f.agentes.find((x) => x.id.endsWith(`:${sid}`));
  assert.ok(a, 'la sesión aparece');
  assert.equal(a.encargo, 'Lee todo');
});

test('Gemini revisión: el orden del $patch (orderIds) deja último el mensaje que Gemini movió al final', () => {
  const h = nuevoHome();
  const chats = path.join(h, '.gemini', 'tmp', 'tienda', 'chats');
  const sid = SID('r');
  escribir(path.join(chats, nombreArchivo(sid)), [
    meta(sid),
    user('u1', 'Pregunta', 5),
    gemini('g1', 'Esta es la última', null, 3),
    gemini('g2', 'Esta se movió al medio', null, 2),
    { $patch: { orderIds: ['u1', 'g2', 'g1'] } },
  ]);
  const a = foto(h).agentes.find((x) => x.id.endsWith(`:${sid}`));
  assert.equal(a.ultimoMensaje, 'Esta es la última');
});

test('Gemini revisión: un registro imposible de leer o con contenido anidado de más no tumba la cuenta', () => {
  const h = nuevoHome();
  const chats = path.join(h, '.gemini', 'tmp', 'tienda', 'chats');
  // una "sesión" que en realidad es una carpeta: se puede ver pero no abrir como archivo
  fs.mkdirSync(path.join(chats, 'session-carpeta.jsonl'), { recursive: true });
  const bueno = SID('s');
  escribir(path.join(chats, nombreArchivo(bueno)), [meta(bueno), user('u1', 'Una sesión normal', 2), gemini('g1', 'Hecho', null, 0)]);
  const hondo = SID('t');
  const anidado = '['.repeat(3000) + ']'.repeat(3000);
  fs.writeFileSync(
    path.join(chats, nombreArchivo(hondo)),
    [JSON.stringify(meta(hondo)), `{"id":"u1","timestamp":"${iso(2)}","type":"user","content":${anidado}}`, JSON.stringify(gemini('g1', 'Respuesta', null, 0))].join('\n') + '\n',
  );
  const f = foto(h);
  const a = f.agentes.find((x) => x.id.endsWith(`:${bueno}`));
  assert.ok(a, 'la sesión normal sigue apareciendo');
  assert.equal(a.encargo, 'Una sesión normal');
});

test('Gemini: la oficina de demostración trae cuatro sesiones de Gemini con estados distintos', async () => {
  const { armarDemo } = await import('../scripts/demo.mjs');
  const h = nuevoHome();
  armarDemo(h, ahora);
  const g = foto(h).agentes.filter((a) => a.tipo === 'gemini');
  assert.deepEqual(g.map((a) => a.estado).sort(), ['esperando', 'termino', 'trabajando', 'trabajando']);
  assert.equal(g.find((a) => a.herramienta === 'run_shell_command').proyecto, 'tienda');
  assert.equal(g.find((a) => a.herramienta === 'replace').racha, 4);
});

test('Gemini: las herramientas de Gemini tienen su etiqueta, su actividad y se ven con "ocultar"', async () => {
  const { actividad } = await import('../src/web/senales.ts');
  const { etiquetaDe, etiquetaSegura } = await import('../src/server/verbos.ts');
  const cuadro = {
    run_shell_command: ['comando', 'v_comando'],
    replace: ['edita', 'v_edito'],
    write_file: ['edita', 'v_escribio'],
    read_file: ['lee', 'v_leyo'],
    read_many_files: ['lee', 'v_leyo'],
    grep_search: ['lee', 'v_busco'], // lleva "search" y no es la web
    search_file_content: ['lee', 'v_busco'],
    glob: ['lee', 'v_buscoArchivos'],
    list_directory: ['lee', 'v_buscoArchivos'],
    web_fetch: ['web', 'v_pagina'],
    google_web_search: ['web', 'v_web'],
    invoke_agent: ['delega', 'v_ayudante'],
    write_todos: ['otra', 'v_lista'],
  };
  for (const [h, [act, etiqueta]] of Object.entries(cuadro)) {
    assert.equal(actividad(h), act, h);
    assert.equal(etiquetaDe(h), etiqueta, h);
  }
  for (const h of ['ask_user', 'activate_skill', 'save_memory', 'enter_plan_mode', 'exit_plan_mode', 'complete_task', 'read_mcp_resource', 'list_mcp_resources']) {
    assert.equal(etiquetaSegura(h), h, `${h} es una herramienta conocida`);
  }
});

test('v5: un $rewindTo a un mensaje anterior a la cola leída descarta lo que vino después (y uno a un id que no existe, no)', () => {
  const h = nuevoHome();
  const archivo = path.join(h, '.gemini', 'tmp', 'largo', 'chats', nombreArchivo(SID('r')));
  const relleno = 'x'.repeat(600);
  const lineas = [meta(SID('r')), user('u1', 'Ordena el proyecto grande', 9), gemini('g-objetivo', 'Primer plan', null, 9)];
  for (let i = 0; i < 2000; i++) lineas.push(gemini(`r${i}`, `paso descartado ${i} ${relleno}`, null, 8));
  // en la cola: Gemini rebobina al principio (g-objetivo queda a más de 1 MB, fuera de lo leído) y sigue por otro lado
  lineas.push({ $rewindTo: 'g-objetivo' });
  lineas.push(gemini('g-nuevo', 'Otro camino', null, 0));
  escribir(archivo, lineas);
  assert.ok(fs.statSync(archivo).size > 1024 * 1024, 'el archivo tiene que ser más grande que cabeza + cola');
  const a = foto(h).agentes.find((x) => x.id.endsWith(SID('r')));
  assert.equal(a.ultimoMensaje, 'Otro camino');
  assert.equal(a.estado, 'esperando');
  assert.deepEqual(a.pasos.map((p) => p.texto), ['Otro camino'], 'quedó a la vista trabajo descartado');
  // el caso de siempre: un $rewindTo a un id que no está en ninguna parte del archivo no borra nada (sesión "m")
  assert.equal(ses('m').pasos.length, 8);
});

test('v5 (revisión): un $rewindTo cuyo id solo aparece como id de una herramienta (no de un mensaje) no borra nada', () => {
  const h = nuevoHome();
  const archivo = path.join(h, '.gemini', 'tmp', 'largo', 'chats', nombreArchivo(SID('s')));
  const relleno = 'x'.repeat(600);
  const lineas = [meta(SID('s')), user('u1', 'Ordena el proyecto grande', 9), gemini('g1', 'Leo', [tool('t-fantasma', 'read_file', { file_path: 'a.ts' })], 9)];
  for (let i = 0; i < 2000; i++) lineas.push(gemini(`s${i}`, `paso ${i} ${relleno}`, null, 8));
  lineas.push({ $rewindTo: 't-fantasma' });
  lineas.push(gemini('g-fin', 'Sigo', null, 0));
  escribir(archivo, lineas);
  const a = foto(h).agentes.find((x) => x.id.endsWith(SID('s')));
  assert.equal(a.pasos.length, 8, 'borró la cola por un id que no era de un mensaje');
});

test('v5: aparece encuentra un texto partido entre dos trozos, respeta desde/hasta y el tope', async () => {
  const { aparece } = await import(path.join(RAIZ, 'dist', 'leer.js'));
  const h = nuevoHome();
  const archivo = path.join(h, 'grande.jsonl');
  const MB = 1024 * 1024;
  const aguja = '"id":"g-objetivo"';
  // la aguja cruza el borde del primer trozo (1 MB)
  fs.writeFileSync(archivo, Buffer.concat([Buffer.alloc(MB - 5, 'x'), Buffer.from(aguja), Buffer.alloc(MB, 'y')]));
  assert.equal(aparece(archivo, [aguja], 3 * MB), true);
  assert.equal(aparece(archivo, [aguja], MB), false, 'pasó de "hasta"');
  assert.equal(aparece(archivo, [aguja], 3 * MB, undefined, MB + 20), false, 'miró antes de "desde"');
  assert.equal(aparece(archivo, [aguja], 3 * MB, MB - 10), false, 'pasó del tope');
  assert.equal(aparece(archivo, ['"id":"otro"'], 3 * MB), false);
  assert.equal(aparece(path.join(h, 'no-existe'), [aguja], 10), false);
});

test('v5: solo se abren archivos comunes, sin quedarse esperando (una FIFO puesta en lugar del archivo entre el stat y el open)', { skip: process.platform === 'win32' && 'sin FIFO en Windows' }, () => {
  const h = nuevoHome();
  const fifo = path.join(h, 'session-fifo.jsonl');
  assert.equal(spawnSync('mkfifo', [fifo]).status, 0, 'no se pudo crear la FIFO');
  // statSync miente (dice "archivo común"), como si el archivo se cambiara por la FIFO justo después de mirarlo
  const q = JSON.stringify;
  const guion = [
    "import fs from 'node:fs';",
    "import { syncBuiltinESMExports } from 'node:module';",
    'const real = fs.statSync;',
    `fs.statSync = (p, ...r) => (p === ${q(fifo)} ? { ...real(p, ...r), isFile: () => true, size: 10 } : real(p, ...r));`,
    'syncBuiltinESMExports();',
    `const leer = await import(${q(path.join(RAIZ, 'dist', 'leer.js'))});`,
    `const f = ${q(fifo)};`,
    "console.log(JSON.stringify([leer.leerJsonl(f), leer.leerJson(f), leer.leerTexto(f), leer.aparece(f, ['x'], 100)]));",
  ].join('\n');
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', guion], { encoding: 'utf8', timeout: 10_000 });
  assert.equal(r.error?.code, undefined, 'se quedó esperando al abrir la FIFO');
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), [null, null, null, false]);
  // y la oficina entera tampoco se cuelga con FIFOs en la carpeta de chats y en .project_root
  const dirProy = path.join(h, '.gemini', 'tmp', 'raro');
  fs.mkdirSync(path.join(dirProy, 'chats'), { recursive: true });
  assert.equal(spawnSync('mkfifo', [path.join(dirProy, 'chats', 'session-x.jsonl')]).status, 0);
  assert.equal(spawnSync('mkfifo', [path.join(dirProy, '.project_root')]).status, 0);
  foto(h);
});
