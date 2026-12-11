// Pruebas del plano v2: la oficina crece con los proyectos sin que nadie se cambie de sitio sin motivo.
// Node ≥ 22.18 carga el .ts directo (le quita los tipos).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { camino, memoriaNueva, plano, puestoVigilancia, salaDe, TITULO_SALA_Y, trasladar } from '../src/web/plano.ts';

let n = 0;
const ag = (proyecto, estado, extra = {}) => ({
  id: `a${++n}`, cuenta: 'Claude', cuentaId: 'claude', tipo: 'claude', proyecto, estado,
  ultimaActividad: new Date(Date.UTC(2026, 0, 1, 0, n)).toISOString(), pasos: [], fuente: 'x', ...extra,
});
const foto = (agentes) => ({ generado: '', cuentas: [{ id: 'claude', nombre: 'Claude', tipo: 'claude', mascota: 'gato', carpeta: '' }], agentes });

test('v2: un departamento por proyecto, y lo que sobra queda libre', () => {
  const p = plano(foto([ag('tienda', 'trabajando'), ag('blog', 'pensando')]));
  const deptos = p.salas.filter((s) => s.tipo === 'depto').map((s) => s.nombre);
  assert.deepEqual(deptos.sort(), ['blog', 'tienda']);
  assert.ok(p.salas.some((s) => s.tipo === 'libre'));
  for (const t of ['cocina', 'comedor', 'sala']) assert.ok(p.salas.some((s) => s.tipo === t), t);
});

test('v5: el monitor y la laptop de vigilancia quedan debajo del letrero del CEO', () => {
  for (const opciones of [{}, { anchoMax: 960 }]) {
    const ceo = plano(foto([]), memoriaNueva(), opciones).salas.find((s) => s.tipo === 'ceo');
    const { my, ly } = puestoVigilancia(ceo);
    const baseDelTitulo = ceo.y + TITULO_SALA_Y;
    assert.ok(my - 2 > baseDelTitulo + 1, 'el marco del monitor libra la sombra del letrero');
    assert.ok(ly - 2 > baseDelTitulo + 1, 'el marco de la laptop libra la sombra del letrero');
  }
});

test('v2: si llega un proyecto o un agente nuevo, los demás no se cambian de sitio', () => {
  const mem = memoriaNueva();
  const base = [ag('tienda', 'trabajando'), ag('tienda', 'trabajando'), ag('blog', 'trabajando'), ag('tienda', 'termino'), ag('tienda', 'termino'), ag('blog', 'termino')];
  const antes = plano(foto(base), mem);
  // llega un proyecto nuevo (el más reciente), otro agente a tienda y uno más termina
  const despues = plano(foto([...base, ag('landing', 'trabajando'), ag('tienda', 'trabajando'), ag('blog', 'termino')]), mem);
  for (const a of base) assert.deepEqual(despues.lugares.get(a.id), antes.lugares.get(a.id), `${a.id} (${a.estado}) se movió`);
});

test('v2: el ping-pong es de a dos; si hay uno solo, mira el celular', () => {
  const uno = plano(foto([ag('tienda', 'termino')]));
  assert.deepEqual([...uno.lugares.values()].map((l) => l.pose), ['celular']);
  const tres = plano(foto([ag('tienda', 'termino'), ag('tienda', 'termino'), ag('tienda', 'termino')]));
  assert.equal([...tres.lugares.values()].filter((l) => l.pose === 'pingpong').length, 2);
});

test('v2: para cambiar de sala se camina por las puertas y el pasillo', () => {
  const a = ag('tienda', 'trabajando');
  const p = plano(foto([a, ag('tienda', 'termino'), ag('tienda', 'termino'), ag('tienda', 'termino')]));
  const desde = p.lugares.get(a.id);
  const ruta = camino(p, desde, p.cafetera);
  // cada tramo se queda dentro de una sala o del pasillo: nunca cruza de una sala a otra directo
  let antes = salaDe(p, desde);
  for (const q of ruta) {
    const ahora = salaDe(p, q);
    if (antes && ahora) assert.equal(ahora, antes, `cruzó la pared de ${antes} a ${ahora}`);
    antes = ahora;
  }
  assert.equal(salaDe(p, ruta.at(-1)), 'cocina');
});

// --- Mucha gente: 30 agentes falsos en 6 proyectos ---------------------------------------------

const ESTADOS = ['trabajando', 'trabajando', 'pensando', 'esperando', 'sin_cupo', 'termino'];
function treinta() {
  const out = [];
  for (let p = 0; p < 6; p++)
    for (let k = 0; k < 5; k++) out.push(ag(`proyecto-${p}`, ESTADOS[(p + k) % ESTADOS.length], { tipo: k === 4 ? 'codex' : 'claude' }));
  return out;
}
const MODOS = [
  ['a lo ancho (escritorio)', {}],
  ['angosto (celular)', { anchoMax: 960 }],
  ['más angosto de lo que cabe', { anchoMax: 500 }],
];
const PET = 48;
const pisa = (l) => ({ x: l.x + PET / 2, y: l.y + PET - 4 });

