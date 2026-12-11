// `pets-office autostart on|off|status` (v5): el arranque con el equipo del modo celular, por `systemd --user`.
// Sale APAGADO para todos: no se crea nada hasta que la persona corre `autostart on`, y `autostart off` lo deja como estaba.
// Solo Linux por ahora. `status` solo lee. `--dry-run` muestra qué haría sin escribir ni llamar a systemctl.
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { expandir } from './config.js';
import { nombreDeHost } from './servidor.js';
import { elegir, f, type Textos } from './textos.js';

export type Accion = 'on' | 'off' | 'status';

/** Lo que devuelve una llamada a `systemctl --user`; `status` es null si systemctl no existe. */
export interface RespuestaSystemctl {
  status: number | null;
  stdout: string;
  stderr: string;
}
export type Systemctl = (args: string[]) => RespuestaSystemctl;

const systemctlDeVerdad: Systemctl = (args) => {
  const r = spawnSync('systemctl', ['--user', ...args], { encoding: 'utf8', timeout: 20000, stdio: ['ignore', 'pipe', 'pipe'] });
  return { status: r.error ? null : r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
};

export interface OpcionesArranque {
  accion: Accion;
  /** lo que la persona pasó después de la acción: opciones del modo celular y --dry-run */
  args: string[];
  /** el dist/cli.js que corre ahora (ruta real) */
  cli: string;
  node?: string;
  plataforma?: NodeJS.Platform;
  home?: string;
  env?: NodeJS.ProcessEnv;
  systemctl?: Systemctl;
  T: Textos;
}

export interface Resultado {
  ok: boolean;
  /** lo que se imprime: en stdout si ok, en stderr si no */
  texto: string;
}

export const NOMBRE_UNIDAD = 'pets-office.service';
const MARCA = '# Managed by `pets-office autostart`: turn it off with `pets-office autostart off`.';

const SISTEMA: Partial<Record<NodeJS.Platform, string>> = { darwin: 'macOS', win32: 'Windows' };

/**
 * Las opciones del modo celular que `autostart on` deja en el servicio, ya revisadas y con el nombre en inglés
 * (un valor malo haría que el servicio fallara en bucle, y mejor se dice aquí). `--rotate` y `--host` no valen: el
 * servicio no debe cambiar la llave ni abrirse a la red.
 */
export function opcionesDelServicio(args: string[], home = os.homedir()): { opciones: string[]; dryRun: boolean } {
  const opciones: string[] = [];
  let dryRun = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const sig = () => {
      const v = args[++i];
      if (v === undefined) throw new Error(`Missing value for ${a}`);
      return v;
    };
    const entero = (v: string, min: number, max: number, que: string) => {
      const n = Number(v);
      if (!Number.isInteger(n) || n < min || n > max) throw new Error(`${que} must be a number between ${min} and ${max}`);
      return String(n);
    };
    if (a === '--dry-run' || a === '--simular') dryRun = true;
    else if (a === 'phone' || a === 'celular' || a === '--phone' || a === '--celular') continue; // el servicio siempre es el modo celular
    else if (a === '--owner' || a === '--dueno') {
      const v = sig().trim();
      if (!/^[^\s,]+$/.test(v)) throw new Error('--owner expects your Tailscale login, for example you@example.com');
      opciones.push('--owner', v);
    } else if (a === '--public-port' || a === '--puerto-publico') opciones.push('--public-port', entero(sig(), 1, 65535, '--public-port'));
    else if (a === '--port' || a === '--puerto' || a === '-p') opciones.push('--port', entero(sig(), 0, 65535, 'The port'));
    else if (a === '--allowed-host') opciones.push('--allowed-host', nombreDeHost(sig()));
    else if (a === '--minutes' || a === '--minutos') {
      const v = sig();
      if (!(Number(v) > 0) || !Number.isFinite(Number(v))) throw new Error('--minutes expects a number of minutes greater than 0');
      opciones.push('--minutes', String(Number(v)));
    } else if (a === '--lang') {
      const v = sig();
      if (!elegir(v)) throw new Error(`--lang expects one of the supported languages (got "${v}")`);
      opciones.push('--lang', v);
    } else if (a === '--account' || a === '--cuenta') {
      // systemd arranca en la carpeta personal: una ruta relativa apuntaría a otro lado, así que va absoluta
      const [tipo, carpeta, ...resto] = sig().split(':');
      if (!tipo || !carpeta) throw new Error(`--account expects type:folder[:name], for example claude:~/.claude-b:"Claude B"`);
      opciones.push('--account', [tipo, expandir(carpeta, home), ...resto].join(':'));
    } else if (a === '--config') {
      const archivo = expandir(sig(), home);
      if (!fs.existsSync(archivo)) throw new Error(`The config file ${archivo} does not exist`);
      opciones.push('--config', archivo);
    } else throw new Error(`autostart on only takes phone-mode options (--owner, --public-port, --port, --allowed-host, --account, --config, --minutes, --lang) and --dry-run, not ${a}`);
  }
  return { opciones, dryRun };
}

