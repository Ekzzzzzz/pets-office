// "Hide paths and commands" es solo para la pantalla (capturas, compartir pantalla): con la casilla puesta,
// la ficha no puede mostrar ninguna ruta, comando, pedido ni mensaje del agente, venga del campo que venga.
// Y los pasos y errores salen en el idioma de la página: el servidor manda claves, no textos en español.
// Se arma la ficha de verdad (Ficha.tsx) con esbuild y se dibuja a HTML con React, con agentes FALSOS.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { build, stop } from 'esbuild';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Dentro del repo (en node_modules/.cache) para que React se cargue de node_modules y no vaya en el paquete armado.
const DIR = path.join(RAIZ, 'node_modules', '.cache', 'pets-office-prueba-ficha');
let m;
before(async () => {
  fs.mkdirSync(DIR, { recursive: true });
  const salida = path.join(DIR, `ficha-${process.pid}.mjs`);
  // la ficha y el i18n en el mismo paquete, para cambiar el idioma de la ficha que se dibuja
  await build({
    stdin: {
      contents: "export { Ficha } from './src/web/Ficha.tsx'; export { cambiarIdioma, DICCIONARIOS, IDIOMAS } from './src/web/i18n.ts'; export { ETIQUETAS, etiquetaSegura } from './src/server/verbos.ts'; export { Alias, anonimizar } from './src/web/privado.ts';",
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
  await stop(); // si no, el proceso de esbuild deja la prueba colgada
  const ficha = await import(pathToFileURL(salida).href);
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { createElement } = await import('react');
  m = { ...ficha, renderToStaticMarkup, createElement };
});
after(() => fs.rmSync(DIR, { recursive: true, force: true }));

const SECRETO = 'secreto-x9';
const hace = (min) => new Date(Date.now() - min * 60_000).toISOString();
const jefe = {
  id: 'c:jefe', cuenta: 'Claude', cuentaId: 'c', tipo: 'claude', proyecto: 'tienda', estado: 'trabajando',
  ultimaActividad: hace(0), pasos: [], fuente: `/trabajo/${SECRETO}/jefe.jsonl`,
  encargo: `Revisa /trabajo/${SECRETO}/pedido.md`,
};
const agente = {
  id: 'c:a1', cuenta: 'Claude', cuentaId: 'c', tipo: 'claude', padre: 'c:jefe', apodo: 'ayudante',
  proyecto: 'tienda', cwd: `/trabajo/${SECRETO}`, rama: 'main', modelo: 'modelo-falso',
  estado: 'trabajando', ultimaActividad: hace(1), desde: hace(40), herramienta: 'Bash',
  detalle: `cat /trabajo/${SECRETO}/clave.txt`,
  encargo: `Arregla /trabajo/${SECRETO}/carrito.ts`,
  descripcion: `Mira ${SECRETO}`,
  ultimoMensaje: `Listo: cambié /trabajo/${SECRETO}/a.ts`,
  error: { etiqueta: `/trabajo/${SECRETO}/b.ts no existe` }, // una etiqueta que no es etiqueta (no debe salir entera)
  racha: 4,
  pasos: [
    { ts: hace(3), etiqueta: 'v_comando', texto: `rm /trabajo/${SECRETO}/c` },
    { ts: hace(2), etiqueta: 'v_dijo', texto: `voy por /trabajo/${SECRETO}/d` },
    { ts: hace(1), etiqueta: `/trabajo/${SECRETO}/e`, texto: 'sin etiqueta' },
    { ts: hace(1), etiqueta: `npm run ${SECRETO}`, texto: 'un texto libre con forma de etiqueta' },
    { ts: hace(1), etiqueta: SECRETO, texto: 'una palabra suelta' },
    { ts: hace(1), etiqueta: 'exec_command', texto: 'ls' }, // una herramienta de Codex: su nombre sí queda
  ],
  cupo: { usadoPct: 90, texto: `Límite en /trabajo/${SECRETO}` },
  fuente: `/trabajo/${SECRETO}/s1.jsonl`,
};
const foto = { generado: hace(0), cuentas: [{ id: 'c', nombre: 'Claude', tipo: 'claude', mascota: 'gato', carpeta: `/trabajo/${SECRETO}` }], agentes: [jefe, agente] };
const ficha = (ocultar, f = foto, a = agente) => m.renderToStaticMarkup(m.createElement(m.Ficha, { foto: f, agente: a, ocultar, onSeleccionar() {} }));

test('ocultar: con la casilla puesta, la ficha no muestra rutas, comandos, pedidos ni mensajes', () => {
  // como en App: con la casilla, la ficha recibe la foto con alias
  const v = m.anonimizar(foto, new m.Alias());
  const html = ficha(true, v, v.agentes[1]);
  assert.doesNotMatch(html, new RegExp(SECRETO), `se ve algo que debía ocultarse:\n${html}`);
  assert.doesNotMatch(html, /tienda/, 'se ve el nombre del proyecto');
  // lo que no es privado sigue: el alias del proyecto, una rama común, las herramientas conocidas y qué tipo de paso fue
  for (const visible of ['Project 1', 'main', 'Bash', 'Command', 'Said', 'exec_command', 'A tool']) assert.match(html, new RegExp(visible));
  assert.doesNotMatch(html, /npm run|ls</, 'se ve un comando');
  // la ficha sola (sin la foto con alias) tampoco deja ver texto libre: la herramienta activa con un nombre raro
  // queda como "A tool", y una de MCP como "An MCP tool"
  assert.doesNotMatch(ficha(true), new RegExp(SECRETO));
  const raro = { ...agente, herramienta: `/trabajo/${SECRETO}/herramienta` };
  assert.doesNotMatch(ficha(true, foto, raro), new RegExp(SECRETO), 'se ve el nombre raro de la herramienta activa');
  assert.match(ficha(true, foto, raro), /A tool/);
  assert.match(ficha(false, foto, raro), new RegExp(`${SECRETO}/herramienta`), 'sin "ocultar" sí se ve');
  const mcp = { ...agente, herramienta: `mcp__${SECRETO}__buscar` };
  assert.doesNotMatch(ficha(true, foto, mcp), new RegExp(SECRETO), 'se ve el servidor MCP');
  assert.match(ficha(true, foto, mcp), /An MCP tool/);
  assert.match(ficha(false, foto, mcp), new RegExp(`mcp__${SECRETO}__buscar`), 'sin "ocultar" sí se ve');
});

test('ocultar: sin la casilla, la ficha muestra todo', () => {
  const html = ficha(false);
  for (const campo of [agente.detalle, agente.encargo, agente.ultimoMensaje, agente.fuente, `${agente.pasos[2].etiqueta}: ${agente.pasos[2].texto}`]) {
    assert.ok(html.includes(campo), `falta ${campo}`);
  }
  // lo que trae un dato no se vuelve a sustituir: una etiqueta "Tool{d}" no repite el detalle
  const llaves = { ...agente, pasos: [{ ts: hace(1), etiqueta: 'Tool{d}', texto: 'xyz' }] };
  assert.ok(ficha(false, foto, llaves).includes('Tool{d}: xyz'));
});

// ---- Los pasos y errores en los 6 idiomas, de punta a punta: sesiones falsas → adaptadores → ficha ----

const ahora = Date.now();
const iso = (min) => new Date(ahora - min * 60_000).toISOString();
function escribir(archivo, lineas) {
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  fs.writeFileSync(archivo, lineas.map((l) => JSON.stringify(l)).join('\n') + '\n');
}
const base = (min, extra) => ({ cwd: '/trabajo/tienda', gitBranch: 'dev', timestamp: iso(min), entrypoint: 'cli', ...extra });
const pedido = (min, t, extra) => base(min, { type: 'user', message: { role: 'user', content: t }, ...extra });
const usa = (min, id, name, input, extra) =>
  base(min, { type: 'assistant', message: { model: 'modelo-falso', stop_reason: 'tool_use', content: [{ type: 'tool_use', id, name, input }] }, ...extra });
const resultado = (min, id, content, is_error = false, extra) =>
  base(min, { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, is_error, content }] }, ...extra });
