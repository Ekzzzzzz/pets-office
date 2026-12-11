// v4: personalización. Cada quien elige la mascota de cada cuenta y le pone accesorios; con el paquete navideño,
// además, la oficina se viste de Navidad (lucecitas y un arbolito). Se guarda en el navegador (localStorage).
// Sin elegir nada, la foto pasa tal cual: la oficina se ve como la aprobada.
// v5: la marca de siempre (los audífonos del gerente, los lentes…) es un accesorio más: se quita, se cambia o se
// combina. Lo que se guarda es lo puesto encima y las marcas quitadas; así lo guardado en la v4 (sin `quitados`)
// sigue mostrando la marca, como antes. El CEO también se viste, con la clave `ceo:`.
// v5 (especies): todos eligen entre todas las mascotas, también el CEO; la corona y la corbata son del CEO, sea cual
// sea su mascota. El pingüino tiene un solo color: el `tono` que guardó la vuelta de los accesorios se ignora.
// v5 (puesto): cada personaje (las cuentas y el CEO) puede llevar un puesto escrito por la persona ("Revisor"); sin
// escribir nada, el de siempre. La corona y la tiara son solo del CEO: en una cuenta no se ofrecen y, si estaban
// guardadas (v4 o v5), se dejan de mostrar.
// Sin módulos de Node ni del navegador: se prueba directo con node --test.
import type { CuentaVista, EstadoOficina } from '../server/tipos';
import { rolDe } from './plano.ts';
import { ACCESORIOS, MARCAS, marcasDe, MASCOTAS, SOLO_CEO } from './sprites.ts';

export const CLAVE_PERSONAL = 'pets-office:personal';
/** v5: la elección del CEO va con las de las cuentas, con una clave que ninguna cuenta puede tener. */
export const CLAVE_CEO = 'ceo:';
/** v5: la mascota de siempre del CEO. */
export const MASCOTA_CEO = 'pinguino';

export interface Eleccion {
  mascota?: string;
  /** Lo que se puso encima (también una marca de otra cuenta). */
  accesorios?: string[];
  /** v5: las marcas de siempre que se quitaron. */
  quitados?: string[];
  /** v5 (puesto): el puesto que escribió la persona (ya limpio: ver `limpiarPuesto`). */
  puesto?: string;
}
export interface Personal {
  cuentas: Record<string, Eleccion>;
  /** La decoración navideña de la oficina (lucecitas y arbolito). */
  navidad?: boolean;
}

export const NADA: Personal = { cuentas: {} };
/** El orden en que se muestran los accesorios en el panel y en que se dibujan: primero las marcas, como antes. */
export const LISTA_ACCESORIOS = ['audifonosGerente', 'lentes', 'lentesSol', 'destello', 'corona', 'tiara', 'corbata','gorroNavidad', 'bufanda', 'sueter', 'gorro', 'audifonos', 'corbatin'];
/** Lo que pone el paquete navideño en cada cuenta (y en el CEO). */
const NAVIDENO = ['gorroNavidad', 'bufanda'];

/** La elección se guarda por cuenta: su programa y su nombre ("claude:Claude B"). */
export const claveDe = (c: Pick<CuentaVista, 'tipo' | 'nombre'>) => `${c.tipo}:${c.nombre}`;

// Lo guardado puede venir manipulado ("constructor:x", "__proto__"): solo eligen los programas que existen y el CEO.
const PROGRAMAS = ['claude', 'codex', 'gemini'];
const opciones = (clave: string): readonly string[] => (clave === CLAVE_CEO || PROGRAMAS.includes(clave.split(':')[0]) ? MASCOTAS : []);
const lugar = (a: string) => ACCESORIOS[a]?.lugar;
/** v5 (puesto): ¿puede llevarlo? La corona y la tiara, solo el CEO. */
const permitido = (clave: string, a: string) => clave === CLAVE_CEO || !SOLO_CEO.includes(a);
/** v5 (puesto): los accesorios que se ofrecen a una cuenta o al CEO, en el orden de la lista. */
export const accesoriosDe = (clave: string) => LISTA_ACCESORIOS.filter((a) => permitido(clave, a));

/** v5 (puesto): el largo máximo del puesto, en letras (un emoji cuenta como una): cabe en el letrero de la oficina. */
export const PUESTO_MAX = 16;
// Las letras como se ven: un emoji compuesto (👩‍💻) o una letra con tilde son una sola.
const letras = (s: string): string[] => (typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(s)].map((x) => x.segment) : Array.from(s));
// Los separadores de línea y de párrafo, y las marcas invisibles que cambian la dirección del texto (LRM, RLM, ALM,
// LRE…RLO, LRI…PDI): un puesto con esas marcas podría verse al revés o mover lo que viene después.
const INVISIBLES = new Set([0x2028, 0x2029, 0x200e, 0x200f, 0x061c, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069]);
/**
 * v5 (puesto): el texto que escribe la persona, listo para el campo: sin saltos de línea ni caracteres de control
 * (tampoco los que dan vuelta el texto), los espacios seguidos en uno, a lo más dos marcas encima de cada letra
 * (para que nada crezca hacia arriba) y hasta `PUESTO_MAX` letras. No le quita los espacios de las puntas: se
 * está escribiendo. Siempre se muestra como texto, nunca como HTML.
 */
