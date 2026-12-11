// v4: personalización (mascota y accesorios por cuenta, paquete navideño) y el sonido apagado al abrir.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { DICCIONARIOS, IDIOMAS } from '../src/web/i18n.ts';
import { accesoriosDe, algo, aplicar, aspectoCeo, aspectoCuenta, CLAVE_CEO, claveDe, conNavidad, elegirMascota, leerPersonal, limpiarPuesto, LISTA_ACCESORIOS, NADA, PUESTO_MAX, ponerAccesorio, ponerNavidad, ponerPuesto, puestos, quitarNavidad, recortarPuesto } from '../src/web/personal.ts';
import { aspecto } from '../src/web/plano.ts';
import { Alias, anonimizar } from '../src/web/privado.ts';
import { ACCESORIOS, ANIMALES, MARCAS, MASCOTAS, pixeles, SOLO_CEO } from '../src/web/sprites.ts';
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
  // v5: la marca de siempre es un accesorio puesto
  assert.deepEqual(asp, { animal: 'gato', tono: 0, rol: 'gerente', accesorios: ['audifonosGerente'] });
});

test('v5 especies: las 12 mascotas se eligen, todas dibujadas, distintas y con nombre en los 6 idiomas', () => {
  assert.deepEqual([...MASCOTAS], ANIMALES);
  assert.equal(MASCOTAS.length, 12);
  const dibujos = new Set();
  for (const m of MASCOTAS) {
    const px = pixeles(m, 0).flat().filter(Boolean).length;
    assert.ok(px > 80, `${m} tiene dibujo`);
    dibujos.add(JSON.stringify(pixeles(m, 0)));
    for (const i of IDIOMAS) assert.ok(DICCIONARIOS[i][`m_${m}`]?.trim(), `${i}: falta m_${m}`);
  }
  assert.equal(dibujos.size, 12, 'cada mascota se ve distinta');
});

test('v5 especies: cada cuenta (de cualquier programa) y el CEO eligen cualquiera de las 12', () => {
  for (const clave of [...CLAVES, CLAVE_CEO])
    for (const m of MASCOTAS) {
      const p = elegirMascota(NADA, clave, m);
      const propia = clave === CLAVE_CEO ? 'pinguino' : cuentas[CLAVES.indexOf(clave)].mascota;
      // la eligió (o es la suya: entonces da igual que quede anotada)
      const visto = clave === CLAVE_CEO ? aspectoCeo(p).animal : aspectoCuenta(cuentas[CLAVES.indexOf(clave)], cuentas, p).animal;
      assert.equal(visto, m, `${clave} → ${m}`);
      assert.deepEqual(leerPersonal(JSON.stringify(p)), p, `${clave} → ${m}: se guarda`);
      if (m !== propia) assert.equal(p.cuentas[clave].mascota, m);
    }
  // lo que no es una mascota no se acepta, y no borra lo que había elegido
  for (const malo of ['dragon', '', 'constructor', '__proto__']) for (const clave of [...CLAVES, CLAVE_CEO]) assert.deepEqual(elegirMascota(NADA, clave, malo), NADA, `${clave}: ${malo}`);
  const conGato = elegirMascota(NADA, CLAVE_CEO, 'gato');
  assert.equal(elegirMascota(conGato, CLAVE_CEO, 'dragon'), conGato);
  // revisión de Codex: una cuenta configurada con una mascota que no existe se ve (como gatito), en la vitrina y en la oficina
  for (const rara of ['dragon', 'constructor', '__proto__']) {
    const c = { ...cuentas[0], mascota: rara };
    const vitrina = aspectoCuenta(c, [c], NADA);
    assert.equal(vitrina.animal, 'gato', rara);
    assert.deepEqual(pixeles(rara, 0, 0, vitrina.accesorios), pixeles('gato', 0, 0, vitrina.accesorios), `${rara}: la oficina la dibuja como la vitrina`);
  }
  // y la oficina dibuja la elegida: Codex pingüino, Gemini gato
  let p = elegirMascota(NADA, 'codex:Codex', 'pinguino');
  p = elegirMascota(p, 'gemini:Gemini', 'gato');
  const f = aplicar(foto(), p);
  assert.deepEqual(f.cuentas.map((c) => c.mascota), ['gato', 'perro', 'pinguino', 'gato']);
  // con su marca de siempre, sea cual sea la mascota
  assert.deepEqual(f.cuentas[2].accesorios, ['lentesSol']);
  assert.deepEqual(f.cuentas[3].accesorios, ['destello']);
});

