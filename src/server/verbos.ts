// Las etiquetas de los pasos y los errores ("Command: npm test", "Said: …").
// El servidor manda una clave (v_comando, v_dijo…) y la página la traduce al idioma elegido;
// si la herramienta no tiene clave, va su nombre tal cual (no se traduce: viene de los datos).
// Sin módulos de Node: también las usa la página, para que "ocultar" deje solo la etiqueta.
export const VERBO: Record<string, string> = {
  Bash: 'v_comando',
  Read: 'v_leyo',
  Edit: 'v_edito',
  Write: 'v_escribio',
  Grep: 'v_busco',
  Glob: 'v_buscoArchivos',
  Agent: 'v_ayudante',
  Task: 'v_ayudante',
  WebFetch: 'v_pagina',
  WebSearch: 'v_web',
  TodoWrite: 'v_lista',
  // Gemini CLI
  run_shell_command: 'v_comando',
  read_file: 'v_leyo',
  read_many_files: 'v_leyo',
  replace: 'v_edito',
  write_file: 'v_escribio',
  grep_search: 'v_busco',
  search_file_content: 'v_busco',
  glob: 'v_buscoArchivos',
  list_directory: 'v_buscoArchivos',
  web_fetch: 'v_pagina',
  google_web_search: 'v_web',
  write_todos: 'v_lista',
  invoke_agent: 'v_ayudante',
};

export const DIJO = 'v_dijo';
export const COMANDO = 'v_comando';
/** Una herramienta sin nombre en los datos (y, con "ocultar", una que no es de las conocidas). */
export const ALGUNA = 'v_herramienta';
/** Con "ocultar", una herramienta de un servidor MCP: su nombre puede decir para quién se trabaja. */
export const MCP = 'v_mcp';

export const ETIQUETAS: ReadonlySet<string> = new Set([...Object.values(VERBO), DIJO, COMANDO, ALGUNA, MCP]);

/** La etiqueta del paso de una herramienta: su clave, o su nombre si no tiene. */
export const etiquetaDe = (herramienta?: string): string =>
  herramienta ? (Object.hasOwn(VERBO, herramienta) ? VERBO[herramienta] : herramienta) : ALGUNA;

// Las herramientas que traen Claude Code, Codex y Gemini CLI: con "ocultar", solo estos nombres se ven tal cual.
export const CONOCIDAS: ReadonlySet<string> = new Set([
  ...Object.keys(VERBO),
  // Claude Code
  'MultiEdit', 'NotebookEdit', 'NotebookRead', 'LS', 'BashOutput', 'KillShell', 'KillBash', 'TaskOutput', 'TaskStop',
  'TaskCreate', 'TaskUpdate', 'TaskList', 'TaskGet', 'TodoRead', 'ExitPlanMode', 'EnterPlanMode', 'AskUserQuestion',
  'Skill', 'SlashCommand', 'ToolSearch', 'ListMcpResourcesTool', 'ReadMcpResourceTool', 'Monitor', 'SendMessage', 'LSP',
  'EnterWorktree', 'ExitWorktree',
  // Codex
  'exec', 'exec_command', 'write_stdin', 'shell', 'local_shell', 'unified_exec', 'apply_patch', 'update_plan', 'view_image',
  'web_search', 'read_file', 'list_dir', 'grep_files', 'spawn_agent', 'send_input', 'wait', 'wait_agent', 'close_agent',
  // Gemini CLI (las que ya tienen clave en VERBO entran por Object.keys)
  'ask_user', 'activate_skill', 'save_memory', 'enter_plan_mode', 'exit_plan_mode', 'complete_task', 'read_mcp_resource',
  'list_mcp_resources',
]);

/** ¿Es de un servidor MCP? Claude las llama mcp__servidor__herramienta; Codex, servidor__herramienta. */
export const esMcp = (h: string): boolean => /^mcp__|__/.test(h);

/**
 * La etiqueta de un paso, un error o la herramienta activa con "ocultar": una clave de arriba o el nombre de una
 * herramienta conocida quedan; una de MCP pasa a ser "una herramienta MCP" y cualquier otra, "una herramienta".
 */
export function etiquetaSegura(e: string): string {
  if (ETIQUETAS.has(e) || CONOCIDAS.has(e)) return e;
  return esMcp(e) ? MCP : ALGUNA;
}
