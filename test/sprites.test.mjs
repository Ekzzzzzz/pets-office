// v4: las mascotas aprobadas se ven igual, píxel por píxel, cuando nadie elige nada.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { test } from 'node:test';

import { pixeles } from '../src/web/sprites.ts';

// La huella de todas las mascotas de la v3 (6 animales × 4 tonos × 5 roles × 3 pasos), tomada antes de la v4.
const HUELLA_V3 = 'e22286e5fd5841d63b32b166e6b42fb78d7f2fb04397c6a02ef76cc66c329e49';

test('v4: sin accesorios, las 6 mascotas de la v3 son las mismas, píxel por píxel', () => {
  const h = crypto.createHash('sha256');
  for (const a of ['gato', 'perro', 'pinguino', 'hamster', 'conejo', 'zorro'])
    for (const tono of [0, 1, 2, 3])
      for (const rol of ['ninguno', 'ceo', 'gerente', 'jefe', 'codex'])
        for (const paso of [0, 1, 2]) {
          h.update(JSON.stringify(pixeles(a, tono, rol, paso)));
          assert.deepEqual(pixeles(a, tono, rol, paso, []), pixeles(a, tono, rol, paso), 'una lista vacía no cambia nada');
        }
  assert.equal(h.digest('hex'), HUELLA_V3);
});