/** Dónde pisa alguien: el id de la sala, 'pasillo' (pasillos y escalera) o 'fuera' (dentro de una pared o fuera del dibujo). */
function zona(p, q) {
  const s = p.salas.find((s) => q.x >= s.x && q.x < s.x + s.w && q.y >= s.y && q.y < s.y + s.h);
  if (s) return s.id;
  const en = (r) => r && q.x >= r.x && q.x <= r.x + r.w && q.y >= r.y && q.y <= r.y + r.h;
  return p.pasillos.some(en) || en(p.pozo) ? 'pasillo' : 'fuera';
}

/** Recorre un camino de a 2 px: solo se pasa de una sala al pasillo por la puerta, y nunca de sala a sala. */
function revisarCamino(p, desde, ruta, quien) {
  let ant = pisa(desde);
  let zAnt = zona(p, ant);
  for (const punto of ruta) {
    const fin = pisa(punto);
    const n = Math.max(1, Math.ceil(Math.hypot(fin.x - ant.x, fin.y - ant.y) / 2));
    for (let i = 1; i <= n; i++) {
      const q = { x: ant.x + ((fin.x - ant.x) * i) / n, y: ant.y + ((fin.y - ant.y) * i) / n };
      const z = zona(p, q);
      assert.notEqual(z, 'fuera', `${quien} pisa fuera de las salas en (${q.x}, ${q.y})`);
      if (z !== zAnt) {
        assert.ok(z === 'pasillo' || zAnt === 'pasillo', `${quien} atravesó la pared de ${zAnt} a ${z}`);
        const s = p.salas.find((s) => s.id === (z === 'pasillo' ? zAnt : z));
        assert.ok(Math.abs(q.x - s.puertaX) <= 26, `${quien} salió de ${s.id} por la pared, no por la puerta (x=${q.x}, puerta=${s.puertaX})`);
      }
      zAnt = z;
    }
    ant = fin;
  }
}

for (const [modo, op] of MODOS) {
  test(`v2, mucha gente (${modo}): 30 agentes en 6 proyectos, nadie flota ni se encima, y lo que no cabe se cuenta`, () => {
    const ags = treinta();
    const p = plano(foto(ags), memoriaNueva(), op);
    if (op.anchoMax) assert.ok(p.W <= Math.max(op.anchoMax, 900), `el plano angosto mide ${p.W}`);
    // la fila de la máquina y la del agua: dentro de la cocina y sin encimarse
    const fila = [p.cafetera, ...p.maquinas, ...p.aguas];
    const cocina = p.salas.find((s) => s.id === 'cocina');
    for (const [i, a] of fila.entries()) {
      const q = pisa(a);
      assert.ok(q.x - 16 >= cocina.x && q.x + 16 <= cocina.x + cocina.w && q.y >= cocina.y + 56 && q.y <= cocina.y + cocina.h - 4, `el lugar ${i} de la cocina queda fuera`);
      for (const b of fila.slice(i + 1)) assert.ok(Math.abs(a.x - b.x) >= 40 || Math.abs(a.y - b.y) >= 40, 'dos lugares de la cocina se enciman');
    }
    assert.equal(p.salas.filter((s) => s.tipo === 'depto').length, 6);
    const sobran = [...p.sobran.values()].reduce((a, b) => a + b, 0);
    assert.equal(p.lugares.size + sobran, ags.length, 'cada agente tiene lugar o cuenta en el "+N más"');
    // las salas no se pisan entre ellas ni con la escalera
    const cajas = [...p.salas, ...(p.pozo ? [{ id: 'pozo', ...p.pozo }] : [])];
    for (const a of cajas)
      for (const b of cajas)
        if (a !== b) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `${a.id} se encima con ${b.id}`);
    // cada uno dentro de su sala, con los pies en el piso (no en la pared del fondo)
    const todos = [...p.lugares.entries(), ['CEO', p.ceo]];
    for (const [id, l] of todos) {
      const s = p.salas.find((x) => x.id === l.sala);
      const q = pisa(l);
      assert.ok(q.x - 16 >= s.x && q.x + 16 <= s.x + s.w, `${id} se sale por el lado de ${s.id}`);
      assert.ok(q.y >= s.y + 56 && q.y <= s.y + s.h - 4, `${id} flota o se sale de ${s.id} (pisa en y=${q.y}, sala ${s.y}–${s.y + s.h})`);
    }
    // nadie encima de otro
    for (let i = 0; i < todos.length; i++)
      for (let j = i + 1; j < todos.length; j++) {
        const [ia, a] = todos[i];
        const [ib, b] = todos[j];
        assert.ok(Math.abs(a.x - b.x) >= 40 || Math.abs(a.y - b.y) >= 40, `${ia} y ${ib} quedan uno encima del otro`);
      }
  });

  test(`v2, mucha gente (${modo}): todos los caminos van por puertas, pasillos y escalera`, () => {
    const ags = treinta();
    const p = plano(foto(ags), memoriaNueva(), op);
    const llegada = { x: p.ascensor.x - PET / 2, y: p.ascensor.y - PET + 4 };
    const destinos = [p.cafetera, ...p.maquinas, ...p.aguas, p.ceo, ...p.lugares.values()];
    for (const [id, l] of [...p.lugares, ['CEO', p.ceo]]) {
      revisarCamino(p, llegada, camino(p, llegada, l), `${id} (desde el ascensor)`);
      for (const d of destinos.slice(0, 10)) revisarCamino(p, l, camino(p, l, d), `${id} (hacia ${d.sala})`);
      for (const d of [...p.maquinas, ...p.aguas]) revisarCamino(p, d, camino(p, d, l), `${id} (volviendo de la cocina)`);
    }
    // a mitad de camino (en un pasillo cualquiera o en la escalera) también se llega bien
    for (const pa of p.pasillos) {
      const medio = { x: p.W / 3 - PET / 2, y: pa.camino - PET + 4 };
      for (const l of [...p.lugares.values()].slice(0, 8)) revisarCamino(p, medio, camino(p, medio, l), 'alguien en el pasillo');
    }
  });
}