const dice = (min, text, extra) => base(min, { type: 'assistant', message: { model: 'modelo-falso', stop_reason: null, content: [{ type: 'text', text }] }, ...extra });
const cx = (min, type, payload) => ({ timestamp: iso(min), type, payload });

// Cada detalle lleva SECRETO (para "ocultar") y ninguno usa palabras de las etiquetas en español.
const DETALLE = (s) => `/trabajo/${SECRETO}/${s}`;
let HOME;
let agentes;
before(() => {
  HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-office-idiomas-'));
  const proy = path.join(HOME, '.claude', 'projects', '-trabajo-tienda');
  const herramientas = [['Read', 'file_path'], ['Edit', 'file_path'], ['Write', 'file_path'], ['Grep', 'pattern'], ['Glob', 'pattern']];
  escribir(path.join(proy, 's-uno.jsonl'), [
    pedido(9, `Fix ${DETALLE('cart.ts')}`),
    ...herramientas.flatMap(([h, campo], i) => [usa(8, `h${i}`, h, { [campo]: DETALLE(h) }), resultado(8, `h${i}`, 'ok')]),
    dice(7, `Looking at ${DETALLE('said')}`),
    usa(6, 'b1', 'Bash', { command: `npm test ${DETALLE('bash')}` }),
    resultado(5, 'b1', `Exit code 1 ${DETALLE('out')}`, true),
    dice(4, 'Hmm.'),
  ]);
  // sin carpeta de trabajo, y una herramienta sin nombre que falla sin decir nada
  const sinCwd = { cwd: undefined };
  escribir(path.join(proy, 's-dos.jsonl'), [
    pedido(9, `Research ${DETALLE('topic')}`, sinCwd),
    // mcp__notas__buscar: una herramienta sin clave, que pasa tal cual (y con "ocultar" queda su nombre)
    ...[['Agent', 'description'], ['WebFetch', 'url'], ['WebSearch', 'query'], ['TodoWrite', 'todos'], ['mcp__notas__buscar', 'query']].flatMap(([h, campo], i) => [
      usa(8, `w${i}`, h, { [campo]: DETALLE(h) }, sinCwd),
      resultado(8, `w${i}`, 'ok', false, sinCwd),
    ]),
    usa(6, 'x1', undefined, { command: DETALLE('anon') }, sinCwd),
    resultado(5, 'x1', '', true, sinCwd),
    dice(4, 'Hmm.', sinCwd),
  ]);
  const f = new Date(ahora);
  const p = (n) => String(n).padStart(2, '0');
  const dia = path.join(HOME, '.codex', 'sessions', String(f.getFullYear()), p(f.getMonth() + 1), p(f.getDate()));
  escribir(path.join(dia, 'rollout-idiomas.jsonl'), [
    cx(9, 'session_meta', { id: 'cx-idiomas', cwd: '/trabajo/tienda', source: 'exec' }),
    cx(9, 'event_msg', { type: 'task_started' }),
    cx(8, 'response_item', { type: 'custom_tool_call', name: 'exec', call_id: 'k1', input: `tools.exec_command({cmd:"ls ${DETALLE('ls')}"})` }),
    cx(8, 'response_item', { type: 'custom_tool_call_output', call_id: 'k1', output: 'Exit code: 0\nOutput:\nok' }),
    cx(7, 'response_item', { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: `Checking ${DETALLE('cx-said')}` }] }),
    cx(6, 'response_item', { type: 'function_call', name: 'exec_command', call_id: 'k2', arguments: JSON.stringify({ cmd: `npm run build ${DETALLE('build')}` }) }),
    cx(5, 'response_item', { type: 'function_call_output', call_id: 'k2', output: 'Exit code: 2\nOutput:\nerror' }),
  ]);
  escribir(path.join(dia, 'rollout-sin-llamada.jsonl'), [
    cx(9, 'session_meta', { id: 'cx-sin-llamada', cwd: '/trabajo/tienda', source: 'exec' }),
    cx(9, 'event_msg', { type: 'task_started' }),
    cx(5, 'response_item', { type: 'function_call_output', call_id: 'perdida', output: 'Exit code: 3\nOutput:\nerror' }),
  ]);
  const r = spawnSync(process.execPath, [path.join(RAIZ, 'dist', 'cli.js'), '--once'], {
    env: { ...process.env, HOME, XDG_CONFIG_HOME: '', CLAUDE_CONFIG_DIR: '' },
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
  agentes = JSON.parse(r.stdout);
});
after(() => fs.rmSync(HOME, { recursive: true, force: true }));

