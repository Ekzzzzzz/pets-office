// Capturas y medición con Chrome sin ventana, por el protocolo de depuración (CDP).
// (Chrome con --screenshot se cuelga: la página mantiene abierta la conexión de eventos.)
//
// Uso: npm run build && node scripts/capturas.mjs [--tmp <carpeta>] [--salida docs/capturas] [--segundos 10]
//
// 1. Arma la oficina falsa de scripts/demo.mjs (30 agentes, 6 proyectos) en un HOME temporal.
// 2. Levanta Pets Office con ese HOME y abre Chrome sin ventana.
// 3. Saca las capturas de escritorio, de celular (390 px) y de cada comportamiento.
// 4. Mide cuánto tarda en promedio el dibujo de cada cuadro.
// Todo lo que crea (HOME, perfil de Chrome, procesos) se borra al terminar, también si falla o se corta.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { armarDemo } from './demo.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, def) => {
  const i = process.argv.indexOf(k);
  return i > 0 ? process.argv[i + 1] : def;
};
const SALIDA = path.resolve(arg('--salida', path.join(RAIZ, 'docs', 'capturas')));
const SEGUNDOS = Number(arg('--segundos', 10));
// El perfil de Chrome (lo pesado) va a --tmp. El HOME falso (unos KB) va siempre a la carpeta temporal del
// sistema: su ruta sale en la ficha de las capturas y así no lleva el nombre de nadie.
const BASE = fs.mkdtempSync(path.join(path.resolve(arg('--tmp', os.tmpdir())), 'pets-office-capturas-'));
const HOME_DEMO = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-office-demo-'));
const CHROME = process.env.CHROME ?? 'google-chrome';

const procesos = [];
let limpio = false;
function limpiar() {
  if (limpio) return;
  limpio = true;
  for (const p of procesos) if (p.exitCode === null) p.kill('SIGKILL');
  fs.rmSync(BASE, { recursive: true, force: true });
  fs.rmSync(HOME_DEMO, { recursive: true, force: true });
}
process.on('exit', limpiar);
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(130));

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

function arrancarOficina(home) {
  return new Promise((ok, mal) => {
    const p = spawn(process.execPath, [path.join(RAIZ, 'dist', 'cli.js'), '--puerto', '0'], { env: { ...process.env, HOME: home, XDG_CONFIG_HOME: '', CLAUDE_CONFIG_DIR: '' } });
    procesos.push(p);
    let s = '';
    p.stdout.on('data', (d) => {
      s += d;
      const m = s.match(/http:\/\/127\.0\.0\.1:(\d+)/);
      if (m) ok(`http://127.0.0.1:${m[1]}`);
    });
    p.on('exit', (c) => mal(new Error(`Pets Office salió con ${c}: ${s}`)));
  });
}

async function arrancarChrome() {
  const perfil = path.join(BASE, 'perfil');
  const p = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', `--lang=${process.env.CAPTURAS_LANG ?? 'en-US'}`, `--accept-lang=${process.env.CAPTURAS_LANG ?? 'en-US'}`, '--mute-audio', 'about:blank'], { stdio: 'ignore' });
  procesos.push(p);
  const archivo = path.join(perfil, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !fs.existsSync(archivo); i++) await espera(100);
  const puerto = fs.readFileSync(archivo, 'utf8').split('\n')[0];
  const pag = await (await fetch(`http://127.0.0.1:${puerto}/json/new?about:blank`, { method: 'PUT' })).json();
  return conectar(pag.webSocketDebuggerUrl);
}

function conectar(url) {
  return new Promise((ok, mal) => {
    const ws = new WebSocket(url);
    let id = 0;
    const pendientes = new Map();
    const oyentes = [];
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && pendientes.has(m.id)) {
        const { res, rej } = pendientes.get(m.id);
        pendientes.delete(m.id);
        m.error ? rej(new Error(`${m.error.message}`)) : res(m.result);
      } else if (m.method) for (const f of oyentes) f(m);
    };
    ws.onerror = mal;
    ws.onopen = () =>
      ok({
        enviar: (method, params = {}) =>
          new Promise((res, rej) => {
            pendientes.set(++id, { res, rej });
            ws.send(JSON.stringify({ id, method, params }));
          }),
        cuando: (method) => new Promise((res) => oyentes.push((m) => m.method === method && res(m.params))),
        cerrar: () => ws.close(),
      });
  });
}

