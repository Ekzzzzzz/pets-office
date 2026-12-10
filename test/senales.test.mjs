// Pruebas de las señales nuevas de la v2 (las que mueven a las mascotas), con sesiones FALSAS:
// desde cuándo trabaja en el encargo, si le falló un comando y cuántas ediciones seguidas lleva.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(RAIZ, 'dist', 'cli.js');
const ahora = Date.now();
const iso = (minAtras = 0) => new Date(ahora - minAtras * 60_000).toISOString();

function escribir(archivo, lineas) {
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  fs.writeFileSync(archivo, lineas.map((l) => JSON.stringify(l)).join('\n') + '\n');
}

const base = (min, extra) => ({ cwd: '/trabajo/tienda', gitBranch: 'dev', timestamp: iso(min), entrypoint: 'cli', ...extra });
const pedido = (min, t) => base(min, { type: 'user', message: { role: 'user', content: t } });
const usa = (min, id, name, input) =>
  base(min, { type: 'assistant', message: { model: 'modelo-falso', stop_reason: 'tool_use', content: [{ type: 'tool_use', id, name, input }] } });
const resultado = (min, id, content, is_error = false) =>
  base(min, { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, is_error, content }] } });
const piensa = (min) => base(min, { type: 'assistant', message: { model: 'modelo-falso', stop_reason: null, content: [{ type: 'text', text: 'Veamos por qué falló.' }] } });

const cx = (min, type, payload) => ({ timestamp: iso(min), type, payload });
function diaCodex(home) {
  const f = new Date(ahora);
  const p = (n) => String(n).padStart(2, '0');
  return path.join(home, '.codex', 'sessions', String(f.getFullYear()), p(f.getMonth() + 1), p(f.getDate()));
}