export function recortarPuesto(texto: string): string {
  // un texto enorme (pegado o manipulado) se corta antes: de él solo quedan 16 letras
  const limpio = Array.from(texto.slice(0, 400), (l) => (INVISIBLES.has(l.codePointAt(0)!) || /\p{Cc}/u.test(l) ? ' ' : l))
    .join('')
    .replace(/\s+/gu, ' ')
    .replace(/(\p{M}{2})\p{M}+/gu, '$1')
    .trimStart();
  return letras(limpio).slice(0, PUESTO_MAX).join('');
}
/** v5 (puesto): el puesto como se guarda: recortado y sin espacios en las puntas; vacío, no hay (vuelve el de siempre). */
export function limpiarPuesto(texto: unknown): string | undefined {
  return (typeof texto === 'string' && recortarPuesto(texto).trim()) || undefined;
}

/** Lo guardado, revisado: lo que no se entiende (otra versión, un accesorio que ya no existe) se descarta. */
export function leerPersonal(texto: string | null | undefined): Personal {
  let v: unknown;
  try {
    v = JSON.parse(texto ?? '');
  } catch {
    return NADA;
  }
  if (!v || typeof v !== 'object') return NADA;
  const o = v as Record<string, unknown>;
  const cuentas: Record<string, Eleccion> = {};
  if (o.cuentas && typeof o.cuentas === 'object') {
    for (const [k, e] of Object.entries(o.cuentas as Record<string, unknown>)) {
      if (!e || typeof e !== 'object' || k.length > 200 || k === '__proto__') continue;
      const el = e as Record<string, unknown>;
      const cadenas = (x: unknown) => (Array.isArray(x) ? x.filter((a): a is string => typeof a === 'string') : []);
      const mascota = typeof el.mascota === 'string' && opciones(k).includes(el.mascota) ? el.mascota : undefined;
      // v5 (puesto): una corona guardada en una cuenta (v4 o v5) se descarta: ahora es solo del CEO
      const accesorios = limpiar(cadenas(el.accesorios).filter((a) => permitido(k, a)));
      const r = armar(mascota, accesorios, LISTA_ACCESORIOS.filter((a) => cadenas(el.quitados).includes(a)), opciones(k).length ? limpiarPuesto(el.puesto) : undefined);
      if (r) cuentas[k] = r;
    }
  }
  return { cuentas, ...(o.navidad === true ? { navidad: true } : {}) };
}

/** Una elección sin campos vacíos (o nada, si no queda nada elegido). */
function armar(mascota: string | undefined, accesorios: string[], quitados: string[], puesto?: string): Eleccion | undefined {
  if (!mascota && !accesorios.length && !quitados.length && !puesto) return undefined;
  return { ...(mascota ? { mascota } : {}), ...(accesorios.length ? { accesorios } : {}), ...(quitados.length ? { quitados } : {}), ...(puesto ? { puesto } : {}) };
}

/** Solo accesorios que existen, sin repetir y uno por lugar (gana el último). */
function limpiar(lista: readonly string[]): string[] {
  const porLugar = new Map<string, string>();
  for (const a of lista) if (Object.hasOwn(ACCESORIOS, a)) porLugar.set(lugar(a)!, a);
  return LISTA_ACCESORIOS.filter((a) => [...porLugar.values()].includes(a));
}

/**
 * v5: lo que lleva puesto de verdad: sus marcas (menos las quitadas) y lo elegido encima.
 * Lo elegido gana su lugar: el gorro de Papá Noel tapa la corona del CEO y, al quitarlo, la corona vuelve.
 */
export function puestos(e: Eleccion | undefined, marcas: readonly string[]): string[] {
  return limpiar([...marcas.filter((m) => !e?.quitados?.includes(m)), ...(e?.accesorios ?? [])]);
}

/** ¿Eligió algo? */
export const algo = (p: Personal) => !!p.navidad || Object.keys(p.cuentas).length > 0;

/** La foto con las mascotas y los accesorios elegidos. Sin elección, la misma foto (el mismo objeto). */
export function aplicar(foto: EstadoOficina, p: Personal): EstadoOficina {
  if (!Object.keys(p.cuentas).length) return foto;
  return {
    ...foto,
    cuentas: foto.cuentas.map((c) => {
      const e = p.cuentas[claveDe(c)];
      if (!e) return c;
      const { animal, accesorios } = aspectoCuenta(c, foto.cuentas, p);
      return { ...c, mascota: animal, accesorios, ...(e.puesto ? { puesto: e.puesto } : {}) };
    }),
  };
}

/**
 * v5: cómo se ve una cuenta con lo elegido: su mascota y lo que lleva puesto. De aquí salen la oficina (por `aplicar`)
 * y la vitrina del panel: el mismo dibujo, solo que más grande.
 */