/** Una palabra para `ExecStart=`: entre comillas, con `\`, `"`, `%` y `$` escapados como pide systemd. */
export function paraSystemd(arg: string): string {
  if (/[\u0000-\u001f\u007f]/.test(arg)) throw new Error('an option has a control character (a line break, for example)');
  if (/^[A-Za-z0-9_@+=:,./-]+$/.test(arg)) return arg;
  return `"${arg.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/%/g, '%%').replace(/\$/g, '$$$$')}"`;
}

export function contenidoUnidad(node: string, cli: string, opciones: string[]): string {
  const exec = [node, cli, 'phone', ...opciones].map(paraSystemd).join(' ');
  return `${MARCA}
[Unit]
Description=Pets Office (phone mode)
After=network-online.target

[Service]
ExecStart=${exec}
Restart=on-failure
RestartSec=10

[Install]
WantedBy=default.target
`;
}

/** La carpeta de las unidades de usuario: la misma que lee systemd (XDG_CONFIG_HOME, o ~/.config). */
export function archivoUnidad(home: string, env: NodeJS.ProcessEnv): string {
  return path.join(env.XDG_CONFIG_HOME || path.join(home, '.config'), 'systemd', 'user', NOMBRE_UNIDAD);
}

function leer(archivo: string): string | undefined {
  try {
    return fs.readFileSync(archivo, 'utf8');
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw e;
  }
}

