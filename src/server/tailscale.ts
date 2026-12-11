// Lo que Pets Office le pregunta a Tailscale (v5, modo celular). Solo lee: `tailscale status --json` y
// `tailscale serve status --json`. Nunca cambia nada de Tailscale: el comando de `serve` lo pega la persona.
import { execFileSync } from 'node:child_process';

export type Ejecutar = (args: string[]) => string;

const ejecutarDeVerdad: Ejecutar = (args) =>
  execFileSync('tailscale', args, { encoding: 'utf8', timeout: 5000, maxBuffer: 8 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

export interface Equipo {
  nombre?: string; // victus.mi-red.ts.net (sin el punto final)
  dueno?: string; // el login de Tailscale de quien es dueño de este equipo
}

/** El nombre de este equipo y su dueño, de `tailscale status --json`; undefined si Tailscale no está o no responde. */
export function equipoTailscale(ejecutar: Ejecutar = ejecutarDeVerdad): Equipo | undefined {
  let j: Record<string, unknown>;
  try {
    j = obj(JSON.parse(ejecutar(['status', '--json'])));
  } catch {
    return undefined;
  }
  const yo = obj(j.Self);
  const nombre = typeof yo.DNSName === 'string' && yo.DNSName ? yo.DNSName.replace(/\.$/, '').toLowerCase() : undefined;
  const usuario = obj(obj(j.User)[String(yo.UserID)]);
  const dueno = typeof usuario.LoginName === 'string' && usuario.LoginName ? usuario.LoginName : undefined;
  return { nombre, dueno };
}

/** El comando de `serve` que publica la oficina en https://<nombre>:<publico>/ (lo pega la persona, una vez). */
export const comandoServe = (publico: number, local: number) => `tailscale serve --bg --https=${publico} http://127.0.0.1:${local}`;

/**
 * ¿`tailscale serve` ya manda https://<nombre>:<publico>/ a 127.0.0.1:<local>? 'listo', 'falta' o 'no-se'
 * (Tailscale no responde o el formato cambió: no se adivina).
 */
export function estadoServe(nombre: string, publico: number, local: number, ejecutar: Ejecutar = ejecutarDeVerdad): 'listo' | 'falta' | 'no-se' {
  let j: Record<string, unknown>;
  try {
    j = obj(JSON.parse(ejecutar(['serve', 'status', '--json']) || '{}'));
  } catch {
    return 'no-se';
  }
  const web = obj(j.Web);
  const destino = obj(obj(obj(web[`${nombre}:${publico}`]).Handlers)['/']).Proxy;
  if (typeof destino !== 'string') return 'falta';
  const d = destino.replace(/\/$/, '');
  return [`http://127.0.0.1:${local}`, `127.0.0.1:${local}`, `http://localhost:${local}`, `localhost:${local}`, String(local)].includes(d) ? 'listo' : 'falta';
}