let HOME;
before(() => {
  HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-office-senales-'));
  const proy = path.join(HOME, '.claude', 'projects', '-trabajo-tienda');
  escribir(path.join(proy, 's-error.jsonl'), [
    pedido(5, 'Arregla las pruebas'),
    usa(4, 't1', 'Bash', { command: 'npm test' }),
    resultado(3, 't1', 'Exit code 1\nFAIL carrito.test.js', true),
    piensa(2),
  ]);
  escribir(path.join(proy, 's-arreglo.jsonl'), [
    pedido(5, 'Arregla las pruebas'),
    usa(4, 't1', 'Bash', { command: 'npm test' }),
    resultado(4, 't1', 'Exit code 1', true),
    usa(3, 't2', 'Bash', { command: 'npm test' }),
    resultado(2, 't2', 'ok'),
    piensa(1),
  ]);
  escribir(path.join(proy, 's-rechazo.jsonl'), [
    pedido(5, 'Borra la carpeta'),
    usa(4, 't1', 'Bash', { command: 'rm -r build' }),
    resultado(3, 't1', "The user doesn't want to proceed with this tool use.", true),
    piensa(2),
  ]);
  escribir(path.join(proy, 's-racha.jsonl'), [
    pedido(9, 'Cambia los textos'),
    usa(8, 'r0', 'Read', { file_path: '/trabajo/tienda/a.ts' }),
    resultado(8, 'r0', 'contenido'),
    ...[1, 2, 3, 4].flatMap((k) => [usa(8 - k, `e${k}`, k === 2 ? 'Write' : 'Edit', { file_path: `/trabajo/tienda/${k}.ts` }), resultado(8 - k, `e${k}`, 'ok')]),
    usa(3, 'e5', 'Edit', { file_path: '/trabajo/tienda/5.ts' }),
  ]);
  escribir(path.join(proy, 's-largo.jsonl'), [
    pedido(200, 'Primer encargo'),
    usa(190, 'x1', 'Bash', { command: 'ls' }),
    resultado(190, 'x1', 'ok'),
    pedido(50, 'Ahora migra la base de datos'),
    usa(40, 'x2', 'Bash', { command: 'npm run migrar' }),
  ]);

  // casos raros que encontró la revisión
  const edita = (min, id) => usa(min, id, 'Edit', { file_path: `/trabajo/tienda/${id}.ts` });
  escribir(path.join(proy, 's-racha-corta.jsonl'), [
    pedido(9, 'Cambia los textos'),
    ...['a', 'b', 'c'].flatMap((id) => [edita(8, id), resultado(8, id, 'ok')]),
    pedido(2, 'Explícame el código'),
    piensa(1),
  ]);
  escribir(path.join(proy, 's-racha-todo.jsonl'), [
    pedido(9, 'Cambia los textos'),
    edita(8, 'a'), resultado(8, 'a', 'ok'),
    usa(7, 'td', 'TodoWrite', { todos: [] }), resultado(7, 'td', 'ok'),
    edita(6, 'b'), resultado(6, 'b', 'ok'),
    edita(5, 'c'), resultado(5, 'c', 'ok'),
    edita(4, 'd'),
  ]);
  escribir(path.join(proy, 's-interrumpido.jsonl'), [
    pedido(120, 'Migra todo'),
    usa(100, 'x', 'Bash', { command: 'ls' }),
    resultado(99, 'x', 'ok'),
    pedido(3, '[Request interrupted by user for tool use]'),
    base(2, { type: 'user', isCompactSummary: true, message: { role: 'user', content: 'This session is being continued from a previous conversation…' } }),
    usa(1, 'y', 'Bash', { command: 'npm test' }),
  ]);
  escribir(path.join(proy, 's-paralelo.jsonl'), [
    pedido(9, 'Revisa'),
    base(5, { type: 'assistant', message: { model: 'm', stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'pa', name: 'Bash', input: { command: 'npm test' } }, { type: 'tool_use', id: 'pb', name: 'Read', input: { file_path: '/trabajo/tienda/a.ts' } }] } }),
    resultado(4, 'pa', 'Exit code 1', true),
    resultado(4, 'pb', 'contenido'),
    piensa(3),
  ]);

  const dia = diaCodex(HOME);
  escribir(path.join(dia, 'rollout-raros.jsonl'), [
    cx(20, 'session_meta', { id: 'cx-raros', cwd: '/trabajo/tienda', source: 'exec' }),
    cx(20, 'event_msg', { type: 'task_started' }),
    cx(20, 'response_item', { type: 'function_call', name: 'exec_command', call_id: 'k2', arguments: JSON.stringify({ cmd: 'cat registro.txt' }) }),
    cx(20, 'response_item', { type: 'function_call_output', call_id: 'k2', output: 'Exit code: 0\nOutput:\nExit code: 3\nvisto en el registro' }),
    cx(19, 'response_item', { type: 'function_call', name: 'shell', call_id: 's1', arguments: JSON.stringify({ command: ['apply_patch', '*** Begin Patch'] }) }),
    cx(19, 'response_item', { type: 'function_call_output', call_id: 's1', output: 'Exit code: 0\nOutput:\nDone' }),
    cx(18, 'response_item', { type: 'function_call', name: 'update_plan', call_id: 'u1', arguments: '{}' }),
    cx(18, 'response_item', { type: 'function_call_output', call_id: 'u1', output: 'Plan updated' }),
    cx(17, 'response_item', { type: 'custom_tool_call', name: 'apply_patch', call_id: 'p1', input: '*** Begin Patch' }),
    cx(17, 'response_item', { type: 'custom_tool_call_output', call_id: 'p1', output: 'Success.' }),
  ]);
  escribir(path.join(dia, 'rollout-objeto.jsonl'), [
    cx(20, 'session_meta', { id: 'cx-objeto', cwd: '/trabajo/tienda', source: 'exec' }),
    cx(19, 'response_item', { type: 'function_call', name: 'exec_command', call_id: 'o1', arguments: JSON.stringify({ cmd: 'make' }) }),
    cx(18, 'response_item', { type: 'function_call_output', call_id: 'o1', output: { content: 'falló', success: false } }),
  ]);
  escribir(path.join(dia, 'rollout-err.jsonl'), [
    cx(30, 'session_meta', { id: 'cx-err', cwd: '/trabajo/tienda', source: 'exec' }),
    cx(30, 'event_msg', { type: 'task_started' }),
    cx(30, 'response_item', { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Haz la pieza' }] }),
    cx(29, 'response_item', { type: 'function_call', name: 'exec_command', call_id: 'k1', arguments: JSON.stringify({ cmd: 'npm run build' }) }),
    cx(28, 'response_item', { type: 'function_call_output', call_id: 'k1', output: 'Exit code: 2\nWall time: 1.2 seconds\nOutput:\nerror TS2304' }),
  ]);
  escribir(path.join(dia, 'rollout-parche.jsonl'), [
    cx(20, 'session_meta', { id: 'cx-parche', cwd: '/trabajo/tienda', source: 'exec' }),
    cx(20, 'event_msg', { type: 'task_started' }),
    cx(19, 'response_item', { type: 'function_call', name: 'exec_command', call_id: 'j0', arguments: JSON.stringify({ cmd: 'rg precio' }) }),
    cx(19, 'response_item', { type: 'function_call_output', call_id: 'j0', output: JSON.stringify({ output: 'a.ts', metadata: { exit_code: 0 } }) }),
    ...[1, 2, 3].flatMap((k) => [
      cx(18 - k, 'response_item', { type: 'custom_tool_call', name: 'apply_patch', call_id: `p${k}`, input: '*** Begin Patch' }),
      cx(18 - k, 'response_item', { type: 'custom_tool_call_output', call_id: `p${k}`, output: 'Success. Updated the following files' }),
    ]),
  ]);
});
after(() => fs.rmSync(HOME, { recursive: true, force: true }));

