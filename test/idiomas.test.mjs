// v3: los 6 idiomas (página y terminal) y --allowed-host para `tailscale serve`.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { DICCIONARIOS, elegir, IDIOMAS, cambiarIdioma, t } from '../src/web/i18n.ts';
import { TEXTOS, elegir as elegirCli, idiomaTerminal } from '../dist/textos.js';
import { hostPermitido, nombreDeHost } from '../dist/servidor.js';

const RAIZ = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const vars = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

test('v3: los 6 idiomas tienen las mismas claves, ninguna vacía y las mismas {variables}', () => {
  assert.deepEqual([...IDIOMAS], ['en', 'es', 'pt-BR', 'zh-CN', 'it', 'ja']);
  const claves = Object.keys(DICCIONARIOS.en).sort();
  for (const i of IDIOMAS) {
    assert.deepEqual(Object.keys(DICCIONARIOS[i]).sort(), claves, i);
    for (const k of claves) {
      assert.ok(DICCIONARIOS[i][k].trim(), `${i}.${k} vacía`);
      assert.equal(vars(DICCIONARIOS[i][k]), vars(DICCIONARIOS.en[k]), `${i}.${k}: variables distintas`);
    }
  }
});

test('v3: cada idioma cambia los textos (y el inglés es el de respaldo)', () => {
  const vistos = new Set();
  for (const i of IDIOMAS) {
    cambiarIdioma(i);
    vistos.add(t('tocaMascota'));
    assert.equal(t('nMas', { n: 3 }).includes('3'), true);
  }
  assert.equal(vistos.size, 6);
  cambiarIdioma('en');
  assert.equal(t('cocina'), 'Kitchen');
});

test('v3: el idioma del navegador o del sistema se acerca al más parecido', () => {
  assert.equal(elegir('es-PE'), 'es');
  assert.equal(elegir('pt'), 'pt-BR');
  assert.equal(elegir('pt-PT'), 'pt-BR');
  assert.equal(elegir('zh-Hans-CN'), 'zh-CN');
  assert.equal(elegir('ja-JP'), 'ja');
  assert.equal(elegir('de-DE'), undefined);
  assert.equal(elegirCli('es_PE.UTF-8'), 'es');
  assert.equal(idiomaTerminal(undefined, { LANG: 'C' }), 'en');
  assert.equal(idiomaTerminal(undefined, { LANG: 'it_IT.UTF-8' }), 'it');
  assert.equal(idiomaTerminal('ja', { LANG: 'it_IT.UTF-8' }), 'ja');
});

test('v3: la ayuda de la terminal sale en los 6 idiomas y nombra todas las opciones', () => {
  const ayudas = new Set();
  for (const i of IDIOMAS) {
    const r = spawnSync(process.execPath, ['dist/cli.js', '--help', '--lang', i], { cwd: RAIZ, encoding: 'utf8', env: { ...process.env, LANG: 'C' } });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout, TEXTOS[i].ayuda);
    for (const o of ['--port', '--host', '--allowed-host', '--account', '--lang', '--once']) assert.ok(r.stdout.includes(o), `${i}: falta ${o}`);
    ayudas.add(r.stdout);
  }
  assert.equal(ayudas.size, 6);
  const mal = spawnSync(process.execPath, ['dist/cli.js', '--lang', 'xx'], { cwd: RAIZ, encoding: 'utf8' });
  assert.notEqual(mal.status, 0);
});

test('v3: --lang llega a la página en la foto', () => {
  const r = spawnSync(process.execPath, ['dist/cli.js', '--once', '--lang', 'pt-BR'], { cwd: RAIZ, encoding: 'utf8', env: { ...process.env, HOME: fs.mkdtempSync('/tmp/po-') } });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).idioma, 'pt-BR');
});

test('v3: la página no tiene textos escritos fuera del diccionario', () => {
  for (const f of ['src/web/App.tsx', 'src/web/Ficha.tsx']) {
    const codigo = fs.readFileSync(path.join(RAIZ, f), 'utf8').split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
    assert.doesNotMatch(codigo, /[áéíóúñ¿¡]/i, f);
  }
});

