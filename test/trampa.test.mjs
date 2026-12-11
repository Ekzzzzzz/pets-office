// Privacidad 1.0: con "Hide paths and commands", una captura de cualquier parte de la oficina no revela nombres
// propios. Sesiones FALSAS de Claude y Codex con un cliente inventado ("ClienteTrampa") en el proyecto, la rama,
// el apodo, el modelo, el servidor MCP, la cuenta y una ruta en cada campo de texto. Pasan por el servidor de
// verdad (dist/cli.js --once) y se dibujan con el código de la página: la foto que ven el dibujo y la tele,
// los letreros del plano, los titulares y la ficha en HTML. Sin la casilla, todo se ve como antes.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { build, stop } from 'esbuild';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(RAIZ, 'node_modules', '.cache', 'pets-office-prueba-trampa');
// Lo que no puede verse con la casilla: el cliente, las rutas y la carpeta temporal (sale en `fuente` y `carpeta`).
const TRAMPA = /clientetrampa|\/srv\/|pets-office-trampa/i;

let m;
let HOME;
let foto;
before(async () => {
  fs.mkdirSync(DIR, { recursive: true });
  const salida = path.join(DIR, `trampa-${process.pid}.mjs`);
  await build({
    stdin: {
      contents: [
        "export { Ficha } from './src/web/Ficha.tsx';",
        "export { cambiarIdioma, DICCIONARIOS, IDIOMAS } from './src/web/i18n.ts';",
        "export { Alias, anonimizar, modeloSeguro } from './src/web/privado.ts';",
        "export { plano, memoriaNueva } from './src/web/plano.ts';",
        "export { titulares, cinta, vuelve } from './src/web/noticias.ts';",
      ].join('\n'),
      resolveDir: RAIZ,
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'esm',
    jsx: 'automatic',
    external: ['react', 'react-dom', 'react/*', 'react-dom/*'],
    outfile: salida,
    logLevel: 'silent',
  });
  await stop();
  const web = await import(pathToFileURL(salida).href);
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { createElement } = await import('react');
  m = { ...web, renderToStaticMarkup, createElement };

  HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-office-trampa-'));
  armarSesiones(HOME);
  const r = spawnSync(process.execPath, [path.join(RAIZ, 'dist', 'cli.js'), '--once'], {
    env: { ...process.env, HOME, XDG_CONFIG_HOME: '', CLAUDE_CONFIG_DIR: '' },
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
  foto = JSON.parse(r.stdout);
});
after(() => {
  fs.rmSync(DIR, { recursive: true, force: true });
  if (HOME) fs.rmSync(HOME, { recursive: true, force: true });
});

// ---- Las sesiones falsas ----
const ahora = Date.now();
const iso = (min) => new Date(ahora - min * 60_000).toISOString();
function escribir(archivo, lineas) {
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  fs.writeFileSync(archivo, lineas.map((l) => (typeof l === 'string' ? l : JSON.stringify(l))).join('\n') + '\n');
}
const RUTA = (s) => `/srv/clientetrampa/${s}`;

function armarSesiones(home) {
  // Claude: un proyecto y una rama con el nombre del cliente, un modelo propio, una herramienta MCP del cliente,
  // un comando que falla y una herramienta desconocida en uso
  const cl = (cwd, rama, modelo) => {
    const base = (min, extra) => ({ cwd, gitBranch: rama, timestamp: iso(min), entrypoint: 'cli', ...extra });
    return {
      pedido: (min, t) => base(min, { type: 'user', message: { role: 'user', content: t } }),
      usa: (min, id, name, input) => base(min, { type: 'assistant', message: { model: modelo, stop_reason: 'tool_use', content: [{ type: 'tool_use', id, name, input }] } }),
      resultado: (min, id, content, is_error = false) => base(min, { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, is_error, content }] } }),
      dice: (min, text) => base(min, { type: 'assistant', message: { model: modelo, stop_reason: null, content: [{ type: 'text', text }] } }),
      sinCupo: (min, text) => base(min, { type: 'assistant', isApiErrorMessage: true, error: 'rate_limit', message: { model: modelo, content: [{ type: 'text', text }] } }),
    };
  };
  const a = cl('/srv/clientetrampa/portal-clientetrampa', 'feature/clientetrampa-pagos', 'claude-clientetrampa-ft');
  const proy = path.join(home, '.claude', 'projects', '-srv-clientetrampa-portal-clientetrampa');
  escribir(path.join(proy, 's-uno.jsonl'), [
    a.pedido(9, `Arregla ${RUTA('pago.ts')}`),
    a.usa(8, 'm1', 'mcp__clientetrampa_crm__buscar', { query: RUTA('q') }),
    a.resultado(8, 'm1', 'ok'),
    a.usa(7, 'b1', 'Bash', { command: 'ssh db.clientetrampa.internal' }),
    a.resultado(6, 'b1', `Exit code 1 ${RUTA('log')}`, true),
    a.dice(5, `Revisando ${RUTA('x')}`),
    a.usa(1, 'z1', 'ClienteTrampaSync', { path: RUTA('y') }),
  ]);
  // su ayudante, con un tipo de agente con el nombre del cliente y una herramienta MCP del cliente en uso
  const sub = path.join(proy, 's-uno', 'subagents');
  escribir(path.join(sub, 'agent-a1.jsonl'), [a.pedido(4, `Revisa ${RUTA('z')}`), a.usa(1, 'm2', 'mcp__clientetrampa_crm__crear', { nombre: RUTA('n') })]);
  fs.writeFileSync(path.join(sub, 'agent-a1.meta.json'), JSON.stringify({ agentType: 'clientetrampa-revisor', description: `Revisa ${RUTA('desc')}` }));

  // una segunda cuenta de Claude con el nombre del cliente, sin cupo (con una ruta en el mensaje del cupo)
  fs.mkdirSync(path.join(home, '.config', 'pets-office'), { recursive: true });
  fs.writeFileSync(
    path.join(home, '.config', 'pets-office', 'config.json'),
    JSON.stringify({ cuentas: [{ tipo: 'claude', carpeta: '~/.claude-dos', nombre: 'Claude ClienteTrampa', mascota: 'clientetrampa' }] }),
  );
  const b = cl('/srv/clientetrampa/app-clientetrampa', 'clientetrampa', 'claude-opus-4-5');
  escribir(path.join(home, '.claude-dos', 'projects', '-srv-clientetrampa-app-clientetrampa', 's-dos.jsonl'), [
    b.pedido(9, `Sigue con ${RUTA('app')}`),
    b.sinCupo(2, `You've hit your limit · resets 3pm ${RUTA('cupo')}`),
  ]);

  // Codex: un ayudante con apodo del cliente, un modelo propio, un comando que falla y una herramienta MCP en uso
  const f = new Date(ahora);
  const p = (n) => String(n).padStart(2, '0');
  const dia = path.join(home, '.codex', 'sessions', String(f.getFullYear()), p(f.getMonth() + 1), p(f.getDate()));
  const cx = (min, type, payload) => ({ timestamp: iso(min), type, payload });
  escribir(path.join(dia, 'rollout-trampa.jsonl'), [
    cx(9, 'session_meta', {
      id: 'cx-trampa',
      cwd: '/srv/clientetrampa/api-clientetrampa',
      git: { branch: 'clientetrampa/hotfix' },
      source: { subagent: { thread_spawn: { parent_thread_id: 'cx-padre', agent_nickname: 'ClienteTrampa' } } },
    }),
    cx(9, 'turn_context', { cwd: '/srv/clientetrampa/api-clientetrampa', model: 'gpt-clientetrampa' }),
    cx(9, 'response_item', { type: 'message', role: 'user', content: [{ type: 'input_text', text: `Despliega ${RUTA('api')}` }] }),
    cx(9, 'event_msg', { type: 'task_started' }),
    cx(8, 'response_item', { type: 'function_call', name: 'exec_command', call_id: 'k1', arguments: JSON.stringify({ cmd: `npm run deploy ${RUTA('deploy')}` }) }),
    cx(7, 'response_item', { type: 'function_call_output', call_id: 'k1', output: 'Exit code: 2\nOutput:\nerror' }),
    cx(6, 'response_item', { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: `Mirando ${RUTA('cx')}` }] }),
    cx(1, 'response_item', { type: 'function_call', name: 'clientetrampa__deploy', call_id: 'k2', arguments: JSON.stringify({ path: RUTA('k2') }) }),
  ]);
}

