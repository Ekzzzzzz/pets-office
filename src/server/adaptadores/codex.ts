// Adaptador de Codex CLI: lee <carpeta>/sessions/AAAA/MM/DD/*.jsonl (hoy y ayer).
// El cupo de Codex es uno solo por cuenta: si se acaba, todos los Codex de esa cuenta duermen.
import * as path from 'node:path';

import { corto, leerJsonl, listar, mtime, obj, str } from '../leer.js';
import type { Agente, Cupo, Estado, Falla, Paso } from '../tipos.js';
import { ALGUNA, COMANDO, DIJO } from '../verbos.js';
import { limpiarTexto, NEUTRA } from './claude.js';
import type { Adaptador, CuentaConfig } from './tipo.js';

const MIN = 60_000;

function carpetasDelDia(raiz: string, ahora: number): string[] {
  const out: string[] = [];
  for (const d of [0, 1]) {
    const f = new Date(ahora - d * 86_400_000);
    const p = (n: number) => String(n).padStart(2, '0');
    out.push(path.join(raiz, String(f.getFullYear()), p(f.getMonth() + 1), p(f.getDate())));
  }
  return out;
}

export function detalleExec(input: string): string {
  const m = input.match(/cmd\s*:\s*"((?:[^"\\]|\\.)*)"/) ?? input.match(/cmd\s*:\s*'((?:[^'\\]|\\.)*)'/);
  if (m) {
    try {
      return corto(JSON.parse(`"${m[1]}"`), 200) ?? input;
    } catch {
      return corto(m[1], 200) ?? input;
    }
  }
  return corto(input, 200) ?? '';
}

function detalleFuncion(nombre: string, args: string): string {
  try {
    const a = obj(JSON.parse(args));
    const cmd = Array.isArray(a.command) ? a.command.join(' ') : (str(a.cmd) ?? str(a.command));
    return corto(cmd ?? str(a.path) ?? str(a.message) ?? nombre, 200) ?? nombre;
  } catch {
    return corto(args, 200) ?? nombre;
  }
}

function textoMensaje(p: Record<string, unknown>): string | undefined {
  if (!Array.isArray(p.content)) return undefined;
  const t = p.content
    .map(obj)
    .map((c) => str(c.text) ?? '')
    .join(' ');
  return t.trim() || undefined;
}

export function cupoDe(rl: Record<string, unknown>): Cupo | undefined {
  const prim = obj(rl.primary);
  const usado = typeof prim.used_percent === 'number' ? prim.used_percent : undefined;
  const lleno = rl.rate_limit_reached_type != null;
  if (usado === undefined && !lleno) return undefined;
  const resets = typeof prim.resets_at === 'number' ? new Date(prim.resets_at * 1000).toISOString() : undefined;
  return { usadoPct: lleno ? 100 : (usado ?? 0), renueva: resets };
}

const LIMITE = /usage limit|rate limit|hit your/i;

/** El código de salida de un comando de Codex (0 si salió bien), o undefined si no lo dice. */
export function codigoSalida(salida: unknown): number | undefined {
  // a veces llega como objeto: { content, success: false }
  if (salida && typeof salida === 'object') return obj(salida).success === false ? 1 : undefined;
  if (typeof salida !== 'string') return undefined;
  try {
    const v = obj(JSON.parse(salida));
    const c = obj(v.metadata).exit_code;
    if (typeof c === 'number') return c;
    if (v.success === false) return 1;
  } catch {
    // no es JSON: es el texto tal cual
  }
  // solo en la cabecera: lo que imprimió el comando (después de "Output:") puede decir cualquier cosa
  const cabecera = salida.split(/\r?\nOutput:/)[0];
  const m = cabecera.match(/^(?:Exit code:|Process exited with code)\s*(-?\d+)/m);
  return m ? Number(m[1]) : undefined;
}