test('v3: --allowed-host acepta solo ese nombre (con o sin :443) y rechaza comodines e IPs', () => {
  const n = nombreDeHost('Mi-PC.mi-red.ts.net.');
  assert.equal(n, 'mi-pc.mi-red.ts.net');
  assert.ok(hostPermitido('mi-pc.mi-red.ts.net', 4747, undefined, [n]));
  assert.ok(hostPermitido('mi-pc.mi-red.ts.net:443', 4747, undefined, [n]));
  assert.ok(!hostPermitido('otro.mi-red.ts.net', 4747, undefined, [n]));
  assert.ok(!hostPermitido('mi-pc.mi-red.ts.net', 4747));
  for (const malo of ['*.ts.net', '100.64.0.1', 'localhost', 'a b.ts.net', 'x.ts.net:8080']) assert.throws(() => nombreDeHost(malo), malo);
});

test('v3: el README principal es en inglés y enlaza las 5 traducciones, que existen y avisan que son traducción', () => {
  const principal = fs.readFileSync(path.join(RAIZ, 'README.md'), 'utf8');
  const enlace = 'https://github.com/Ekzzzzzz/pets-office/blob/main/';
  assert.match(principal, /^<h1 align="center">Pets Office<\/h1>$/m);
  assert.match(principal, /## Getting started/);
  for (const f of ['README.es.md', 'README.pt-BR.md', 'README.zh-CN.md', 'README.it.md', 'README.ja.md']) {
    assert.ok(principal.includes(`](${enlace}${f})`), `falta el enlace a ${f}`);
    const tr = fs.readFileSync(path.join(RAIZ, f), 'utf8');
    assert.ok(tr.includes(`](${enlace}README.md)`), `${f} no enlaza al README en inglés`);
    assert.match(tr, /^> .*README/m, `${f} no avisa que es traducción`);
  }
});

test('privacidad 1.0: cada README dice que tras clonar hay que correr `npm run build`, la versión (1.2.0 desde la v5), la llave con # y los alias como la página', () => {
  const archivo = { en: 'README.md', es: 'README.es.md', 'pt-BR': 'README.pt-BR.md', 'zh-CN': 'README.zh-CN.md', it: 'README.it.md', ja: 'README.ja.md' };
  const pkg = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
  const lock = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package-lock.json'), 'utf8'));
  assert.equal(pkg.version, '1.2.0');
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  // instalar desde npm no corre scripts (sin el aviso de allowScripts): se arma al empaquetar
  for (const s of ['preinstall', 'install', 'postinstall', 'prepare']) assert.equal(pkg.scripts[s], undefined, `package.json tiene "${s}"`);
  assert.equal(pkg.scripts.prepack, 'npm run build');
  for (const i of IDIOMAS) {
    const r = fs.readFileSync(path.join(RAIZ, archivo[i]), 'utf8');
    const D = DICCIONARIOS[i];
    assert.match(r, /npm install\nnpm run build/, `${archivo[i]}: falta "npm run build" después de clonar`);
    assert.match(r, /`npm run build`.*`prepack`/, `${archivo[i]}: no explica que se arma al empaquetar`);
    assert.match(r, /pets-office --version {3}# 1\.2\.0/, `${archivo[i]}: no dice la versión`);
    assert.ok(r.includes('#llave=') && !r.includes('?llave='), `${archivo[i]}: la llave no va después del #`);
    for (const k of ['alProyecto', 'alAgente']) {
      const ej = D[k].replace('{n}', k === 'alProyecto' ? 1 : 2);
      assert.ok(r.includes(ej), `${archivo[i]}: el ejemplo de alias no es como en la página («${ej}»)`);
    }
    for (const k of ['v_herramienta', 'v_mcp']) assert.ok(r.includes(D[k]), `${archivo[i]}: no dice «${D[k]}»`);
  }
});

test('v4: cada README muestra el GIF de la oficina navideña (menos de 5 MB) y nombra Gemini CLI, la personalización y el sonido como la página', () => {
  const archivo = { en: 'README.md', es: 'README.es.md', 'pt-BR': 'README.pt-BR.md', 'zh-CN': 'README.zh-CN.md', it: 'README.it.md', ja: 'README.ja.md' };
  const gif = path.join(RAIZ, 'docs', 'capturas', 'oficina-navidad.gif');
  const bytes = fs.readFileSync(gif);
  assert.match(bytes.subarray(0, 6).toString('latin1'), /^GIF8[79]a$/, 'oficina-navidad.gif no es un GIF');
  assert.ok(bytes.length < 5_000_000, `el GIF pesa ${bytes.length} bytes (el tope es 5 MB)`);
  for (const i of IDIOMAS) {
    const r = fs.readFileSync(path.join(RAIZ, archivo[i]), 'utf8');
    const D = DICCIONARIOS[i];
    assert.ok(r.includes('docs/capturas/oficina-navidad.gif'), `${archivo[i]}: no muestra el GIF`);
    assert.ok(r.includes('Gemini CLI') && r.includes('~/.gemini'), `${archivo[i]}: no nombra Gemini CLI ni ~/.gemini`);
    assert.ok(r.includes(`**${D.personalizar}`), `${archivo[i]}: no nombra «${D.personalizar}» como la página`);
    assert.ok(r.includes(`**${D.sonido}`), `${archivo[i]}: no nombra «${D.sonido}» como la página`);
  }
});

test('revisión v3: cada README dice que "ocultar" es solo para la pantalla y no promete una llave de un solo uso', () => {
  const archivo = { en: 'README.md', es: 'README.es.md', 'pt-BR': 'README.pt-BR.md', 'zh-CN': 'README.zh-CN.md', it: 'README.it.md', ja: 'README.ja.md' };
  for (const i of IDIOMAS) {
    const r = fs.readFileSync(path.join(RAIZ, archivo[i]), 'utf8');
    // la casilla se nombra como en la página, en la sección de privacidad, con el aviso de que es solo para la pantalla
    const linea = r.split('\n').find((l) => l.includes(`**${DICCIONARIOS[i].ocultar}**`));
    assert.ok(linea, `${archivo[i]} no nombra la casilla "${DICCIONARIOS[i].ocultar}"`);
    assert.ok(linea.length > 60,`${archivo[i]}: la línea de la casilla no explica qué esconde y qué no`);
    assert.doesNotMatch(r, /one-time key|un solo uso|uso único|monouso|一次性|使い捨て/, `${archivo[i]} promete una llave de un solo uso`);
    assert.match(r, /20\.19\+.*22\.12\+/,`${archivo[i]} no dice qué Node hace falta para armarla desde el código`);
  }
});

test('v5: cada README trae el tutorial del celular (phone → serve → QR → pantalla de inicio), la llave fija y los comandos autostart on/off (apagado por defecto)', () => {
  const archivo = { en: 'README.md', es: 'README.es.md', 'pt-BR': 'README.pt-BR.md', 'zh-CN': 'README.zh-CN.md', it: 'README.it.md', ja: 'README.ja.md' };
  // "Añadir a pantalla de inicio" como lo llama el iPhone en cada idioma
  const inicio = { en: 'Add to Home Screen', es: 'Añadir a pantalla de inicio', 'pt-BR': 'Adicionar à Tela de Início', 'zh-CN': '添加到主屏幕', it: 'Aggiungi alla schermata Home', ja: 'ホーム画面に追加' };
  for (const i of IDIOMAS) {
    const r = fs.readFileSync(path.join(RAIZ, archivo[i]), 'utf8');
    // cada paso se busca después del anterior, empezando por la sección del tutorial (`pets-office phone`)
    let desde = 0;
    for (const paso of ['pets-office phone', 'tailscale serve --bg --https=4747 http://127.0.0.1:4748', 'QR', inicio[i]]) {
      const n = r.indexOf(paso, desde);
      assert.ok(n >= 0, `${archivo[i]}: al tutorial le falta «${paso}» (o no va en orden)`);
      desde = n + paso.length;
    }
    assert.ok(r.includes('tailscale serve status'), `${archivo[i]}: no dice cómo comprobar serve`);
    assert.ok(r.includes('--https=4747') && r.includes('⚠️'), `${archivo[i]}: no avisa que el 4747 con --https hay que comprobarlo`);
    for (const o of ['--owner', '--rotate', '~/.config/pets-office/llave']) assert.ok(r.includes(o), `${archivo[i]}: no nombra ${o}`);
    // el arranque con el equipo: dos comandos de Pets Office (encender y apagar, una línea cada uno), sin unidad para copiar a mano
    assert.ok(r.includes('pets-office autostart on') && r.includes('pets-office autostart off'), `${archivo[i]}: faltan los comandos autostart on/off`);
    assert.ok(r.includes('autostart status') && r.includes('--dry-run'), `${archivo[i]}: no dice que status solo mira ni que hay --dry-run`);
    assert.ok(!r.includes('[Service]') && !r.includes('systemctl --user enable'), `${archivo[i]}: todavía trae la unidad de ejemplo`);
    assert.doesNotMatch(r, /generated (by|with) AI|made with AI|hech[oa] con (la )?IA|IA generativa/i, `${archivo[i]}: dice que se hizo con IA`);
  }
});
