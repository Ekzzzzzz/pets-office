// v3 (pieza 5): los muebles en pixel art llevan contorno automático, como en la maqueta 5.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { contorno, Dibujo, K } from '../src/web/arte.ts';

test('v3: el contorno rodea lo pintado y no toca lo de adentro ni las esquinas', () => {
  const d = new Dibujo(5, 5).r(1, 1, 3, 3, '#abcdef');
  const g = contorno(d.g);
  // lo pintado sigue igual
  for (let j = 1; j < 4; j++) for (let i = 1; i < 4; i++) assert.equal(g[j][i], '#abcdef');
  // los lados pasan al color del contorno
  for (const [i, j] of [
    [2, 0],
    [0, 2],
    [4, 2],
    [2, 4],
  ])
    assert.equal(g[j][i], K, `(${i},${j})`);
  // las esquinas (solo diagonales) quedan vacías: el contorno es de 4 vecinos, como en la maqueta
  for (const [i, j] of [
    [0, 0],
    [4, 0],
    [0, 4],
    [4, 4],
  ])
    assert.equal(g[j][i], '', `(${i},${j})`);
});

test('v3: el contorno no cambia la matriz original y respeta el borde', () => {
  const d = new Dibujo(3, 2).p(0, 0, '#111111');
  const g = contorno(d.g, '#000000');
  assert.equal(d.g[0][1], '', 'la original no se toca');
  assert.equal(g[0][1], '#000000');
  assert.equal(g[1][0], '#000000');
  assert.equal(g[1][1], '');
  assert.equal(g.length, 2);
  assert.equal(g[0].length, 3);
});
