// Pruebas de los comportamientos de la v2: cada uno se enciende con un dato real de la sesión, y solo con él.
// Node ≥ 22.18 carga el .ts directo (le quita los tipos).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { actividad, duracion, senales } from '../src/web/senales.ts';

const AHORA = Date.UTC(2026, 11, 10, 12, 0);
const hace = (min) => new Date(AHORA - min * 60_000).toISOString();
const ag = (extra = {}) => ({
  id: 'a', cuenta: 'Claude', cuentaId: 'claude', tipo: 'claude', proyecto: 'tienda', estado: 'trabajando',
  ultimaActividad: hace(0), pasos: [], fuente: 'x', ...extra,
});

test('comportamiento 1: la herramienta que usa decide qué se ve en su monitor', () => {
  assert.equal(actividad('Bash'), 'comando');
  assert.equal(actividad('exec_command'), 'comando');
  assert.equal(actividad('Edit'), 'edita');
  assert.equal(actividad('apply_patch'), 'edita');
  assert.equal(actividad('Grep'), 'lee');
  assert.equal(actividad('WebSearch'), 'web');
  assert.equal(actividad('Task'), 'delega');
  assert.equal(actividad('wait_agent'), 'espera_ayudante');
  assert.equal(actividad('algo_nuevo'), 'otra');
  assert.equal(senales(ag({ herramienta: 'Read' }), AHORA).actividad, 'lee');
  assert.equal(senales(ag({ estado: 'pensando', herramienta: 'Read' }), AHORA).actividad, undefined, 'solo mientras trabaja');
});

test('comportamiento 2: si le falló un comando, humo en el monitor (solo mientras sigue en su mesa)', () => {
  const falla = { etiqueta: 'v_comando', texto: 'Exit code 1' };
  assert.deepEqual(senales(ag({ error: falla }), AHORA).error, falla);
  assert.deepEqual(senales(ag({ estado: 'pensando', error: falla }), AHORA).error, falla);
  assert.equal(senales(ag({ estado: 'termino', error: falla }), AHORA).error, undefined, 'en el café ya no hay humo');
  assert.equal(senales(ag(), AHORA).error, undefined);
});

test('comportamiento 3: muchas ediciones seguidas (3 o más) hacen volar papeles', () => {
  assert.equal(senales(ag({ racha: 2 }), AHORA).racha, 0);
  assert.equal(senales(ag({ racha: 3 }), AHORA).racha, 3);
  assert.equal(senales(ag({ racha: 7, estado: 'termino' }), AHORA).racha, 0);
});

test('comportamiento 4: cuánto lleva en el encargo: una taza por media hora y bostezos después de hora y media', () => {
  const s = (min, estado = 'trabajando') => senales(ag({ desde: hace(min), estado }), AHORA);
  assert.deepEqual([s(10).tazas, s(30).tazas, s(95).tazas, s(500).tazas], [0, 1, 3, 4]);
  assert.equal(s(89).cansado, false);
  assert.equal(s(90).cansado, true);
  assert.equal(s(200, 'termino').tazas, 0, 'en el café no se cuentan');
  assert.equal(s(200, 'sin_cupo').cansado, false, 'el que duerme no bosteza');
  assert.equal(duracion(80), '1 h 20 min');
  assert.equal(duracion(35), '35 min');
});

test('comportamiento 5: el cupo casi lleno (80 % o más, sin acabarse) pone la batería y el sudor', () => {
  assert.equal(senales(ag({ cupo: { usadoPct: 79 } }), AHORA).cupoBajo, undefined);
  assert.equal(senales(ag({ cupo: { usadoPct: 85 } }), AHORA).cupoBajo, 85);
  assert.equal(senales(ag({ cupo: { usadoPct: 100 } }), AHORA).cupoBajo, undefined, 'sin cupo ya duerme, no suda');
  assert.equal(senales(ag({ cupo: { usadoPct: 90, renueva: hace(5) } }), AHORA).cupoBajo, undefined, 'el cupo ya se renovó');
  assert.equal(senales(ag({ cupo: { usadoPct: 90, renueva: hace(-30) } }), AHORA).cupoBajo, 90);
});

test('comportamiento 6: si te espera hace más de 3 minutos, levanta la mano y salta', () => {
  assert.equal(senales(ag({ estado: 'esperando', ultimaActividad: hace(2) }), AHORA).esperaLarga, false);
  assert.equal(senales(ag({ estado: 'esperando', ultimaActividad: hace(4) }), AHORA).esperaLarga, true);
  assert.equal(senales(ag({ estado: 'trabajando', ultimaActividad: hace(4) }), AHORA).esperaLarga, false);
});
