// Pruebas de `pets-office autostart on|off|status` (v5) siempre en aislado: un HOME y un XDG_CONFIG_HOME falsos y un
// `systemctl` falso al principio del PATH que guarda su estado en una carpeta y anota cada llamada. Nada toca el systemd real.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(RAIZ, 'dist', 'cli.js');

const FALSO = `#!/bin/bash
# systemctl falso: --user <orden> ...; el estado vive en $FALSO_ESTADO
[ "$1" = "--user" ] || { echo "falta --user" >&2; exit 64; }
shift
echo "$*" >> "$FALSO_ESTADO/llamadas.log"
[ -n "$FALSO_FALLA" ] && [ "$1" = "$FALSO_FALLA" ] && { echo "fallo simulado de $1" >&2; exit 1; }
case "$1" in
  show-environment) [ -e "$FALSO_ESTADO/sin-systemd" ] && { echo "Failed to connect to bus" >&2; exit 1; }; echo "PATH=/usr/bin"; exit 0 ;;
  is-enabled) if [ -e "$FALSO_ESTADO/habilitada" ]; then echo enabled; exit 0; else echo disabled; exit 1; fi ;;
  is-active) if [ -e "$FALSO_ESTADO/activa" ]; then echo active; exit 0; else echo inactive; exit 3; fi ;;
  enable) touch "$FALSO_ESTADO/habilitada"; exit 0 ;;
  restart) touch "$FALSO_ESTADO/activa"; exit 0 ;;
  disable) rm -f "$FALSO_ESTADO/habilitada" "$FALSO_ESTADO/activa"; exit 0 ;;
  daemon-reload) exit 0 ;;
esac
echo "orden no prevista: $*" >&2
exit 64
`;

let RAIZ_FALSA;
let HOME_FALSO;
let ESTADO;
let UNIDAD;

const nuevo = () => {
  RAIZ_FALSA = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-office-arranque-'));
  HOME_FALSO = path.join(RAIZ_FALSA, 'home');
  ESTADO = path.join(RAIZ_FALSA, 'estado');
  const bin = path.join(RAIZ_FALSA, 'bin');
  for (const d of [HOME_FALSO, ESTADO, bin]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(bin, 'systemctl'), FALSO, { mode: 0o755 });
  UNIDAD = path.join(HOME_FALSO, '.config', 'systemd', 'user', 'pets-office.service');
};
const limpiar = () => RAIZ_FALSA && fs.rmSync(RAIZ_FALSA, { recursive: true, force: true });
beforeEach(() => {
  limpiar();
  nuevo();
});
after(limpiar);

function correr(args, extra = {}) {
  const env = {
    PATH: `${path.join(RAIZ_FALSA, 'bin')}:${process.env.PATH}`,
    HOME: HOME_FALSO,
    FALSO_ESTADO: ESTADO,
    LANG: 'C',
    ...extra,
  };
  const r = spawnSync(process.execPath, [CLI, '--lang', 'en', 'autostart', ...args], { env, encoding: 'utf8', timeout: 30000 });
  return { codigo: r.status, salida: r.stdout, error: r.stderr };
}
const llamadas = () => (fs.existsSync(path.join(ESTADO, 'llamadas.log')) ? fs.readFileSync(path.join(ESTADO, 'llamadas.log'), 'utf8').trim().split('\n') : []);
const estado = (n) => fs.existsSync(path.join(ESTADO, n));
const ejecuta = () => fs.readFileSync(UNIDAD, 'utf8').match(/^ExecStart=(.*)$/m)[1];

test('autostart: el systemctl falso es el que se usa, y la prueba sale de un HOME falso', () => {
  const r = spawnSync('sh', ['-c', 'command -v systemctl'], { env: { PATH: `${path.join(RAIZ_FALSA, 'bin')}:${process.env.PATH}` }, encoding: 'utf8' });
  assert.equal(r.stdout.trim(), path.join(RAIZ_FALSA, 'bin', 'systemctl'));
  assert.ok(HOME_FALSO.startsWith(os.tmpdir()));
});

