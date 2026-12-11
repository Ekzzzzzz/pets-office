// Adaptador de Gemini CLI: lee <carpeta>/tmp/<proyecto>/chats/session-*.jsonl
// y los subagentes en <carpeta>/tmp/<proyecto>/chats/<sesión del padre>/<subagente>.jsonl.
// <proyecto> es un "slug" del nombre de la carpeta de trabajo; <proyecto>/.project_root guarda su ruta
// (las versiones viejas usaban el sha256 de la ruta y no tenían ese archivo). También lee los
// session-*.json viejos (un solo JSON con todos los mensajes). No toca settings.json ni usa hooks.
import * as path from 'node:path';

import { aparece, corto, leerJson, leerJsonl, leerTexto, listar, mtime, obj, str } from '../leer.js';
import type { Agente, Estado, Falla, Paso } from '../tipos.js';
import { DIJO, etiquetaDe } from '../verbos.js';
import { limpiarTexto } from './claude.js';
import type { Adaptador, CuentaConfig } from './tipo.js';

const MIN = 60_000;
// Los session-*.json viejos traen todo el historial en un solo JSON: se leen hasta este tamaño.
const JSON_VIEJO_MAXIMO = 8 * 1024 * 1024;
// Un parche o una lista de contenido con más elementos que esto no es de una sesión de verdad: no se recorre entera.
const MAX_ACTUALIZACIONES = 5000;
const MAX_PROFUNDIDAD = 8;

type Linea = Record<string, unknown>;

// Ediciones de archivos (cuentan para la racha). Las listas de tareas no cortan la racha.
const EDITA = /^(replace|write_file)$/;
const NEUTRA = /^(write_todos|update_plan|TodoWrite)$/;
const PENDIENTE = /^(validating|scheduled|executing)$/;
// Gemini no escribe el % de cupo: solo deja un mensaje de error (o aviso) con estas palabras.
const CUPO = /quota|exhausted your capacity|RESOURCE_EXHAUSTED|rate.?limit|\b429\b/i;
const TIPOS = new Set(['user', 'gemini', 'info', 'error', 'warning']);

/** El texto de un `content`: un string, o un arreglo de partes ({ text }). */
function textoDe(c: unknown, prof = 0): string {
  if (typeof c === 'string') return c;
  // anidado de más no es un mensaje de verdad (y la recursión no debe desbordar la pila)
  if (Array.isArray(c)) return prof >= MAX_PROFUNDIDAD ? '' : c.map((x) => textoDe(x, prof + 1)).filter(Boolean).join(' ');
  return str(obj(c).text) ?? '';
}

/** El texto de lo que devolvió una herramienta: partes de texto o functionResponse.response.{error,output}. */
function textoResultado(r: unknown, prof = 0): string {
  if (typeof r === 'string') return r;
  if (Array.isArray(r)) return prof >= MAX_PROFUNDIDAD ? '' : r.map((x) => textoResultado(x, prof + 1)).filter(Boolean).join(' ');
  const o = obj(r);
  if (str(o.text)) return o.text as string;
  const resp = obj(o.functionResponse).response;
  if (typeof resp === 'string') return resp;
  const rr = obj(resp);
  return str(rr.error) ?? str(rr.output) ?? '';
}

export function detalleHerramienta(nombre: string, tc: Linea): string {
  const a = obj(tc.args);
  const lista = (v: unknown) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').join(' ') || undefined : undefined);
  const d =
    str(a.command) ??
    str(a.file_path) ??
    str(a.absolute_path) ??
    lista(a.paths) ??
    str(a.pattern) ??
    str(a.dir_path) ??
    str(a.path) ??
    str(a.url) ??
    str(a.query) ??
    str(a.agent_name) ??
    str(a.name) ??
    str(a.prompt) ??
    str(a.description) ??
    str(tc.description) ??
    str(tc.displayName);
  return corto(d, 200) ?? nombre;
}