export function aspectoCuenta(c: CuentaVista, cuentas: CuentaVista[], p: Personal): { animal: string; tono: number; accesorios: string[] } {
  const e = p.cuentas[claveDe(c)];
  const animal = e?.mascota && opciones(claveDe(c)).includes(e.mascota) ? e.mascota : mascotaPropia(c);
  return { animal, tono: 0, accesorios: puestos(e, marcasDe(rolDe(c, cuentas))).filter((a) => permitido(claveDe(c), a)) };
}

/**
 * v5: cómo se ve el CEO: su mascota y lo que lleva puesto (sin elegir nada, el pingüino con corona y corbata).
 * La corona y la corbata son del CEO, no del pingüino: un gato CEO también las lleva.
 */
export function aspectoCeo(p: Personal): { animal: string; accesorios: string[]; puesto?: string } {
  const e = p.cuentas[CLAVE_CEO];
  return { animal: e?.mascota && MASCOTAS.includes(e.mascota) ? e.mascota : MASCOTA_CEO, accesorios: puestos(e, MARCAS.ceo), ...(e?.puesto ? { puesto: e.puesto } : {}) };
}

const conCuenta = (p: Personal, clave: string, e: Eleccion): Personal => {
  const cuentas = { ...p.cuentas };
  const r = armar(e.mascota, e.accesorios ?? [], e.quitados ?? [], e.puesto);
  if (r) cuentas[clave] = r;
  else delete cuentas[clave];
  return { ...p, cuentas };
};

/** v5 especies: la mascota de siempre de una cuenta; si la configuración trae una que no existe, la dibuja como gatito. */
export const mascotaPropia = (c: Pick<CuentaVista, 'mascota'>) => (MASCOTAS.includes(c.mascota) ? c.mascota : 'gato');

/** Elige la mascota de una cuenta o del CEO (`undefined`: la de siempre). Una que no existe no cambia nada. */
export function elegirMascota(p: Personal, clave: string, mascota: string | undefined): Personal {
  const e = { ...p.cuentas[clave] };
  if (mascota && opciones(clave).includes(mascota)) e.mascota = mascota;
  else if (mascota) return p;
  else delete e.mascota;
  return conCuenta(p, clave, e);
}

/**
 * Pone o quita un accesorio; si ya había otro en el mismo lugar (otro gorro), lo reemplaza.
 * v5: `marcas` son las de siempre de esa cuenta: quitar una la anota en `quitados`; volver a ponerla la borra de ahí.
 */
export function ponerAccesorio(p: Personal, clave: string, accesorio: string, puesto: boolean, marcas: readonly string[] = []): Personal {
  if (!Object.hasOwn(ACCESORIOS, accesorio) || !permitido(clave, accesorio)) return p;
  const e = p.cuentas[clave] ?? {};
  const antes = e.accesorios ?? [];
  const sin = antes.filter((a) => a !== accesorio && (!puesto || lugar(a) !== lugar(accesorio)));
  const deSiempre = marcas.includes(accesorio);
  // una marca de siempre no se anota encima: basta con que no esté quitada y que nada le tape el lugar
  const accesorios = limpiar(puesto && !deSiempre ? [...sin, accesorio] : sin);
  const otros = (e.quitados ?? []).filter((a) => a !== accesorio);
  const quitados = !puesto && deSiempre ? LISTA_ACCESORIOS.filter((a) => [...otros, accesorio].includes(a)) : otros;
  return conCuenta(p, clave, { ...e, accesorios, quitados });
}

/** v5 (puesto): escribe el puesto de una cuenta o del CEO. Vacío (o solo espacios), vuelve el de siempre. */
export function ponerPuesto(p: Personal, clave: string, texto: string): Personal {
  if (!opciones(clave).length) return p;
  return conCuenta(p, clave, { ...p.cuentas[clave], puesto: limpiarPuesto(texto) });
}

/** El paquete navideño: gorro de Papá Noel y bufanda para todas (también el CEO), y la oficina decorada. */
export function ponerNavidad(p: Personal, claves: string[]): Personal {
  let q: Personal = { ...p, navidad: true };
  for (const k of [...claves, CLAVE_CEO]) for (const a of NAVIDENO) q = ponerAccesorio(q, k, a, true);
  return q;
}

/** Quita el paquete navideño (y nada más: la mascota elegida y los otros accesorios quedan). */
export function quitarNavidad(p: Personal, claves: string[]): Personal {
  let q: Personal = { cuentas: p.cuentas };
  for (const k of [...claves, CLAVE_CEO]) for (const a of NAVIDENO) q = ponerAccesorio(q, k, a, false);
  return q;
}

/** ¿Está puesto el paquete navideño completo? */
export const conNavidad = (p: Personal, claves: string[]) => !!p.navidad && [...claves, CLAVE_CEO].every((k) => NAVIDENO.every((a) => p.cuentas[k]?.accesorios?.includes(a)));