test('autostart status: apagado por defecto, no escribe nada y no llama a systemctl', () => {
  const r = correr(['status']);
  assert.equal(r.codigo, 0, r.error);
  assert.match(r.salida, /OFF \(the default\)/);
  assert.match(r.salida, /pets-office autostart on/);
  assert.equal(fs.existsSync(UNIDAD), false);
  assert.equal(fs.existsSync(path.join(HOME_FALSO, '.config')), false, 'status no debe crear carpetas');
  assert.deepEqual(llamadas(), []);
});

test('autostart on: guarda la unidad de usuario, la activa en orden y deja el modo celular con las opciones pedidas', () => {
  const r = correr(['on', '--owner', 'yo@example.com', '--public-port', '4747', '--port', '4748', '--minutes', '30']);
  assert.equal(r.codigo, 0, r.error);
  assert.match(r.salida, /Autostart is ON/);
  const unidad = fs.readFileSync(UNIDAD, 'utf8');
  assert.match(unidad, /^# Managed by `pets-office autostart`/);
  assert.match(unidad, /\[Install\]\nWantedBy=default.target/);
  assert.match(ejecuta(), new RegExp(`^${process.execPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} ${CLI.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} phone --owner yo@example.com --public-port 4747 --port 4748 --minutes 30$`));
  assert.deepEqual(llamadas().filter((l) => !/^is-/.test(l)), ['show-environment', 'daemon-reload', 'enable pets-office.service', 'restart pets-office.service']);
  assert.ok(estado('habilitada') && estado('activa'));
});

test('autostart on con alias en español: arranque activar --dueno', () => {
  const r = spawnSync(process.execPath, [CLI, '--lang', 'es', 'arranque', 'activar', '--dueno', 'yo@example.com'], {
    env: { PATH: `${path.join(RAIZ_FALSA, 'bin')}:${process.env.PATH}`, HOME: HOME_FALSO, FALSO_ESTADO: ESTADO },
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /ENCENDIDO/);
  assert.match(ejecuta(), /phone --owner yo@example.com$/);
  const s = spawnSync(process.execPath, [CLI, '--lang', 'es', 'arranque', 'estado'], { env: { PATH: process.env.PATH, HOME: HOME_FALSO, FALSO_ESTADO: ESTADO }, encoding: 'utf8' });
  assert.equal(s.status, 0);
  const d = spawnSync(process.execPath, [CLI, '--lang', 'es', 'arranque', 'desactivar'], {
    env: { PATH: `${path.join(RAIZ_FALSA, 'bin')}:${process.env.PATH}`, HOME: HOME_FALSO, FALSO_ESTADO: ESTADO },
    encoding: 'utf8',
  });
  assert.equal(d.status, 0, d.stderr);
  assert.match(d.stdout, /APAGADO/);
  assert.equal(fs.existsSync(UNIDAD), false);
});

test('autostart on respeta XDG_CONFIG_HOME', () => {
  const xdg = path.join(RAIZ_FALSA, 'otra-config');
  const r = correr(['on'], { XDG_CONFIG_HOME: xdg });
  assert.equal(r.codigo, 0, r.error);
  assert.ok(fs.existsSync(path.join(xdg, 'systemd', 'user', 'pets-office.service')));
  assert.equal(fs.existsSync(UNIDAD), false);
});

test('autostart status después de on: dice ENCENDIDO con el comando y el estado de systemd, y no cambia nada', () => {
  correr(['on', '--owner', 'yo@example.com']);
  const antes = fs.readFileSync(UNIDAD, 'utf8');
  const n = llamadas().length;
  const r = correr(['status']);
  assert.equal(r.codigo, 0, r.error);
  assert.match(r.salida, /Autostart: ON \(enabled: enabled, running: active\)/);
  assert.match(r.salida, /phone --owner yo@example.com/);
  assert.match(r.salida, /pets-office autostart off/);
  assert.equal(fs.readFileSync(UNIDAD, 'utf8'), antes);
  assert.deepEqual(llamadas().slice(n).filter((l) => !/^is-/.test(l)), [], 'status solo puede preguntar (is-enabled, is-active)');
});

test('autostart on dos veces: la segunda dice que ya estaba y no escribe ni reinicia; con otras opciones sí actualiza', () => {
  correr(['on', '--owner', 'yo@example.com']);
  const n = llamadas().length;
  const otra = correr(['on', '--owner', 'yo@example.com']);
  assert.equal(otra.codigo, 0, otra.error);
  assert.match(otra.salida, /already on with these options/);
  assert.deepEqual(llamadas().slice(n).filter((l) => !/^(is-|show-)/.test(l)), []);

  const cambia = correr(['on', '--owner', 'otro@example.com']);
  assert.equal(cambia.codigo, 0, cambia.error);
  assert.match(cambia.salida, /already on: I updated it/);
  assert.match(ejecuta(), /--owner otro@example.com$/);
});

test('autostart off: detiene, borra la unidad y recarga; otra vez off dice que ya estaba apagado sin llamar a systemctl', () => {
  correr(['on']);
  const r = correr(['off']);
  assert.equal(r.codigo, 0, r.error);
  assert.match(r.salida, /Autostart is OFF/);
  assert.equal(fs.existsSync(UNIDAD), false);
  assert.equal(estado('habilitada') || estado('activa'), false);
  assert.deepEqual(llamadas().slice(-3), ['show-environment', 'disable --now pets-office.service', 'daemon-reload']);
  const n = llamadas().length;
  const otra = correr(['off']);
  assert.equal(otra.codigo, 0, otra.error);
  assert.match(otra.salida, /already off/);
  assert.equal(llamadas().length, n);
  assert.match(correr(['status']).salida, /OFF \(the default\)/);
});

test('--dry-run: muestra la unidad y los pasos, y no escribe ni llama a systemctl (ni al encender ni al apagar)', () => {
  const r = correr(['on', '--dry-run', '--owner', 'yo@example.com']);
  assert.equal(r.codigo, 0, r.error);
  assert.match(r.salida, /Dry run: nothing was written or started/);
  assert.match(r.salida, /ExecStart=.* phone --owner yo@example.com/);
  assert.match(r.salida, /daemon-reload, enable, restart/);
  assert.equal(fs.existsSync(UNIDAD), false);
  assert.deepEqual(llamadas(), []);

  correr(['on']);
  const n = llamadas().length;
  const apagar = correr(['off', '--dry-run']);
  assert.equal(apagar.codigo, 0, apagar.error);
  assert.match(apagar.salida, /Dry run: nothing was changed/);
  assert.ok(fs.existsSync(UNIDAD), 'el dry-run no borra');
  assert.equal(llamadas().length, n);
});

test('autostart on no deja pasar --rotate ni --host (el servicio no cambia la llave ni se abre a la red), ni opciones malas', () => {
  for (const malo of [['--rotate'], ['--host', '0.0.0.0'], ['--port', 'abc'], ['--owner', 'a b'], ['--minutes', '0'], ['--lang', 'xx'], ['--config', '/no/existe.json']]) {
    const r = correr(['on', ...malo]);
    assert.notEqual(r.codigo, 0, `${malo.join(' ')} debía fallar`);
    assert.equal(fs.existsSync(UNIDAD), false);
  }
  assert.deepEqual(llamadas(), []);
});

test('autostart: una acción desconocida falla con un mensaje claro y no toca nada', () => {
  const r = correr(['maybe']);
  assert.notEqual(r.codigo, 0);
  assert.match(r.error, /autostart expects on, off or status/);
  assert.deepEqual(llamadas(), []);
});

test('autostart on sin systemd de usuario: lo dice, sale con error y no deja la unidad escrita', () => {
  fs.writeFileSync(path.join(ESTADO, 'sin-systemd'), '');
  const r = correr(['on']);
  assert.equal(r.codigo, 1);
  assert.match(r.error, /systemctl --user` does not answer/);
  assert.equal(fs.existsSync(UNIDAD), false);
  const off = correr(['off']);
  assert.equal(off.codigo, 0, 'sin unidad, off ya estaba apagado');
});

test('autostart on: si `enable` falla, la unidad queda como estaba (sin crear) y se dice en qué paso', () => {
  const r = correr(['on'], { FALSO_FALLA: 'enable' });
  assert.equal(r.codigo, 1);
  assert.match(r.error, /stopped at `systemctl --user enable pets-office.service`/);
  assert.equal(fs.existsSync(UNIDAD), false);
  // y si ya había una unidad mía, vuelve la anterior
  correr(['on', '--owner', 'yo@example.com']);
  const antes = fs.readFileSync(UNIDAD, 'utf8');
  fs.rmSync(path.join(ESTADO, 'habilitada'));
  const r2 = correr(['on', '--owner', 'otro@example.com'], { FALSO_FALLA: 'enable' });
  assert.equal(r2.codigo, 1);
  assert.equal(fs.readFileSync(UNIDAD, 'utf8'), antes);
});

test('autostart: no toca un archivo que Pets Office no creó (ni para encender ni para apagar), pero status lo cuenta', () => {
  fs.mkdirSync(path.dirname(UNIDAD), { recursive: true });
  fs.writeFileSync(UNIDAD, '[Service]\nExecStart=/bin/true\n');
  for (const accion of [['on'], ['off']]) {
    const r = correr(accion);
    assert.equal(r.codigo, 1);
    assert.match(r.error, /Pets Office did not create it/);
  }
  assert.equal(fs.readFileSync(UNIDAD, 'utf8'), '[Service]\nExecStart=/bin/true\n');
  assert.deepEqual(llamadas(), []);
  const s = correr(['status']);
  assert.equal(s.codigo, 0);
  assert.match(s.salida, /did not create it/);
});

test('autostart --help muestra la ayuda sin tocar nada; la ayuda general nombra el comando', () => {
  const r = correr(['--help']);
  assert.equal(r.codigo, 0);
  assert.match(r.salida, /autostart on\|off\|status/);
  assert.deepEqual(llamadas(), []);
});

test('macOS y Windows: dicen con claridad que todavía no está disponible, sin fallar feo ni escribir', async () => {
  const { arranque } = await import('../dist/arranque.js');
  const { TEXTOS } = await import('../dist/textos.js');
  const sc = () => assert.fail('no debe llamar a systemctl fuera de Linux');
  for (const [plataforma, nombre] of [['darwin', 'macOS'], ['win32', 'Windows']]) {
    for (const accion of ['on', 'off']) {
      const r = arranque({ accion, args: [], cli: '/x/dist/cli.js', plataforma, home: HOME_FALSO, systemctl: sc, T: TEXTOS.en });
      assert.equal(r.ok, false);
      assert.match(r.texto, new RegExp(`not available yet on ${nombre}`));
      assert.match(r.texto, /Nothing was changed/);
    }
    const s = arranque({ accion: 'status', args: [], cli: '/x/dist/cli.js', plataforma, home: HOME_FALSO, systemctl: sc, T: TEXTOS.es });
    assert.equal(s.ok, true);
    assert.match(s.texto, new RegExp(`todavía no está disponible en ${nombre}`));
  }
  assert.deepEqual(fs.readdirSync(HOME_FALSO), []);
});

test('autostart on desde una carpeta temporal (npx) se niega y pide instalarlo', async () => {
  const { arranque } = await import('../dist/arranque.js');
  const { TEXTOS } = await import('../dist/textos.js');
  const sc = () => assert.fail('no debe llamar a systemctl');
  for (const cli of ['/cache/.npm/_npx/abc123/node_modules/pets-office/dist/cli.js', path.join(os.tmpdir(), 'algo', 'dist', 'cli.js')]) {
    const r = arranque({ accion: 'on', args: [], cli, plataforma: 'linux', home: HOME_FALSO, env: {}, systemctl: sc, T: TEXTOS.en });
    assert.equal(r.ok, false);
    assert.match(r.texto, /npm install -g pets-office/);
  }
  assert.deepEqual(fs.readdirSync(HOME_FALSO), []);
});

test('la unidad escapa lo que systemd interpreta (%, $, comillas, espacios) y rechaza saltos de línea', async () => {
  const { paraSystemd, contenidoUnidad } = await import('../dist/arranque.js');
  assert.equal(paraSystemd('/usr/bin/node'), '/usr/bin/node');
  assert.equal(paraSystemd('/srv/a b/%h/$X/"q"'), '"/srv/a b/%%h/$$X/\\"q\\""');
  assert.throws(() => paraSystemd('a\nExecStartPre=/bin/evil'), /control character/);
  const u = contenidoUnidad('/usr/bin/node', '/opt/po/dist/cli.js', ['--owner', 'a@b.c']);
  assert.match(u, /^ExecStart=\/usr\/bin\/node \/opt\/po\/dist\/cli\.js phone --owner a@b\.c$/m);
  assert.equal(u.split('\n').filter((l) => l.startsWith('ExecStart=')).length, 1);
});