/** La ficha de cada agente de la foto, en un idioma (con "ocultar", la de la foto con alias, como en App). */
function fichas(idioma, ocultar) {
  m.cambiarIdioma(idioma);
  try {
    const v = ocultar ? m.anonimizar(agentes, new m.Alias()) : agentes;
    return agentes.agentes.map((a) => ({ a, html: ficha(ocultar, v, v.agentes.find((x) => x.id === a.id)) }));
  } finally {
    m.cambiarIdioma('en');
  }
}
// Lo que se espera ver, armado aquí con el diccionario (no con el código de la ficha).
const escapar = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');
const llenar = (plantilla, vars) => plantilla.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));
const D = (i) => m.DICCIONARIOS[i];
const nombre = (i, e) => (m.ETIQUETAS.has(e) ? D(i)[e] : e);
const pasoVisible = (i, p) => llenar(D(i).v_paso, { e: nombre(i, p.etiqueta), d: p.texto });
const fallaVisible = (i, f) =>
  llenar(D(i).v_paso, { e: nombre(i, f.etiqueta), d: f.texto || D(i).v_fallo }) + (f.codigo ? ` ${llenar(D(i).v_salioCon, { n: f.codigo })}` : '');
/** Lo que dice la alerta de error de la ficha (el <code> de "It failed:"), sin mezclarla con los pasos. */
const alerta = (html) => html.match(/<p class="alerta">[^<]*<code>([^<]*)<\/code>/)?.[1];
const ETIQUETAS = ['v_comando', 'v_leyo', 'v_edito', 'v_escribio', 'v_busco', 'v_buscoArchivos', 'v_ayudante', 'v_pagina', 'v_web', 'v_lista', 'v_dijo', 'v_herramienta'];
// lo que el servidor escribía en español antes: nada de esto puede llegar armado a la página
const ESPANOL_VIEJO = /Comando:|Dijo:|Leyó|Editó|Escribió|Buscó|Lanzó un ayudante|Abrió una página|Actualizó su lista|salió con|falló|\bun comando\b|\(sin carpeta\)|\bherramienta\b/;

