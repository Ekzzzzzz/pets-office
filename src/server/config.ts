// Qué cuentas mira la oficina.
// 1) Encuentra solas ~/.claude y ~/.codex (y $CLAUDE_CONFIG_DIR, si está puesta).
// 2) Suma las del archivo de configuración y las de --cuenta.
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import { adaptadores } from './adaptadores/index.js';
import type { CuentaConfig } from './adaptadores/tipo.js';
import type { TipoCli } from './tipos.js';

export interface Config {
  cuentas: CuentaConfig[];
  ventanaMs: number;
  archivoConfig?: string;
  idioma?: string;
}

const MASCOTAS_CLAUDE = ['gato', 'perro', 'conejo', 'zorro'];
const MASCOTA: Record<TipoCli, string> = { claude: 'gato', codex: 'hamster', gemini: 'buho' };
const BASE: Record<TipoCli, string> = { claude: 'Claude', codex: 'Codex', gemini: 'Gemini' };

export function expandir(ruta: string, home = os.homedir()): string {
  if (ruta === '~') return home;
  if (ruta.startsWith('~/')) return path.join(home, ruta.slice(2));
  return path.resolve(ruta);
}

function existeDir(ruta: string): boolean {
  try {
    return fs.statSync(ruta).isDirectory();
  } catch {
    return false;
  }
}

export interface OpcionesConfig {
  archivo?: string;
  cuentasCli?: string[]; // "claude:~/.claude-b:Claude B"
  minutos?: number;
  idioma?: string;
  home?: string;
  env?: NodeJS.ProcessEnv;
}

export function cargarConfig(op: OpcionesConfig = {}): Config {
  const home = op.home ?? os.homedir();
  const env = op.env ?? process.env;
  const xdg = env.XDG_CONFIG_HOME || path.join(home, '.config');
  const archivo = op.archivo ? expandir(op.archivo, home) : path.join(xdg, 'pets-office', 'config.json');

  let datos: Record<string, unknown> = {};
  if (fs.existsSync(archivo)) {
    try {
      datos = JSON.parse(fs.readFileSync(archivo, 'utf8'));
    } catch (e) {
      throw new Error(`Could not read ${archivo}: ${(e as Error).message}`);
    }
  } else if (op.archivo) {
    throw new Error(`The config file ${archivo} does not exist`);
  }

  const lista: { tipo: TipoCli; carpeta: string; nombre?: string; mascota?: string }[] = [];
  if (datos.autodetectar !== false) {
    for (const a of adaptadores) {
      const c = path.join(home, a.carpetaPorDefecto);
      if (existeDir(c)) lista.push({ tipo: a.tipo, carpeta: c });
    }
    if (env.CLAUDE_CONFIG_DIR) lista.push({ tipo: 'claude', carpeta: expandir(env.CLAUDE_CONFIG_DIR, home) });
  }
  if (Array.isArray(datos.cuentas)) {
    for (const c of datos.cuentas as Record<string, unknown>[]) {
      if (typeof c?.carpeta !== 'string' || !adaptadores.some((a) => a.tipo === c.tipo)) {
        throw new Error(`Malformed account in ${archivo}: ${JSON.stringify(c)}`);
      }
      lista.push({
        tipo: c.tipo as TipoCli,
        carpeta: expandir(c.carpeta, home),
        nombre: typeof c.nombre === 'string' ? c.nombre : undefined,
        mascota: typeof c.mascota === 'string' ? c.mascota : undefined,
      });
    }
  }
  for (const s of op.cuentasCli ?? []) {
    const [tipo, carpeta, ...resto] = s.split(':');
    if (!adaptadores.some((a) => a.tipo === tipo) || !carpeta) {
      throw new Error(`--account expects type:folder[:name], for example claude:~/.claude-b:"Claude B" (got "${s}")`);
    }
    lista.push({ tipo: tipo as TipoCli, carpeta: expandir(carpeta, home), nombre: resto.join(':') || undefined });
  }

  // Sin repetidos: si la misma carpeta aparece dos veces, gana la última (la más explícita).
  const porCarpeta = new Map<string, (typeof lista)[number]>();
  for (const c of lista) porCarpeta.set(c.carpeta, { ...porCarpeta.get(c.carpeta), ...c });

  const cuentas: CuentaConfig[] = [];
  const cuenta = { claude: 0, codex: 0, gemini: 0 };
  for (const c of porCarpeta.values()) {
    const n = cuenta[c.tipo]++;
    const base = BASE[c.tipo];
    const nombre = c.nombre ?? (n === 0 ? base : `${base} ${String.fromCharCode(65 + n)}`);
    cuentas.push({
      id: `${c.tipo}-${cuentas.length + 1}`,
      nombre,
      tipo: c.tipo,
      carpeta: c.carpeta,
      mascota: c.mascota ?? (c.tipo === 'claude' ? MASCOTAS_CLAUDE[n % MASCOTAS_CLAUDE.length] : MASCOTA[c.tipo]),
    });
  }

  const minutos = op.minutos ?? (typeof datos.minutos === 'number' ? datos.minutos : 60);
  const idioma = op.idioma ?? (typeof datos.lang === 'string' ? datos.lang : undefined);
  return { cuentas, ventanaMs: minutos * 60_000, archivoConfig: fs.existsSync(archivo) ? archivo : undefined, ...(idioma ? { idioma } : {}) };
}
