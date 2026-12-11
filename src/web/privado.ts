// "Hide paths and commands" (la casilla de arriba): una captura de cualquier parte de la oficina no revela nombres
// propios: ni clientes, ni proyectos, ni ramas, ni rutas, ni comandos, ni servidores.
// La página arma con esto otra foto, sin esos nombres, y la usan el dibujo, la tele y la ficha: así no hay un
// lugar que se olvide. Es solo para la pantalla: los datos llegan igual a la página.
import type { Agente, EstadoOficina, Falla, Paso } from '../server/tipos';
import { etiquetaSegura } from '../server/verbos.ts';
import { DICCIONARIOS, t } from './i18n.ts';
import { ACCESORIOS } from './sprites.ts';

export const OCULTO = '•••';

// Las ramas que tiene cualquier repo no dicen nada (y `main` sigue gris en el dibujo).
const RAMAS_COMUNES = new Set(['main', 'master', 'develop', 'dev', 'trunk']);
const CUENTA_COMUN = /^(Claude|Codex|Gemini)( [A-Z])?$/;

// Un modelo se ve solo si cada pedazo de su nombre es de una familia conocida, una versión corta, una fecha o una
// palabra de modelo ("claude-opus-4-5-20251101", "gpt-6.2-sol", "gemini-2.5-pro"); "claude-cliente" no pasa, y
// tampoco una IP o un puerto disfrazados de versión ("gpt-4@10.20.30.40", "gpt-4@8080").
const FAMILIA = /^(claude|gpt|o\d{1,2}|codex|gemini|gemma|deepseek|qwen\d{0,2}|llama\d{0,2}|mistral|mixtral|codestral|kimi|glm|grok|phi\d{0,2})$/;
const PALABRA =
  /^(\d{1,2}[a-z]|[a-z]\d{1,2}[a-z]?|opus|sonnet|haiku|fable|instant|sol|astra|mini|nano|pro|flash|lite|turbo|preview|codex|max|latest|chat|coder|instruct|thinking|exp|experimental|reasoner|large|medium|small|high|low|xhigh|oss|us|eu|apac|global|anthropic|openai|google|vertex|bedrock)$/;
const VERSION = /^\d{1,2}$/;
const FECHA = /^20\d{6}$/;
export function modeloSeguro(m: string): string | undefined {
  // con forma de nombre de modelo: minúsculas, sin barras ni espacios (una ruta como "/gpt/astra/1842" no pasa)
  if (!/^[a-z][a-z0-9.:@_[\]-]{0,79}$/.test(m)) return undefined;
  const piezas = m.split(/[-.:@_[\]]+/).filter(Boolean);
  const cuantas = (re: RegExp) => piezas.filter((p) => re.test(p)).length;
  const ok =
    piezas.some((p) => FAMILIA.test(p)) &&
    piezas.every((p) => FAMILIA.test(p) || PALABRA.test(p) || VERSION.test(p) || FECHA.test(p)) &&
    cuantas(VERSION) <= 3 &&
    cuantas(FECHA) <= 1;
  return ok ? m : undefined;
}

/** Alias estables: el mismo nombre tiene el mismo número mientras la página esté abierta. */
export class Alias {
  private vistos = new Map<string, Map<string, number>>();
  numero(tipo: string, nombre: string): number {
    let m = this.vistos.get(tipo);
    if (!m) this.vistos.set(tipo, (m = new Map()));
    if (!m.has(nombre)) m.set(nombre, m.size + 1);
    return m.get(nombre)!;
  }
  /** Numera de una vez, en orden alfabético, los nombres nuevos de una foto: así el orden no depende de qué llegó antes. */
  numerar(tipo: string, nombres: (string | undefined)[]): void {
    for (const n of [...new Set(nombres.filter((x): x is string => !!x))].sort()) this.numero(tipo, n);
  }
}

