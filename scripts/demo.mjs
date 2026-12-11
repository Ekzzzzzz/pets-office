// Arma un HOME falso con una oficina llena (Claude Code, Codex y Gemini CLI) en 6 proyectos, con todos los comportamientos a la vista.
// Uso: node scripts/demo.mjs <carpeta-vacía>   y después   HOME=<carpeta> node dist/cli.js
// Todo es inventado: nada sale de sesiones reales.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function armarDemo(H, ahora = Date.now()) {
  const iso = (min = 0) => new Date(ahora - min * 60_000).toISOString();
  const w = (f, l, minQuieto = 0) => {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, l.map((x) => JSON.stringify(x)).join('\n') + '\n');
    if (minQuieto) fs.utimesSync(f, new Date(ahora - minQuieto * 60_000), new Date(ahora - minQuieto * 60_000));
  };

  // --- Claude Code ---
  let n = 0;
  const claude = (carpeta, proyecto, rama, tipo, extra = {}) => {
    const cwd = `/p/${proyecto}`;
    const b = (min, e) => ({ cwd, gitBranch: rama, timestamp: iso(min), entrypoint: 'cli', ...e });
    const u = (min, t) => b(min, { type: 'user', message: { content: t } });
    const tool = (min, name, input, id = `t${min}`) => b(min, { type: 'assistant', message: { model: 'claude-opus-5-5', stop_reason: 'tool_use', content: [{ type: 'tool_use', id, name, input }] } });
    const ok = (min, id = `t${min}`, is_error = false, content = 'ok') => b(min, { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, is_error, content }] } });
    const fin = (min, t) => b(min, { type: 'assistant', message: { model: 'claude-opus-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: t }] } });
    const piensa = (min, t) => b(min, { type: 'assistant', message: { model: 'claude-opus-5-5', stop_reason: null, content: [{ type: 'text', text: t }] } });
    const pedido = extra.pedido ?? `Work on ${proyecto}`;
    const L = {
      bash: [u(6, pedido), tool(0, 'Bash', { command: 'npm test' })],
      largo: [u(extra.min ?? 100, pedido), tool(50, 'Read', { file_path: `${cwd}/src/app.ts` }), ok(50), tool(0, 'Bash', { command: 'npm run build' })],
      racha: [u(9, pedido), ...[5, 4, 3, 2].flatMap((m) => [tool(m, 'Edit', { file_path: `${cwd}/src/p${m}.ts` }), ok(m)]), tool(0, 'Edit', { file_path: `${cwd}/src/p1.ts` })],
      lee: [u(4, pedido), tool(0, 'Grep', { pattern: 'precio' })],
      web: [u(4, pedido), tool(0, 'WebSearch', { query: 'pixel art shops' })],
      delega: [u(4, pedido), tool(0, 'Task', { description: 'Review the piece' })],
      error: [u(6, pedido), tool(3, 'Bash', { command: 'npm test' }), ok(3, 't3', true, 'Exit code 1\nFAIL cobros.test.js'), piensa(0, "Let's see why it failed.")],
      espera: [u(9, pedido), fin(extra.quieto ?? 0, 'Done. Should I review it or move on?')],
      piensa: [u(0, pedido)],
      sincupo: [u(20, pedido), tool(15, 'Edit', { file_path: `${cwd}/inicio.tsx` }), ok(15), b(14, { type: 'assistant', isApiErrorMessage: true, error: 'rate_limit', message: { model: '<synthetic>', content: [{ type: 'text', text: "You've hit your session limit · resets 3am" }] } })],
      termino: [u(30, pedido), fin(12, 'Finished.')],
    }[tipo];
    const dir = path.join(H, carpeta, 'projects', `-p-${proyecto}`);
    const sid = extra.sid ?? `s${++n}`;
    w(path.join(dir, `${sid}.jsonl`), L, extra.quieto ?? (tipo === 'termino' ? 12 : 0));
    return { dir, sid };
  };
  const ayudante = (jefe, nombre, tipoAg, descripcion, proyecto) => {
    const cwd = `/p/${proyecto}`;
    const sub = path.join(jefe.dir, jefe.sid, 'subagents');
    w(path.join(sub, `agent-${nombre}.jsonl`), [
      { cwd, gitBranch: 'dev', timestamp: iso(3), type: 'user', isSidechain: true, message: { content: descripcion } },
      { cwd, gitBranch: 'dev', timestamp: iso(0), type: 'assistant', message: { model: 'claude-sonnet-5-5', stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'w1', name: 'WebSearch', input: { query: descripcion } }] } },
    ]);
    fs.writeFileSync(path.join(sub, `agent-${nombre}.meta.json`), JSON.stringify({ agentType: tipoAg, description: descripcion }));
  };

  const A = '.claude';
  const B = '.claude-b';
  // tienda
  // los pedidos y mensajes, en inglés como las capturas; los nombres de proyectos y ramas no cambian (salen en el dibujo)
  const jefe = claude(A, 'tienda', 'dev', 'bash', { pedido: 'Plan the online store' });
  ayudante(jefe, 'x', 'investigador', 'Look for reference shops', 'tienda');
  claude(B, 'tienda', 'dev', 'racha', { pedido: 'Change the store copy' });
  // blog
  claude(A, 'blog', 'main', 'largo', { pedido: 'Move the blog to the new design', min: 100 });
  claude(A, 'blog', 'main', 'espera', { quieto: 5, pedido: "Write Monday's post" });
  claude(B, 'blog', 'main', 'termino');
  claude(A, 'blog', 'main', 'lee', { pedido: 'Check for broken links' });
  // app-movil: toda la cuenta B sin cupo
  claude(B, 'app-movil', 'feature/inicio', 'sincupo', { pedido: 'Build the home screen' });
  claude(B, 'app-movil', 'feature/inicio', 'sincupo', { pedido: 'Review the copy' });
  claude(B, 'app-movil', 'feature/inicio', 'sincupo', { pedido: 'Tweak the icons' });
  claude(B, 'app-movil', 'feature/inicio', 'termino');
  // pagos
  claude(A, 'pagos', 'fix/cobros', 'error', { pedido: 'Fix the billing tests' });
  claude(A, 'pagos', 'main', 'delega', { pedido: 'Split up the payments review' });
  claude(B, 'pagos', 'main', 'piensa', { pedido: 'Review the refund flow' });
  claude(A, 'pagos', 'main', 'termino');
  // datos
  claude(A, 'datos', 'dev', 'largo', { pedido: 'Clean up the test customers table', min: 40 });
  claude(B, 'datos', 'dev', 'lee', { pedido: 'Find unused columns' });
  claude(B, 'datos', 'dev', 'espera', { pedido: 'Suggest a new index' });
  // landing
  claude(A, 'landing', 'main', 'web', { pedido: 'Find ideas for the homepage' });
  claude(B, 'landing', 'rediseño', 'racha', { pedido: 'Change the colors' });
  claude(B, 'landing', 'main', 'largo', { pedido: 'Build the pricing section', min: 65 });
  claude(A, 'landing', 'main', 'termino');

  // --- Codex: un cupo por cuenta (aquí, al 86 %) ---
  const d = new Date(ahora);
  const p2 = (k) => String(k).padStart(2, '0');
  const C = path.join(H, '.codex', 'sessions', String(d.getFullYear()), p2(d.getMonth() + 1), p2(d.getDate()));
  const cx = (min, t, p) => ({ timestamp: iso(min), type: t, payload: p });
  const cupo = cx(0, 'event_msg', { type: 'token_count', rate_limits: { primary: { used_percent: 86, resets_at: Math.floor(ahora / 1000) + 5400 } } });
  const codex = (nombre, proyecto, rama, tipo) => {
    const ini = [
      cx(10, 'session_meta', { id: `cx-${nombre}`, cwd: `/p/${proyecto}`, source: 'exec', git: { branch: rama } }),
      cx(10, 'turn_context', { cwd: `/p/${proyecto}`, model: 'gpt-6.2-sol' }),
      cx(10, 'event_msg', { type: 'task_started' }),
      cx(10, 'response_item', { type: 'message', role: 'user', content: [{ type: 'input_text', text: `Build the ${nombre} piece` }] }),
    ];
    const L = {
      exec: [cx(0, 'response_item', { type: 'custom_tool_call', name: 'exec', call_id: 'k1', input: `tools.exec_command({cmd:"npm test -- ${nombre}"})` })],
      parches: [1, 2, 3].map((k) => cx(4 - k, 'response_item', { type: 'custom_tool_call', name: 'apply_patch', call_id: `p${k}`, input: '*** Begin Patch' })),
      error: [
        cx(3, 'response_item', { type: 'function_call', name: 'exec_command', call_id: 'e1', arguments: JSON.stringify({ cmd: 'npm run build' }) }),
        cx(2, 'response_item', { type: 'function_call_output', call_id: 'e1', output: 'Exit code: 2\nOutput:\nerror TS2304' }),
      ],
      termino: [cx(13, 'event_msg', { type: 'task_complete', last_agent_message: `The ${nombre} piece is done` })],
    }[tipo];
    w(path.join(C, `rollout-${nombre}.jsonl`), [...ini, ...L, cupo], tipo === 'termino' ? 13 : 0);
  };
  codex('panel', 'tienda', 'dev', 'exec');
  codex('fotos', 'tienda', 'dev', 'termino');
  codex('editor', 'blog', 'main', 'parches');
  codex('celular', 'app-movil', 'feature/inicio', 'exec');
  codex('cobros', 'pagos', 'fix/cobros', 'error');
  codex('indices', 'datos', 'dev', 'exec');
  codex('export', 'datos', 'dev', 'termino');
  codex('portada', 'landing', 'main', 'termino');

  // --- Gemini CLI: carpeta por proyecto (slug + .project_root) y una línea por mensaje ---
  const gem = (proyecto, nombre, tipo, pedido) => {
    const dirProy = path.join(H, '.gemini', 'tmp', proyecto);
    fs.mkdirSync(dirProy, { recursive: true });
    fs.writeFileSync(path.join(dirProy, '.project_root'), `/p/${proyecto}\n`);
    const sid = `${nombre.padEnd(8, '0')}-0000-4000-8000-000000000000`;
    const m = (min, e) => ({ timestamp: iso(min), ...e });
    const u = (min) => m(min, { id: 'u1', type: 'user', content: [{ text: pedido }] });
    const g = (min, id, texto, tools) => m(min, { id, type: 'gemini', content: texto, model: 'gemini-2.5-pro', ...(tools ? { toolCalls: tools } : {}) });
    const t = (min, id, name, args, status = 'success') => ({ id, name, args, status, timestamp: iso(min) });
    const L = {
      comando: [u(6), g(0, 'g1', '', [t(0, 't1', 'run_shell_command', { command: `npm test -- ${nombre}` }, 'executing')])],
      racha: [
        u(9),
        ...[5, 4, 3].flatMap((k) => [g(k, `g${k}`, '', [t(k, `t${k}`, 'replace', { file_path: `/p/${proyecto}/src/p${k}.ts` })])]),
        g(0, 'g1', '', [t(0, 't1', 'replace', { file_path: `/p/${proyecto}/src/p1.ts` }, 'executing')]),
      ],
      espera: [u(9), g(0, 'g1', 'Done. Should I review it or move on?')],
      termino: [u(30), g(12, 'g1', 'Finished.')],
    }[tipo];
    const archivo = path.join(dirProy, 'chats', `session-2026-12-11T10-30-${sid.slice(0, 8)}.jsonl`);
    w(archivo, [{ sessionId: sid, projectHash: 'demo', startTime: iso(30), lastUpdated: iso(0) }, ...L], tipo === 'termino' ? 12 : 0);
  };
  gem('tienda', 'gtienda', 'comando', 'Add a dark theme to the store');
  gem('blog', 'gblog', 'racha', 'Rewrite the blog intro');
  gem('datos', 'gdatos', 'espera', 'Summarize the tables');
  gem('landing', 'glanding', 'termino', 'Translate the homepage');

  fs.mkdirSync(path.join(H, '.config', 'pets-office'), { recursive: true });
  fs.writeFileSync(path.join(H, '.config', 'pets-office', 'config.json'), JSON.stringify({ cuentas: [{ tipo: 'claude', carpeta: '~/.claude-b', nombre: 'Claude B', mascota: 'perro' }] }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const H = process.argv[2];
  if (!H) {
    console.error('Uso: node scripts/demo.mjs <carpeta-vacía>');
    process.exit(1);
  }
  armarDemo(H);
}