/** Aplica los `$patch`: el contenido, el resultado de una herramienta y quitar mensajes. */
function aplicarParche(mapa: Map<string, Linea>, p: Linea, indices: WeakMap<Linea, Map<unknown, Linea>>): void {
  // Las llamadas de cada mensaje se indexan una sola vez: un parche con miles de resultados no recorre la lista por cada uno.
  const indiceDe = (m: Linea) => {
    let ix = indices.get(m);
    if (!ix) {
      ix = new Map();
      for (const x of m.toolCalls as unknown[]) {
        const tc = obj(x);
        if (tc.id !== undefined && !ix.has(tc.id)) ix.set(tc.id, tc);
      }
      indices.set(m, ix);
    }
    return ix;
  };
  const uno = (u: Linea) => {
    const m = mapa.get(str(u.id) ?? '');
    if (!m) return;
    if (u.content !== undefined) m.content = u.content;
    if (Array.isArray(u.toolCalls) && Array.isArray(m.toolCalls)) {
      const ix = indiceDe(m);
      for (const t of u.toolCalls.slice(0, MAX_ACTUALIZACIONES).map(obj)) {
        const tc = ix.get(t.id);
        if (tc && 'result' in t) tc.result = t.result;
      }
    }
  };
  if (str(p.id)) uno(p);
  if (Array.isArray(p.updates)) for (const u of p.updates.slice(0, MAX_ACTUALIZACIONES).map(obj)) uno(u);
  if (Array.isArray(p.removeIds)) for (const id of p.removeIds) if (typeof id === 'string') mapa.delete(id);
  // `orderIds`: el orden en que Gemini dejó los mensajes (los que no nombra siguen detrás, como estaban).
  if (Array.isArray(p.orderIds)) {
    const orden = new Map<string, Linea>();
    for (const id of p.orderIds.slice(0, MAX_ACTUALIZACIONES)) if (typeof id === 'string' && mapa.has(id)) orden.set(id, mapa.get(id)!);
    if (orden.size) {
      for (const [id, m] of mapa) if (!orden.has(id)) orden.set(id, m);
      mapa.clear();
      for (const [id, m] of orden) mapa.set(id, m);
    }
  }
}

/**
 * Arma la conversación a partir de las líneas del archivo. El mismo `id` se repite (se reescribe el mensaje
 * cuando llegan tokens o resultados): gana la última línea y conserva el lugar de la primera.
 * Un `$rewindTo` a un mensaje que no está a la vista: si `antesDeLaCola` dice que ese mensaje está antes del tramo
 * leído (o se leyó el archivo entero), todo lo leído hasta ahí vino después y se descarta; si no, se ignora.
 */
function reconstruir(lineas: Linea[], meta: Linea, antesDeLaCola: (id: string) => boolean): Linea[] {
  const mapa = new Map<string, Linea>();
  const indices = new WeakMap<Linea, Map<unknown, Linea>>();
  for (const l of lineas) {
    if ('$set' in l) {
      const { messages: _viejos, ...resto } = obj(l.$set); // `messages` dentro de $set es un formato viejo: se ignora
      Object.assign(meta, resto);
    } else if ('$rewindTo' in l) {
      const id = str(l.$rewindTo) ?? '';
      if (mapa.has(id)) {
        let borrando = false;
        for (const k of [...mapa.keys()]) {
          if (k === id) borrando = true;
          if (borrando) mapa.delete(k);
        }
      } else if (antesDeLaCola(id)) mapa.clear();
    } else if ('$patch' in l) {
      aplicarParche(mapa, obj(l.$patch), indices);
    } else if (typeof l.id === 'string' && typeof l.type === 'string' && TIPOS.has(l.type)) {
      mapa.set(l.id, l);
    } else if (typeof l.sessionId === 'string' && l.type === undefined) {
      Object.assign(meta, l);
    }
  }
  return [...mapa.values()];
}