test('v5 especies: la corona y la corbata son del CEO, no del pingüino: un gato CEO las lleva y se pueden quitar', () => {
  let p = elegirMascota(NADA, CLAVE_CEO, 'gato');
  assert.deepEqual(aspectoCeo(p), { animal: 'gato', accesorios: ['corona', 'corbata'] });
  // el gato CEO se ve distinto del gato de siempre: lleva corona
  const corona = pixeles('gato', 0, 0, aspectoCeo(p).accesorios);
  assert.ok(corona.flat().includes('#f2c14e'), 'la corona dorada');
  assert.notDeepEqual(corona, pixeles('gato', 0, 0, ['corbata']));
  // las cuentas que eligen el pingüino no llevan corona
  const f = aplicar(foto(), elegirMascota(NADA, 'claude:Claude B', 'pinguino'));
  assert.deepEqual(f.cuentas[1].accesorios, ['lentes']);
  // la corona se quita y vuelve, como cualquier accesorio
  p = ponerAccesorio(p, CLAVE_CEO, 'corona', false, MARCAS.ceo);
  assert.deepEqual(aspectoCeo(p), { animal: 'gato', accesorios: ['corbata'] });
  p = ponerAccesorio(p, CLAVE_CEO, 'corona', true, MARCAS.ceo);
  assert.deepEqual(p, elegirMascota(NADA, CLAVE_CEO, 'gato'));
  // volver al pingüino es volver a lo de siempre
  assert.deepEqual(elegirMascota(p, CLAVE_CEO, undefined), NADA);
  assert.deepEqual(aspectoCeo(NADA), { animal: 'pinguino', accesorios: ['corona', 'corbata'] });
});

test('v5 especies: lo guardado con otro color del pingüino se ve en azul marino, sin perder lo demás', () => {
  // así guardaba la vuelta de los accesorios el color del CEO
  const viejo = JSON.stringify({ navidad: true, cuentas: { [CLAVE_CEO]: { tono: 2, accesorios: ['lentesSol'], quitados: ['corbata'] }, 'claude:Claude': { mascota: 'zorro' } } });
  const p = leerPersonal(viejo);
  assert.deepEqual(p.cuentas[CLAVE_CEO], { accesorios: ['lentesSol'], quitados: ['corbata'] });
  assert.deepEqual(aspectoCeo(p), { animal: 'pinguino', accesorios: ['lentesSol', 'corona'] });
  assert.equal(p.cuentas['claude:Claude'].mascota, 'zorro');
  // solo el color: como si no hubiera nada guardado
  assert.deepEqual(leerPersonal(JSON.stringify({ cuentas: { [CLAVE_CEO]: { tono: 3 } } })), NADA);
});

test('v5: los 13 accesorios (las 6 marcas, los 6 de la v4 y la tiara) cambian el dibujo, también del CEO, con nombre en los 6 idiomas', () => {
  assert.equal(LISTA_ACCESORIOS.length, 13);
  assert.deepEqual([...LISTA_ACCESORIOS].sort(), Object.keys(ACCESORIOS).sort());
  // las marcas de siempre están en la lista
  for (const m of Object.values(MARCAS).flat()) assert.ok(LISTA_ACCESORIOS.includes(m), m);
  for (const a of LISTA_ACCESORIOS) {
    for (const i of IDIOMAS) assert.ok(DICCIONARIOS[i][`a_${a}`]?.trim(), `${i}: falta a_${a}`);
    for (const m of ['gato', 'hamster', 'buho', 'panda', 'pinguino'])
      assert.notDeepEqual(pixeles(m, 0, 0, [a]), pixeles(m, 0, 0), `${a} no se ve en ${m}`);
  }
  // un accesorio desconocido no cambia nada (ni rompe)
  assert.deepEqual(pixeles('gato', 0, 0, ['lentes', 'capa', '__proto__', 'constructor']), pixeles('gato', 0, 0, ['lentes']));
});

