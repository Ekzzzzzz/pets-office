// Capturas y medición con Chrome sin ventana, por el protocolo de depuración (CDP).
// (Chrome con --screenshot se cuelga: la página mantiene abierta la conexión de eventos.)
//
// Uso: npm run build && node scripts/capturas.mjs [--tmp <carpeta>] [--salida docs/capturas] [--segundos 10] [--revision <carpeta>]
// (--revision: además, las capturas de revisión que no van al README: el puesto escrito en la vitrina, la oficina y la
// ficha, el CEO con tiara, la lista de accesorios de una cuenta y lo guardado en la v4 con corona.)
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
const REVISION = arg('--revision') && path.resolve(arg('--revision'));
// El GIF del README (necesita ffmpeg): cuántos segundos, a cuántos cuadros por segundo y de qué ancho.
const GIF_SEGUNDOS = Number(arg('--gif-segundos', 6));
const GIF_FPS = Number(arg('--gif-fps', 10));
const GIF_ANCHO = Number(arg('--gif-ancho', 1180));
const CHROME = process.env.CHROME ?? 'google-chrome';
const PLAZO_CDP_MS = 30_000;
const PLAZO_FFMPEG_MS = 120_000;

// Cada recurso se anota apenas se crea: si algo falla a la mitad, limpiar() borra lo que ya existía.
const temporales = [];
const crearTemporal = (base, prefijo) => {
  const d = fs.mkdtempSync(path.join(base, prefijo));
  temporales.push(d);
  return d;
};
const procesos = [];
let limpio = false;
function limpiar() {
  if (limpio) return;
  limpio = true;
  // Chrome y ffmpeg se lanzan en su propio grupo: se mata el grupo entero, no solo al proceso principal,
  // también si el principal ya salió (sus hijos pueden seguir vivos en el grupo).
  for (const p of procesos) {
    try {
      process.kill(-p.pid, 'SIGKILL');
    } catch {
      if (p.exitCode === null) p.kill('SIGKILL');
    }
  }
  for (const d of temporales) fs.rmSync(d, { recursive: true, force: true });
}
process.on('exit', limpiar);
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(130));

// El perfil de Chrome (lo pesado) va a --tmp. El HOME falso (unos KB) va a la carpeta temporal del sistema.
const BASE = crearTemporal(path.resolve(arg('--tmp', os.tmpdir())), 'pets-office-capturas-');
const HOME_DEMO = crearTemporal(os.tmpdir(), 'pets-office-demo-');

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