function analizar(msgs: Linea[], primeras: Linea[], esSubagente: boolean, mtimeMs: number, ahora: number) {
  const pasos: Paso[] = [];
  let herramienta: string | undefined;
  let detalle: string | undefined;
  let ultimoMensaje: string | undefined;
  let modelo: string | undefined;
  let desde: string | undefined;
  let error: Falla | undefined;
  let racha = 0;
  let llamadas = 0;
  let errorEn = -1; // cuántas llamadas había al saberse el error: solo lo borra una pedida después que salga bien

  for (const m of msgs) {
    const ts = str(m.timestamp) ?? '';
    desde ??= ts || undefined;
    if (m.type === 'user') {
      // un pedido nuevo empieza un encargo nuevo
      if (limpiarTexto(textoDe(m.displayContent) || textoDe(m.content))) {
        desde = ts || desde;
        error = undefined;
        errorEn = llamadas;
        racha = 0;
      }
    } else if (m.type === 'gemini') {
      modelo = str(m.model) ?? modelo;
      const t = corto(textoDe(m.content), 400);
      if (t) {
        ultimoMensaje = t;
        pasos.push({ ts, etiqueta: DIJO, texto: corto(t, 120) ?? '' });
      }
      const tcs = Array.isArray(m.toolCalls) ? m.toolCalls.map(obj) : [];
      const base = llamadas;
      llamadas += tcs.length;
      tcs.forEach((tc, i) => {
        const nombre = str(tc.name) ?? '';
        herramienta = nombre;
        detalle = detalleHerramienta(nombre, tc);
        if (!NEUTRA.test(nombre)) racha = EDITA.test(nombre) ? racha + 1 : 0;
        pasos.push({ ts: str(tc.timestamp) ?? ts, etiqueta: etiquetaDe(nombre), texto: detalle });
        if (tc.status === 'error') {
          const texto = textoResultado(tc.result) || str(tc.resultDisplay) || '';
          error = { etiqueta: etiquetaDe(nombre), texto: corto(limpiarTexto(texto), 140) };
          errorEn = llamadas; // las que corrían en paralelo con ella no la borran
        } else if (tc.status === 'success' && base + i + 1 > errorEn) error = undefined;
      });
    }
  }

  // El encargo: el primer pedido de la persona (o del jefe, si es subagente).
  let encargo: string | undefined;
  for (const l of [...primeras, ...msgs]) {
    if (l.type !== 'user') continue;
    const limpio = limpiarTexto(textoDe(l.displayContent) || textoDe(l.content));
    if (limpio) {
      encargo = corto(limpio, 400);
      break;
    }
  }

  // El estado sale del último mensaje que cuenta (los avisos sueltos no lo cambian).
  let ultima: Linea | undefined;
  let sinCupo = false;
  for (let i = msgs.length - 1; i >= 0; i--) {
    const t = msgs[i].type;
    if (t === 'user' || t === 'gemini') {
      ultima = msgs[i];
      break;
    }
    if (CUPO.test(textoDe(msgs[i].content))) {
      ultima = msgs[i];
      sinCupo = true;
      break;
    }
    if (t === 'error') {
      ultima = msgs[i];
      break;
    }
  }

  const quieto = ahora - mtimeMs;
  let estado: Estado = 'pensando';
  let cupoTexto: string | undefined;
  let activa: Linea | undefined; // la herramienta que corre ahora
  if (!ultima) {
    estado = 'pensando';
  } else if (sinCupo) {
    estado = 'sin_cupo';
    cupoTexto = corto(textoDe(ultima.content), 160);
  } else if (ultima.type === 'error') {
    // el turno terminó con un error que no es de cupo: espera a la persona
    estado = 'esperando';
    ultimoMensaje = corto(textoDe(ultima.content), 400) ?? ultimoMensaje;
  } else if (ultima.type === 'gemini') {
    const tcs = Array.isArray(ultima.toolCalls) ? ultima.toolCalls.map(obj) : [];
    const pide = tcs.some((t) => t.status === 'awaiting_approval');
    activa = [...tcs].reverse().find((t) => PENDIENTE.test(str(t.status) ?? ''));
    if (pide) estado = 'esperando'; // pide permiso: la persona tiene que decidir
    else if (activa) estado = 'trabajando';
    else if (tcs.length) estado = tcs.every((t) => t.status === 'cancelled') ? 'esperando' : 'pensando';
    else estado = textoDe(ultima.content).trim() ? 'esperando' : 'pensando';
    if (estado === 'esperando' && esSubagente) estado = 'termino';
  } else {
    estado = 'pensando';
  }
  // Quieto mucho rato: se considera terminado (salvo sin cupo, que se ve aunque esté quieto).
  if (estado !== 'sin_cupo') {
    if (estado === 'esperando' && quieto > 10 * MIN) estado = 'termino';
    else if ((estado === 'pensando' || estado === 'trabajando') && quieto > 15 * MIN) estado = 'termino';
  }
  if (activa && estado === 'trabajando') {
    herramienta = str(activa.name);
    detalle = detalleHerramienta(herramienta ?? '', activa);
  }

  return {
    pasos: pasos.slice(-8),
    herramienta: estado === 'trabajando' ? herramienta : undefined,
    detalle: estado === 'trabajando' ? detalle : undefined,
    ultimoMensaje,
    encargo,
    modelo,
    estado,
    cupoTexto,
    desde,
    error,
    racha,
  };
}

