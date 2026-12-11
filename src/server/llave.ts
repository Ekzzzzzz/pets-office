// La llave fija para --host y --allowed-host (v5): se crea una vez en ~/.config/pets-office/llave (permisos 0600),
// así un marcador del celular sigue sirviendo después de reiniciar. --rotate la cambia (el enlace viejo deja de servir).
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const FORMA = /^[A-Za-z0-9_-]{32,128}$/;

export function archivoLlave(env: NodeJS.ProcessEnv = process.env, home = os.homedir()): string {
  const xdg = env.XDG_CONFIG_HOME || path.join(home, '.config');
  return path.join(xdg, 'pets-office', 'llave');
}

/** La lee solo si es un archivo común (no un enlace ni una FIFO) con buena forma; si no, undefined. */
function leer(archivo: string): string | undefined {
  let fd: number;
  try {
    fd = fs.openSync(archivo, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0) | (fs.constants.O_NONBLOCK ?? 0));
  } catch {
    return undefined;
  }
  try {
    const st = fs.fstatSync(fd);
    if (!st.isFile() || st.size > 1024) return undefined;
    // si otro usuario del equipo podía leerla, se cierra (la llave sigue siendo la misma)
    if (process.platform !== 'win32' && (st.mode & 0o077) !== 0) fs.fchmodSync(fd, 0o600);
    const t = fs.readFileSync(fd, 'utf8').trim();
    return FORMA.test(t) ? t : undefined;
  } finally {
    fs.closeSync(fd);
  }
}

/**
 * Escribe una llave nueva sin dejar nunca un archivo a medias ni legible por otros (temporal 0600). Al reemplazar
 * (--rotate o una rota) se usa rename; la primera vez, link, que falla si otro arranque ya la creó: así dos
 * primeros arranques a la vez terminan con la misma llave. Devuelve undefined si ganó el otro.
 */
function escribir(archivo: string, reemplazar: boolean): string | undefined {
  fs.mkdirSync(path.dirname(archivo), { recursive: true, mode: 0o700 });
  const llave = crypto.randomBytes(24).toString('base64url');
  const tmp = `${archivo}.${process.pid}.${crypto.randomBytes(4).toString('hex')}`;
  try {
    fs.writeFileSync(tmp, llave + '\n', { mode: 0o600, flag: 'wx' });
    if (reemplazar) fs.renameSync(tmp, archivo);
    else fs.linkSync(tmp, archivo);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EEXIST' && !reemplazar) return undefined;
    throw e;
  } finally {
    fs.rmSync(tmp, { force: true });
  }
  return llave;
}

/** La llave fija: la guardada o, si no hay (o se pidió --rotate, o está rota), una nueva. */
export function llaveFija(op: { archivo?: string; rotar?: boolean } = {}): { llave: string; archivo: string; nueva: boolean } {
  const archivo = op.archivo ?? archivoLlave();
  const guardada = op.rotar ? undefined : leer(archivo);
  if (guardada) return { llave: guardada, archivo, nueva: false };
  // Sin --rotate se intenta crearla sin pisar nada; si ya hay algo (otro arranque la acaba de crear, o una rota o
  // un enlace), se lee de nuevo y solo si no sirve se reemplaza.
  const nueva = escribir(archivo, Boolean(op.rotar));
  if (nueva) return { llave: nueva, archivo, nueva: true };
  const otra = leer(archivo);
  if (otra) return { llave: otra, archivo, nueva: false };
  return { llave: escribir(archivo, true)!, archivo, nueva: true };
}
