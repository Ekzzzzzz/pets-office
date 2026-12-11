// v5: el menú del celular (☰). En el celular la cabecera solo tiene ☰, el nombre y el punto; Personaliza, el sonido,
// ocultar, el idioma y la conexión viven en el Telón, una cortina que corre desde el borde (el dueño la eligió de 4).
// (Lo que pasa en el navegador —abrir, cerrar con Escape o tocando afuera, el foco— lo prueba
// tareas/…/capturas-accesorios.mjs con Chrome; aquí va lo que se puede probar sin navegador.)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { DICCIONARIOS, IDIOMAS } from '../src/web/i18n.ts';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');

test('v5: solo queda el Telón: sin elegidor, sin ?menu=N y sin el código de las otras tres propuestas', () => {
  const menu = leer('src/web/Menu.tsx');
  const app = leer('src/web/App.tsx');
  const css = leer('src/web/menu.css');
  for (const fuera of ['PROPUESTAS', 'propuesta', 'menu-propuestas', 'CLAVE_MENU', 'menuEstilo', 'RECOMENDADA']) {
    assert.ok(!menu.includes(fuera), `Menu.tsx todavía tiene ${fuera}`);
    assert.ok(!app.includes(fuera), `App.tsx todavía tiene ${fuera}`);
  }
  // lo guardado en pets-office:menu ya no se lee, y el link no cambia nada
  assert.ok(!app.includes('pets-office:menu'));
  assert.ok(!/location\.search/.test(app + menu));
  for (const viejo of [/menu-p\d/, /Cristal/, /Mosaico/, /Burbuja/, /p[123]-(entra|sale|teja)/]) assert.doesNotMatch(css, viejo);
  for (const i of IDIOMAS) assert.equal(DICCIONARIOS[i].menuEstilo, undefined, `${i}: sobra menuEstilo`);
});

test('v5: el menú tiene sus textos en los 6 idiomas', () => {
  const claves = ['menu', 'menuAbrir', 'menuCerrar', 'si', 'no'];
  for (const i of IDIOMAS) for (const k of claves) assert.ok(DICCIONARIOS[i][k]?.trim(), `${i}: falta ${k}`);
  for (const i of IDIOMAS.filter((x) => x !== 'en' && x !== 'it')) assert.notEqual(DICCIONARIOS[i].menuCerrar, DICCIONARIOS.en.menuCerrar, i);
});

test('v5: en el celular la cabecera es ☰ + nombre + punto y el menú es un diálogo de verdad', () => {
  const app = leer('src/web/App.tsx');
  const celular = app.slice(app.indexOf('cabecera-celular'), app.indexOf('</header>', app.indexOf('cabecera-celular')));
  assert.match(celular, /boton-menu/);
  assert.match(celular, /aria-expanded=/);
  assert.match(celular, /aria-controls="menu-panel"/);
  for (const fuera of ['personalizar', 'alternarSonido', 'interruptor', '<select']) assert.ok(!celular.includes(fuera), `la cabecera del celular no debe tener ${fuera}`);
  // lo de atrás queda inerte mientras el menú está abierto
  assert.match(app, /<main inert=\{atras\}>/);
  const menu = leer('src/web/Menu.tsx');
  for (const a of ['role="dialog"', 'aria-modal="true"', 'aria-labelledby="titulo-menu"', 'role="switch"', "'Escape'", 'createPortal']) assert.ok(menu.includes(a), `el menú no tiene ${a}`);
});

test('v5: el Telón desenfoca (también en Safari), entra y sale con su animación y respeta el área segura', () => {
  const css = leer('src/web/menu.css');
  // cada backdrop-filter va con su -webkit- (Safari de iOS) y con el mismo valor
  const sin = [...css.matchAll(/(?<!-webkit-)backdrop-filter:\s*([^;]+);/g)].map((x) => x[1]);
  const con = [...css.matchAll(/-webkit-backdrop-filter:\s*([^;]+);/g)].map((x) => x[1]);
  assert.deepEqual(con, sin);
  assert.match(css, /\.menu-velo\s*\{[^}]*backdrop-filter:\s*blur\(/, 'el velo no desenfoca');
  assert.match(css, /\.menu-panel\s*\{[^}]*animation:\s*telon-entra/, 'la cortina no anima la entrada');
  assert.match(css, /\.menu-panel\[data-estado='cerrando'\]\s*\{[^}]*animation:\s*telon-sale/, 'la cortina no anima la salida');
  // radios grandes cuestan en equipos lentos (y en Chrome por software dejaban bordes sin desenfocar)
  for (const r of css.matchAll(/blur\((\d+)px\)/g)) assert.ok(Number(r[1]) <= 30, `desenfoca ${r[1]} px`);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /\.cabecera-celular\s*\{[^}]*safe-area-inset-top/);
  assert.match(css, /\.menu-panel\s*\{[^}]*safe-area-inset-bottom/);
  assert.match(leer('src/web/index.html'), /viewport-fit=cover/);
});

test('v5: la entrada de personalización y el título del panel son distintos en los 6 idiomas', () => {
  for (const i of IDIOMAS) {
    const { personalizar, p_titulo } = DICCIONARIOS[i];
    assert.ok(personalizar?.trim() && p_titulo?.trim(), i);
    assert.notEqual(personalizar, p_titulo, i);
  }
  assert.deepEqual([DICCIONARIOS.es.personalizar, DICCIONARIOS.es.p_titulo], ['Personaliza', 'Escoge tus personajes']);
  assert.deepEqual([DICCIONARIOS.en.personalizar, DICCIONARIOS.en.p_titulo], ['Customize', 'Pick your characters']);
  for (const [archivo, clave] of [['App.tsx', 'personalizar'], ['Menu.tsx', 'personalizar'], ['Personalizar.tsx', 'p_titulo']]) {
    const codigo = leer(`src/web/${archivo}`);
    assert.match(codigo, /<Mini animal="gato" tam=\{\d+\} \/>/, archivo);
    assert.ok(codigo.includes(`t('${clave}')`), archivo);
  }
});
