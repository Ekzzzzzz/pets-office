// Adaptador de Claude Code: lee <carpeta>/projects/<proyecto>/<sesion>.jsonl
// y los subagentes en <carpeta>/projects/<proyecto>/<sesion>/subagents/agent-*.jsonl.
// No usa hooks ni toca settings.json.
import * as path from 'node:path';

import { corto, leerJson, leerJsonl, listar, mtime, obj, str } from '../leer.js';
import type { Agente, Estado, Falla, Paso } from '../tipos.js';
import { DIJO, etiquetaDe } from '../verbos.js';
import type { Adaptador, CuentaConfig } from './tipo.js';

const MIN = 60_000;

export function limpiarTexto(t: string): string {
  // Quita el ruido que agregan las herramientas (recordatorios, selección del editor…);
  // de lo demás (por ejemplo, un texto pegado) quita solo las etiquetas y deja el contenido.
  return t
    .replace(
      /<(system-reminder|ide_selection|ide_opened_file|command-[a-z-]+|local-command-[a-z-]+|environment_context|user_instructions)[^>]*>[\s\S]*?<\/\1>/g,
      ' ',
    )
    .replace(/<\/?[a-zA-Z_][a-zA-Z0-9_-]*[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function textoDe(content: unknown): string | undefined {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    const partes = content
      .map((c) => obj(c))
      .filter((c) => c.type === 'text')
      .map((c) => str(c.text) ?? '');
    return partes.length ? partes.join(' ') : undefined;
  }
  return undefined;
}

export function detalleHerramienta(nombre: string, input: Record<string, unknown>): string | undefined {
  const d =
    str(input.command) ??
    str(input.file_path) ??
    str(input.notebook_path) ??
    str(input.pattern) ??
    str(input.url) ??
    str(input.description) ??
    str(input.query) ??
    str(input.prompt);
  return corto(d, 200) ?? nombre;
}

interface Linea {
  type?: string;
  [k: string]: unknown;
}

export const EDITA = /^(Edit|Write|MultiEdit|NotebookEdit|apply_patch)$/;
// Herramientas de apunte (la lista de tareas, el plan): no cortan una racha de ediciones.
export const NEUTRA = /^(TodoWrite|update_plan)$/;
// Cuando la persona dice que no a un permiso, la herramienta "falla", pero no es un error del agente.
const RECHAZO = /doesn't want to proceed|was rejected|user rejected|interrupted by user/i;
// Textos que el programa mete como si fueran de la persona, pero no son un pedido nuevo.
const NO_ES_PEDIDO = /^\[Request interrupted|^Caveat: The messages below/i;

function analizar(
  lineas: Linea[],
  primeras: Linea[],
  esSubagente: boolean,
  mtimeMs: number,
  ahora: number,
) {
  const msgs = lineas.filter((l) => l.type === 'user' || l.type === 'assistant');
  const pasos: Paso[] = [];
  let herramienta: string | undefined;
  let detalle: string | undefined;
  let ultimoMensaje: string | undefined;
  let cwd: string | undefined;
  let rama: string | undefined;
  let modelo: string | undefined;
  let entrypoint: string | undefined;
  let desde: string | undefined;
  let error: Falla | undefined;
  let racha = 0;
  const nombres = new Map<string, string>(); // id de la llamada → herramienta
  const orden = new Map<string, number>(); // id de la llamada → en qué orden se pidió
  let llamadas = 0;
  let errorEn = -1; // cuántas llamadas había al saberse el error: solo lo borra una pedida después que salga bien

  for (const l of msgs) {
    cwd = str(l.cwd) ?? cwd;
    rama = str(l.gitBranch) ?? rama;
    entrypoint = str(l.entrypoint) ?? entrypoint;
    const ts = str(l.timestamp) ?? '';
    desde ??= ts || undefined;
    const m = obj(l.message);
    if (l.type === 'user') {
      const content = Array.isArray(m.content) ? m.content.map(obj) : [];
      const resultados = content.filter((c) => c.type === 'tool_result');
      for (const c of resultados) {
        const texto = textoDe(c.content) ?? '';
        const id = str(c.tool_use_id) ?? '';
        const k = orden.get(id) ?? llamadas;
        if (c.is_error === true && !RECHAZO.test(texto)) {
          error = { etiqueta: etiquetaDe(nombres.get(id)), texto: corto(limpiarTexto(texto), 140) };
          errorEn = llamadas; // las que corrían en paralelo con ella no la borran
        } else if (k > errorEn) error = undefined;
      }
      // un pedido nuevo (no la respuesta de una herramienta) empieza un encargo nuevo
      const pedido = limpiarTexto(textoDe(m.content) ?? '');
      if (!resultados.length && !l.isMeta && !l.isCompactSummary && pedido && !NO_ES_PEDIDO.test(pedido)) {
        desde = ts || desde;
        error = undefined;
        errorEn = llamadas;
        racha = 0;
      }
    } else if (l.type === 'assistant') {
      modelo = str(m.model) && m.model !== '<synthetic>' ? str(m.model) : modelo;
      const content = Array.isArray(m.content) ? m.content.map(obj) : [];
      for (const c of content) {
        if (c.type === 'tool_use') {
          herramienta = str(c.name);
          detalle = detalleHerramienta(herramienta ?? '', obj(c.input));
          if (str(c.id)) (nombres.set(c.id as string, herramienta ?? ''), orden.set(c.id as string, ++llamadas));
          if (!NEUTRA.test(herramienta ?? '')) racha = EDITA.test(herramienta ?? '') ? racha + 1 : 0;
          pasos.push({ ts, etiqueta: etiquetaDe(herramienta), texto: detalle ?? '' });
        } else if (c.type === 'text' && !l.isApiErrorMessage) {
          const t = corto(str(c.text), 400);
          if (t) {
            ultimoMensaje = t;
            pasos.push({ ts, etiqueta: DIJO, texto: corto(t, 120) ?? '' });
          }
        }
      }
    }
  }

  // El encargo: el primer mensaje de la persona (o del jefe, si es subagente).
  let encargo: string | undefined;
  for (const l of [...primeras, ...msgs]) {
    if (l.type !== 'user' || l.isMeta) continue;
    const t = textoDe(obj(l.message).content);
    const limpio = t ? limpiarTexto(t) : '';
    if (limpio) {
      encargo = corto(limpio, 400);
      break;
    }
  }

  // El estado sale de la última línea con mensaje.
  const ultima = msgs[msgs.length - 1];
  const quieto = ahora - mtimeMs;
  let estado: Estado = 'pensando';
  let cupoTexto: string | undefined;
  const headless = esSubagente || (entrypoint ? entrypoint.startsWith('sdk') : false);
  if (!ultima) {
    estado = 'pensando';
  } else if (ultima.type === 'assistant' && ultima.isApiErrorMessage && ultima.error === 'rate_limit') {
    estado = 'sin_cupo';
    cupoTexto = corto(textoDe(obj(ultima.message).content), 160);
  } else if (ultima.type === 'assistant') {
    const m = obj(ultima.message);
    const usaHerramienta =
      m.stop_reason === 'tool_use' ||
      (Array.isArray(m.content) && m.content.some((c) => obj(c).type === 'tool_use'));
    if (usaHerramienta) estado = 'trabajando';
    else if (m.stop_reason === 'end_turn' || m.stop_reason === 'stop_sequence') estado = headless ? 'termino' : 'esperando';
    else estado = 'pensando';
  } else {
    estado = 'pensando';
  }
  // Quieto mucho rato: se considera terminado (salvo sin cupo, que se ve aunque esté quieto).
  if (estado !== 'sin_cupo') {
    if (estado === 'esperando' && quieto > 10 * MIN) estado = 'termino';
    else if ((estado === 'pensando' || estado === 'trabajando') && quieto > 15 * MIN) estado = 'termino';
  }

  return {
    pasos: pasos.slice(-8),
    herramienta: estado === 'trabajando' ? herramienta : undefined,
    detalle: estado === 'trabajando' ? detalle : undefined,
    ultimoMensaje,
    encargo,
    cwd,
    rama,
    modelo,
    estado,
    cupoTexto,
    desde,
    error,
    racha,
  };
}

function aAgente(
  cuenta: CuentaConfig,
  id: string,
  archivo: string,
  esSubagente: boolean,
  ahora: number,
  padre?: string,
): Agente | null {
  const lec = leerJsonl(archivo);
  if (!lec) return null;
  const r = analizar(lec.ultimas as Linea[], lec.primeras as Linea[], esSubagente, lec.mtimeMs, ahora);
  return {
    id,
    cuenta: cuenta.nombre,
    cuentaId: cuenta.id,
    tipo: 'claude',
    padre,
    proyecto: r.cwd ? path.basename(r.cwd) : '',
    cwd: r.cwd,
    rama: r.rama,
    modelo: r.modelo,
    estado: r.estado,
    ultimaActividad: new Date(lec.mtimeMs).toISOString(),
    herramienta: r.herramienta,
    detalle: r.detalle,
    encargo: r.encargo,
    ultimoMensaje: r.ultimoMensaje,
    desde: r.desde,
    error: r.error,
    racha: r.racha || undefined,
    pasos: r.pasos,
    cupo: r.estado === 'sin_cupo' ? { usadoPct: 100, texto: r.cupoTexto } : undefined,
    fuente: archivo,
  };
}

export const claude: Adaptador = {
  tipo: 'claude',
  carpetaPorDefecto: '.claude',
  leer(cuenta, ahora, ventanaMs) {
    const agentes: Agente[] = [];
    const raiz = path.join(cuenta.carpeta, 'projects');
    for (const proy of listar(raiz)) {
      const dirProy = path.join(raiz, proy);
      for (const nombre of listar(dirProy)) {
        if (nombre.endsWith('.jsonl')) {
          const archivo = path.join(dirProy, nombre);
          if (ahora - mtime(archivo) > ventanaMs) continue;
          const sid = nombre.slice(0, -'.jsonl'.length);
          const a = aAgente(cuenta, `${cuenta.id}:${sid}`, archivo, false, ahora);
          if (a) agentes.push(a);
        } else {
          // ¿una carpeta de sesión con subagentes?
          const dirSub = path.join(dirProy, nombre, 'subagents');
          for (const sub of listar(dirSub)) {
            if (!sub.endsWith('.jsonl')) continue;
            const archivo = path.join(dirSub, sub);
            if (ahora - mtime(archivo) > ventanaMs) continue;
            const aid = sub.slice(0, -'.jsonl'.length);
            const a = aAgente(cuenta, `${cuenta.id}:${nombre}:${aid}`, archivo, true, ahora, `${cuenta.id}:${nombre}`);
            if (!a) continue;
            const meta = leerJson(path.join(dirSub, `${aid}.meta.json`));
            if (meta) {
              a.descripcion = corto(str(meta.description), 200);
              a.apodo = str(meta.agentType);
              if (meta.finished === true && a.estado !== 'sin_cupo') {
                a.estado = 'termino';
                a.herramienta = undefined;
                a.detalle = undefined;
              }
            }
            agentes.push(a);
          }
        }
      }
    }
    return agentes;
  },
};
