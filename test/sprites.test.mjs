// v4: las mascotas aprobadas se ven igual, píxel por píxel, cuando nadie elige nada.
// v5: las marcas de siempre pasaron a ser accesorios (MARCAS); la huella se tomó con el dibujo de la v4 (be6e7e5),
// cuando la marca salía del rol: con la marca puesta como accesorio, todo tiene que dar lo mismo.
// v5 (especies): la corbata se rediseñó y el pingüino tiene un solo color. La huella de abajo se tomó con el dibujo de
// d1b6a58 (antes de esos dos cambios) dejando fuera la corbata y los otros tonos del pingüino: todo lo demás sigue igual.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { test } from 'node:test';

import { marcasDe, pixeles } from '../src/web/sprites.ts';

// 10 animales × 6 roles, el hámster de Codex y el pingüino del CEO; 4 tonos, 3 pasos y 10 juegos de accesorios de la v4.
const HUELLA_V4_SIN_CORBATA = '8310aae872f6143dea62c597e0a22de0303f28e0eda917d7dbf69d29e422f486';
const ANIMALES = ['gato', 'perro', 'conejo', 'zorro', 'oso', 'panda', 'mapache', 'buho', 'pollito', 'rana'];
const ROLES = ['ninguno', 'ceo', 'gerente', 'jefe', 'codex', 'gemini'];
const JUEGOS = [[], ['gorroNavidad'], ['bufanda'], ['sueter'], ['gorro'], ['audifonos'], ['corbatin'], ['gorroNavidad', 'bufanda'], ['sueter', 'gorro', 'corbatin'], ['bufanda', 'sueter', 'audifonos']];

test('v5: con su marca puesta como accesorio, cada mascota (y lo guardado en la v4) se ve como en la v4, píxel por píxel', () => {
  const combos = [];
  for (const a of ANIMALES) for (const rol of ROLES) combos.push([a, rol]);
  combos.push(['hamster', 'codex'], ['pinguino', 'ceo']);
  const h = crypto.createHash('sha256');
  for (const [a, rol] of combos)
    for (const tono of [0, 1, 2, 3])
      for (const paso of [0, 1, 2])
        for (const acc of JUEGOS) {
          // en la v4 el pingüino no se vestía: ahí solo cuenta el CEO sin accesorios (y en la v5, solo su azul marino)
          h.update(JSON.stringify(a === 'pinguino' && (acc.length || tono) ? null : pixeles(a, tono, paso, [...marcasDe(rol).filter((m) => m !== 'corbata'), ...acc])));
          if (!acc.length) assert.deepEqual(pixeles(a, tono, paso, []), pixeles(a, tono, paso), 'una lista vacía no cambia nada');
        }
  assert.equal(h.digest('hex'), HUELLA_V4_SIN_CORBATA);
});

test('v5 especies: el pingüino tiene un solo color, el azul marino de siempre, con cualquier tono', () => {
  const marino = pixeles('pinguino', 0);
  assert.ok(marino.flat().includes('#2f3d62'), 'el azul marino');
  for (const tono of [1, 2, 3, 7]) for (const paso of [0, 1, 2]) assert.deepEqual(pixeles('pinguino', tono, paso, ['corona']), pixeles('pinguino', 0, paso, ['corona']), `tono ${tono}`);
});

test('v5 especies: la corbata nueva tiene cuello, nudo, brillo, pisacorbatas y punta, y la punta no se pierde al caminar', () => {
  const colores = { C: '#d64545', T: '#962c3a', Z: '#ff9a8a', Y: '#f2c14e', Q: '#ffffff' };
  for (const a of ['gato', 'perro', 'pinguino', 'hamster', 'conejo', 'zorro', 'oso', 'panda', 'mapache', 'buho', 'pollito', 'rana'])
    for (const paso of [0, 1, 2]) {
      const sin = pixeles(a, 0, paso);
      const con = pixeles(a, 0, paso, ['corbata']);
      const nuevos = new Set(con.flat().filter((c, i) => c !== sin.flat()[i]));
      for (const k of ['C', 'T', 'Z', 'Y']) assert.ok(nuevos.has(colores[k]), `${a} paso ${paso}: falta ${k}`);
      // la punta (el nudo y la punta son del mismo rojo oscuro) está en la última fila con corbata
      const filas = con.map((f, y) => (f.some((c, x) => c !== sin[y][x]) ? y : -1)).filter((y) => y >= 0);
      assert.ok(filas.length >= 5, `${a}: la corbata tiene al menos 5 filas`);
      const punta = filas.at(-1);
      assert.deepEqual(con[punta].slice(7, 9), [colores.T, colores.T], `${a} paso ${paso}: la punta`);
      // centrada: no pinta fuera de las columnas del medio
      assert.ok(filas.every((y) => con[y].every((c, x) => c === sin[y][x] || (x >= 6 && x <= 9))), `${a}: la corbata se sale del centro`);
    }
  // el cuello de la camisa se ve en los que tienen cuello (no en el pingüino, que tiene el pecho blanco)
  assert.ok(pixeles('gato', 0, 0, ['corbata']).flat().includes(colores.Q));
  // revisión de Codex: con el suéter, la corbata va encima y se ve entera (sin importar el orden)
  for (const a of ['gato', 'pinguino', 'hamster']) {
    const sola = pixeles(a, 0, 0, ['corbata']);
    for (const orden of [['sueter', 'corbata'], ['corbata', 'sueter']]) {
      const con = pixeles(a, 0, 0, orden);
      sola.forEach((f, y) => f.forEach((c, x) => (x >= 6 && x <= 9 && c !== pixeles(a, 0, 0)[y][x] ? assert.equal(con[y][x], c, `${a} ${orden}: (${x},${y})`) : 0)));
    }
  }
});
