// v3 (pieza 5): la tele de la sala da noticias de datos reales de la oficina (nada inventado).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { cambiarIdioma } from '../src/web/i18n.ts';
import { cinta, titulares } from '../src/web/noticias.ts';

let n = 0;
const ag = (proyecto, estado, extra = {}) => ({
  id: `a${++n}`, cuenta: 'Claude', cuentaId: 'claude', tipo: 'claude', proyecto, estado,
  ultimaActividad: new Date(Date.UTC(2026, 0, 1, 0, n)).toISOString(), pasos: [], fuente: 'x', ...extra,
});
const foto = (agentes) => ({ generado: '', cuentas: [], agentes });

test('v3: los titulares cuentan lo que pasa de verdad', () => {
  cambiarIdioma('en');
  const ts = titulares(foto([ag('tienda', 'trabajando'), ag('tienda', 'pensando'), ag('blog', 'trabajando'), ag('blog', 'esperando'), ag('blog', 'termino'), ag('datos', 'sin_cupo', { cupo: { usadoPct: 100, renueva: '2026-12-10T08:10:00Z' } })]));
  assert.ok(ts.some((t) => t.startsWith('3 pets working')), ts.join(' | '));
  assert.ok(ts.includes('1 waiting for you'), ts.join(' | '));
  assert.ok(ts.some((t) => t.startsWith('1 out of quota · quota back at')), ts.join(' | '));
  assert.ok(ts.some((t) => t.startsWith('1 finished')), ts.join(' | '));
  assert.ok(ts.includes('Busiest project: tienda'), ts.join(' | '));
});

test('v3: sin agentes la tele no inventa: dice que es un día tranquilo', () => {
  cambiarIdioma('en');
  assert.deepEqual(titulares(foto([])), ['A quiet day at the office']);
});

test('v3: los titulares salen en el idioma elegido y los proyectos no se traducen', () => {
  cambiarIdioma('es');
  const ts = titulares(foto([ag('tienda', 'trabajando')]));
  assert.ok(ts.includes('El proyecto con más trabajo: tienda'), ts.join(' | '));
  cambiarIdioma('en');
});

test('v3: la cinta de abajo lista cada proyecto con cuántos trabajan', () => {
  assert.equal(cinta(foto([ag('tienda', 'trabajando'), ag('tienda', 'termino'), ag('blog', 'pensando')])), 'TIENDA 1 · BLOG 1');
});