test('v2, celular: el plano angosto pasa los departamentos a otros pisos, con escalera', () => {
  const p = plano(foto(treinta()), memoriaNueva(), { anchoMax: 960 });
  assert.ok(p.pasillos.length >= 2, 'con 6 proyectos debería haber más de un piso');
  assert.ok(p.pozo, 'falta la escalera');
  assert.ok(p.H / p.W < 2, `demasiado alto para verlo entero (${p.W}×${p.H})`);
  for (const s of p.salas.filter((s) => s.arriba)) assert.ok(s.x + s.w <= p.pozo.x, `${s.id} tapa la escalera`);
});

test('v2: si no caben en las mesas, el resto se cuenta en "+N más"', () => {
  const muchos = Array.from({ length: 40 }, () => ag('enorme', 'trabajando'));
  const p = plano(foto(muchos), memoriaNueva(), { anchoMax: 960 });
  const s = p.salas.find((x) => x.tipo === 'depto');
  assert.equal(p.sobran.get(s.id), 40 - s.mesas.length);
  const cafe = Array.from({ length: 30 }, () => ag('tienda', 'termino'));
  const q = plano(foto(cafe));
  assert.ok(q.sobran.get('sala') > 0);
  assert.equal(q.lugares.size + q.sobran.get('sala'), 30);
});

for (const [modo, op] of MODOS.slice(0, 2)) {
  test(`v2 (${modo}): si un departamento crece, la gente de los otros se mueve con su sala, no camina por paredes`, () => {
    const mem = memoriaNueva();
    const base = [ag('A', 'trabajando'), ag('B', 'trabajando'), ag('B', 'pensando'), ag('C', 'trabajando')];
    const antes = plano(foto(base), mem, op);
    // A pasa de 1 a 10 agentes activos: crece y empuja a B y C (en el celular, incluso a otro piso)
    const despues = plano(foto([...base, ...Array.from({ length: 9 }, () => ag('A', 'trabajando'))]), mem, op);
    for (const a of base) {
      const l0 = antes.lugares.get(a.id);
      const l1 = despues.lugares.get(a.id);
      // queda en su sala: desde ahí va directo a su mesa, sin cruzar paredes
      assert.equal(salaDe(despues, trasladar(antes, despues, l0)), l1.sala, `${a.proyecto}: ${a.id} quedó fuera de su sala`);
      // y en los departamentos que no crecieron, justo en su mesa
      if (a.proyecto !== 'A') assert.deepEqual(trasladar(antes, despues, l0), { x: l1.x, y: l1.y }, `${a.proyecto}: ${a.id} no quedó en su mesa`);
    }
  });
}

test('v2: a lo ancho, la oficina sigue igual que antes (un piso, 800 de alto)', () => {
  const p = plano(foto([ag('tienda', 'trabajando')]));
  assert.equal(p.H, 800);
  assert.equal(p.pasillos.length, 1);
  assert.equal(p.pozo, undefined);
  assert.equal(p.pasillos[0].camino, 372);
});
