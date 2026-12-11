// Genera la hoja de mascotas y el logo del README en docs/capturas.
// Uso: node scripts/capturas-mascotas.mjs (requiere ImageMagick 7 con soporte SVG y una fuente sans).
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import ts from 'typescript';

async function cargar(nombre) {
  const fuente = readFileSync(new URL(`../src/web/${nombre}.ts`, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(fuente, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}

const { MASCOTAS, pixeles } = await cargar('sprites');
const { t } = await cargar('i18n');
const salida = new URL('../docs/capturas/', import.meta.url);
mkdirSync(salida, { recursive: true });

function rect(x, y, ancho, alto, color, radio = 0) {
  return `<rect x="${x}" y="${y}" width="${ancho}" height="${alto}" rx="${radio}" fill="${color}"/>`;
}

function dibujar(animal, x, y, escala, accesorios = []) {
  return pixeles(animal, 0, 0, accesorios).map((fila, i) =>
    fila.map((color, j) => color ? rect(x + j * escala, y + i * escala, escala, escala, color) : '').join('')
  ).join('');
}

function etiqueta(texto, x, y) {
  const seguro = texto.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  return `<text x="${x}" y="${y}" text-anchor="middle" font-family="sans-serif" font-size="15" font-weight="bold" fill="#2f2b36">${seguro}</text>`;
}

function guardar(nombre, ancho, alto, contenido) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}">${contenido}</svg>`;
  const resultado = spawnSync('magick', ['-background', 'none', '-limit', 'thread', '2', 'svg:-', '-strip', 'PNG32:-'], {
    input: svg, timeout: 15_000,
  });
  if (resultado.error) throw resultado.error;
  if (resultado.status !== 0) throw new Error(resultado.stderr.toString().trim());
  writeFileSync(new URL(nombre, salida), resultado.stdout);
}

const columnas = 6;
const anchoTarjeta = 126;
const altoTarjeta = 116;
const margen = 16;
const separacion = 12;
const filas = Math.ceil(MASCOTAS.length / columnas);
const ancho = 2 * margen + columnas * anchoTarjeta + (columnas - 1) * separacion;
const alto = 2 * margen + filas * altoTarjeta + (filas - 1) * separacion;
const tarjetas = MASCOTAS.map((animal, i) => {
  const x = margen + (i % columnas) * (anchoTarjeta + separacion);
  const y = margen + Math.floor(i / columnas) * (altoTarjeta + separacion);
  return [
    rect(x, y, anchoTarjeta, altoTarjeta, '#fffaf3', 9),
    dibujar(animal, x + 11, y + 16, 4),
    dibujar(animal, x + 82, y + 48, 2, ['gorroNavidad', 'bufanda']),
    etiqueta(t(`m_${animal}`), x + anchoTarjeta / 2, y + 102),
  ].join('');
});
guardar('mascotas.png', ancho, alto, rect(0, 0, ancho, alto, '#ede5db', 12) + tarjetas.join(''));
guardar('logo.png', 96, 96, rect(0, 0, 96, 96, '#fff2db', 18) + dibujar('gato', 8, 6, 5));
