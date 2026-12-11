// Servidor web mínimo, sin dependencias: solo node:http.
// - Por defecto escucha SOLO en 127.0.0.1.
// - Con --host <ip> (v1.1) escucha SOLO en esa IP y exige la llave (fija desde la v5, ver llave.ts):
//   sin ella, los datos (API y eventos) responden 401. Las cabeceras de Tailscale ahí no abren nada.
// - Modo celular (v5): escucha SOLO en 127.0.0.1 detrás de `tailscale serve` y abre, sin llave, solo
//   para el login de Tailscale del dueño (Tailscale-User-Login); todo lo demás recibe 403.
// - Rechaza cabeceras Host que no sean la dirección en la que escucha (protege de "DNS rebinding").
// - Sin llave, rechaza lo que llega por un proxy (cabeceras de reenvío, HTTP/1.0 o "Connection: close"): sin llave es solo para este equipo.
// - Solo GET. Avisa a la página con Server-Sent Events cuando cambia algo.
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as net from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';

import type { Config } from './config.js';
import { fotoOficina } from './oficina.js';

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

const SEGURIDAD = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'",
  'Cache-Control': 'no-store',
};

export const HOST = '127.0.0.1';
/** La cabecera con la que la página manda la llave (no hay cookie: el navegador la mandaría también a otros puertos). */
export const CABECERA_LLAVE = 'x-pets-office-key';

/** "fd7a::1" → "[fd7a::1]": así va una IP en una URL o en la cabecera Host. */
export const enUrl = (ip: string) => (net.isIPv6(ip) ? `[${ip}]` : ip);

/** La forma corta y en minúsculas de una IP, la misma que manda el navegador en la cabecera Host. */
export function ipCanonica(ip: string): string {
  return new URL(`http://${enUrl(ip)}/`).hostname.replace(/^\[(.*)\]$/, '$1');
}

/**
 * Revisa la IP de --host: tiene que ser una IP concreta de este equipo (la de Tailscale, por ejemplo) o de loopback.
 * Así no pasan 0.0.0.0, ::, ::ffff:0.0.0.0 (que abren todas las redes), ni multicast ni broadcast.
 */
export function ipDeHost(valor: string, interfaces = os.networkInterfaces()): string {
  const crudo = valor.replace(/^\[(.*)\]$/, '$1');
  if (!net.isIP(crudo) || crudo.includes('%')) throw new Error(`--host expects an IP of this computer, for example your Tailscale IP (got "${valor}")`);
  const ip = ipCanonica(crudo);
  const delEquipo = Object.values(interfaces)
    .flat()
    .some((i) => i && ipCanonica(i.address.split('%')[0]) === ip);
  const loopback = /^127\./.test(ip) || ip === '::1';
  if (!delEquipo && !loopback) {
    throw new Error(`--host needs a specific IP of this computer (${ip} is not one; 0.0.0.0 and :: would open the office on every network)`);
  }
  return ip;
}

export function hostPermitido(host: string | undefined, puerto: number, ip?: string, nombres: string[] = [], publico?: number): boolean {
  if (!host) return false;
  const bases = ip ? [enUrl(ip)] : ['127.0.0.1', 'localhost', '[::1]'];
  // en el puerto 80 el navegador manda la cabecera Host sin el puerto
  const validos = bases.flatMap((b) => (puerto === 80 ? [b, `${b}:80`] : [`${b}:${puerto}`]));
  // --allowed-host: el nombre que manda `tailscale serve` (HTTPS en el 443, sin puerto en la cabecera);
  // en el modo celular, también con el puerto público de `serve --https=<puerto>` (4747)
  for (const n of nombres) validos.push(n, `${n}:443`, ...(publico ? [`${n}:${publico}`] : []));
  return validos.includes(host.toLowerCase());
}

/** La cabecera que pone `tailscale serve` con el login de quien abre (y que borra si la manda el cliente). */
export const CABECERA_DUENO = 'tailscale-user-login';

/**
 * Modo celular (v5): ¿la petición la trae `tailscale serve` de parte del dueño? Tiene que llegar desde este equipo
 * (serve se conecta desde 127.0.0.1) con un solo Tailscale-User-Login, igual al del dueño. Las peticiones que no
 * pasan por serve no traen esa cabecera; serve borra la que mande el navegador.
 */