test('v4: elegir mascota y accesorios por cuenta; un gorro reemplaza al otro; quitar deja todo como estaba', () => {
  let p = elegirMascota(NADA, 'claude:Claude', 'zorro');
  p = ponerAccesorio(p, 'claude:Claude', 'gorro', true);
  p = ponerAccesorio(p, 'claude:Claude', 'bufanda', true);
  p = ponerAccesorio(p, 'claude:Claude', 'gorroNavidad', true); // la cabeza tiene lugar para uno
  assert.deepEqual(p.cuentas['claude:Claude'], { mascota: 'zorro', accesorios: ['gorroNavidad', 'bufanda'] });
  // v5 especies: una mascota que no existe no se acepta (las de otro programa y el pingüino, sí)
  assert.equal(elegirMascota(NADA, 'claude:Claude', 'dragon').cuentas['claude:Claude'], undefined);
  const f = aplicar(foto(), p);
  assert.equal(f.cuentas[0].mascota, 'zorro');
  // v5: con su marca de siempre (el primer Claude es el gerente)
  assert.deepEqual(f.cuentas[0].accesorios, ['audifonosGerente', 'gorroNavidad', 'bufanda']);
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
  assert.deepEqual(f.cuentas[1].accesorios, ['lentes', 'gorroNavidad', 'bufanda']);
  assert.equal(f.cuentas[3].nombre, 'Gemini', 'el nombre común de la cuenta de Gemini se ve tal cual');
});

test('v4: la página arma la foto con la elección antes de "ocultar", y la Navidad llega al dibujo', () => {
  const app = fs.readFileSync(path.join(RAIZ, 'src/web/App.tsx'), 'utf8');
  assert.match(app, /aplicar\(foto, personal\)/);
  assert.match(app, /anonimizar\(p, alias\.current\)/);
  assert.match(app, /navidad=\{!!personal\.navidad\}/);
  assert.match(app, /leerPersonal\(leer\(CLAVE_PERSONAL\)\)/);
});

// --- v5: las marcas son accesorios, y el CEO se viste -----------------------------------------

test('v5: la marca de siempre se quita, vuelve y se guarda; sin marca, el dibujo cambia', () => {
  const G = MARCAS.gerente;
  let p = ponerAccesorio(NADA, 'claude:Claude', 'audifonosGerente', false, G);
  assert.deepEqual(p.cuentas['claude:Claude'], { quitados: ['audifonosGerente'] });
  const f = aplicar(foto([ag('a', 'claude-1', 'claude', 'trabajando')]), p);
  assert.deepEqual(f.cuentas[0].accesorios, []);
  assert.deepEqual(aspecto(f.agentes[0], f.cuentas, 0).accesorios, [], 'sin marca: nada puesto');
  assert.notDeepEqual(pixeles('gato', 0, 0, f.cuentas[0].accesorios), pixeles('gato', 0, 0, G));
  assert.deepEqual(leerPersonal(JSON.stringify(p)), p, 'se guarda');
  // volver a ponerla deja todo como estaba
  p = ponerAccesorio(p, 'claude:Claude', 'audifonosGerente', true, G);
  assert.deepEqual(p, NADA);
});

test('v5: la marca se cambia por la de otro (lentes por lentes de sol) y se combina con los de la v4', () => {
  const J = MARCAS.jefe;
  let p = ponerAccesorio(NADA, 'claude:Claude B', 'lentesSol', true, J);
  assert.deepEqual(puestos(p.cuentas['claude:Claude B'], J), ['lentesSol'], 'la cara tiene lugar para unos lentes');
  // al quitar los de sol, vuelven sus lentes de siempre
  assert.deepEqual(puestos(ponerAccesorio(p, 'claude:Claude B', 'lentesSol', false, J).cuentas['claude:Claude B'], J), ['lentes']);
  // volver a elegir los lentes de siempre saca los de sol
  assert.deepEqual(ponerAccesorio(p, 'claude:Claude B', 'lentes', true, J), NADA);
  // se combinan: audífonos de gerente (de otro), lentes de sol, destello, gorro y corbatín
  p = NADA;
  for (const a of ['audifonosGerente', 'destello', 'gorro', 'corbatin']) p = ponerAccesorio(p, 'codex:Codex', a, true, MARCAS.codex);
  const f = aplicar(foto(), p);
  assert.deepEqual(f.cuentas[2].accesorios, ['audifonosGerente', 'lentesSol', 'destello', 'gorro', 'corbatin']);
  // quitar la marca y ponerla de nuevo no la anota encima
  p = ponerAccesorio(ponerAccesorio(p, 'codex:Codex', 'lentesSol', false, MARCAS.codex), 'codex:Codex', 'lentesSol', true, MARCAS.codex);
  assert.deepEqual(p.cuentas['codex:Codex'], { accesorios: ['audifonosGerente', 'destello', 'gorro', 'corbatin'] });
});

