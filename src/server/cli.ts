#!/usr/bin/env node
// Punto de entrada: `npx pets-office`. Los textos, en textos.ts (6 idiomas).
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

import { cargarConfig } from './config.js';
import { fotoOficina } from './oficina.js';
import { enUrl, iniciarServidor, ipDeHost, nombreDeHost } from './servidor.js';
import { elegir, f, IDIOMAS, idiomaTerminal, TEXTOS } from './textos.js';

function main(): void {
  const argv = process.argv.slice(2);
  // El idioma va primero: la ayuda y los mensajes salen en él.
  const iLang = argv.indexOf('--lang');
  const langPedido = iLang >= 0 ? argv[iLang + 1] : undefined;
  if (iLang >= 0 && !elegir(langPedido)) throw new Error(`--lang expects one of: ${IDIOMAS.join(', ')} (got "${langPedido ?? ''}")`);
  const T = TEXTOS[idiomaTerminal(langPedido)];

  let puerto = 4747;
  let host: string | undefined;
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
    } else if (a === '--host') host = ipDeHost(sig());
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

  if (cfg.cuentas.length === 0) console.log(T.sinCuentas);
  const dirWeb = path.join(path.dirname(fileURLToPath(import.meta.url)), 'web');
  // Abierta a la red (--host o --allowed-host): una llave nueva en cada arranque; el enlace viejo deja de servir al cerrar.
  const abierta = Boolean(host || nombres.length);
  const llave = abierta ? crypto.randomBytes(24).toString('base64url') : undefined;
  iniciarServidor(cfg, dirWeb, puerto, { host, nombres, llave }).then(
    (s) => {
      if (abierta) {
        const base = host ? `http://${enUrl(host)}:${s.puerto}` : `http://127.0.0.1:${s.puerto}`;
        // la llave va después del #: el navegador no la manda al servidor (ni a un proxy que guarde las URL)
        console.log(f(T.abierta, { url: `${base}/#llave=${llave}` }));
        for (const n of nombres) console.log(f(T.abierta, { url: `https://${n}/#llave=${llave}` }));
        console.log(T.abreCelular);
        console.log(T.compartir);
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