function foto() {
  const r = spawnSync(process.execPath, [CLI, '--una-vez'], { env: { ...process.env, HOME, XDG_CONFIG_HOME: '', CLAUDE_CONFIG_DIR: '' }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
}
const por = (f, fin) => f.agentes.find((a) => a.id.endsWith(fin));

test('v2 señales: si le falla un comando lo dice; si después le sale bien, se borra', () => {
  const f = foto();
  assert.equal(por(f, 's-error').error.etiqueta, 'v_comando');
  assert.match(por(f, 's-error').error.texto, /^Exit code 1/);
  assert.equal(por(f, 's-arreglo').error, undefined);
  assert.equal(por(f, 's-rechazo').error, undefined, 'decir que no a un permiso no es un error del agente');
  assert.deepEqual(por(f, ':cx-err').error, { etiqueta: 'v_comando', texto: 'npm run build', codigo: 2 });
  assert.equal(por(f, ':cx-parche').error, undefined);
});

test('v2 señales: cuenta las ediciones seguidas (Edit, Write, apply_patch)', () => {
  const f = foto();
  assert.equal(por(f, 's-racha').racha, 5);
  assert.equal(por(f, 's-error').racha, undefined);
  assert.equal(por(f, ':cx-parche').racha, 3);
});

test('v2 señales, casos raros: la racha se corta con un pedido nuevo, no con la lista de tareas', () => {
  const f = foto();
  assert.equal(por(f, 's-racha-corta').racha, undefined);
  assert.equal(por(f, 's-racha-todo').racha, 4);
  assert.equal(por(f, ':cx-raros').racha, 2, 'apply_patch por la terminal también cuenta; update_plan no corta');
});

test('v2 señales, casos raros: errores en paralelo, en objetos y en lo que imprime un comando', () => {
  const f = foto();
  assert.equal(por(f, 's-paralelo').error?.etiqueta, 'v_comando', 'la otra herramienta salió bien, pero esta falló');
  assert.match(por(f, 's-paralelo').error?.texto ?? '', /^Exit code 1/);
  assert.deepEqual(por(f, ':cx-objeto').error, { etiqueta: 'v_comando', texto: 'make', codigo: 1 });
  assert.equal(por(f, ':cx-raros').error, undefined, '"Exit code: 3" dentro de la salida no es un error');
});

test('v2 señales, casos raros: interrumpir o compactar no empieza un encargo nuevo', () => {
  const f = foto();
  assert.equal(Math.round((ahora - Date.parse(por(f, 's-interrumpido').desde)) / 60_000), 120);
});

test('v2 señales: "desde" es el último pedido, no el primero de la sesión', () => {
  const f = foto();
  const min = (a) => Math.round((ahora - Date.parse(a.desde)) / 60_000);
  assert.equal(min(por(f, 's-largo')), 50);
  assert.equal(min(por(f, 's-racha')), 9);
  assert.equal(min(por(f, ':cx-err')), 30);
});