async function main() {
  const home = HOME_DEMO;
  armarDemo(home);
  const url = await arrancarOficina(home);
  const cdp = await arrancarChrome();
  const { enviar } = cdp;
  await enviar('Page.enable');
  await enviar('Runtime.enable');
  const evaluar = async (expr) => (await enviar('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result.value;
  fs.mkdirSync(SALIDA, { recursive: true });
  const guardar = async (nombre, op = {}) => {
    const { data } = await enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, ...op });
    fs.writeFileSync(path.join(SALIDA, nombre), Buffer.from(data, 'base64'));
    console.log(`  ${path.relative(RAIZ, path.join(SALIDA, nombre))}`);
  };
  const abrir = async (ancho, alto, celular, hora) => {
    await enviar('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: celular ? 2 : 1, mobile: celular });
    await enviar('Emulation.setTouchEmulationEnabled', { enabled: celular, maxTouchPoints: celular ? 5 : 1 });
    const cargo = cdp.cuando('Page.loadEventFired');
    await enviar('Page.navigate', { url: hora ? `${url}/?hora=${hora}` : url });
    await cargo;
    for (let i = 0; i < 50 && !(await evaluar('!!window.__petsOffice')); i++) await espera(100);
    await espera(1500);
  };
  const altoPagina = () => evaluar('Math.ceil(document.documentElement.scrollHeight)');
  const medir = async () => {
    await evaluar('window.__petsOffice.reiniciar()');
    await espera(SEGUNDOS * 1000);
    return evaluar('({ ...window.__petsOffice.medida })');
  };

  const foto = await (await fetch(`${url}/api/estado`)).json();
  const ags = foto.agentes;
  console.log(`Oficina falsa: ${ags.length} agentes en ${new Set(ags.map((a) => a.proyecto)).size} proyectos.`);

  // --- escritorio ---
  console.log('Escritorio (1600 px):');
  await abrir(1600, 1000, false);
  await guardar('escritorio.png', { clip: { x: 0, y: 0, width: 1600, height: await altoPagina(), scale: 1 } });
  const mEscritorio = await medir();
  // y en un equipo lento: Chrome frena la CPU 4 veces
  await enviar('Emulation.setCPUThrottlingRate', { rate: 4 });
  const mLento = await medir();
  await enviar('Emulation.setCPUThrottlingRate', { rate: 1 });

  // cada comportamiento, de cerca (alrededor de quien lo muestra)
  const ahora = Date.now();
  const enMesa = (a) => ['trabajando', 'pensando', 'esperando'].includes(a.estado);
  const elegir = {
    'comportamiento-error.png': ags.find((a) => enMesa(a) && a.error && a.tipo === 'claude'),
    'comportamiento-racha.png': ags.find((a) => enMesa(a) && a.racha >= 3 && a.tipo === 'claude'),
    'comportamiento-tazas.png': ags.find((a) => enMesa(a) && a.desde && ahora - Date.parse(a.desde) > 90 * 60_000),
    'comportamiento-cupo.png': ags.find((a) => enMesa(a) && a.cupo && a.cupo.usadoPct >= 80 && a.cupo.usadoPct < 100),
    'comportamiento-espera.png': ags.find((a) => a.estado === 'esperando' && ahora - Date.parse(a.ultimaActividad) > 3 * 60_000),
    'comportamiento-herramienta-lee.png': ags.find((a) => a.estado === 'trabajando' && a.herramienta === 'Grep'),
    'comportamiento-herramienta-web.png': ags.find((a) => a.estado === 'trabajando' && a.herramienta === 'WebSearch' && !a.padre),
    'comportamiento-herramienta-delega.png': ags.find((a) => a.estado === 'trabajando' && a.herramienta === 'Task'),
  };
  for (const [nombre, a] of Object.entries(elegir)) {
    if (!a) throw new Error(`La oficina falsa no tiene a nadie para ${nombre}`);
    const p = await evaluar(`window.__petsOffice.donde(${JSON.stringify(a.id)})`);
    await guardar(nombre, { clip: { x: Math.max(0, p.x - 90), y: Math.max(0, p.y - 80), width: 180, height: 150, scale: 2 } });
  }
  for (const [nombre, sala] of [['departamento.png', `depto:${ags.find((a) => a.error)?.proyecto}`], ['piso-abajo-sala.png', 'sala'], ['piso-abajo-cocina.png', 'cocina'], ['piso-abajo-comedor.png', 'comedor']]) {
    const s = await evaluar(`window.__petsOffice.sala(${JSON.stringify(sala)})`);
    await guardar(nombre, { clip: { x: s.x, y: s.y, width: s.w, height: s.h, scale: 1.5 } });
  }

  // --- celular (390 px) ---
  console.log('Celular (390 px):');
  await abrir(390, 844, true);
  const ancho = await evaluar('({ pagina: document.documentElement.scrollWidth, lienzo: document.querySelector("canvas.oficina").getBoundingClientRect().width, alto: document.querySelector("canvas.oficina").getBoundingClientRect().height })');
  if (ancho.pagina > 390) throw new Error(`a 390 px la página se sale de lado (${ancho.pagina} px)`);
  await guardar('celular.png', { clip: { x: 0, y: 0, width: 390, height: await altoPagina(), scale: 1 } });
  await guardar('celular-pantalla.png', { clip: { x: 0, y: 0, width: 390, height: 844, scale: 1 } });
  const mCelular = await medir();
  // tocar una mascota (con el dedo: eventos táctiles) y ver que la ficha la muestra
  const tocado = elegir['comportamiento-error.png'];
  const p = await evaluar(`window.__petsOffice.donde(${JSON.stringify(tocado.id)})`);
  const toque = { x: p.x, y: p.y - (await evaluar('scrollY')), radiusX: 8, radiusY: 8 };
  await enviar('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [toque] });
  await enviar('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await espera(1200);
  const titulo = await evaluar('document.querySelector(".ficha h2")?.textContent ?? ""');
  const falla = await evaluar('document.querySelector(".alerta")?.textContent ?? ""');
  if (!/It failed|Le falló/.test(falla)) throw new Error(`tocar la mascota no abrió su ficha (ficha: "${titulo}")`);
  await guardar('celular-ficha.png', { clip: { x: 0, y: await evaluar('scrollY'), width: 390, height: 844, scale: 1 } });

  // --- día y noche (v3): la hora simulada con ?hora=HH:MM ---
  console.log('Día, atardecer y noche:');
  await enviar('Emulation.setCPUThrottlingRate', { rate: 1 });
  await abrir(390, 844, true, '22:00');
  await guardar('luz-noche-390.png', { clip: { x: 0, y: 0, width: 390, height: 844, scale: 1 } });
  for (const [hora, nombre] of [['12:00', 'dia'], ['18:00', 'atardecer'], ['22:00', 'noche']]) {
    await abrir(1280, 900, false, hora);
    await guardar(`luz-${nombre}-1280.png`, { clip: { x: 0, y: 0, width: 1280, height: await altoPagina(), scale: 1 } });
  }

  const p95 = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length * 0.95)] ?? 0;
  const r = (m) => ({ cuadros: m.cuadros, promedio_ms: +(m.ms / Math.max(1, m.cuadros)).toFixed(2), p95_ms: +p95(m.muestras).toFixed(2), max_ms: +m.max.toFixed(2) });
  const medida = {
    agentes: ags.length,
    proyectos: new Set(ags.map((a) => a.proyecto)).size,
    segundos: SEGUNDOS,
    chrome: (await evaluar('navigator.userAgent')).match(/Chrome\/[\d.]+/)?.[0],
    equipo: `${os.cpus().length} hilos`,
    escritorio_1600: r(mEscritorio),
    escritorio_1600_cpu_4_veces_mas_lenta: r(mLento),
    celular_390: { ...r(mCelular), lienzo_px: `${Math.round(ancho.lienzo)}×${Math.round(ancho.alto)}` },
    toque_en_celular: `abrió la ficha: «${titulo}»`,
  };
  console.log(JSON.stringify(medida, null, 2));
  fs.writeFileSync(path.join(SALIDA, 'medida.json'), JSON.stringify(medida, null, 2) + '\n');
  cdp.cerrar();
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(`capturas: ${e.message}`);
    process.exit(1);
  });
