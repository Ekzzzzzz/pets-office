// v4: "Hazla tuya" (mascota y accesorios por cuenta, paquete navideño) y el sonido apagado al abrir.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { DICCIONARIOS, IDIOMAS } from '../src/web/i18n.ts';
import { algo, aplicar, claveDe, conNavidad, elegirMascota, leerPersonal, LISTA_ACCESORIOS, NADA, ponerAccesorio, ponerNavidad, quitarNavidad } from '../src/web/personal.ts';
import { aspecto } from '../src/web/plano.ts';
import { Alias, anonimizar } from '../src/web/privado.ts';
import { ACCESORIOS, ANIMALES, MASCOTAS, pixeles } from '../src/web/sprites.ts';
import { CLAVE_SONIDO, eventos, prendidoGuardado, Sonido } from '../src/web/sonido.ts';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cuentas = [
  { id: 'claude-1', nombre: 'Claude', tipo: 'claude', mascota: 'gato', carpeta: '/x' },
  { id: 'claude-2', nombre: 'Claude B', tipo: 'claude', mascota: 'perro', carpeta: '/y' },
  { id: 'codex-3', nombre: 'Codex', tipo: 'codex', mascota: 'hamster', carpeta: '/z' },
  { id: 'gemini-4', nombre: 'Gemini', tipo: 'gemini', mascota: 'buho', carpeta: '/w' },
];
const ag = (id, cuentaId, tipo, estado, extra = {}) => ({ id, cuenta: 'C', cuentaId, tipo, proyecto: 'tienda', estado, ultimaActividad: '2026-12-11T00:00:00Z', pasos: [], fuente: 'f', ...extra });
const foto = (agentes = []) => ({ generado: '', cuentas, agentes });
const CLAVES = cuentas.map(claveDe);

test('v4: sin elegir nada, la foto es la misma (la oficina se ve como la aprobada)', () => {
  const f = foto([ag('a', 'claude-1', 'claude', 'trabajando')]);
  assert.equal(aplicar(f, NADA), f);
  assert.equal(aplicar(f, leerPersonal(null)), f);
  assert.equal(algo(leerPersonal(null)), false);
  const asp = aspecto(f.agentes[0], f.cuentas, 0);
  assert.deepEqual(asp, { animal: 'gato', tono: 0, rol: 'gerente', accesorios: [] });
});

test('v4: cada programa tiene 4 mascotas (la de siempre primero), todas dibujadas y con nombre en los 6 idiomas', () => {
  assert.deepEqual(Object.keys(MASCOTAS).sort(), ['claude', 'codex', 'gemini']);
  assert.deepEqual(MASCOTAS.claude[0], 'gato');
  assert.deepEqual(MASCOTAS.codex[0], 'hamster');
  assert.deepEqual(MASCOTAS.gemini[0], 'buho');
  for (const [tipo, lista] of Object.entries(MASCOTAS)) {
    assert.equal(lista.length, 4, tipo);
    for (const m of lista) {
      assert.ok(ANIMALES.includes(m), m);
      assert.ok(!lista.includes('pinguino'), 'el pingüino es el CEO');
      const px = pixeles(m, 0, 'ninguno').flat().filter(Boolean).length;
      assert.ok(px > 80, `${m} tiene dibujo`);
      for (const i of IDIOMAS) assert.ok(DICCIONARIOS[i][`m_${m}`]?.trim(), `${i}: falta m_${m}`);
    }
  }
});

test('v4: los 6 accesorios cambian el dibujo, cada uno en su lugar, con nombre en los 6 idiomas; al CEO no se le ponen', () => {
  assert.equal(LISTA_ACCESORIOS.length, 6);
  assert.deepEqual([...LISTA_ACCESORIOS].sort(), Object.keys(ACCESORIOS).sort());
  for (const a of LISTA_ACCESORIOS) {
    for (const i of IDIOMAS) assert.ok(DICCIONARIOS[i][`a_${a}`]?.trim(), `${i}: falta a_${a}`);
    for (const m of ['gato', 'hamster', 'buho', 'panda'])
      assert.notDeepEqual(pixeles(m, 0, 'ninguno', 0, [a]), pixeles(m, 0, 'ninguno', 0), `${a} no se ve en ${m}`);
  }
  assert.deepEqual(pixeles('pinguino', 0, 'ceo', 0, ['gorroNavidad', 'bufanda']), pixeles('pinguino', 0, 'ceo', 0));
  // un accesorio desconocido no cambia nada (ni rompe)
  assert.deepEqual(pixeles('gato', 0, 'gerente', 0, ['corona', '__proto__']), pixeles('gato', 0, 'gerente', 0));
});

