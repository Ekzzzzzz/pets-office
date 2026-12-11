// v5: los íconos de la pantalla de inicio (manifest y apple-touch-icon), dibujados con la misma mascota de la
// oficina (el gato de Claude, en su mesa de jefe), sin navegador. Se guardan en src/web/public/ y van en el paquete.
// Uso: node scripts/icono.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

import { pixeles } from '../src/web/sprites.ts';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SALIDA = path.join(RAIZ, 'src', 'web', 'public');
const FONDO = '#14161d'; // el --fondo de la página
const PISO = '#2c3040';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** CRC32 de PNG. */
const TABLA = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = TABLA[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function trozo(tipo, datos) {
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  const td = Buffer.concat([Buffer.from(tipo), datos]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([largo, td, crc]);
}

/** Un PNG RGB opaco (iOS pinta de negro lo transparente). `color(x, y)` devuelve [r, g, b]. */
function png(lado, color) {
  const filas = [];
  for (let y = 0; y < lado; y++) {
    const fila = Buffer.alloc(1 + lado * 3);
    for (let x = 0; x < lado; x++) fila.set(color(x, y), 1 + x * 3);
    filas.push(fila);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(lado, 0);
  ihdr.writeUInt32BE(lado, 4);
  ihdr.set([8, 2, 0, 0, 0], 8); // 8 bits, RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    trozo('IHDR', ihdr),
    trozo('IDAT', zlib.deflateSync(Buffer.concat(filas), { level: 9 })),
    trozo('IEND', Buffer.alloc(0)),
  ]);
}

/** La mascota de 16×16 escalada al centro, con un piso debajo; `escala` deja margen para el recorte redondo. */
function icono(lado, escala) {
  const px = pixeles('gato', 0, 0, ['lentes']);
  const tam = 16 * escala;
  const x0 = Math.floor((lado - tam) / 2);
  const y0 = Math.floor((lado - tam) / 2);
  const piso = y0 + tam - Math.floor(escala / 2);
  return png(lado, (x, y) => {
    const cx = Math.floor((x - x0) / escala);
    const cy = Math.floor((y - y0) / escala);
    const c = cx >= 0 && cx < 16 && cy >= 0 && cy < 16 ? px[cy][cx] : '';
    if (c) return rgb(c);
    return rgb(y >= piso && y < piso + escala * 2 && x >= x0 - escala && x < x0 + tam + escala ? PISO : FONDO);
  });
}

fs.mkdirSync(SALIDA, { recursive: true });
// 180: apple-touch-icon; 192 y 512: manifest (el de 512 con más margen, sirve también como "maskable")
for (const [lado, escala] of [[180, 9], [192, 10], [512, 22]]) {
  fs.writeFileSync(path.join(SALIDA, `icono-${lado}.png`), icono(lado, escala));
}
console.log(`íconos en ${path.relative(RAIZ, SALIDA)}`);