export function esDelDueno(req: Pick<http.IncomingMessage, 'headers'> & { socket: { remoteAddress?: string } }, dueno: string): boolean {
  const login = req.headers[CABECERA_DUENO];
  return typeof login === 'string' && LOOPBACK.test(req.socket.remoteAddress ?? '') && igual(login.trim().toLowerCase(), dueno.trim().toLowerCase());
}

const DE_TAILSCALE = /^tailscale-/;

/**
 * Linux: el uid del proceso que abrió el otro extremo de una conexión a 127.0.0.1, según /proc/net/tcp (la fila
 * cuyo local es el puerto del cliente y cuyo remoto es el nuestro). undefined si no está.
 */
export function uidDelOtroLado(tabla: string, puertoCliente: number, puertoNuestro: number): number | undefined {
  const hex = (p: number) => `0100007F:${p.toString(16).toUpperCase().padStart(4, '0')}`;
  for (const fila of tabla.split('\n')) {
    const c = fila.trim().split(/\s+/);
    // solo una conexión viva (01 = ESTABLISHED) y con dueño (inodo): una en TIME_WAIT dice uid 0 sin serlo
    if (c[1] === hex(puertoCliente) && c[2] === hex(puertoNuestro) && c[3] === '01' && Number(c[9]) > 0) {
      const uid = Number(c[7]);
      return Number.isInteger(uid) ? uid : undefined;
    }
  }
  return undefined;
}

const confianza = new WeakMap<object, boolean>();

/**
 * Modo celular: ¿la conexión la abrió `tailscaled` (root) o este mismo usuario? Así otra persona con cuenta en
 * este equipo no puede mandar Tailscale-User-Login directo a 127.0.0.1 (este usuario y root ya pueden leer las
 * sesiones). Solo en Linux, donde se puede saber; en otros sistemas no se comprueba (lo dice el README).
 */
export function conexionDeConfianza(
  socket: { remotePort?: number; localPort?: number },
  leer = () => fs.readFileSync('/proc/net/tcp', 'utf8'),
  uidPropio = process.getuid?.(),
  plataforma: string = process.platform,
): boolean {
  if (plataforma !== 'linux') return true;
  const visto = confianza.get(socket);
  if (visto !== undefined) return visto;
  let uid: number | undefined;
  try {
    uid = socket.remotePort && socket.localPort ? uidDelOtroLado(leer(), socket.remotePort, socket.localPort) : undefined;
  } catch {
    uid = undefined;
  }
  const si = uid !== undefined && (uid === 0 || uid === uidPropio);
  confianza.set(socket, si);
  return si;
}

/** Lo más que puede quedar esperando para un cliente de /api/eventos que dejó de leer (un celular dormido, por ejemplo). */
export const COLA_MAXIMA = 8 * 1024 * 1024;

type Cliente = Pick<http.ServerResponse, 'write' | 'end' | 'destroy' | 'writableLength'>;

/** Manda lo mismo a todos los clientes; al que ya tiene mucho sin leer lo corta, para no llenar la memoria. */
export function repartir(clientes: Set<Cliente>, texto: string, limite = COLA_MAXIMA): void {
  for (const c of clientes) {
    if (c.writableLength > limite) {
      clientes.delete(c);
      c.destroy();
    } else c.write(texto);
  }
}

/** Revisa un nombre de --allowed-host: un nombre de equipo concreto (por ejemplo mi-pc.tu-red.ts.net), sin comodines ni puertos. */
export function nombreDeHost(valor: string): string {
  const n = valor.trim().toLowerCase().replace(/\.$/, '');
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(n) || net.isIP(n)) {
    throw new Error(`--allowed-host expects a full machine name, for example my-pc.my-tailnet.ts.net (got "${valor}")`);
  }
  return n;
}

const igual = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// Lo que agregan los proxys y túneles (nginx, Caddy, Traefik, Apache, cloudflared, ngrok, `tailscale serve`, Fly…).
const DE_PROXY = /^(forwarded|via|x-forwarded-.+|x-real-ip|x-client-ip|true-client-ip|x-original-forwarded-for|cf-connecting-ip|cf-ray|fastly-client-ip|fly-client-ip|tailscale-.+|ngrok-.+|x-ngrok-.+)$/;
const LOOPBACK = /^(127\.|::1$|::ffff:127\.)/;

