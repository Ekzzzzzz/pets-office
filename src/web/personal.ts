// v4: "Hazla tuya". Cada quien elige la mascota de cada cuenta y le pone accesorios; con el paquete navideño,
// además, la oficina se viste de Navidad (lucecitas y un arbolito). Se guarda en el navegador (localStorage).
// Sin elegir nada, la foto pasa tal cual: la oficina se ve como la aprobada.
// Sin módulos de Node ni del navegador: se prueba directo con node --test.
import type { CuentaVista, EstadoOficina } from '../server/tipos';
import { ACCESORIOS, MASCOTAS } from './sprites.ts';

export const CLAVE_PERSONAL = 'pets-office:personal';

export interface Eleccion {
  mascota?: string;
  accesorios?: string[];
}
export interface Personal {
  cuentas: Record<string, Eleccion>;
  /** La decoración navideña de la oficina (lucecitas y arbolito). */
  navidad?: boolean;
}

export const NADA: Personal = { cuentas: {} };
/** El orden en que se muestran los accesorios en el panel. */
export const LISTA_ACCESORIOS = ['gorroNavidad', 'bufanda', 'sueter', 'gorro', 'audifonos', 'corbatin'];
/** Lo que pone el paquete navideño en cada cuenta. */
const NAVIDENO = ['gorroNavidad', 'bufanda'];

/** La elección se guarda por cuenta: su programa y su nombre ("claude:Claude B"). */
export const claveDe = (c: Pick<CuentaVista, 'tipo' | 'nombre'>) => `${c.tipo}:${c.nombre}`;

// Lo guardado puede venir manipulado ("constructor:x", "__proto__"): solo cuentan los programas que existen de verdad.
const opciones = (clave: string): string[] => {
  const tipo = clave.split(':')[0];
  return Object.hasOwn(MASCOTAS, tipo) ? MASCOTAS[tipo] : [];
};
const lugar = (a: string) => ACCESORIOS[a]?.lugar;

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
      const mascota = typeof el.mascota === 'string' && opciones(k).includes(el.mascota) ? el.mascota : undefined;
      const accesorios = Array.isArray(el.accesorios) ? limpiar(el.accesorios.filter((a): a is string => typeof a === 'string')) : [];
      if (mascota || accesorios.length) cuentas[k] = { ...(mascota ? { mascota } : {}), ...(accesorios.length ? { accesorios } : {}) };
    }
  }
  return { cuentas, ...(o.navidad === true ? { navidad: true } : {}) };
}

/** Solo accesorios que existen, sin repetir y uno por lugar (gana el último). */
function limpiar(lista: string[]): string[] {
  const porLugar = new Map<string, string>();
  for (const a of lista) if (Object.hasOwn(ACCESORIOS, a)) porLugar.set(lugar(a)!, a);
  return LISTA_ACCESORIOS.filter((a) => [...porLugar.values()].includes(a));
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
      const mascota = e.mascota && opciones(claveDe(c)).includes(e.mascota) ? e.mascota : c.mascota;
      return { ...c, mascota, ...(e.accesorios?.length ? { accesorios: e.accesorios } : {}) };
    }),
  };
}

const conCuenta = (p: Personal, clave: string, e: Eleccion): Personal => {
  const cuentas = { ...p.cuentas };
  if (e.mascota || e.accesorios?.length) cuentas[clave] = e;
  else delete cuentas[clave];
  return { ...p, cuentas };
};

/** Elige la mascota de una cuenta (`undefined`: la de siempre). */
export function elegirMascota(p: Personal, clave: string, mascota: string | undefined): Personal {
  const e = { ...p.cuentas[clave] };
  if (mascota && opciones(clave).includes(mascota)) e.mascota = mascota;
  else delete e.mascota;
  return conCuenta(p, clave, e);
}

/** Pone o quita un accesorio; si ya había otro en el mismo lugar (otro gorro), lo reemplaza. */
export function ponerAccesorio(p: Personal, clave: string, accesorio: string, puesto: boolean): Personal {
  if (!Object.hasOwn(ACCESORIOS, accesorio)) return p;
  const antes = p.cuentas[clave]?.accesorios ?? [];
  const sin = antes.filter((a) => a !== accesorio && (!puesto || lugar(a) !== lugar(accesorio)));
  const accesorios = limpiar(puesto ? [...sin, accesorio] : sin);
  const { mascota } = p.cuentas[clave] ?? {};
  return conCuenta(p, clave, { ...(mascota ? { mascota } : {}), ...(accesorios.length ? { accesorios } : {}) });
}

/** El paquete navideño: gorro de Papá Noel y bufanda para todas, y la oficina decorada. */
export function ponerNavidad(p: Personal, claves: string[]): Personal {
  let q: Personal = { ...p, navidad: true };
  for (const k of claves) for (const a of NAVIDENO) q = ponerAccesorio(q, k, a, true);
  return q;
}

/** Quita el paquete navideño (y nada más: la mascota elegida y los otros accesorios quedan). */
export function quitarNavidad(p: Personal, claves: string[]): Personal {
  let q: Personal = { cuentas: p.cuentas };
  for (const k of claves) for (const a of NAVIDENO) q = ponerAccesorio(q, k, a, false);
  return q;
}

/** ¿Está puesto el paquete navideño completo? */
export const conNavidad = (p: Personal, claves: string[]) => !!p.navidad && claves.every((k) => NAVIDENO.every((a) => p.cuentas[k]?.accesorios?.includes(a)));