test('v4: elegir mascota y accesorios por cuenta; un gorro reemplaza al otro; quitar deja todo como estaba', () => {
  let p = elegirMascota(NADA, 'claude:Claude', 'zorro');
  p = ponerAccesorio(p, 'claude:Claude', 'gorro', true);
  p = ponerAccesorio(p, 'claude:Claude', 'bufanda', true);
  p = ponerAccesorio(p, 'claude:Claude', 'gorroNavidad', true); // la cabeza tiene lugar para uno
  assert.deepEqual(p.cuentas['claude:Claude'], { mascota: 'zorro', accesorios: ['gorroNavidad', 'bufanda'] });
  // una mascota de otro programa (o el pingüino del CEO) no se acepta
  assert.equal(elegirMascota(NADA, 'claude:Claude', 'hamster').cuentas['claude:Claude'], undefined);
  assert.equal(elegirMascota(NADA, 'codex:Codex', 'pinguino').cuentas['codex:Codex'], undefined);
  const f = aplicar(foto(), p);
  assert.equal(f.cuentas[0].mascota, 'zorro');
  assert.deepEqual(f.cuentas[0].accesorios, ['gorroNavidad', 'bufanda']);
  assert.equal(f.cuentas[1], cuentas[1], 'las otras cuentas no cambian');
  let q = elegirMascota(p, 'claude:Claude', undefined);
  for (const a of ['gorroNavidad', 'bufanda']) q = ponerAccesorio(q, 'claude:Claude', a, false);
  assert.deepEqual(q, NADA);
});

test('v4: el paquete navideño viste a todas las cuentas y decora la oficina; quitarlo deja lo demás', () => {
  let p = elegirMascota(NADA, 'codex:Codex', 'panda');
  p = ponerAccesorio(p, 'codex:Codex', 'audifonos', true);
  const n = ponerNavidad(p, CLAVES);
  assert.equal(n.navidad, true);
  assert.ok(conNavidad(n, CLAVES));
  for (const k of CLAVES) assert.ok(['gorroNavidad', 'bufanda'].every((a) => n.cuentas[k].accesorios.includes(a)), k);
  // el gorro de Papá Noel ocupa la cabeza: los audífonos se van
  assert.deepEqual(n.cuentas['codex:Codex'], { mascota: 'panda', accesorios: ['gorroNavidad', 'bufanda'] });
  const sin = quitarNavidad(n, CLAVES);
  assert.equal(sin.navidad, undefined);
  assert.ok(!conNavidad(sin, CLAVES));
  assert.deepEqual(sin.cuentas, { 'codex:Codex': { mascota: 'panda' } });
});

test('v4: lo elegido sigue ahí al recargar (se guarda en JSON) y lo que llega roto o ajeno se descarta', () => {
  const p = ponerNavidad(elegirMascota(NADA, 'gemini:Gemini', 'rana'), CLAVES);
  assert.deepEqual(leerPersonal(JSON.stringify(p)), p);
  assert.deepEqual(leerPersonal('{roto'), NADA);
  assert.deepEqual(leerPersonal('[]'), NADA);
  assert.deepEqual(
    leerPersonal(JSON.stringify({ navidad: 'si', cuentas: { 'claude:Claude': { mascota: 'dragon', accesorios: ['gorro', 'gorro', 'capa', 7, 'gorroNavidad'] }, 'claude:X': 5 } })),
    { cuentas: { 'claude:Claude': { accesorios: ['gorroNavidad'] } } },
  );
});

