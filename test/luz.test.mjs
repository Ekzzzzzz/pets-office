// v3: día y noche por la hora local, sin botón; atardecer y amanecer suaves (decisión del dueño, 10-dic).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cielo, crepusculo, nocheA } from '../src/web/luz.ts';

const a = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return nocheA(new Date(2026, 11, 10, h, m));
};

test('v3: de día a mediodía, noche plena a medianoche', () => {
  assert.equal(a('12:00'), 0);
  assert.equal(a('00:00'), 1);
  assert.equal(a('03:30'), 1);
  assert.equal(a('17:29'), 0);
});

test('v3: a las 18:00 ya empezó la noche (mitad del atardecer) y a las 18:30 es plena', () => {
  assert.ok(a('18:00') > 0.4 && a('18:00') < 0.6, String(a('18:00')));
  assert.ok(crepusculo(a('18:00')));
  assert.equal(a('18:30'), 1);
});

test('v3: el amanecer es suave y a las 06:30 ya es de día', () => {
  assert.ok(a('05:45') > a('06:00') && a('06:00') > a('06:15'));
  assert.equal(a('06:30'), 0);
});

test('v3: sin saltos: minuto a minuto la noche cambia poco', () => {
  for (let m = 0; m < 24 * 60; m++) {
    const d = Math.abs(nocheA(new Date(2026, 0, 1, 0, m)) - nocheA(new Date(2026, 0, 1, 0, m + 1)));
    assert.ok(d < 0.03, `salto a los ${m} min: ${d}`);
  }
});

test('v3: el cielo cambia de color con la noche', () => {
  assert.notEqual(cielo(0).arriba, cielo(1).arriba);
  assert.notEqual(cielo(0.5).abajo, cielo(0).abajo);
  for (const n of [0, 0.25, 0.5, 0.75, 1]) assert.match(cielo(n).arriba, /^#[0-9a-f]{6}$/);
});

test('v3 (pieza 5): el atardecer se ve dorado y pasa a la noche sin saltos; la noche plena no cambia', async () => {
  const { velo } = await import('../src/web/luz.ts');
  assert.ok(velo(a('18:00')).calido > 0.9, 'a las 18:00 la luz es dorada');
  assert.ok(velo(a('05:55')).calido > 0.5, 'el amanecer también');
  assert.equal(velo(0).calido, 0);
  assert.equal(velo(1).calido, 0);
  assert.equal(velo(1).azul, 0.45);
  assert.equal(velo(0).azul, 0);
  for (let i = 0; i < 100; i++) {
    const x = velo(i / 100);
    const y = velo((i + 1) / 100);
    assert.ok(Math.abs(x.calido - y.calido) < 0.05 && Math.abs(x.azul - y.azul) < 0.02, `salto en ${i / 100}`);
  }
});
