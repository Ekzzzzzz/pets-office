// Lectura de archivos JSONL sin cargarlos enteros: el principio y el final.
// Solo abre en modo lectura. Pets Office nunca escribe en las carpetas de los agentes.
import * as fs from 'node:fs';

const CABEZA = 256 * 1024;
const COLA = 512 * 1024;

// O_NONBLOCK: una FIFO (o un dispositivo) puesta en lugar del archivo no deja la oficina esperando para siempre al
// abrirla. Lo abierto se revisa con fstat (el del descriptor, no el del nombre, que puede cambiar entre medio).
const SIN_ESPERAR = fs.constants.O_RDONLY | (fs.constants.O_NONBLOCK ?? 0);

/** Abre solo un archivo común; si es otra cosa (FIFO, dispositivo, carpeta) o no está, null. */
function abrirComun(archivo: string): { fd: number; st: fs.Stats } | null {
  let fd: number;
  try {
    fd = fs.openSync(archivo, SIN_ESPERAR);
  } catch {
    return null;
  }
  try {
    const st = fs.fstatSync(fd);
    if (st.isFile()) return { fd, st };
  } catch {
    // se cierra abajo
  }
  fs.closeSync(fd);
  return null;
}

function leerTrozo(fd: number, desde: number, largo: number): string {
  const buf = Buffer.alloc(largo);
  const n = fs.readSync(fd, buf, 0, largo, desde);
  return buf.subarray(0, n).toString('utf8');
}

function parsear(lineas: string[]): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  for (const l of lineas) {
    const t = l.trim();
    if (!t) continue;
    try {
      const v = JSON.parse(t);
      if (v && typeof v === 'object' && !Array.isArray(v)) out.push(v as Record<string, unknown>);
    } catch {
      // línea cortada o a medio escribir: se ignora
    }
  }
  return out;
}

export interface Lectura {
  primeras: Record<string, unknown>[]; // las primeras líneas completas
  ultimas: Record<string, unknown>[]; // las últimas líneas completas, en orden
  mtimeMs: number;
  desdeCola: number; // el byte donde empieza la primera línea de `ultimas` (0: se leyó el archivo entero)
  ino: number;
}

export function leerJsonl(archivo: string): Lectura | null {
  // solo archivos comunes: abrir una FIFO (o un dispositivo) dejaría la oficina esperando para siempre
  const a = abrirComun(archivo);
  if (!a) return null;
  const { fd, st } = a;
  try {
    const tam = st.size;
    if (tam <= CABEZA + COLA) {
      const todas = parsear(leerTrozo(fd, 0, tam).split('\n'));
      return { primeras: todas.slice(0, 20), ultimas: todas, mtimeMs: st.mtimeMs, desdeCola: 0, ino: st.ino };
    }
    const cab = leerTrozo(fd, 0, CABEZA).split('\n');
    cab.pop(); // la última puede estar cortada
    // la primera línea de la cola puede estar cortada: se salta hasta el primer salto (en bytes, sin decodificar)
    const crudo = Buffer.alloc(COLA);
    const n = fs.readSync(fd, crudo, 0, COLA, tam - COLA);
    const salto = crudo.subarray(0, n).indexOf(10);
    const desdeCola = tam - COLA + (salto < 0 ? n : salto + 1);
    const cola = salto < 0 ? [] : crudo.subarray(salto + 1, n).toString('utf8').split('\n');
    return { primeras: parsear(cab).slice(0, 20), ultimas: parsear(cola), mtimeMs: st.mtimeMs, desdeCola, ino: st.ino };
  } finally {
    fs.closeSync(fd);
  }
}

/** Lo más que se recorre de un archivo buscando un texto (un $rewindTo de Gemini a un mensaje anterior a la cola). */
export const BUSQUEDA_MAXIMA = 64 * 1024 * 1024;

// Una línea más larga que esto no se junta entera: se mira si trae el texto, pero no se puede confirmar.
const LINEA_MAXIMA = 8 * 1024 * 1024;

/**
 * ¿Hay una línea con alguno de los textos entre los bytes `desde` y `hasta` del archivo (y que `confirmar` acepte,
 * si se da)? Por trozos, línea a línea (un texto partido entre dos trozos también se encuentra) y nunca más allá
 * de `max`. Las líneas solo se separan en los trozos que traen el texto: lo común es un `includes` por trozo.
 */
export function aparece(archivo: string, textos: string[], hasta: number, max = BUSQUEDA_MAXIMA, desde0 = 0, confirmar?: (linea: string) => boolean): boolean {
  const agujas = textos.map((t) => Buffer.from(t)).filter((b) => b.length > 0);
  if (!agujas.length) return false;
  const a = abrirComun(archivo);
  if (!a) return false;
  const fin = Math.min(hasta, a.st.size, max);
  const buf = Buffer.alloc(1024 * 1024);
  const revisar = (lineas: Buffer, enteras: boolean) => {
    if (!agujas.some((b) => lineas.includes(b))) return false;
    if (!confirmar) return true;
    if (!enteras) return false;
    return lineas
      .toString('utf8')
      .split('\n')
      .some((l) => textos.some((t) => l.includes(t)) && confirmar(l));
  };
  let resto = Buffer.alloc(0);
  let restoEntero = true; // false si la línea a medias ya pasó de LINEA_MAXIMA y se le cortó el principio
  try {
    for (let desde = Math.max(0, desde0); desde < fin; ) {
      const n = fs.readSync(a.fd, buf, 0, Math.min(buf.length, fin - desde), desde);
      if (n <= 0) break;
      desde += n;
      const datos = Buffer.concat([resto, buf.subarray(0, n)]);
      const corte = datos.lastIndexOf(10);
      if (corte >= 0) {
        if (revisar(datos.subarray(0, corte), restoEntero)) return true;
        resto = Buffer.from(datos.subarray(corte + 1));
        restoEntero = true;
      } else resto = datos;
      if (resto.length > LINEA_MAXIMA) {
        if (revisar(resto, false)) return true;
        resto = Buffer.from(resto.subarray(resto.length - 1024)); // lo justo para un texto partido
        restoEntero = false;
      }
    }
    return revisar(resto, restoEntero);
  } finally {
    fs.closeSync(a.fd);
  }
}

const JSON_MAXIMO = 1024 * 1024;

export function leerJson(archivo: string, max = JSON_MAXIMO): Record<string, unknown> | null {
  const a = abrirComun(archivo);
  if (!a) return null;
  try {
    if (a.st.size > max) return null;
    const v = JSON.parse(leerTrozo(a.fd, 0, a.st.size));
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  } finally {
    fs.closeSync(a.fd);
  }
}

export function listar(dir: string): string[] {
  try {
    return fs.readdirSync(dir);
  } catch {
    return [];
  }
}

export function mtime(archivo: string): number {
  try {
    return fs.statSync(archivo).mtimeMs;
  } catch {
    return 0;
  }
}

export const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
export const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
export const corto = (s: string | undefined, n = 280): string | undefined => {
  if (!s) return undefined;
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n - 1) + '…' : t;
};

const TEXTO_MAXIMO = 4096;

/** Un archivo de texto corto (como .project_root): sus primeros bytes, o null si no es un archivo común. */
export function leerTexto(archivo: string, max = TEXTO_MAXIMO): string | null {
  const a = abrirComun(archivo);
  if (!a) return null;
  try {
    return leerTrozo(a.fd, 0, Math.min(a.st.size, max));
  } catch {
    return null;
  } finally {
    fs.closeSync(a.fd);
  }
}
