// Pruebas del QR para la terminal (src/server/qr.ts), sin la librería de referencia.
// La comparación módulo a módulo contra la librería "qrcode" se hizo aparte (ver el informe).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { matrizQr, qrTerminal, versionQr } from '../src/server/qr.ts';

const LINK = 'https://victus.tail1234.ts.net:4747/';

// Matriz de "hola" (versión 1-M), igual módulo a módulo a la de la librería qrcode.
const HOLA = [
  '#######..##.#.#######',
  '#.....#...#.#.#.....#',
  '#.###.#.###...#.###.#',
  '#.###.#.##....#.###.#',
  '#.###.#.#####.#.###.#',
  '#.....#.##..#.#.....#',
  '#######.#.#.#.#######',
  '........#..##........',
  '#.#####.....#.#####..',
  '###.#...###.#..#.#..#',
  '.#...####..#.#..##.#.',
  '#.###..##......####..',
  '..#..##.#.##.#..#...#',
  '........##.####..#..#',
  '#######..##.#.##..##.',
  '#.....#.#######..##..',
  '#.###.#.##..#..#...#.',
  '#.###.#.#.#.#..#..#..',
  '#.###.#.##.#.#..###..',
  '#.....#...#....##.#..',
  '#######.#..#.#..#.##.',
];

const comoTexto = (m) => m.map((f) => f.map((c) => (c ? '#' : '.')).join(''));

test('la matriz de "hola" es la conocida', () => {
  assert.deepEqual(comoTexto(matrizQr('hola')), HOLA);
});

test('el tamaño es 17 + 4v y la versión es la mínima que cabe', () => {
  assert.equal(versionQr('hola'), 1);
  assert.equal(versionQr('x'.repeat(14)), 1); // 14 bytes es el máximo de 1-M
  assert.equal(versionQr('x'.repeat(15)), 2);
  assert.equal(versionQr(LINK), 3);
  assert.equal(versionQr('w'.repeat(213)), 10);
  for (const texto of ['hola', LINK, 'z'.repeat(120), 'w'.repeat(213)]) {
    const m = matrizQr(texto);
    const n = 17 + 4 * versionQr(texto);
    assert.equal(m.length, n);
    for (const fila of m) assert.equal(fila.length, n);
  }
});

test('los tres patrones de posición, la sincronía y el módulo oscuro fijo', () => {
  const m = matrizQr('z'.repeat(120));
  const n = m.length;
  for (const [x0, y0] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    for (let dy = 0; dy < 7; dy++) {
      for (let dx = 0; dx < 7; dx++) {
        const d = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
        assert.equal(m[y0 + dy][x0 + dx], d !== 2, `posición (${x0 + dx}, ${y0 + dy})`);
      }
    }
  }
  for (let i = 8; i < n - 8; i++) {
    assert.equal(m[6][i], i % 2 === 0);
    assert.equal(m[i][6], i % 2 === 0);
  }
  assert.equal(m[n - 8][8], true);
});

test('UTF-8: el texto con tildes ocupa sus bytes reales', () => {
  // 'ñ' son 2 bytes: 7 eñes = 14 bytes caben en la 1; 8 = 16 bytes ya no.
  assert.equal(versionQr('ñ'.repeat(7)), 1);
  assert.equal(versionQr('ñ'.repeat(8)), 2);
});

test('el texto demasiado largo lanza un error claro', () => {
  assert.throws(() => matrizQr('w'.repeat(214)), /demasiado largo/);
  assert.throws(() => qrTerminal('w'.repeat(500)), /demasiado largo/);
});

test('qrTerminal: líneas del mismo ancho, margen de 2 y solo medios bloques', () => {
  for (const texto of ['hola', LINK, 'z'.repeat(120)]) {
    const n = matrizQr(texto).length + 4;
    const lineas = qrTerminal(texto).split('\n');
    assert.equal(lineas.length, Math.ceil(n / 2));
    for (const l of lineas) {
      assert.equal([...l].length, n);
      assert.match(l, /^[█▀▄ ]+$/);
    }
    // Margen claro (fondo oscuro: claro = bloque): las dos primeras filas son una línea llena.
    assert.equal(lineas[0], '█'.repeat(n));
  }
});

test('qrTerminal reproduce la matriz (claro = bloque, oscuro = espacio)', () => {
  const m = matrizQr(LINK);
  const lineas = qrTerminal(LINK).split('\n').map((l) => [...l]);
  for (let y = 0; y < m.length; y++) {
    for (let x = 0; x < m.length; x++) {
      const c = lineas[Math.floor((y + 2) / 2)][x + 2];
      const claro = (y + 2) % 2 === 0 ? c === '█' || c === '▀' : c === '█' || c === '▄';
      assert.equal(claro, !m[y][x], `módulo (${x}, ${y})`);
    }
  }
});