// ---- Lo que la página puede mostrar ----
const escapar = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const ficha = (f, a, ocultar) => m.renderToStaticMarkup(m.createElement(m.Ficha, { foto: f, agente: a, ocultar, onSeleccionar() {} }));

/** Todo lo que la página dibuja con una foto: la ficha de cada agente y el resumen, los letreros del plano y la tele. */
function loQueSeVe(f, ocultar) {
  const pl = m.plano(f, m.memoriaNueva());
  const pl2 = m.plano(f, m.memoriaNueva(), { anchoMax: 390 }); // el celular
  return [
    ficha(f, undefined, ocultar),
    ...f.agentes.map((a) => ficha(f, a, ocultar)),
    ...[...pl.salas, ...pl2.salas].flatMap((s) => [s.nombre, s.sub ?? '']),
    ...m.titulares(f),
    m.cinta(f),
  ].join('\n');
}
/** Con la casilla, App le pasa al dibujo y a la ficha la foto con alias (privado.ts); sin ella, la foto tal cual. */
const vista = (ocultar, alias = new m.Alias()) => (ocultar ? m.anonimizar(foto, alias) : foto);

function enIdioma(i, f) {
  m.cambiarIdioma(i);
  try {
    return f();
  } finally {
    m.cambiarIdioma('en');
  }
}