function arrancarOficina(home) {
  return new Promise((ok, mal) => {
    // La ficha muestra la ruta de la sesión. El HOME relativo muestra solo la carpeta de datos ficticios.
    const p = spawn(process.execPath, [path.join(RAIZ, 'dist', 'cli.js'), '--puerto', '0'], {
      cwd: path.dirname(home),
      env: { ...process.env, HOME: path.basename(home), XDG_CONFIG_HOME: '', CLAUDE_CONFIG_DIR: '' },
      detached: true,
    });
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
  const p = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', `--lang=${process.env.CAPTURAS_LANG ?? 'en-US'}`, `--accept-lang=${process.env.CAPTURAS_LANG ?? 'en-US'}`, '--mute-audio', 'about:blank'], { stdio: 'ignore', detached: true });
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
    // si la conexión se cae, nada queda esperando: todo lo pendiente se rechaza
    const soltar = (motivo) => {
      for (const { rej } of pendientes.values()) rej(new Error(motivo));
      pendientes.clear();
      for (const f of oyentes) f({ cerrado: motivo });
      oyentes.length = 0;
    };
    ws.onerror = mal;
    ws.onclose = () => soltar('se perdió la conexión con Chrome');
    ws.onopen = () =>
      ok({
        enviar: (method, params = {}) =>
          new Promise((res, rej) => {
            const n = ++id;
            const reloj = setTimeout(() => (pendientes.delete(n), rej(new Error(`Chrome no respondió a ${method} en ${PLAZO_CDP_MS / 1000} s`))), PLAZO_CDP_MS);
            pendientes.set(n, { res: (v) => (clearTimeout(reloj), res(v)), rej: (e) => (clearTimeout(reloj), rej(e)) });
            ws.send(JSON.stringify({ id: n, method, params }));
          }),
        cuando: (method) =>
          new Promise((res, rej) => {
            const reloj = setTimeout(() => rej(new Error(`Chrome no avisó ${method} en ${PLAZO_CDP_MS / 1000} s`)), PLAZO_CDP_MS);
            oyentes.push((m) => {
              if (m.cerrado) return (clearTimeout(reloj), rej(new Error(m.cerrado)));
              if (m.method === method) (clearTimeout(reloj), res(m.params));
            });
          }),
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
  if (REVISION) fs.mkdirSync(REVISION, { recursive: true });
  const guardar = async (nombre, op = {}, carpeta = SALIDA) => {
    const { data } = await enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, ...op });
    fs.writeFileSync(path.join(carpeta, nombre), Buffer.from(data, 'base64'));
    console.log(`  ${path.relative(RAIZ, path.join(carpeta, nombre))}`);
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
  if (!tocado.fuente.startsWith(path.basename(HOME_DEMO) + path.sep)) throw new Error('la ruta de la ficha debe ser relativa al HOME ficticio');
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

  // --- v4: personalización (el panel, con y sin el paquete navideño), el sonido y el GIF del README ---
  console.log('Personaliza, sonido y GIF:');
  const clic = (sel) => evaluar(`document.querySelector(${JSON.stringify(sel)}).click()`);
  const rectDe = (sel) => evaluar(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height }; })()`);
  const guardarElemento = async (nombre, sel, escala = 1) => {
    const r = await rectDe(sel);
    await guardar(nombre, { clip: { x: r.x, y: r.y, width: r.w, height: r.h, scale: escala } });
  };
  const sinDesborde = async (donde) => {
    const w = await evaluar('document.documentElement.scrollWidth');
    const panel = await rectDe('.personal');
    if (w > 390 || panel.x < 0 || panel.x + panel.w > 390.5) throw new Error(`a 390 px ${donde} se sale de lado (página ${w} px, panel ${Math.round(panel.x)}–${Math.round(panel.x + panel.w)})`);
  };
  const apagado = await evaluar('(() => { try { return localStorage.getItem("pets-office:sonido") } catch { return "?" } })()');
  const textoBoton = await evaluar('document.querySelector(".boton.sonido")?.getAttribute("aria-pressed")');
  if (textoBoton !== 'false' || apagado === '1') throw new Error(`el sonido no está apagado al abrir (aria-pressed=${textoBoton}, guardado=${apagado})`);

  // el panel en escritorio: sin y con el paquete navideño
  await evaluar('localStorage.clear()');
  await abrir(1280, 900, false, '20:00');
  await clic('.personalizar');
  await espera(500);
  await guardarElemento('personalizar.png', '.personal');
  await clic('.paquete');
  await espera(500);
  await guardarElemento('personalizar-navidad.png', '.personal');
  await clic('.personal .listo');

  // el panel en el celular, en los 6 idiomas (nada se sale de lado), abierto desde el menú con el sonido a la vista
  for (const idioma of ['en', 'es', 'pt-BR', 'zh-CN', 'it', 'ja']) {
    await evaluar(`localStorage.setItem('pets-office:lang', ${JSON.stringify(idioma)})`);
    await abrir(390, 844, true, '20:00');
    if ((await evaluar('document.documentElement.scrollWidth')) > 390) throw new Error(`a 390 px la página se sale de lado en ${idioma}`);
    await clic('.boton-menu');
    await espera(800);
    if ((await evaluar('document.querySelector(".menu-item[role=switch]")?.getAttribute("aria-checked")')) !== 'false') throw new Error(`no hay sonido (apagado) en el menú en ${idioma}`);
    if (idioma === 'en') await guardar('celular-menu.png', { clip: { x: 0, y: 0, width: 390, height: 844, scale: 1 } });
    await clic('.menu-panel .menu-item');
    await espera(500);
    await sinDesborde(`el panel en ${idioma}`);
    if (idioma === 'en' || idioma === 'ja') {
      // En el celular, la hoja ocupa como máximo el 88 % de la ventana.
      const contenido = await evaluar('document.querySelector(".personal").scrollHeight');
      const alto = Math.max(844, Math.ceil((contenido + 2) / 0.88));
      await enviar('Emulation.setDeviceMetricsOverride', { width: 390, height: alto, deviceScaleFactor: 2, mobile: true });
      if (await evaluar('document.querySelector(".personal").scrollHeight > document.querySelector(".personal").clientHeight')) {
        throw new Error(`la captura del panel corta la hoja en ${idioma}`);
      }
      await guardar(`celular-personalizar-${idioma}.png`, { clip: { x: 0, y: 0, width: 390, height: alto, scale: 1 } });
      // v5 (vitrina): el CEO en la vitrina (el último de la tira)
      if (idioma === 'en') {
        await evaluar('[...document.querySelectorAll(".quien")].at(-1).click()');
        await espera(500);
        await guardar('celular-personalizar-ceo.png', { clip: { x: 0, y: 0, width: 390, height: alto, scale: 1 } });
        // v5 (especies): el CEO elige entre todas las mascotas; como gatito, sigue con su corona
        const opciones = await evaluar('document.querySelectorAll(".personal-opciones .opciones")[0].querySelectorAll(".opcion").length');
        if (opciones !== 12) throw new Error(`el CEO tiene ${opciones} mascotas para elegir (deben ser 12)`);
      }
    }
    // v5 (vitrina): el nombre y el puesto caben en la vitrina, sin salirse ni encimarse con el personaje
    const vitrina = await evaluar('(() => { const v = document.querySelector(".vitrina"), e = v.querySelector(".escenario").getBoundingClientRect(), x = v.querySelector(".vitrina-texto").getBoundingClientRect(); return { sale: v.scrollWidth > v.clientWidth, encima: x.left < e.right }; })()');
    if (vitrina.sale || vitrina.encima) throw new Error(`a 390 px la vitrina se sale o se encima en ${idioma}`);
    // y la tira de personajes: con los 5 de la demo cabe entera, y ningún nombre ni puesto se sale de su tarjeta
    const tira = await evaluar('(() => { const l = document.querySelector(".quienes"); return { cabe: l.scrollWidth <= l.clientWidth, sale: [...l.querySelectorAll(".quien small, .quien b")].filter((t) => { const r = t.getBoundingClientRect(), c = t.closest(".quien").getBoundingClientRect(); return t.scrollWidth > t.clientWidth + 0.5 || r.left < c.left - 0.5 || r.right > c.right + 0.5; }).map((t) => t.textContent) }; })()');
    if (!tira.cabe || tira.sale.length) throw new Error(`a 390 px la tira de personajes no cabe en ${idioma} (${tira.sale.join(', ')})`);
    await clic('.personal .listo');
  }
  await evaluar("localStorage.setItem('pets-office:lang', 'en')");

  // v5 (puesto): el puesto escrito en la vitrina y en la oficina, el CEO con tiara y la lista de una cuenta
  if (REVISION) {
    const navidad = await evaluar('localStorage.getItem("pets-office:personal")');
    await evaluar('localStorage.removeItem("pets-office:personal")');
    const iCodex = foto.cuentas.findIndex((c) => c.tipo === 'codex');
    const codex = foto.cuentas[iCodex];
    const agCodex = ags.find((a) => a.cuentaId === codex.id && !a.padre && enMesa(a));
    if (!agCodex) throw new Error('la oficina falsa no tiene un Codex en su mesa');
    // la vitrina en el celular, entera (la hoja ocupa a lo más el 88 % de la ventana)
    const abrirVitrina = async (i) => {
      await abrir(390, 844, true, '12:00');
      await clic('.boton-menu');
      await espera(800);
      await clic('.menu-panel .menu-item');
      await espera(500);
      await evaluar(`document.querySelectorAll(".quien")[${i < 0 ? 'document.querySelectorAll(".quien").length - 1' : i}].click()`);
      await espera(500);
    };
    const fotoVitrina = async (nombre) => {
      const alto = Math.max(844, Math.ceil((await evaluar('document.querySelector(".personal").scrollHeight') + 2) / 0.88));
      await enviar('Emulation.setDeviceMetricsOverride', { width: 390, height: alto, deviceScaleFactor: 2, mobile: true });
      await espera(300);
      await sinDesborde(nombre);
      await guardar(nombre, { clip: { x: 0, y: 0, width: 390, height: alto, scale: 1 } }, REVISION);
    };
    const escribir = async (texto) => {
      await evaluar('(() => { const i = document.querySelector(".campo-puesto input"); i.focus(); i.select(); })()');
      await enviar('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
      await enviar('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8 });
      if (texto) await enviar('Input.insertText', { text: texto });
      await espera(300);
    };
    const leerVitrina = () => evaluar('({ campo: document.querySelector(".campo-puesto input").value, puesto: document.querySelector(".vitrina-puesto").textContent, html: document.querySelector(".vitrina-puesto").children.length, tira: document.querySelector(".quien.activa small").textContent, guardado: JSON.parse(localStorage.getItem("pets-office:personal") || "{}") })');

    // 1. se escribe el puesto de Codex: el HTML se ve como texto, el emoji entero, y lo de más se recorta (16 letras)
    const escrito = '<b>Revisor</b> 🐹';
    await abrirVitrina(iCodex);
    await escribir(`${escrito} y algo más largo`);
    let v = await leerVitrina();
    if (v.campo !== escrito || v.puesto !== escrito || v.tira !== escrito || v.html !== 0) throw new Error(`el puesto escrito no se ve tal cual: ${JSON.stringify(v)}`);
    if (v.guardado.cuentas?.[`codex:${codex.nombre}`]?.puesto !== escrito) throw new Error('el puesto no se guardó');
    await fotoVitrina('celular-vitrina-puesto.png');
    // 2. al recargar sigue ahí
    await abrirVitrina(iCodex);
    v = await leerVitrina();
    if (v.campo !== escrito || v.puesto !== escrito) throw new Error('el puesto no siguió al recargar');
    // 3. la lista de accesorios de una cuenta: sin corona ni tiara (y la del CEO, con las dos)
    const accesorios = () => evaluar('[...document.querySelectorAll(".personal-opciones .opciones")[1].querySelectorAll(".opcion span")].map((s) => s.textContent)');
    const deCuenta = await accesorios();
    if (deCuenta.length !== 11 || deCuenta.some((a) => /Crown|Tiara/.test(a))) throw new Error(`la cuenta ve la corona o la tiara: ${deCuenta.join(', ')}`);
    await fotoVitrina('celular-accesorios-cuenta.png');
    await clic('.personal .listo');
    // 4. en la oficina: debajo del nombre (escritorio y celular, de cerca) y en la ficha
    const deCercaDe = async (id, nombre, ancho = 220, alto = 170) => {
      const c = await evaluar(`window.__petsOffice.donde(${JSON.stringify(id)})`);
      await guardar(nombre, { clip: { x: Math.max(0, c.x - ancho / 2), y: Math.max(0, c.y - 70), width: ancho, height: alto, scale: 3 } }, REVISION);
    };
    await abrir(390, 844, true, '12:00');
    await deCercaDe(agCodex.id, 'celular-oficina-puesto.png', 200, 160);
    await abrir(1600, 1000, false, '12:00');
    await deCercaDe(agCodex.id, 'oficina-puesto.png');
    const c = await evaluar(`window.__petsOffice.donde(${JSON.stringify(agCodex.id)})`);
    for (const type of ['mousePressed', 'mouseReleased']) await enviar('Input.dispatchMouseEvent', { type, x: c.x, y: c.y - (await evaluar('scrollY')), button: 'left', clickCount: 1 });
    await espera(800);
    const enFicha = await evaluar('document.querySelector(".ficha-puesto")?.textContent');
    if (enFicha !== escrito) throw new Error(`la ficha no muestra el puesto (${enFicha})`);
    const ficha = await rectDe('.ficha');
    await guardar('ficha-puesto.png', { clip: { x: ficha.x, y: ficha.y, width: ficha.w, height: Math.min(ficha.h, 400), scale: 1 } }, REVISION);
    // 5. vacío, vuelve el de siempre
    await abrirVitrina(iCodex);
    await escribir('');
    v = await leerVitrina();
    if (v.campo !== '' || v.puesto !== 'Codex' || v.guardado.cuentas?.[`codex:${codex.nombre}`]?.puesto) throw new Error(`vaciar el puesto no vuelve al de siempre: ${JSON.stringify(v)}`);
    await escribir(escrito);
    // 6. el CEO con tiara y su puesto, en la vitrina (con su lista: 13 accesorios) y caminando por la oficina
    await abrirVitrina(-1);
    const delCeo = await accesorios();
    if (delCeo.length !== 13) throw new Error(`el CEO tiene ${delCeo.length} accesorios (deben ser 13)`);
    await evaluar('[...document.querySelectorAll(".personal-opciones .opciones")[1].querySelectorAll(".opcion")].find((b) => /Tiara/.test(b.textContent)).click()');
    await espera(300);
    await escribir('Jefa suprema');
    await fotoVitrina('celular-vitrina-ceo-tiara.png');
    await clic('.personal .listo');
    // en su mesa, el escritorio le tapa el cuerpo: se espera (hasta 90 s) a que salga a caminar
    await abrir(1600, 1000, false, '12:00');
    let ceo = await evaluar('window.__petsOffice.donde("__ceo")');
    const enSuMesa = ceo;
    for (let i = 0; i < 180 && Math.hypot(ceo.x - enSuMesa.x, ceo.y - enSuMesa.y) < 60; i++) {
      await espera(500);
      ceo = await evaluar('window.__petsOffice.donde("__ceo")');
    }
    await guardar('oficina-ceo-tiara.png', { clip: { x: Math.max(0, ceo.x - 110), y: Math.max(0, ceo.y - 90), width: 220, height: 170, scale: 3 } }, REVISION);
    // 7. el escritorio entero con los puestos escritos
    await guardar('escritorio-puesto.png', { clip: { x: 0, y: 0, width: 1600, height: await altoPagina(), scale: 1 } }, REVISION);
    // 8. lo guardado en la v4 con la corona en una cuenta: deja de verse, lo demás queda
    const claude = foto.cuentas.find((x) => x.tipo === 'claude');
    await evaluar(`localStorage.setItem("pets-office:personal", ${JSON.stringify(JSON.stringify({ cuentas: { [`claude:${claude.nombre}`]: { mascota: 'zorro', accesorios: ['corona', 'bufanda'] } } }))})`);
    await abrirVitrina(foto.cuentas.indexOf(claude));
    const lleva = await evaluar('document.querySelector(".vitrina-lleva")?.textContent ?? ""');
    if (lleva.includes('👑') || !lleva.includes('🧣')) throw new Error(`lo guardado en la v4 con corona se ve mal: ${lleva}`);
    await fotoVitrina('celular-vitrina-v4-corona.png');
    await clic('.personal .listo');
    await evaluar(`localStorage.setItem("pets-office:personal", ${JSON.stringify(navidad ?? '')})`);
  }

  // la oficina navideña (el paquete quedó puesto arriba y se recuerda al recargar) y el GIF: unos segundos en movimiento,
  // cuadro a cuadro por el protocolo de depuración
  await abrir(1600, 1000, false, '20:00');
  await guardar('escritorio-navidad.png', { clip: { x: 0, y: 0, width: 1600, height: await altoPagina(), scale: 1 } });
  const lienzo = await rectDe('canvas.oficina');
  const cuadros = path.join(BASE, 'cuadros');
  fs.mkdirSync(cuadros, { recursive: true });
  const t0 = Date.now();
  const tiempos = [];
  for (let i = 0; Date.now() - t0 < GIF_SEGUNDOS * 1000; i++) {
    const { data } = await enviar('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: lienzo.x, y: lienzo.y, width: lienzo.w, height: lienzo.h, scale: 1 } });
    fs.writeFileSync(path.join(cuadros, `c${String(i).padStart(4, '0')}.png`), Buffer.from(data, 'base64'));
    tiempos.push(Date.now());
  }
  // cada cuadro dura lo que pasó hasta el siguiente: el movimiento sale a la velocidad real
  const lista = tiempos.map((t, i) => `file 'c${String(i).padStart(4, '0')}.png'\nduration ${(((tiempos[i + 1] ?? t + 100) - t) / 1000).toFixed(3)}`).join('\n');
  fs.writeFileSync(path.join(cuadros, 'lista.txt'), `${lista}\n`);
  const filtro = `fps=${GIF_FPS},scale=${GIF_ANCHO}:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`;
  // ffmpeg arma el GIF en un archivo provisional (dentro de la carpeta temporal): solo se publica en docs/ si salió bien y pesa menos del tope.
  // Va con spawn y plazo (no spawnSync), para que una señal pueda cortar el proceso mientras se espera.
  const provisional = path.join(BASE, 'oficina-navidad.gif');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(cuadros, 'lista.txt'), '-vf', filtro, '-loop', '0', provisional], { stdio: 'inherit', detached: true });
  procesos.push(ff);
  const codigo = await new Promise((ok) => {
    const reloj = setTimeout(() => (process.kill(-ff.pid, 'SIGKILL'), ok('plazo')), PLAZO_FFMPEG_MS);
    ff.on('error', () => (clearTimeout(reloj), ok('error')));
    ff.on('exit', (c) => (clearTimeout(reloj), ok(c)));
  });
  if (codigo !== 0) throw new Error(`ffmpeg no pudo armar el GIF (${codigo})`);
  const pesoGif = fs.statSync(provisional).size;
  console.log(`  docs/capturas/oficina-navidad.gif: ${tiempos.length} cuadros, ${(pesoGif / 1e6).toFixed(2)} MB`);
  if (pesoGif > 5_000_000) throw new Error(`el GIF pesa ${(pesoGif / 1e6).toFixed(2)} MB (el tope es 5 MB)`);
  fs.copyFileSync(provisional, path.join(SALIDA, 'oficina-navidad.gif'));
  await evaluar('localStorage.clear()');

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