// Una edición: apply_patch, o un comando que lo corre (Codex viejo lo lanzaba por la terminal).
const esParche = (h: string, detalle: string) => h === 'apply_patch' || (/^(shell|exec|exec_command|local_shell)$/.test(h) && /^apply_patch\b/.test(detalle));

interface Leido {
  agente: Agente;
  cupo?: Cupo;
  cupoTs: number;
}

function leerSesion(cuenta: CuentaConfig, archivo: string, ahora: number): Leido | null {
  const lec = leerJsonl(archivo);
  if (!lec) return null;
  let id = path.basename(archivo, '.jsonl');
  let cwd: string | undefined;
  let rama: string | undefined;
  let modelo: string | undefined;
  let padre: string | undefined;
  let apodo: string | undefined;
  let encargo: string | undefined;

  const revisarMeta = (l: Record<string, unknown>) => {
    const p = obj(l.payload);
    if (l.type === 'session_meta') {
      id = str(p.id) ?? str(p.session_id) ?? id;
      cwd = str(p.cwd) ?? cwd;
      rama = str(obj(p.git).branch) ?? rama;
      const spawn = obj(obj(obj(p.source).subagent).thread_spawn);
      if (str(spawn.parent_thread_id)) padre = `${cuenta.id}:${spawn.parent_thread_id}`;
      apodo = str(spawn.agent_nickname) ?? apodo;
    } else if (l.type === 'turn_context') {
      cwd = str(p.cwd) ?? cwd;
      modelo = str(p.model) ?? modelo;
    } else if (!encargo && l.type === 'response_item' && p.type === 'message' && p.role === 'user') {
      const t = textoMensaje(p);
      const limpio = t ? limpiarTexto(t) : '';
      if (limpio && !limpio.startsWith('# AGENTS.md')) encargo = corto(limpio, 400);
    }
  };
  for (const l of lec.primeras) revisarMeta(l);

  const pasos: Paso[] = [];
  let herramienta: string | undefined;
  let detalle: string | undefined;
  let ultimoMensaje: string | undefined;
  let cupo: Cupo | undefined;
  let cupoTs = 0;
  const abiertas = new Map<string, string>(); // llamada → lo que se pidió
  let fin: 'termino' | 'sin_cupo' | null = null;
  let desde: string | undefined;
  let error: Falla | undefined;
  let racha = 0;
  const orden = new Map<string, number>(); // llamada → en qué orden se pidió
  let llamadas = 0;
  let errorEn = -1; // cuántas llamadas había al saberse el error: solo lo borra una pedida después que salga bien

  for (const l of lec.ultimas) {
    revisarMeta(l);
    const p = obj(l.payload);
    const ts = str(l.timestamp) ?? '';
    desde ??= ts || undefined;
    if (l.type === 'response_item') {
      if (p.type === 'custom_tool_call' || p.type === 'function_call') {
        fin = null;
        herramienta = str(p.name);
        detalle =
          p.type === 'custom_tool_call'
            ? detalleExec(str(p.input) ?? '')
            : detalleFuncion(herramienta ?? '', str(p.arguments) ?? '');
        if (str(p.call_id)) (abiertas.set(p.call_id as string, detalle), orden.set(p.call_id as string, ++llamadas));
        if (!NEUTRA.test(herramienta ?? '')) racha = esParche(herramienta ?? '', detalle) ? racha + 1 : 0;
        pasos.push({ ts, etiqueta: herramienta === 'exec' ? COMANDO : herramienta || ALGUNA, texto: detalle });
      } else if (p.type === 'custom_tool_call_output' || p.type === 'function_call_output') {
        const codigo = codigoSalida(p.output);
        const id = str(p.call_id) ?? '';
        const k = orden.get(id) ?? llamadas;
        if (codigo) ((error = { etiqueta: COMANDO, texto: abiertas.get(id), codigo }), (errorEn = llamadas));
        else if (k > errorEn) error = undefined;
        abiertas.delete(id);
      } else if (p.type === 'message' && p.role === 'user') {
        const t = textoMensaje(p);
        if (t && !t.startsWith('# AGENTS.md') && !t.startsWith('<environment_context>') && limpiarTexto(t)) ((desde = ts || desde), (error = undefined), (errorEn = llamadas), (racha = 0));
      } else if (p.type === 'message' && p.role === 'assistant') {
        const t = corto(textoMensaje(p), 400);
        if (t) {
          ultimoMensaje = t;
          pasos.push({ ts, etiqueta: DIJO, texto: corto(t, 120) ?? '' });
        }
      }
    } else if (l.type === 'event_msg') {
      if (p.type === 'task_started') ((fin = null), (desde = ts || desde), (racha = 0));
      else if (p.type === 'task_complete') {
        const err = JSON.stringify(p.error ?? '');
        fin = LIMITE.test(err) ? 'sin_cupo' : 'termino';
        const ult = corto(str(p.last_agent_message), 400);
        if (ult) ultimoMensaje = ult;
      } else if (p.type === 'turn_aborted') fin = 'termino';
      else if (p.type === 'token_count' && p.rate_limits) {
        const c = cupoDe(obj(p.rate_limits));
        if (c) {
          cupo = c;
          cupoTs = Date.parse(ts) || lec.mtimeMs;
        }
      } else if (p.type === 'error' && LIMITE.test(str(p.message) ?? '')) {
        fin = 'sin_cupo';
      }
    }
  }

  let estado: Estado;
  if (fin) estado = fin;
  else if (abiertas.size > 0) estado = 'trabajando';
  else estado = 'pensando';
  if (estado !== 'sin_cupo' && estado !== 'termino' && ahora - lec.mtimeMs > 15 * MIN) estado = 'termino';

  return {
    agente: {
      id: `${cuenta.id}:${id}`,
      cuenta: cuenta.nombre,
      cuentaId: cuenta.id,
      tipo: 'codex',
      padre,
      apodo,
      proyecto: cwd ? path.basename(cwd) : '',
      cwd,
      rama,
      modelo,
      estado,
      ultimaActividad: new Date(lec.mtimeMs).toISOString(),
      herramienta: estado === 'trabajando' ? herramienta : undefined,
      detalle: estado === 'trabajando' ? detalle : undefined,
      encargo,
      ultimoMensaje,
      desde,
      error,
      racha: racha || undefined,
      pasos: pasos.slice(-8),
      cupo,
      fuente: archivo,
    },
    cupo,
    cupoTs,
  };
}

