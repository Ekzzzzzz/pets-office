// Lectura de archivos JSONL sin cargarlos enteros: el principio y el final.
// Solo abre en modo lectura ('r'). Pets Office nunca escribe en las carpetas de los agentes.
import * as fs from 'node:fs';

const CABEZA = 256 * 1024;
const COLA = 512 * 1024;

function leerTrozo(archivo: string, desde: number, largo: number): string {
  const fd = fs.openSync(archivo, 'r');
  try {
    const buf = Buffer.alloc(largo);
    const n = fs.readSync(fd, buf, 0, largo, desde);
    return buf.subarray(0, n).toString('utf8');
  } finally {
    fs.closeSync(fd);
  }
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
}

export function leerJsonl(archivo: string): Lectura | null {
  let st: fs.Stats;
  try {
    st = fs.statSync(archivo);
  } catch {
    return null;
  }
  // solo archivos comunes: abrir una FIFO (o un dispositivo) dejaría la oficina esperando para siempre
  if (!st.isFile()) return null;
  const tam = st.size;
  if (tam <= CABEZA + COLA) {
    const todas = parsear(leerTrozo(archivo, 0, tam).split('\n'));
    return { primeras: todas.slice(0, 20), ultimas: todas, mtimeMs: st.mtimeMs };
  }
  const cab = leerTrozo(archivo, 0, CABEZA).split('\n');
  cab.pop(); // la última puede estar cortada
  const cola = leerTrozo(archivo, tam - COLA, COLA).split('\n');
  cola.shift(); // la primera puede estar cortada
  return { primeras: parsear(cab).slice(0, 20), ultimas: parsear(cola), mtimeMs: st.mtimeMs };
}

const JSON_MAXIMO = 1024 * 1024;

export function leerJson(archivo: string, max = JSON_MAXIMO): Record<string, unknown> | null {
  try {
    const st = fs.statSync(archivo);
    if (!st.isFile() || st.size > max) return null;
    const v = JSON.parse(leerTrozo(archivo, 0, st.size));
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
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
  try {
    const st = fs.statSync(archivo);
    if (!st.isFile()) return null;
    return leerTrozo(archivo, 0, Math.min(st.size, max));
  } catch {
    return null;
  }
}