test('v4 revisión: una clave guardada y manipulada ("constructor", "__proto__", "toString") no rompe la página', () => {
  const malo = JSON.stringify({ cuentas: { 'constructor:x': { mascota: 'gato' }, 'toString:y': { accesorios: ['bufanda'] }, 'hasOwnProperty:z': { mascota: 'perro' } } });
  const crudo = '{"cuentas":{"__proto__":{"mascota":"gato"},"claude:Claude":{"mascota":"gato"}}}';
  for (const texto of [malo, crudo]) {
    const p = leerPersonal(texto);
    assert.equal(typeof p, 'object');
    for (const k of ['constructor:x', 'toString:y', 'hasOwnProperty:z']) assert.equal(p.cuentas[k]?.mascota, undefined, k);
    assert.equal(Object.getPrototypeOf(p.cuentas), Object.prototype, 'las cuentas no cambian el prototipo');
    assert.equal({}.mascota, undefined, 'no se contaminó Object.prototype');
  }
  assert.deepEqual(leerPersonal(crudo).cuentas, { 'claude:Claude': { mascota: 'gato' } });
  // elegir una mascota para un programa que no existe no hace nada ni lanza
  assert.doesNotThrow(() => elegirMascota(NADA, 'constructor:x', 'gato'));
  assert.equal(elegirMascota(NADA, 'constructor:x', 'gato').cuentas['constructor:x']?.mascota, undefined);
});

test('v4: con "ocultar", los accesorios y la mascota elegida se ven igual y no traen nombres propios', () => {
  const p = ponerNavidad(elegirMascota(NADA, 'claude:Claude B', 'conejo'), CLAVES);
  const f = anonimizar(aplicar(foto(), p), new Alias());
  assert.equal(f.cuentas[1].mascota, 'conejo');
  assert.deepEqual(f.cuentas[1].accesorios, ['gorroNavidad', 'bufanda']);
  assert.equal(f.cuentas[3].nombre, 'Gemini', 'el nombre común de la cuenta de Gemini se ve tal cual');
});

test('v4: la página arma la foto con la elección antes de "ocultar", y la Navidad llega al dibujo', () => {
  const app = fs.readFileSync(path.join(RAIZ, 'src/web/App.tsx'), 'utf8');
  assert.match(app, /aplicar\(foto, personal\)/);
  assert.match(app, /anonimizar\(p, alias\.current\)/);
  assert.match(app, /navidad=\{!!personal\.navidad\}/);
  assert.match(app, /leerPersonal\(leer\(CLAVE_PERSONAL\)\)/);
});

// --- sonido ---------------------------------------------------------------------------------

/** Un AudioContext de mentira que cuenta cuántos se crean y cuántas notas suenan. */
function contextoFalso() {
  const cuenta = { contextos: 0, notas: 0 };
  const crear = () => {
    cuenta.contextos++;
    const param = { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} };
    return {
      currentTime: 0,
      state: 'running',
      destination: {},
      resume: async () => {},
      createGain: () => ({ gain: param, connect: (x) => x }),
      createOscillator: () => ({ type: '', frequency: { value: 0 }, connect: (g) => g, start: () => cuenta.notas++, stop() {} }),
    };
  };
  return { cuenta, crear };
}

test('v4: el sonido está apagado al abrir: sin nada guardado no suena, ni siquiera crea el audio', () => {
  assert.equal(CLAVE_SONIDO, 'pets-office:sonido');
  for (const g of [null, undefined, '', '0', 'true', 'si']) assert.equal(prendidoGuardado(g), false, String(g));
  assert.equal(prendidoGuardado('1'), true);
  const { cuenta, crear } = contextoFalso();
  const s = new Sonido(prendidoGuardado(null), crear);
  const a = foto([ag('a', 'claude-1', 'claude', 'trabajando')]);
  const b = foto([ag('a', 'claude-1', 'claude', 'esperando', { error: { etiqueta: 'v_comando', codigo: 1 } })]);
  assert.equal(s.avisar(eventos(a, b), 1e6), undefined);
  s.tocar('termina');
  assert.deepEqual(cuenta, { contextos: 0, notas: 0 });
  // y la página arranca el sonido con lo guardado, no prendido
  const app = fs.readFileSync(path.join(RAIZ, 'src/web/App.tsx'), 'utf8');
  assert.match(app, /new Sonido\(prendidoGuardado\(leer\(CLAVE_SONIDO\)\)\)/);
});