test('v5: lo guardado en la v4 (sin "quitados") sigue mostrando la marca de siempre, como antes', () => {
  const v4 = JSON.stringify({ navidad: true, cuentas: { 'claude:Claude': { mascota: 'zorro', accesorios: ['gorroNavidad', 'bufanda'] }, 'codex:Codex': { accesorios: ['audifonos'] }, 'gemini:Gemini': { mascota: 'rana' } } });
  const f = aplicar(foto(), leerPersonal(v4));
  assert.deepEqual(f.cuentas.map((c) => c.accesorios), [['audifonosGerente', 'gorroNavidad', 'bufanda'], undefined, ['lentesSol', 'audifonos'], ['destello']]);
  // y el CEO, que en la v4 no se vestía, se ve como siempre
  assert.deepEqual(aspectoCeo(leerPersonal(v4)), { animal: 'pinguino', accesorios: ['corona', 'corbata'] });
});

test('v5: el CEO se viste: mascota, accesorios y el paquete navideño (que tapa la corona y la corbata, y al quitarlo vuelven)', () => {
  assert.deepEqual(aspectoCeo(NADA), { animal: 'pinguino', accesorios: ['corona', 'corbata'] });
  let p = elegirMascota(NADA, CLAVE_CEO, 'panda');
  assert.deepEqual(aspectoCeo(p).animal, 'panda');
  p = ponerAccesorio(p, CLAVE_CEO, 'lentesSol', true, MARCAS.ceo);
  p = ponerAccesorio(p, CLAVE_CEO, 'corbata', false, MARCAS.ceo);
  assert.deepEqual(aspectoCeo(p), { animal: 'panda', accesorios: ['lentesSol', 'corona'] });
  const n = ponerNavidad(p, CLAVES);
  assert.ok(conNavidad(n, CLAVES));
  assert.deepEqual(aspectoCeo(n).accesorios, ['lentesSol', 'gorroNavidad', 'bufanda']);
  const sin = quitarNavidad(n, CLAVES);
  assert.deepEqual(sin, p, 'quitar la Navidad devuelve al CEO como estaba');
  assert.deepEqual(aspectoCeo(quitarNavidad(ponerNavidad(NADA, CLAVES), CLAVES)), aspectoCeo(NADA));
  // se guarda y se lee
  assert.deepEqual(leerPersonal(JSON.stringify(n)), n);
  // el CEO no es una cuenta: no aparece en la foto
  assert.equal(aplicar(foto(), n).cuentas.length, cuentas.length);
});

test('v5: lo guardado del CEO o las marcas quitadas, manipulado, se descarta sin romper nada', () => {
  const malo = JSON.stringify({
    cuentas: {
      [CLAVE_CEO]: { tono: 9, mascota: 'gato', quitados: ['corona', 'corona', 'capa', 7] },
      'claude:Claude': { tono: 2, quitados: 'audifonosGerente' },
      'codex:Codex': { tono: '1', quitados: ['__proto__', 'lentesSol'] },
    },
  });
  // v5 especies: el color ya no existe y el CEO puede ser un gato
  assert.deepEqual(leerPersonal(malo).cuentas, { [CLAVE_CEO]: { mascota: 'gato', quitados: ['corona'] }, 'codex:Codex': { quitados: ['lentesSol'] } });
  assert.deepEqual(leerPersonal(JSON.stringify({ cuentas: { [CLAVE_CEO]: { mascota: 'dragon' } } })), NADA);
  // un accesorio que no existe no se pone
  assert.equal(ponerAccesorio(NADA, CLAVE_CEO, 'capa', true, MARCAS.ceo), NADA);
});