// Lo ya buscado, para no recorrer de nuevo hasta 64 MB en cada foto (cada 2 s): el archivo solo crece, así que lo
// encontrado sigue ahí y, si no estaba, solo hace falta mirar lo que se agregó. Si el archivo se achicó, se empieza de cero.
const BUSCADOS = new Map<string, { hasta: number; si: boolean }>();
const MAX_BUSCADOS = 200;

function estaAntes(archivo: string, ino: number, texto: string, hasta: number): boolean {
  // con el inodo: otro archivo con el mismo nombre (y quizá el mismo tamaño) no hereda lo buscado
  const clave = `${archivo}\0${ino}\0${texto}`;
  const antes = BUSCADOS.get(clave);
  if (antes && antes.hasta <= hasta && (antes.si || antes.hasta === hasta)) return antes.si;
  // `hasta` siempre es el principio de una línea: se sigue justo desde ahí
  const desde = antes && antes.hasta <= hasta ? antes.hasta : 0;
  // la línea tiene que ser un mensaje con ese id (no una herramienta o una respuesta con el mismo id adentro)
  const id = JSON.parse(texto.slice('"id":'.length)) as string;
  const esMensaje = (linea: string) => {
    try {
      const l = JSON.parse(linea);
      return l?.id === id && typeof l.type === 'string' && TIPOS.has(l.type);
    } catch {
      return false;
    }
  };
  const si = aparece(archivo, [texto], hasta, undefined, desde, esMensaje);
  if (BUSCADOS.size >= MAX_BUSCADOS) BUSCADOS.delete(BUSCADOS.keys().next().value!);
  BUSCADOS.set(clave, { hasta, si });
  return si;
}