/**
 * ¿La petición pasó por un proxy? Sin llave, la oficina es solo para un navegador de este equipo: un proxy que
 * reescribe el Host a 127.0.0.1 la publicaría sin llave. nginx, por defecto, no agrega cabeceras de reenvío, pero
 * hasta 1.29.6 habla HTTP/1.0 con `Connection: close` (los navegadores mandan keep-alive o nada); otras
 * configuraciones de nginx mandan `close` con HTTP/1.1. Un proxy que no deja ninguna señal (nginx 1.29.7+ por
 * defecto) o un túnel TCP puro (socat, ssh -R) no se distingue de un navegador local: el README dice que se
 * arranque con --allowed-host (pide la llave). Cerrarlo del todo es pedir la llave siempre: lo decide el dueño.
 */
export function pareceProxy(req: Pick<http.IncomingMessage, 'headers' | 'httpVersion'> & { socket: { remoteAddress?: string } }): boolean {
  return (
    req.httpVersion === '1.0' ||
    !LOOPBACK.test(req.socket.remoteAddress ?? '') ||
    /\bclose\b/i.test(String(req.headers.connection ?? '')) ||
    Object.keys(req.headers).some((h) => DE_PROXY.test(h))
  );
}

export interface OpcionesServidor {
  intervaloMs?: number;
  host?: string; // la IP de --host; sin ella, 127.0.0.1
  nombres?: string[]; // --allowed-host (tailscale serve)
  llave?: string; // obligatoria si hay host o nombres (salvo en el modo celular)
  dueno?: string; // modo celular: el login de Tailscale que entra sin llave (solo escuchando en 127.0.0.1)
  publico?: number; // modo celular: el puerto de `tailscale serve --https=<puerto>`
  puertoFijo?: boolean; // si el puerto está ocupado, falla en vez de probar el siguiente (serve apunta a ese)
}

export interface Servidor {
  puerto: number;
  cerrar(): Promise<void>;
}