test('v5: la oficina dibuja al CEO con lo elegido, y el panel tiene su pestaña', () => {
  const app = fs.readFileSync(path.join(RAIZ, 'src/web/App.tsx'), 'utf8');
  assert.match(app, /aspectoCeo\(personal\)/);
  assert.match(app, /ceo=\{ceo\}/);
  const oficina = fs.readFileSync(path.join(RAIZ, 'src/web/Oficina.tsx'), 'utf8');
  assert.match(oficina, /sprite\(ceo\.animal, 0, false, .*, ceo\.accesorios\)/);
  const panel = fs.readFileSync(path.join(RAIZ, 'src/web/Personalizar.tsx'), 'utf8');
  assert.match(panel, /clave: CLAVE_CEO, nombre: t\('tuCeo'\)/);
  // v5 especies: el CEO elige mascota como las cuentas (todas), y el color se fue
  assert.match(panel, /\{MASCOTAS\.map\(\(m\) =>/);
  assert.doesNotMatch(panel, /TONOS_CEO|elegirTono/);
  for (const i of IDIOMAS) assert.equal(DICCIONARIOS[i].p_color, undefined, `${i}: sobra p_color`);
});

test('v5 vitrina: la vitrina y la oficina dibujan lo mismo (la misma función y los mismos píxeles)', () => {
  // elecciones variadas: nada, otra mascota, marca quitada, accesorios encima, Navidad, el CEO como otra mascota
  let p = elegirMascota(NADA, CLAVES[1], 'zorro');
  p = ponerAccesorio(p, CLAVES[0], 'audifonosGerente', false, MARCAS.gerente);
  p = ponerAccesorio(p, CLAVES[2], 'gorro', true, MARCAS.codex);
  p = ponerAccesorio(p, CLAVE_CEO, 'corona', false, MARCAS.ceo);
  p = elegirMascota(p, CLAVE_CEO, 'conejo');
  p = elegirMascota(p, CLAVES[2], 'pinguino');
  const casos = [NADA, p, ponerNavidad(p, CLAVES), ponerNavidad(NADA, CLAVES)];
  const agentes = cuentas.map((c, i) => ag(`a${i}`, c.id, c.tipo, 'trabajando'));
  for (const caso of casos) {
    // la oficina: la foto con lo elegido (como App) y el aspecto de cada agente (como Oficina)
    const vista = aplicar(foto(agentes), caso);
    cuentas.forEach((c, i) => {
      const oficina = aspecto(vista.agentes[i], vista.cuentas, 0);
      const vitrina = aspectoCuenta(c, cuentas, caso);
      assert.deepEqual(pixeles(vitrina.animal, vitrina.tono, 0, vitrina.accesorios), pixeles(oficina.animal, oficina.tono, 0, oficina.accesorios), `${c.nombre}: la vitrina no dibuja lo mismo que la oficina`);
    });
  }
  // en el código: la vitrina sale de aspectoCuenta y aspectoCeo, y se pinta con Mini, que usa el sprite de la oficina
  const panel = fs.readFileSync(path.join(RAIZ, 'src/web/Personalizar.tsx'), 'utf8');
  assert.match(panel, /aspectoCuenta\(c, cuentas, personal\)/);
  assert.match(panel, /const ceo = aspectoCeo\(personal\)/);
  assert.match(panel, /<Mini animal=\{quien\.animal\} tono=\{quien\.tono\} accesorios=\{quien\.lleva\} tam=\{16\}/);
  const mini = fs.readFileSync(path.join(RAIZ, 'src/web/Mini.tsx'), 'utf8');
  assert.match(mini, /import \{ sprite \} from '\.\/sprites'/);
  assert.match(mini, /drawImage\(sprite\(animal, tono, false, 0, accesorios\)/);
  const oficina = fs.readFileSync(path.join(RAIZ, 'src/web/Oficina.tsx'), 'utf8');
  assert.match(oficina, /import \{ MARCAS, sprite \} from '\.\/sprites'/);
  // y aplicar (la oficina) usa la misma función que la vitrina
  const personal = fs.readFileSync(path.join(RAIZ, 'src/web/personal.ts'), 'utf8');
  assert.match(personal, /aspectoCuenta\(c, foto\.cuentas, p\)/);
});

test('v5 vitrina: sin la etiqueta "de siempre" en los accesorios, y cada personaje con su puesto en los 6 idiomas', () => {
  const panel = fs.readFileSync(path.join(RAIZ, 'src/web/Personalizar.tsx'), 'utf8');
  assert.doesNotMatch(panel, /deSiempre|de-siempre/);
  for (const i of IDIOMAS) {
    assert.equal(DICCIONARIOS[i].p_deSiempre, undefined, `${i}: sobra p_deSiempre`);
    for (const k of ['r_ceo', 'r_gerente', 'r_jefe', 'r_codex', 'r_gemini']) assert.ok(DICCIONARIOS[i][k]?.trim(), `${i}: falta ${k}`);
  }
  // la vitrina respeta a quien no quiere movimiento
  const css = fs.readFileSync(path.join(RAIZ, 'src/web/estilos.css'), 'utf8');
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.figura, \.grande-pixel \{ animation: none; \} \}/);
});

// --- v5 (puesto): el puesto lo escribe la persona; la corona y la tiara son del CEO ------------

test('v5 puesto: se escribe para una cuenta y para el CEO, llega a la oficina y sigue ahí al recargar', () => {
  let p = ponerPuesto(NADA, 'codex:Codex', 'Revisor');
  p = ponerPuesto(p, CLAVE_CEO, 'Jefa');
  assert.deepEqual(p.cuentas, { 'codex:Codex': { puesto: 'Revisor' }, [CLAVE_CEO]: { puesto: 'Jefa' } });
  const f = aplicar(foto(), p);
  assert.equal(f.cuentas[2].puesto, 'Revisor');
  assert.equal(f.cuentas[0].puesto, undefined, 'las demás, sin puesto escrito');
  assert.equal(aspectoCeo(p).puesto, 'Jefa');
  // al recargar (se guarda en JSON) sigue ahí, y el puesto no cambia el dibujo
  const recargado = leerPersonal(JSON.stringify(p));
  assert.deepEqual(recargado, p);
  assert.deepEqual(aspectoCuenta(cuentas[2], cuentas, recargado), aspectoCuenta(cuentas[2], cuentas, NADA));
  // elegir mascota o accesorios no borra el puesto, y escribir el puesto no borra lo demás
  let q = elegirMascota(p, 'codex:Codex', 'zorro');
  q = ponerAccesorio(q, 'codex:Codex', 'gorro', true);
  q = ponerPuesto(q, 'codex:Codex', 'Minicodex');
  assert.deepEqual(q.cuentas['codex:Codex'], { mascota: 'zorro', accesorios: ['gorro'], puesto: 'Minicodex' });
});

test('v5 puesto: vacío (o solo espacios) vuelve el de siempre: sin nada escrito, todo como antes', () => {
  const p = ponerPuesto(NADA, 'codex:Codex', 'Revisor');
  for (const vacio of ['', '   ', '\n\t', '\u200f']) assert.deepEqual(ponerPuesto(p, 'codex:Codex', vacio), NADA, JSON.stringify(vacio));
  // con otra elección, solo se va el puesto
  const con = ponerPuesto(elegirMascota(NADA, CLAVE_CEO, 'gato'), CLAVE_CEO, 'Jefa');
  assert.deepEqual(ponerPuesto(con, CLAVE_CEO, ''), elegirMascota(NADA, CLAVE_CEO, 'gato'));
  assert.equal(aspectoCeo(NADA).puesto, undefined);
  // sin puesto escrito, la foto es la misma (la oficina se ve como la aprobada)
  const f = foto();
  assert.equal(aplicar(f, ponerPuesto(p, 'codex:Codex', '')), f);
});

test('v5 puesto: largo máximo de 16 letras (un emoji cuenta como una) y el texto raro queda como texto', () => {
  assert.equal(PUESTO_MAX, 16);
  assert.equal(limpiarPuesto('Revisor de código y de pruebas'), 'Revisor de códig');
  assert.equal(limpiarPuesto('a'.repeat(100_000)), 'a'.repeat(16));
  // el HTML no se interpreta: queda el texto tal cual (recortado)
  assert.equal(limpiarPuesto('<b>Jefe</b>'), '<b>Jefe</b>');
  assert.equal(limpiarPuesto('<img src=x onerror=alert(1)>'), '<img src=x onerr');
  // los emojis (también los compuestos) no se parten
  assert.equal(limpiarPuesto('🐱 Gata jefa'), '🐱 Gata jefa');
  assert.equal(limpiarPuesto('👩‍💻'.repeat(20)), '👩‍💻'.repeat(16));
  assert.equal(limpiarPuesto('🇵🇪'.repeat(20)), '🇵🇪'.repeat(16));
  // sin saltos de línea, tabuladores, caracteres de control ni marcas que dan vuelta el texto; los espacios, en uno
  assert.equal(limpiarPuesto('  Mi\n\n asistente\t\u0000 '), 'Mi asistente');
  assert.equal(limpiarPuesto('Jefe\u202edrowssap\u2028x'), 'Jefe drowssap x');
  // las marcas apiladas ("zalgo") no crecen hacia arriba: a lo más dos por letra
  assert.equal(limpiarPuesto('a\u0301\u0302\u0303\u0304\u0305b'), 'a\u0301\u0302b');
  // mientras se escribe, el campo conserva el espacio del final (para escribir la palabra siguiente)
  assert.equal(recortarPuesto('Mi '), 'Mi ');
  assert.equal(recortarPuesto('  Mi'), 'Mi');
  // lo guardado y manipulado: un puesto que no es texto, o enorme, o en una clave ajena, no rompe nada
  const malo = JSON.stringify({ cuentas: { 'codex:Codex': { puesto: { html: '<b>' } }, 'claude:Claude': { puesto: 'x'.repeat(5000) }, 'otro:X': { puesto: 'Hola' }, [CLAVE_CEO]: { puesto: 42 } } });
  assert.deepEqual(leerPersonal(malo).cuentas, { 'claude:Claude': { puesto: 'x'.repeat(16) } });
  assert.equal(ponerPuesto(NADA, 'otro:X', 'Hola'), NADA);
  assert.equal(ponerPuesto(NADA, '__proto__', 'Hola'), NADA);
});

test('v5 puesto: se muestra solo como texto, cabe en el letrero y con "ocultar" no se ve', () => {
  // la página nunca mete HTML
  for (const archivo of fs.readdirSync(path.join(RAIZ, 'src/web')).filter((a) => /\.tsx?$/.test(a)))
    assert.doesNotMatch(fs.readFileSync(path.join(RAIZ, 'src/web', archivo), 'utf8'), /dangerouslySetInnerHTML|innerHTML/, archivo);
  const oficina = fs.readFileSync(path.join(RAIZ, 'src/web/Oficina.tsx'), 'utf8');
  assert.match(oficina, /cabe\(ctx, ceo\.puesto, /);
  assert.match(oficina, /cabe\(ctx, puesto, ancho, 9\)/);
  const panel = fs.readFileSync(path.join(RAIZ, 'src/web/Personalizar.tsx'), 'utf8');
  assert.match(panel, /<CampoPuesto key=\{quien\.clave\}/);
  assert.match(panel, /cambiar\(ponerPuesto\(personal, quien\.clave, s\)\)/);
  const css = fs.readFileSync(path.join(RAIZ, 'src/web/estilos.css'), 'utf8');
  assert.match(css, /\.ficha-puesto \{[^}]*overflow-wrap: anywhere/);
  assert.match(css, /\.campo-puesto input \{[^}]*font-size: 16px/);
  // con "ocultar", el puesto escrito (puede llevar un nombre) no pasa; el del CEO tampoco
  const vista = anonimizar(aplicar(foto(), ponerPuesto(NADA, 'codex:Codex', 'Ana')), new Alias());
  assert.ok(vista.cuentas.every((c) => c.puesto === undefined));
  assert.match(fs.readFileSync(path.join(RAIZ, 'src/web/App.tsx'), 'utf8'), /ocultar \? \{ animal: a\.animal, accesorios: a\.accesorios \} : a/);
  // y en la vitrina: con "ocultar", ni el puesto escrito ni el campo (revisión de Codex)
  assert.match(panel, /const escrito = ocultar \? '' :/);
  assert.match(panel, /escrito: ocultar \? '' :/);
  assert.match(panel, /\{ocultar \? \(\s*<small className="tenue">\{t\('p_puestoOculto'\)\}/);
  assert.match(fs.readFileSync(path.join(RAIZ, 'src/web/App.tsx'), 'utf8'), /<Personalizar .*ocultar=\{ocultar\} \/>/);
  // con un teclado que compone (japonés, chino): se guarda al terminar la palabra, y su Escape no cierra el panel
  assert.match(panel, /onCompositionEnd=/);
  assert.match(panel, /componiendo\.current \? setBorrador\(e\.target\.value\) : escribir\(e\.target\.value\)/);
  assert.match(panel, /e\.key === 'Escape' && !e\.isComposing && cerrar\(\)/);
  // el letrero se recorta por letras como se ven (un emoji compuesto no queda partido)
  assert.match(oficina, /new Intl\.Segmenter\(\)\.segment\(s\)/);
  for (const i of IDIOMAS)
    for (const k of ['p_puesto', 'p_puestoAyuda', 'p_puestoOculto']) assert.ok(DICCIONARIOS[i][k]?.trim(), `${i}: falta ${k}`);
  for (const i of IDIOMAS) assert.match(DICCIONARIOS[i].p_puestoAyuda, /\{n\}/, `${i}: p_puestoAyuda sin {n}`);
});

test('v5 puesto: la tiara es fina, con su piedrita y su brillo, y se ve distinta de la corona en todas las mascotas', () => {
  for (const m of ANIMALES) {
    const tiara = pixeles(m, 0, 0, ['tiara']);
    assert.notDeepEqual(tiara, pixeles(m, 0, 0, ['corona']), `${m}: tiara igual a la corona`);
    assert.notDeepEqual(tiara, pixeles(m, 0, 0), `${m}: la tiara no se ve`);
    const colores = tiara.flat();
    for (const c of ['#c3cde4', '#e2559b', '#ffffff']) assert.ok(colores.includes(c), `${m}: falta ${c}`);
  }
  assert.equal(ACCESORIOS.tiara.lugar, 'cabeza', 'va en la cabeza: reemplaza a la corona');
  // es fina: dos filas, contra las tres de la corona
  assert.equal(Object.keys(ACCESORIOS.tiara.base).length, 2);
});

test('v5 puesto: la corona y la tiara solo las elige el CEO; lleva la corona por defecto y la cambia por la tiara o se la quita', () => {
  assert.deepEqual([...SOLO_CEO], ['corona', 'tiara']);
  assert.deepEqual(accesoriosDe(CLAVE_CEO), LISTA_ACCESORIOS);
  for (const clave of CLAVES) {
    const lista = accesoriosDe(clave);
    assert.ok(!lista.includes('corona') && !lista.includes('tiara'), `${clave}: ve la corona o la tiara`);
    assert.equal(lista.length, LISTA_ACCESORIOS.length - 2);
    for (const a of SOLO_CEO) assert.equal(ponerAccesorio(NADA, clave, a, true), NADA, `${clave}: se puso ${a}`);
  }
  // el CEO: corona por defecto; la tiara la reemplaza; quitarla deja la cabeza libre; la corona vuelve
  assert.deepEqual(aspectoCeo(NADA).accesorios, ['corona', 'corbata']);
  let p = ponerAccesorio(NADA, CLAVE_CEO, 'tiara', true, MARCAS.ceo);
  assert.deepEqual(aspectoCeo(p).accesorios, ['tiara', 'corbata']);
  assert.deepEqual(leerPersonal(JSON.stringify(p)), p, 'la tiara sigue al recargar');
  p = ponerAccesorio(p, CLAVE_CEO, 'tiara', false, MARCAS.ceo);
  assert.deepEqual(aspectoCeo(p).accesorios, ['corona', 'corbata'], 'sin tiara vuelve la corona de siempre');
  p = ponerAccesorio(p, CLAVE_CEO, 'corona', false, MARCAS.ceo);
  assert.deepEqual(aspectoCeo(p).accesorios, ['corbata']);
  p = ponerAccesorio(p, CLAVE_CEO, 'tiara', true, MARCAS.ceo);
  assert.deepEqual(aspectoCeo(p).accesorios, ['tiara', 'corbata']);
  p = ponerAccesorio(p, CLAVE_CEO, 'corona', true, MARCAS.ceo);
  assert.deepEqual(aspectoCeo(p).accesorios, ['corona', 'corbata']);
  assert.deepEqual(p, NADA, 'volver a la corona es volver a lo de siempre');
  // el panel ofrece a cada uno su lista
  assert.match(fs.readFileSync(path.join(RAIZ, 'src/web/Personalizar.tsx'), 'utf8'), /accesoriosDe\(quien\.clave\)\.map/);
});

test('v5 puesto: una cuenta con la corona guardada (v4 o v5) deja de mostrarla, sin perder lo demás', () => {
  // v4: así guardaba una cuenta con corona y bufanda; v5: con la corona, lentes de sol y una marca quitada
  const v4 = JSON.stringify({ cuentas: { 'claude:Claude': { mascota: 'zorro', accesorios: ['corona', 'bufanda'] } } });
  const v5 = JSON.stringify({ cuentas: { 'codex:Codex': { accesorios: ['corona', 'lentes'], quitados: ['lentesSol'] }, 'gemini:Gemini': { accesorios: ['tiara'] } } });
  assert.deepEqual(leerPersonal(v4).cuentas, { 'claude:Claude': { mascota: 'zorro', accesorios: ['bufanda'] } });
  assert.deepEqual(leerPersonal(v5).cuentas, { 'codex:Codex': { accesorios: ['lentes'], quitados: ['lentesSol'] } });
  // y aunque llegue sin pasar por leerPersonal, la oficina y la vitrina no la dibujan
  const crudo = { cuentas: { 'claude:Claude': { accesorios: ['corona'] } } };
  assert.deepEqual(aspectoCuenta(cuentas[0], cuentas, crudo).accesorios, ['audifonosGerente']);
  const vista = aplicar(foto([ag('a', 'claude-1', 'claude', 'trabajando')]), crudo);
  assert.deepEqual(aspecto(vista.agentes[0], vista.cuentas, 0).accesorios, ['audifonosGerente']);
  // el CEO guardado con corona o tiara sigue igual
  const ceo = JSON.stringify({ cuentas: { [CLAVE_CEO]: { mascota: 'gato', accesorios: ['tiara'] } } });
  assert.deepEqual(aspectoCeo(leerPersonal(ceo)), { animal: 'gato', accesorios: ['tiara', 'corbata'] });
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