function aAgente(
  cuenta: CuentaConfig,
  archivo: string,
  cwd: string | undefined,
  ahora: number,
  padreSid?: string,
): Agente | null {
  let lineas: Linea[];
  let primeras: Linea[];
  let mtimeMs: number;
  let antesDeLaCola = (_id: string) => true; // archivo entero: lo que no está a la vista no está en ninguna parte
  const meta: Linea = {};
  if (archivo.endsWith('.json')) {
    // formato viejo: { sessionId, startTime, …, messages: [...] }
    const j = leerJson(archivo, JSON_VIEJO_MAXIMO);
    if (!j) return null;
    const { messages, ...resto } = j;
    Object.assign(meta, resto);
    lineas = Array.isArray(messages) ? messages.map(obj) : [];
    primeras = lineas.slice(0, 20);
    mtimeMs = mtime(archivo);
  } else {
    const lec = leerJsonl(archivo);
    if (!lec) return null;
    lineas = lec.ultimas;
    primeras = lec.primeras;
    mtimeMs = lec.mtimeMs;
    if (lec.desdeCola > 0) {
      // Solo la cola: el mensaje está antes si su línea aparece en lo que no se leyó (buscando el texto, acotado).
      // Gemini escribe cada línea con JSON.stringify: el id sale como "id":"…".
      antesDeLaCola = (id) => estaAntes(archivo, lec.ino, `"id":${JSON.stringify(id)}`, lec.desdeCola);
    }
    for (const l of primeras) if (typeof l.sessionId === 'string' && l.type === undefined) Object.assign(meta, l);
  }
  const msgs = reconstruir(lineas, meta, antesDeLaCola);
  const esSub = padreSid !== undefined || meta.kind === 'subagent';
  const r = analizar(msgs, primeras, esSub, mtimeMs, ahora);
  const sid = str(meta.sessionId) ?? path.basename(archivo).replace(/\.jsonl?$/, '');
  const encargoCorto = r.encargo;
  return {
    id: padreSid ? `${cuenta.id}:${padreSid}:${sid}` : `${cuenta.id}:${sid}`,
    cuenta: cuenta.nombre,
    cuentaId: cuenta.id,
    tipo: 'gemini',
    padre: padreSid ? `${cuenta.id}:${padreSid}` : undefined,
    proyecto: cwd ? path.basename(cwd) : '',
    cwd,
    modelo: r.modelo,
    estado: r.estado,
    ultimaActividad: new Date(mtimeMs).toISOString(),
    herramienta: r.herramienta,
    detalle: r.detalle,
    encargo: encargoCorto,
    descripcion: esSub ? corto(encargoCorto, 200) : undefined,
    ultimoMensaje: r.ultimoMensaje,
    desde: r.desde,
    error: r.error,
    racha: r.racha || undefined,
    pasos: r.pasos,
    cupo: r.estado === 'sin_cupo' ? { usadoPct: 100, texto: r.cupoTexto } : undefined,
    fuente: archivo,
  };
}

/** La ruta del proyecto que guarda <proyecto>/.project_root (una línea de texto). */
function raizDelProyecto(dirProy: string): string | undefined {
  const t = leerTexto(path.join(dirProy, '.project_root'));
  const ruta = t?.split(/\r?\n/)[0].trim();
  return ruta || undefined;
}

export const gemini: Adaptador = {
  tipo: 'gemini',
  carpetaPorDefecto: '.gemini',
  leer(cuenta, ahora, ventanaMs) {
    // por id: si una sesión vieja (.json) y la nueva (.jsonl) son la misma, vale la más reciente
    const agentes = new Map<string, Agente>();
    // Un archivo que desaparece a la mitad o que trae algo imposible de leer se salta: no tumba la cuenta entera.
    const sumar = (hacer: () => Agente | null) => {
      let a: Agente | null = null;
      try {
        a = hacer();
      } catch {
        return;
      }
      if (!a) return;
      const antes = agentes.get(a.id);
      if (!antes || Date.parse(a.ultimaActividad) >= Date.parse(antes.ultimaActividad)) agentes.set(a.id, a);
    };
    const raiz = path.join(cuenta.carpeta, 'tmp');
    for (const proy of listar(raiz)) {
      const dirProy = path.join(raiz, proy);
      const chats = path.join(dirProy, 'chats');
      const nombres = listar(chats);
      if (!nombres.length) continue;
      const cwd = raizDelProyecto(dirProy);
      for (const nombre of nombres) {
        const archivo = path.join(chats, nombre);
        if (nombre.endsWith('.jsonl') || nombre.endsWith('.json')) {
          if (ahora - mtime(archivo) > ventanaMs) continue;
          sumar(() => aAgente(cuenta, archivo, cwd, ahora));
        } else {
          // ¿la carpeta de una sesión con sus subagentes?
          for (const sub of listar(path.join(chats, nombre))) {
            if (!sub.endsWith('.jsonl')) continue;
            const arch = path.join(chats, nombre, sub);
            if (ahora - mtime(arch) > ventanaMs) continue;
            sumar(() => aAgente(cuenta, arch, cwd, ahora, nombre));
          }
        }
      }
    }
    return [...agentes.values()];
  },
};