test('privacidad 1.0: las sesiones trampa llegan enteras del servidor (si no, la prueba no probaría nada)', () => {
  const crudo = JSON.stringify(foto);
  const ags = foto.agentes;
  assert.equal(ags.length, 4, crudo);
  for (const p of ['portal-clientetrampa', 'app-clientetrampa', 'api-clientetrampa']) assert.ok(ags.some((a) => a.proyecto === p), `falta el proyecto ${p}`);
  for (const r of ['feature/clientetrampa-pagos', 'clientetrampa', 'clientetrampa/hotfix']) assert.ok(ags.some((a) => a.rama === r), `falta la rama ${r}`);
  for (const ap of ['clientetrampa-revisor', 'ClienteTrampa']) assert.ok(ags.some((a) => a.apodo === ap), `falta el apodo ${ap}`);
  for (const mo of ['claude-clientetrampa-ft', 'gpt-clientetrampa']) assert.ok(ags.some((a) => a.modelo === mo), `falta el modelo ${mo}`);
  for (const h of ['ClienteTrampaSync', 'mcp__clientetrampa_crm__crear', 'clientetrampa__deploy']) assert.ok(ags.some((a) => a.herramienta === h), `nadie usa ${h}`);
  assert.ok(ags.some((a) => a.pasos.some((p) => p.etiqueta === 'mcp__clientetrampa_crm__buscar')), 'falta el paso MCP');
  assert.ok(foto.cuentas.some((c) => c.nombre === 'Claude ClienteTrampa'));
  assert.ok(ags.some((a) => a.estado === 'sin_cupo' && /\/srv\//.test(a.cupo?.texto ?? '')), 'falta el cupo con una ruta');
  assert.ok(ags.filter((a) => a.error?.texto && TRAMPA.test(a.error.texto)).length >= 1, 'falta un error con una ruta');
  for (const campo of ['encargo', 'descripcion', 'ultimoMensaje', 'detalle', 'fuente', 'cwd']) {
    assert.ok(ags.some((a) => TRAMPA.test(a[campo] ?? '')), `ningún agente trae una ruta en ${campo}`);
  }
  // y sin la casilla, la página los muestra (como siempre)
  assert.match(loQueSeVe(foto, false), /portal-clientetrampa/);
});

test('privacidad 1.0: con "ocultar", ni la foto que dibuja la página ni lo que se ve revelan un nombre propio (6 idiomas)', () => {
  for (const i of m.IDIOMAS) {
    enIdioma(i, () => {
      const v = vista(true);
      const json = JSON.stringify(v);
      assert.doesNotMatch(json, TRAMPA, `${i}: la foto con alias todavía trae un nombre propio:\n${json}`);
      const visto = loQueSeVe(v, true);
      assert.doesNotMatch(visto, TRAMPA, `${i}: se ve un nombre propio:\n${visto.match(new RegExp(`.{0,80}${TRAMPA.source}.{0,80}`, 'i'))?.[0]}`);
      const D = m.DICCIONARIOS[i];
      const llenar = (k, n) => escapar(D[k].replace('{n}', n));
      // en su lugar, alias traducidos y estables, y las herramientas como "una herramienta (MCP)"
      for (const n of [1, 2, 3]) assert.ok(visto.includes(llenar('alProyecto', n)), `${i}: falta «${D.alProyecto} ${n}»`);
      for (const n of [1, 2]) assert.ok(visto.includes(llenar('alAgente', n)), `${i}: falta «${D.alAgente} ${n}»`);
      assert.ok(visto.includes(llenar('alCuenta', 1)), `${i}: falta la cuenta con alias`);
      for (const k of ['v_mcp', 'h_mcp', 'h_alguna']) assert.ok(visto.includes(escapar(D[k])), `${i}: falta «${D[k]}»`);
      assert.ok(v.agentes.every((a) => !a.modelo || a.modelo === '•••' || a.modelo === 'claude-opus-4-5'), 'un modelo propio pasó el filtro');
      // la hora en que vuelve el cupo sigue en la tele
      const sinCupo = (f) => f.agentes.find((a) => a.estado === 'sin_cupo').cupo;
      assert.equal(m.vuelve(sinCupo(v)), m.vuelve(sinCupo(foto)));
      assert.ok(m.vuelve(sinCupo(v)));
    });
  }
});

test('privacidad 1.0: la página le pasa al dibujo (con la tele) y a la ficha la foto con alias, no la cruda', () => {
  const app = fs.readFileSync(path.join(RAIZ, 'src', 'web', 'App.tsx'), 'utf8');
  // v4: antes de ocultar se aplica lo que eligió la persona (mascota y accesorios), que no trae nombres
  assert.match(app, /const p = foto && aplicar\(foto, personal\);\s*return p && ocultar \? anonimizar\(p, alias\.current\) : p;/);
  assert.match(app, /<Oficina foto=\{vista\}/);
  assert.match(app, /<Ficha foto=\{vista\}/);
  assert.match(app, /const agente = vista\.agentes\.find/);
});

test('privacidad 1.0: los alias son estables (un proyecto nuevo no cambia el número de los otros)', () => {
  const alias = new m.Alias();
  const antes = vista(true, alias);
  const nuevo = { ...foto.agentes[0], id: 'claude-1:nuevo', proyecto: 'aaa-primero-alfabetico', apodo: undefined };
  const despues = m.anonimizar({ ...foto, agentes: [nuevo, ...foto.agentes] }, alias);
  const porId = (f) => Object.fromEntries(f.agentes.map((a) => [a.id, [a.proyecto, a.rama, a.apodo, a.cuenta]]));
  const a = porId(antes);
  const d = porId(despues);
  for (const id of Object.keys(a)) assert.deepEqual(d[id], a[id], id);
  assert.equal(d['claude-1:nuevo'][0], 'Project 4');
});

test('privacidad 1.0: el filtro de modelos deja los nombres de verdad y tapa los raros', () => {
  for (const ok of ['claude-opus-4-5-20251101', 'claude-sonnet-4-5', 'claude-opus-4-5[1m]', 'us.anthropic.claude-sonnet-4-5-20250929-v1:0', 'gpt-6.2-sol', 'gpt-5-codex', 'o4-mini', 'gemini-2.5-pro', 'deepseek-chat']) {
    assert.equal(m.modeloSeguro(ok), ok, ok);
  }
  // revisión de Codex: una ruta hecha de piezas conocidas tampoco pasa
  const malos = ['claude-clientetrampa-ft', 'gpt-clientetrampa', 'mi-modelo', '/srv/modelo', '/gpt/Astra/1842', 'gpt/astra/1842', 'GPT-Clientetrampa', 'claude opus', ''];
  // segunda pasada de Codex: una IP o un puerto con forma de versión
  malos.push('gpt-4@10.20.30.40', 'gpt-4@8080', 'claude-opus-4-5@192.168.1.20', 'gpt-4-1234567', 'claude-4-5-6-7');
  for (const malo of malos) {
    assert.equal(m.modeloSeguro(malo), undefined, malo);
  }
});

test('privacidad 1.0: del texto del cupo solo queda una hora de verdad ("resets 3pm"), no cualquier número', () => {
  const con = (texto) => m.anonimizar({ ...foto, agentes: [{ ...foto.agentes[0], estado: 'sin_cupo', cupo: { usadoPct: 100, texto } }] }, new m.Alias()).agentes[0].cupo.texto;
  assert.equal(con('You hit your limit · resets 3pm /srv/x'), 'resets 3pm');
  assert.equal(con('Limit reached, resets at 11:30 am'), 'resets at 11:30 am');
  for (const raro of ['resets 123456789pm', 'resets 99pm', 'resets 1:99pm cliente']) assert.equal(con(raro), '•••', raro);
});

test('privacidad 1.0: sin la casilla, la ficha, el plano y la tele muestran los nombres como antes', () => {
  const visto = loQueSeVe(vista(false), false);
  for (const s of ['portal-clientetrampa', 'feature/clientetrampa-pagos', 'clientetrampa-revisor', 'ClienteTrampa', 'claude-clientetrampa-ft', 'ClienteTrampaSync', 'mcp__clientetrampa_crm__buscar', 'Claude ClienteTrampa', RUTA('pago.ts')]) {
    assert.ok(visto.includes(escapar(s)), `sin la casilla falta «${s}»`);
  }
});
