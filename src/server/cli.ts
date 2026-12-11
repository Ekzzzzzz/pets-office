#!/usr/bin/env node
// Punto de entrada: `npx pets-office`. Los textos, en textos.ts (6 idiomas).
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

import { type Accion, arranque } from './arranque.js';
import { cargarConfig } from './config.js';
import { llaveFija } from './llave.js';
import { fotoOficina } from './oficina.js';
import { qrTerminal } from './qr.js';
import { enUrl, iniciarServidor, ipDeHost, nombreDeHost } from './servidor.js';
import { comandoServe, equipoTailscale, estadoServe } from './tailscale.js';
import { elegir, f, IDIOMAS, idiomaTerminal, TEXTOS } from './textos.js';

function main(): void {
  const argv = process.argv.slice(2);
  // El idioma va primero: la ayuda y los mensajes salen en él.
  const iLang = argv.indexOf('--lang');
  const langPedido = iLang >= 0 ? argv[iLang + 1] : undefined;
  if (iLang >= 0 && !elegir(langPedido)) throw new Error(`--lang expects one of: ${IDIOMAS.join(', ')} (got "${langPedido ?? ''}")`);
  const T = TEXTOS[idiomaTerminal(langPedido)];

  // `pets-office autostart on|off|status` (v5): el arranque con el equipo, apagado hasta que la persona lo pide
  // (`--lang` puede ir antes: `pets-office --lang es autostart on`; después de la acción lo recibe `autostart on`)
  const iCmd = iLang === 0 ? 2 : 0;
  if (argv[iCmd] === 'autostart' || argv[iCmd] === 'arranque') {
    if (argv.includes('--help') || argv.includes('-h')) return void process.stdout.write(T.ayuda);
    const ACCIONES: Record<string, Accion> = { on: 'on', off: 'off', status: 'status', activar: 'on', desactivar: 'off', estado: 'status' };
    const accion = ACCIONES[argv[iCmd + 1] ?? ''];
    if (!accion) throw new Error('autostart expects on, off or status (see --help)');
    const r = arranque({ accion, args: argv.slice(iCmd + 2), cli: fs.realpathSync(fileURLToPath(import.meta.url)), T });
    (r.ok ? console.log : console.error)(r.texto);
    if (!r.ok) process.exitCode = 1;
    return;
  }

  let puerto: number | undefined;
  let host: string | undefined;
  // `pets-office phone` (v5): el link fijo del celular por `tailscale serve`, sin llave
  let celular = argv[0] === 'phone' || argv[0] === 'celular';
  if (celular) argv.shift();
  let dueno: string | undefined;
  let publico = 4747;
  let rotar = false;
  const nombres: string[] = [];
  let archivo: string | undefined;
  let minutos: number | undefined;
  let unaVez = false;
  const cuentasCli: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const sig = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`Missing value for ${a}`);
      return v;
    };
    if (a === '--help' || a === '-h') return void process.stdout.write(T.ayuda);
    else if (a === '--version') {
      const dir = path.dirname(fileURLToPath(import.meta.url));
      const pkg = JSON.parse(fs.readFileSync(path.join(dir, '..', 'package.json'), 'utf8'));
      return void console.log(pkg.version);
    } else if (a === '--port' || a === '--puerto' || a === '-p') {
      puerto = Number(sig());
      if (!Number.isInteger(puerto) || puerto < 0 || puerto > 65535) throw new Error('The port must be a number between 0 and 65535');
    } else if (a === '--public-port' || a === '--puerto-publico') {
      publico = Number(sig());
      if (!Number.isInteger(publico) || publico < 1 || publico > 65535) throw new Error('--public-port must be a number between 1 and 65535');
    } else if (a === '--phone' || a === '--celular') celular = true;
    else if (a === '--owner' || a === '--dueno') {
      dueno = sig().trim();
      if (!/^[^\s,]+$/.test(dueno)) throw new Error('--owner expects your Tailscale login, for example you@example.com');
    } else if (a === '--rotate' || a === '--rotar') rotar = true;
    else if (a === '--host') host = ipDeHost(sig());
    else if (a === '--allowed-host') nombres.push(nombreDeHost(sig()));
    else if (a === '--account' || a === '--cuenta') cuentasCli.push(sig());
    else if (a === '--config') archivo = sig();
    else if (a === '--minutes' || a === '--minutos') {
      minutos = Number(sig());
      if (!(minutos > 0) || !Number.isFinite(minutos)) throw new Error('--minutes expects a number of minutes greater than 0');
    }
    else if (a === '--lang') i++;
    else if (a === '--once' || a === '--una-vez') unaVez = true;
    else throw new Error(`Unknown option: ${a} (see --help)`);
  }

  const cfg = cargarConfig({ archivo, cuentasCli, minutos, idioma: elegir(langPedido) });
  if (unaVez) return void process.stdout.write(JSON.stringify(fotoOficina(cfg), null, 2) + '\n');

  if (celular && host) throw new Error('phone mode listens only on 127.0.0.1: use it without --host');
  if (cfg.cuentas.length === 0) console.log(T.sinCuentas);
  const dirWeb = path.join(path.dirname(fileURLToPath(import.meta.url)), 'web');

  if (celular) {
    // El nombre del equipo y su dueño salen de Tailscale (solo lectura), salvo que se den con --allowed-host y --owner.
    const equipo = nombres.length && dueno ? undefined : equipoTailscale();
    const nombre = nombres[0] ?? equipo?.nombre;
    const elDueno = dueno ?? equipo?.dueno;
    if (!nombre || !elDueno) throw new Error(T.sinTailscale);
    const local = puerto ?? 4748;
    iniciarServidor(cfg, dirWeb, local, { nombres: [nombre], dueno: elDueno, publico, puertoFijo: true }).then(
      (s) => {
        const url = publico === 443 ? `https://${nombre}/` : `https://${nombre}:${publico}/`;
        console.log(f(T.celularLink, { url }));
        console.log(f(T.celularSolo, { dueno: elDueno }));
        console.log(T.celularQr);
        console.log(qrTerminal(url));
        const comando = comandoServe(publico, s.puerto);
        const estado = estadoServe(nombre, publico, s.puerto);
        if (estado === 'listo') console.log(T.serveListo);
        else console.log(f(estado === 'falta' ? T.serveFalta : T.serveNoSe, { comando, url, puerto: s.puerto }));
        for (const c of cfg.cuentas) console.log(`   · ${c.nombre} (${c.tipo}, ${c.mascota}): ${c.carpeta}`);
        console.log(T.cerrar);
        const salir = () => s.cerrar().then(() => process.exit(0));
        process.on('SIGINT', salir);
        process.on('SIGTERM', salir);
      },
      (e: NodeJS.ErrnoException) => {
        console.error(f(T.noPude, { porque: e.code === 'EADDRINUSE' ? f(T.puertoOcupado, { puerto: local }) : e.message }));
        process.exit(1);
      },
    );
    return;
  }

  // Abierta a la red (--host o --allowed-host): la llave fija de ~/.config/pets-office/llave (--rotate la cambia).
  const abierta = Boolean(host || nombres.length);
  const fija = abierta || rotar ? llaveFija({ rotar }) : undefined;
  if (rotar && fija) console.log(f(T.llaveRotada, { archivo: fija.archivo }));
  const llave = abierta ? fija?.llave : undefined;
  iniciarServidor(cfg, dirWeb, puerto ?? 4747, { host, nombres, llave }).then(
    (s) => {
      if (abierta) {
        const base = host ? `http://${enUrl(host)}:${s.puerto}` : `http://127.0.0.1:${s.puerto}`;
        // la llave va después del #: el navegador no la manda al servidor (ni a un proxy que guarde las URL)
        console.log(f(T.abierta, { url: `${base}/#llave=${llave}` }));
        for (const n of nombres) console.log(f(T.abierta, { url: `https://${n}/#llave=${llave}` }));
        console.log(T.abreCelular);
        console.log(T.compartir);
        if (fija) console.log(f(T.llaveFija, { archivo: fija.archivo }));
        for (const n of nombres) console.log(f(T.serve, { puerto: s.puerto, host: n }));
      } else {
        console.log(`${f(T.abierta, { url: `http://127.0.0.1:${s.puerto}` })}  ${T.soloAqui}`);
      }
      for (const c of cfg.cuentas) console.log(`   · ${c.nombre} (${c.tipo}, ${c.mascota}): ${c.carpeta}`);
      console.log(T.cerrar);
      const salir = () => s.cerrar().then(() => process.exit(0));
      process.on('SIGINT', salir);
      process.on('SIGTERM', salir);
    },
    (e: NodeJS.ErrnoException) => {
      const porque = e.code === 'EADDRNOTAVAIL' ? f(T.ipAjena, { ip: host ?? '' }) : e.message;
      console.error(f(T.noPude, { porque }));
      process.exit(1);
    },
  );
}

try {
  main();
} catch (e) {
  console.error(`pets-office: ${(e as Error).message}`);
  process.exit(1);
}