export function iniciarServidor(cfg: Config, dirWeb: string, puertoPedido: number, op: OpcionesServidor = {}): Promise<Servidor> {
  const intervaloMs = op.intervaloMs ?? 2000;
  const ip = op.host;
  const llave = op.llave;
  const nombres = op.nombres ?? [];
  const dueno = op.dueno?.trim() || undefined;
  if (dueno) {
    // la identidad de Tailscale solo vale si nada más que `serve` (en este equipo) puede llegar a la oficina
    if (ip) throw new Error('The phone mode only listens on 127.0.0.1 (it cannot be used with --host)');
    if (!nombres.length) throw new Error('The phone mode needs the Tailscale name of this computer');
    if (llave) throw new Error('The phone mode does not use a key');
  } else if ((ip || nombres.length) && !llave) throw new Error('Opening the office to the network requires a key');
  const clientes = new Set<Cliente>();
  let ultimo = '';
  let puerto = puertoPedido;

  const foto = () => JSON.stringify(fotoOficina(cfg));

  // Ninguna petición, por rara que sea, puede tumbar la oficina: lo que falle al leerla responde 400.
  const server = http.createServer((req, res) => {
    try {
      atender(req, res);
    } catch {
      if (!res.headersSent) res.writeHead(400, SEGURIDAD).end('Bad request.');
      else res.destroy();
    }
  });

  function atender(req: http.IncomingMessage, res: http.ServerResponse) {
    if (!hostPermitido(req.headers.host, puerto, ip, nombres, dueno ? op.publico : undefined)) {
      res.writeHead(403, SEGURIDAD).end('Pets Office does not answer at this address.');
      return;
    }
    if (dueno) {
      // Modo celular: entra solo el dueño, por `tailscale serve`. Todo lo demás (otra persona, sin cabecera,
      // directo a 127.0.0.1) recibe 403, también la página: no hay llave que sirva de otra puerta.
      if (!esDelDueno(req, dueno) || !conexionDeConfianza(req.socket)) {
        res.writeHead(403, SEGURIDAD).end('Pets Office (phone mode) only opens for its owner, through `tailscale serve`.');
        return;
      }
    } else if (ip && Object.keys(req.headers).some((h) => DE_TAILSCALE.test(h))) {
      // Con --host nadie legítimo manda cabeceras de Tailscale (serve apunta a 127.0.0.1): no abren nada.
      res.writeHead(403, SEGURIDAD).end('Pets Office does not take Tailscale headers when it listens on --host.');
      return;
    } else if (!llave && pareceProxy(req)) {
      res.writeHead(403, SEGURIDAD).end('Without a key Pets Office only answers this computer. Behind a proxy or a tunnel, start it with --allowed-host (it asks for a key).');
      return;
    }
    const url = new URL(req.url ?? '/', `http://${HOST}`);
    // La llave llega en el enlace, después del # (#llave=…): eso no lo manda el navegador, así que no queda en
    // ningún registro. La página la guarda para esta dirección y puerto (localStorage) y la manda en una cabecera.
    // Sin cookie: las cookies no distinguen puertos y llegarían a cualquier otro servicio de la misma IP o nombre.
    // Los archivos de la página no llevan datos (son los mismos del paquete): solo la API pide la llave.
    if (llave && url.pathname.startsWith('/api/') && !igual(String(req.headers[CABECERA_LLAVE] ?? ''), llave)) {
      res.writeHead(401, { ...SEGURIDAD, 'Content-Type': 'text/plain; charset=utf-8' }).end('Missing key: open the link the terminal shows when Pets Office starts.');
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { ...SEGURIDAD, Allow: 'GET' }).end('Read-only.');
      return;
    }
    if (url.pathname === '/api/estado') {
      res.writeHead(200, { ...SEGURIDAD, 'Content-Type': 'application/json' }).end(foto());
      return;
    }
    if (url.pathname === '/api/eventos') {
      if (req.method === 'HEAD') return void res.writeHead(200, { ...SEGURIDAD, 'Content-Type': 'text/event-stream' }).end();
      res.writeHead(200, { ...SEGURIDAD, 'Content-Type': 'text/event-stream', Connection: 'keep-alive' });
      // una foto de ahora: `ultimo` puede ser de hace rato si nadie miraba
      res.write(`data: ${foto()}\n\n`);
      clientes.add(res);
      req.on('close', () => clientes.delete(res));
      return;
    }
    // Archivos de la página, sin salir de dirWeb.
    const ruta = decodeURIComponent(url.pathname); // si está mal codificada, lanza y responde 400
    const archivo = path.resolve(dirWeb, ruta === '/' ? 'index.html' : ruta.slice(1));
    if (ruta.includes('\0') || !archivo.startsWith(path.resolve(dirWeb) + path.sep)) {
      res.writeHead(404, SEGURIDAD).end();
      return;
    }
    fs.readFile(archivo, (err, data) => {
      if (err) {
        res.writeHead(404, SEGURIDAD).end('Not found');
        return;
      }
      res.writeHead(200, { ...SEGURIDAD, 'Content-Type': TIPOS[path.extname(archivo)] ?? 'application/octet-stream' });
      res.end(req.method === 'HEAD' ? undefined : data);
    });
  }

  const timer = setInterval(() => {
    if (clientes.size === 0) return;
    const ahora = foto();
    if (ahora !== ultimo) {
      ultimo = ahora;
      repartir(clientes, `data: ${ahora}\n\n`);
    } else {
      repartir(clientes, ': sigo aquí\n\n');
    }
  }, intervaloMs);

  return new Promise((resolve, reject) => {
    let intentos = 0;
    server.on('error', (e: NodeJS.ErrnoException) => {
      if (e.code === 'EADDRINUSE' && puertoPedido !== 0 && !op.puertoFijo && intentos < 10) {
        intentos++;
        puerto++;
        server.listen(puerto, ip ?? HOST);
      } else {
        clearInterval(timer);
        reject(e);
      }
    });
    server.listen(puerto, ip ?? HOST, () => {
      const dir = server.address();
      if (dir && typeof dir === 'object') puerto = dir.port;
      resolve({
        puerto,
        cerrar: () =>
          new Promise((ok) => {
            clearInterval(timer);
            for (const c of clientes) c.end();
            server.close(() => ok());
          }),
      });
    });
  });
}