test('idiomas: los pasos y errores llegan con claves (no con textos en español) y la ficha los traduce en los 6 idiomas', () => {
  // el servidor no arma textos: manda la clave y el detalle por separado
  const crudo = JSON.stringify(agentes.agentes.map(({ pasos, error, proyecto }) => ({ pasos, error, proyecto })));
  assert.doesNotMatch(crudo, ESPANOL_VIEJO, `el servidor manda textos en español:\n${crudo}`);
  assert.ok(agentes.agentes.some((a) => a.proyecto === ''), 'sin carpeta de trabajo, el proyecto va vacío');
  // las sesiones falsas cubren todas las etiquetas, una herramienta sin clave y los tres tipos de error
  const usadas = new Set(agentes.agentes.flatMap((a) => [...a.pasos.map((p) => p.etiqueta), a.error?.etiqueta]));
  for (const k of [...ETIQUETAS, 'mcp__notas__buscar', 'exec_command']) assert.ok(usadas.has(k), `ninguna sesión usa ${k}`);
  const errores = agentes.agentes.map((a) => a.error).filter(Boolean);
  assert.deepEqual(errores.map((f) => f.codigo ?? 0).sort(), [0, 0, 2, 3]);
  assert.ok(errores.some((f) => !f.texto), 'falta un error sin texto ("falló")');

  for (const i of m.IDIOMAS) {
    for (const { a, html } of fichas(i, false)) {
      // cada paso y cada alerta, exacta y en el idioma de la página
      for (const p of a.pasos) assert.ok(html.includes(escapar(pasoVisible(i, p))), `${i}, ${a.id}: falta el paso «${pasoVisible(i, p)}»`);
      if (a.error) assert.equal(alerta(html), escapar(fallaVisible(i, a.error)), `${i}, ${a.id}: la alerta no es «${fallaVisible(i, a.error)}»`);
      if (!a.proyecto) assert.ok(html.includes(D(i).sinProyecto), `${i}: el proyecto vacío no dice «${D(i).sinProyecto}»`);
      if (i === 'es') continue;
      // y ninguna etiqueta en español, salvo que en ese idioma se diga igual ("Comando" en portugués e italiano)
      for (const k of [...ETIQUETAS, 'v_fallo', 'v_salioCon']) {
        const es = llenar(D('es')[k], { n: a.error?.codigo ?? 2 });
        if (llenar(D(i)[k], { n: a.error?.codigo ?? 2 }).includes(es)) continue;
        assert.ok(!html.includes(es), `${i}, ${a.id}: se ve «${es}» en español (${k})`);
      }
      assert.ok(!html.includes('(sin carpeta)'), `${i}: se ve «(sin carpeta)»`);
    }
  }
});

test('idiomas: con "ocultar", en los 6 idiomas solo queda la etiqueta traducida, sin el detalle', () => {
  for (const i of m.IDIOMAS) {
    for (const { a, html } of fichas(i, true)) {
      assert.doesNotMatch(html, new RegExp(SECRETO), `${i}, ${a.id}: se ve algo que debía ocultarse`);
      assert.doesNotMatch(html, /npm (run|test)|Exit code/, `${i}, ${a.id}: se ve un comando o lo que imprimió`);
      for (const p of a.pasos) {
        const queda = nombre(i, m.etiquetaSegura(p.etiqueta));
        assert.ok(html.includes(escapar(queda)), `${i}, ${a.id}: con "ocultar" falta «${queda}»`);
        if (p.texto) assert.ok(!html.includes(escapar(p.texto)), `${i}, ${a.id}: con "ocultar" se ve «${p.texto}»`);
      }
      if (a.error?.codigo) assert.ok(!html.includes(llenar(D(i).v_salioCon, { n: a.error.codigo })), `${i}, ${a.id}: con "ocultar" se ve el código de salida`);
      if (a.error) assert.equal(alerta(html), escapar(nombre(i, m.etiquetaSegura(a.error.etiqueta))), `${i}, ${a.id}: con "ocultar" la alerta no es solo su etiqueta`);
      // la herramienta MCP (mcp__notas__buscar) ya no deja ver el nombre de su servidor
      assert.ok(!html.includes('notas'), `${i}, ${a.id}: con "ocultar" se ve el servidor MCP`);
    }
  }
});
