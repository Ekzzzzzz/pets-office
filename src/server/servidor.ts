// Servidor web mínimo, sin dependencias: solo node:http.
// - Por defecto escucha SOLO en 127.0.0.1.
// - Con --host <ip> (v1.1, para verla desde el celular) escucha SOLO en esa IP y exige una llave
//   que se genera al arrancar: sin ella, los datos (API y eventos) responden 401.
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

export function hostPermitido(host: string | undefined, puerto: number, ip?: string, nombres: string[] = []): boolean {
  if (!host) return false;
  const bases = ip ? [enUrl(ip)] : ['127.0.0.1', 'localhost', '[::1]'];
  // en el puerto 80 el navegador manda la cabecera Host sin el puerto
  const validos = bases.flatMap((b) => (puerto === 80 ? [b, `${b}:80`] : [`${b}:${puerto}`]));
  // --allowed-host: el nombre que manda `tailscale serve` (HTTPS en el 443, sin puerto en la cabecera)
  for (const n of nombres) validos.push(n, `${n}:443`);
  return validos.includes(host.toLowerCase());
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
  llave?: string; // obligatoria si hay host o nombres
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
  if ((ip || nombres.length) && !llave) throw new Error('Opening the office to the network requires a key');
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
    if (!hostPermitido(req.headers.host, puerto, ip, nombres)) {
      res.writeHead(403, SEGURIDAD).end('Pets Office does not answer at this address.');
      return;
    }
    if (!llave && pareceProxy(req)) {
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
      if (e.code === 'EADDRINUSE' && puertoPedido !== 0 && intentos < 10) {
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