function escribir(archivo: string, contenido: string): void {
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  const tmp = `${archivo}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, contenido, { mode: 0o644 });
  fs.renameSync(tmp, archivo);
}

const bien = (texto: string): Resultado => ({ ok: true, texto });
const mal = (texto: string): Resultado => ({ ok: false, texto });

export function arranque(op: OpcionesArranque): Resultado {
  const { T } = op;
  const plataforma = op.plataforma ?? process.platform;
  const home = op.home ?? os.homedir();
  const env = op.env ?? process.env;
  const sc = op.systemctl ?? systemctlDeVerdad;

  if (plataforma !== 'linux') {
    const r = f(T.arNoDisponible, { sistema: SISTEMA[plataforma] ?? plataforma });
    return op.accion === 'status' ? bien(r) : mal(r);
  }

  const archivo = archivoUnidad(home, env);
  const actual = leer(archivo);
  const ajeno = actual !== undefined && !actual.startsWith(MARCA);
  if (ajeno && op.accion !== 'status') return mal(f(T.arAjeno, { archivo }));

  let args = op.args;
  if (op.accion === 'status') args = args.filter((a) => a !== '--dry-run' && a !== '--simular');
  const { opciones, dryRun } = op.accion === 'on' ? opcionesDelServicio(args, home) : { opciones: [], dryRun: args.some((a) => a === '--dry-run' || a === '--simular') };

  const node = op.node ?? process.execPath;
  const comando = [node, op.cli, 'phone', ...opciones].map(paraSystemd).join(' ');

  if (op.accion === 'on') {
    // `npx pets-office` corre desde una carpeta temporal que se borra: el servicio no encontraría el programa
    if (/[\\/]_npx[\\/]/.test(op.cli) || op.cli.startsWith(os.tmpdir() + path.sep)) return mal(T.arTemporal);
    const unidad = contenidoUnidad(node, op.cli, opciones);
    if (dryRun) return bien(f(T.arSimulado, { archivo, unidad, pasos: 'daemon-reload, enable, restart' }));
    return encender(op, sc, archivo, actual, unidad, comando);
  }

  if (op.accion === 'off') {
    if (actual === undefined) return bien(T.arYaApagado);
    if (dryRun) return bien(f(T.arSimuladoApagar, { archivo }));
    return apagar(op, sc, archivo);
  }

  // status: solo lee
  if (actual === undefined) return bien(T.arEstadoApagado);
  if (ajeno) return bien(f(T.arAjeno, { archivo }));
  const habilitado = sc(['is-enabled', NOMBRE_UNIDAD]);
  const activo = sc(['is-active', NOMBRE_UNIDAD]);
  const ejecuta = actual.match(/^ExecStart=(.*)$/m)?.[1] ?? comando;
  const detalle = habilitado.status === null ? T.arSinSystemctl : f(T.arDetalle, { habilitado: habilitado.stdout.trim() || '?', activo: activo.stdout.trim() || '?' });
  return bien(f(T.arEstadoEncendido, { archivo, detalle, comando: ejecuta }));
}

function encender(op: OpcionesArranque, sc: Systemctl, archivo: string, actual: string | undefined, unidad: string, comando: string): Resultado {
  const { T } = op;
  const sd = sc(['show-environment']);
  if (sd.status !== 0) return mal(T.arSinSystemd);

  const habilitado = sc(['is-enabled', NOMBRE_UNIDAD]).stdout.trim() === 'enabled';
  const activo = sc(['is-active', NOMBRE_UNIDAD]).stdout.trim() === 'active';
  if (actual === unidad && habilitado && activo) return bien(T.arYaEncendido);

  escribir(archivo, unidad);
  const volver = () => {
    // si algo falla, la unidad queda como estaba (o sin crear)
    if (actual === undefined) fs.rmSync(archivo, { force: true });
    else escribir(archivo, actual);
    sc(['daemon-reload']);
  };
  for (const paso of [['daemon-reload'], ['enable', NOMBRE_UNIDAD], ['restart', NOMBRE_UNIDAD]]) {
    const r = sc(paso);
    if (r.status !== 0) {
      if (paso[0] !== 'restart') volver();
      return mal(f(T.arFallo, { paso: `systemctl --user ${paso.join(' ')}`, porque: r.stderr.trim() || `exit ${r.status}` }));
    }
  }
  const texto = actual !== undefined && habilitado ? T.arActualizado : T.arEncendido;
  return bien(f(texto, { archivo, comando }));
}

function apagar(op: OpcionesArranque, sc: Systemctl, archivo: string): Resultado {
  const { T } = op;
  if (sc(['show-environment']).status !== 0) return mal(T.arSinSystemd);
  // `disable --now` falla si la unidad ya no está habilitada: no importa, igual hay que borrar el archivo
  sc(['disable', '--now', NOMBRE_UNIDAD]);
  fs.rmSync(archivo, { force: true });
  const r = sc(['daemon-reload']);
  if (r.status !== 0) return mal(f(T.arFallo, { paso: 'systemctl --user daemon-reload', porque: r.stderr.trim() || `exit ${r.status}` }));
  return bien(f(T.arApagado, { archivo }));
}