const herramienta = (h?: string) => (h ? etiquetaSegura(h) : h);
const paso = (p: Paso): Paso => ({ ts: p.ts, etiqueta: etiquetaSegura(p.etiqueta), texto: p.texto ? OCULTO : '' });
const falla = (f: Falla): Falla => ({ etiqueta: etiquetaSegura(f.etiqueta), ...(f.codigo !== undefined ? { codigo: f.codigo } : {}) });
const velo = (s?: string) => (s ? OCULTO : s);
// lo que busca noticias.ts, pero solo con una hora de verdad ("resets 3pm", "resets at 11:30 am")
const VUELVE = /resets?\s+(?:at\s+)?(?:1[0-2]|0?[1-9])(?::[0-5]\d)?\s*[ap]m\b/i;

/** La foto con alias en vez de nombres propios y sin ningún texto libre del agente. */
export function anonimizar(foto: EstadoOficina, alias: Alias): EstadoOficina {
  alias.numerar('proyecto', foto.agentes.map((a) => a.proyecto));
  alias.numerar('rama', foto.agentes.map((a) => (a.rama && !RAMAS_COMUNES.has(a.rama) ? a.rama : undefined)));
  alias.numerar('agente', foto.agentes.map((a) => a.apodo));
  alias.numerar('cuenta', foto.cuentas.map((c) => (CUENTA_COMUN.test(c.nombre) ? undefined : c.nombre)));
  const cuenta = (n: string) => (CUENTA_COMUN.test(n) ? n : t('alCuenta', { n: alias.numero('cuenta', n) }));
  const agente = (a: Agente): Agente => ({
    id: a.id,
    cuenta: cuenta(a.cuenta),
    cuentaId: a.cuentaId,
    tipo: a.tipo,
    ...(a.padre ? { padre: a.padre } : {}),
    ...(a.apodo ? { apodo: t('alAgente', { n: alias.numero('agente', a.apodo) }) } : {}),
    proyecto: a.proyecto ? t('alProyecto', { n: alias.numero('proyecto', a.proyecto) }) : '',
    ...(a.rama ? { rama: RAMAS_COMUNES.has(a.rama) ? a.rama : `#${alias.numero('rama', a.rama)}` } : {}),
    ...(a.modelo ? { modelo: modeloSeguro(a.modelo) ?? OCULTO } : {}),
    estado: a.estado,
    ultimaActividad: a.ultimaActividad,
    ...(a.herramienta ? { herramienta: herramienta(a.herramienta) } : {}),
    ...(a.detalle ? { detalle: OCULTO } : {}),
    ...(a.encargo ? { encargo: velo(a.encargo) } : {}),
    ...(a.descripcion ? { descripcion: velo(a.descripcion) } : {}),
    ...(a.ultimoMensaje ? { ultimoMensaje: velo(a.ultimoMensaje) } : {}),
    ...(a.desde ? { desde: a.desde } : {}),
    ...(a.error ? { error: falla(a.error) } : {}),
    ...(a.racha !== undefined ? { racha: a.racha } : {}),
    pasos: a.pasos.map(paso),
    // del cupo quedan el % y la hora en que vuelve ("resets 3pm", que la tele lee del texto); el resto se tapa
    ...(a.cupo ? { cupo: { usadoPct: a.cupo.usadoPct, ...(a.cupo.renueva ? { renueva: a.cupo.renueva } : {}), ...(a.cupo.texto ? { texto: VUELVE.exec(a.cupo.texto)?.[0] ?? OCULTO } : {}) } } : {}),
    fuente: OCULTO,
  });
  return {
    generado: foto.generado,
    ...(foto.idioma ? { idioma: foto.idioma } : {}),
    cuentas: foto.cuentas.map((c) => ({
      id: c.id,
      nombre: cuenta(c.nombre),
      tipo: c.tipo,
      mascota: `m_${c.mascota}` in DICCIONARIOS.en ? c.mascota : 'otra',
      carpeta: OCULTO,
      // lo que eligió la persona en la página (gorro, bufanda…): una lista fija, sin nombres propios
      ...(c.accesorios ? { accesorios: c.accesorios.filter((a) => Object.hasOwn(ACCESORIOS, a)) } : {}),
      // v5 (puesto): el puesto escrito es texto libre (puede llevar un nombre): no pasa
    })),
    agentes: foto.agentes.map(agente),
  };
}