export const codex: Adaptador = {
  tipo: 'codex',
  carpetaPorDefecto: '.codex',
  leer(cuenta, ahora, ventanaMs) {
    const leidos: Leido[] = [];
    for (const dir of carpetasDelDia(path.join(cuenta.carpeta, 'sessions'), ahora)) {
      for (const nombre of listar(dir)) {
        if (!nombre.endsWith('.jsonl')) continue;
        const archivo = path.join(dir, nombre);
        if (ahora - mtime(archivo) > ventanaMs) continue;
        const l = leerSesion(cuenta, archivo, ahora);
        if (l) leidos.push(l);
      }
    }
    // Un solo cupo por cuenta: vale el dato más reciente de cualquier sesión.
    let cupo: Cupo | undefined;
    let ts = 0;
    for (const l of leidos) if (l.cupo && l.cupoTs >= ts) ((cupo = l.cupo), (ts = l.cupoTs));
    const agotado =
      cupo && cupo.usadoPct >= 100 && (!cupo.renueva || Date.parse(cupo.renueva) > ahora);
    return leidos.map(({ agente }) => {
      if (cupo) agente.cupo = cupo;
      if (agotado && agente.estado !== 'termino') {
        agente.estado = 'sin_cupo';
        agente.herramienta = undefined;
        agente.detalle = undefined;
      }
      return agente;
    });
  },
};