test('v4: prendido, suena lo más importante (error, termina, empieza), sin ráfagas y nunca al abrir la página', () => {
  const { cuenta, crear } = contextoFalso();
  const s = new Sonido(true, crear);
  s.armar();
  const a = foto([ag('a', 'claude-1', 'claude', 'trabajando'), ag('b', 'codex-3', 'codex', 'esperando')]);
  assert.deepEqual(eventos(null, a), [], 'la primera foto no suena');
  const b = foto([ag('a', 'claude-1', 'claude', 'esperando'), ag('b', 'codex-3', 'codex', 'trabajando')]);
  assert.deepEqual(eventos(a, b), ['termina', 'empieza']);
  const c = foto([ag('a', 'claude-1', 'claude', 'pensando', { error: { etiqueta: 'v_comando', texto: 'npm test', codigo: 1 } }), ag('b', 'codex-3', 'codex', 'trabajando')]);
  assert.deepEqual(eventos(b, c), ['error', 'empieza']);
  assert.deepEqual(eventos(c, c), [], 'nada cambió: silencio');
  // alguien nuevo que llega trabajando empieza; uno que llega ya terminado, no
  assert.deepEqual(eventos(a, foto([...a.agentes, ag('n', 'gemini-4', 'gemini', 'trabajando')])), ['empieza']);
  assert.deepEqual(eventos(a, foto([...a.agentes, ag('n', 'gemini-4', 'gemini', 'termino')])), []);
  assert.equal(s.avisar(eventos(b, c), 10_000), 'error');
  assert.equal(s.avisar(eventos(a, b), 10_500), undefined, 'muy seguido: se espera');
  assert.equal(s.avisar(eventos(a, b), 12_000), 'termina');
  assert.equal(cuenta.contextos, 1);
  assert.ok(cuenta.notas >= 4);
});

test('v4 revisión: aunque lo guardado diga "prendido", no suena nada hasta que la persona toca la página en esa visita', () => {
  const { cuenta, crear } = contextoFalso();
  const s = new Sonido(prendidoGuardado('1'), crear);
  assert.equal(s.prendido, true);
  assert.equal(s.armado, false);
  const a = foto([ag('a', 'claude-1', 'claude', 'trabajando')]);
  const b = foto([ag('a', 'claude-1', 'claude', 'esperando')]);
  assert.equal(s.avisar(eventos(a, b), 1e6), undefined);
  s.tocar('error');
  assert.deepEqual(cuenta, { contextos: 0, notas: 0 }, 'sin toque, ni se crea el audio');
  s.armar();
  assert.equal(s.avisar(eventos(a, b), 2e6), 'termina');
  assert.ok(cuenta.notas > 0);
  // la página arma el sonido con el primer clic, tecla o toque, y el botón también arma
  const app = fs.readFileSync(path.join(RAIZ, 'src/web/App.tsx'), 'utf8');
  assert.match(app, /EN_TOQUE = \['pointerdown', 'keydown', 'touchstart'\]/);
  assert.match(app, /sonido\.current\.armar\(\)/);
  assert.match(app, /s\.armar\(\);\s*s\.prendido = !s\.prendido/);
});

test('v4: la página no tiene textos del panel o del sonido escritos fuera del diccionario', () => {
  for (const f of ['src/web/Personalizar.tsx']) {
    const codigo = fs.readFileSync(path.join(RAIZ, f), 'utf8').split('\n').filter((l) => !/^(\/\/|\/\*\*|\*)/.test(l.trim())).join('\n');
    assert.doesNotMatch(codigo, /[áéíóúñ¿¡]/i, f);
    assert.doesNotMatch(codigo, />\s*[A-Za-z][a-z]+( [a-z]+)+\s*</, `${f}: un texto en inglés suelto`);
  }
});
