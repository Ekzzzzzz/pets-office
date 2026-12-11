import { idioma, t as tr } from './i18n';
import { cinta, titulares, vuelve } from './noticias';
import { ancho as muebleAncho, arte, K, type Mueble } from './arte';
import { ahoraLocal, cielo, crepusculo, nocheA, velo } from './luz';
import { useEffect, useMemo, useRef } from 'react';

import type { Agente, EstadoOficina } from '../server/tipos';
import { aspecto, camino, hash, type Lugar, memoriaNueva, PASILLO_H, PET, pies, type Plano, plano, puestoVigilancia, type Punto, type Sala, salaDe, sprite as aSprite, TITULO_SALA_Y, trasladar } from './plano';
import { type Senales, senales } from './senales';
import { MARCAS, sprite } from './sprites';

/** Ancho del plano en el celular: los departamentos que no caben pasan a otro piso. */
export const ANCHO_CELULAR = 960;

// Los pisos de la maqueta 5: madera en tablas, alfombra en baldosas, alfombra con puntos y cerámica en damero.
type Suelo = { tipo: 'madera' | 'baldosa' | 'puntos' | 'damero' | 'cemento'; color: string; linea: string };
interface Estilo {
  suelo: Suelo;
  cara: string; // la cara de la pared del fondo
  luz: string; // su borde de arriba (la luz)
  gris: boolean; // escritorios grises (y sillas azules) en vez de madera
}
const ESTILO_SALA: Record<Exclude<Sala['tipo'], 'depto'>, Estilo> = {
  ceo: { suelo: { tipo: 'puntos', color: '#5a2638', linea: '#74344a' }, cara: '#4b3352', luz: '#6a4c72', gris: false },
  libre: { suelo: { tipo: 'cemento', color: '#4a4f5c', linea: '#40444f' }, cara: '#3a3f4e', luz: '#50566a', gris: true },
  cocina: { suelo: { tipo: 'damero', color: '#ece2cc', linea: '#d8caa8' }, cara: '#c9a878', luz: '#e0c08e', gris: true },
  comedor: { suelo: { tipo: 'madera', color: '#9a6e4c', linea: '#46240e' }, cara: '#7a4a3a', luz: '#9a6452', gris: false },
  sala: { suelo: { tipo: 'baldosa', color: '#6a5a8a', linea: '#58497a' }, cara: '#3f5a6e', luz: '#5a7a90', gris: false },
};
// Cada departamento se ve distinto: su piso, su pared y lo que tiene en el rincón salen del nombre del proyecto.
const ESTILOS: Estilo[] = [
  { suelo: { tipo: 'madera', color: '#b47c4c', linea: '#46240e' }, cara: '#3f5a6e', luz: '#5a7a90', gris: false },
  { suelo: { tipo: 'baldosa', color: '#6d84b6', linea: '#5b70a0' }, cara: '#38486a', luz: '#52648a', gris: true },
  { suelo: { tipo: 'madera', color: '#9a6e4c', linea: '#46240e' }, cara: '#4b3352', luz: '#6a4c72', gris: false },
  { suelo: { tipo: 'baldosa', color: '#5f9080', linea: '#4e7a6c' }, cara: '#3e4c5e', luz: '#566a80', gris: true },
  { suelo: { tipo: 'madera', color: '#a8845a', linea: '#4a2a12' }, cara: '#5a4048', luz: '#78585e', gris: false },
  { suelo: { tipo: 'baldosa', color: '#8a78b0', linea: '#7464a0' }, cara: '#3a4a72', luz: '#54669a', gris: true },
];
const estiloDe = (s: Sala): Estilo => (s.tipo === 'depto' ? ESTILOS[hash(s.nombre) % ESTILOS.length] : ESTILO_SALA[s.tipo]);
/** La pared del fondo mide esto (la cara, con el canto arriba y el zócalo abajo). */
const PARED = 52;
/** El grosor del canto de los muros. */
const CANTO = 9;
const RINCON = ['impresora', 'acuario', 'estante', 'grafico'] as const;
const rinconDe = (s: Sala) => RINCON[(hash(s.nombre) >>> 4) % RINCON.length];

const PANTALLA: Record<string, string> = {
  trabajando: '#4fd18b',
  pensando: '#6fa8ff',
  esperando: '#f2c14e',
  sin_cupo: '#e05555',
  termino: '#555',
};
const VEL = 150; // px por segundo al caminar
const CEO = '__ceo';
const DESCANSO = new Set(['sala', 'comedor', 'cocina']);
const RAMAS = ['#6fa8ff', '#ff7eb6', '#f2c14e', '#4fd18b', '#c78bff', '#7fd1ff', '#ff9f5a'];
const colorRama = (r: string) => (/^(main|master)$/.test(r) ? '#c9d1da' : RAMAS[hash(r) % RAMAS.length]);

// Letras más grandes cuando el dibujo se ve chico (celular): se ajusta en cada cuadro.
let LETRA = 1;

type Parada = Punto & { espera?: number; tipo?: 'cafe' | 'encargo' };
interface Mov {
  x: number;
  y: number;
  ruta: Parada[];
  clave: string;
  espera: number; // segundos parado en una parada (la cafetera)
  taza: number; // segundos que le quedan con la taza en la mano
  desde: number; // cuándo apareció (para el ascensor)
  parada?: 'cafe' | 'encargo'; // dónde está detenido
  estado?: string; // el estado anterior (para despertar)
  despierta: number; // segundos del estirón al volver el cupo
}

/** Lo que mide el dibujo (para la prueba de rendimiento con Chrome sin ventana). */
interface Medida {
  cuadros: number;
  ms: number;
  max: number;
  muestras: number[]; // cuánto tardó cada cuadro (para el p95)
}
declare global {
  interface Window {
    __petsOffice?: { medida: Medida; reiniciar(): void; donde(id: string): Punto | undefined; sala(id: string): (Punto & { w: number; h: number }) | undefined };
  }
}

interface Props {
  foto: EstadoOficina;
  seleccionado?: string;
  onSeleccionar: (id: string | undefined) => void;
  angosto?: boolean;
  /** Solo para volver a armar el plano al cambiar de idioma (los nombres de las salas se traducen). */
  lang?: string;
  /** v4: la oficina vestida de Navidad (lucecitas en las paredes y un arbolito en la sala de estar). */
  navidad?: boolean;
  /** v5: cómo se ve el CEO (su mascota y sus accesorios); sin elegir nada, el pingüino de siempre. */
  ceo?: AspectoCeo;
}
interface AspectoCeo {
  animal: string;
  accesorios: readonly string[];
  /** v5 (puesto): el puesto que escribió la persona (se lee debajo de "Tú (CEO)"). */
  puesto?: string;
}
/** v5 (puesto): el color del puesto escrito, debajo del nombre (más tenue que el nombre). */
const COLOR_PUESTO = '#c9b37a';
const CEO_DE_SIEMPRE: AspectoCeo = { animal: 'pinguino', accesorios: MARCAS.ceo };

export function Oficina({ foto, seleccionado, onSeleccionar, angosto = false, lang, navidad = false, ceo = CEO_DE_SIEMPRE }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const movs = useRef(new Map<string, Mov>());
  const datos = useRef({ foto, seleccionado, navidad, ceo });
  datos.current = { foto, seleccionado, navidad, ceo };
  const memoria = useRef(memoriaNueva());
  const pl = useMemo(() => plano(foto, memoria.current, angosto ? { anchoMax: ANCHO_CELULAR } : {}), [foto, angosto, lang]);
  const plRef = useRef(pl);
  plRef.current = pl;

  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    let raf = 0;
    let antes = performance.now();
    const t0 = antes;
    let iniciado = false;
    let ascensor = -1e9; // la última vez que se abrió
    let fondo: { clave: string; cv: HTMLCanvasElement } | undefined;
    let planoAntes: Plano | undefined;
    const medida: Medida = { cuadros: 0, ms: 0, max: 0, muestras: [] };
    const esc = () => cv.getBoundingClientRect().width / plRef.current.W || 1;
    window.__petsOffice = {
      medida,
      reiniciar: () => Object.assign(medida, { cuadros: 0, ms: 0, max: 0, muestras: [] }),
      donde: (id) => {
        const m = movs.current.get(id);
        if (!m) return;
        const r = cv.getBoundingClientRect();
        return { x: r.left + scrollX + (m.x + PET / 2) * esc(), y: r.top + scrollY + (m.y + PET / 2) * esc() };
      },
      sala: (id) => {
        const s = plRef.current.salas.find((x) => x.id === id);
        if (!s) return;
        const r = cv.getBoundingClientRect();
        const e = esc();
        return { x: r.left + scrollX + s.x * e, y: r.top + scrollY + s.y * e, w: s.w * e, h: s.h * e };
      },
    };

    const dibujar = (t: number) => {
      const inicio = performance.now();
      const dt = Math.min(0.1, (t - antes) / 1000);
      antes = t;
      const { foto, seleccionado, navidad, ceo } = datos.current;
      const p = plRef.current;
      const ahora = Date.now();
      LETRA = Math.min(2, Math.max(1, 0.62 / esc()));
      ctx.imageSmoothingEnabled = false;

      // 1) el fondo (pisos, paredes y muebles fijos) se pinta una vez por plano; encima, lo que se mueve
      const clave = `${idioma()}|${navidad}|${p.W}x${p.H}|${p.salas.map((s) => `${s.id},${s.x},${s.y},${s.w},${s.puertaX}`).join(';')}`;
      if (fondo?.clave !== clave) {
        // el plano cambió (un departamento creció, pasó a otro piso, o se giró el celular): quien está en una sala
        // se mueve con ella; quien iba por un pasillo aparece en su destino. Así nadie cruza paredes para "volver".
        if (fondo && planoAntes) {
          for (const [id, m] of movs.current) {
            const q = trasladar(planoAntes, p, m);
            const sala = salaDe(planoAntes, m);
            const destino = id === CEO ? p.ceo : p.lugares.get(id);
            // si su sala se achicó (al girar el celular) y quedaría en la de al lado, va directo a su lugar
            if (sala && salaDe(p, q) === sala) Object.assign(m, q);
            else if (destino) Object.assign(m, { x: destino.x, y: destino.y });
            Object.assign(m, { ruta: [], clave: '', espera: 0 });
          }
        }
        fondo = { clave, cv: pintarFondo(p, navidad) };
      }
      planoAntes = p;
      ctx.drawImage(fondo.cv, 0, 0);
      const porId = new Map(foto.agentes.map((a) => [a.id, a]));
      const sen = new Map(foto.agentes.map((a) => [a.id, senales(a, ahora)]));
      dibujarPasillos(ctx, p, foto, t, t - ascensor < 1800);
      for (const s of p.salas) dibujarSala(ctx, s, p, foto, porId, t, ahora);
      // v4: las cámaras de seguridad (arriba a la derecha de cada sala) y, en Navidad, las lucecitas
      for (const s of p.salas) {
        if (s.tipo !== 'ceo') camara(ctx, s, t);
        if (navidad) lucecitas(ctx, s, t);
      }
      if (navidad) arbolitoLuces(ctx, p, t);

      // 2) quién va a dónde
      const destinos = new Map<string, Lugar>(p.lugares);
      const fase = (t - t0) % 90000; // el CEO va por un café cada minuto y medio
      destinos.set(CEO, fase > 20000 && fase < 36000 ? p.cafetera : p.ceo);
      // en el descanso, cada tanto se dan una vuelta a la máquina o al agua (el ping-pong no se abandona);
      // se hace fila: tres lugares en cada una, y si están ocupados se queda sentado
      const filas = { maquina: [] as string[], agua: [] as string[] };
      for (const [id, l] of p.lugares) {
        if (l.pose !== 'comer' && l.pose !== 'sofa' && l.pose !== 'celular') continue;
        const sem = semilla(id);
        if (((t - t0) / 1000 + sem * 11) % 120 < 10) filas[sem % 2 ? 'maquina' : 'agua'].push(id);
      }
      for (const [k, ids] of Object.entries(filas)) {
        const lugares = k === 'maquina' ? p.maquinas : p.aguas;
        ids.sort().forEach((id, i) => i < lugares.length && destinos.set(id, lugares[i]));
      }
      const claveCafe = claveDe(p.cafetera);
      for (const [id, l] of destinos) {
        let m = movs.current.get(id);
        const k = claveDe(l);
        if (!m) {
          const nuevo = iniciado && id !== CEO;
          const ini = nuevo ? aSprite(p.ascensor) : { x: l.x, y: l.y };
          m = { ...ini, ruta: [], clave: nuevo ? '' : k, espera: 0, taza: 0, desde: t, despierta: 0 };
          if (nuevo) ascensor = t;
          movs.current.set(id, m);
          // un ayudante nuevo pasa primero por la mesa de su jefe, a recibir el encargo
          const jefe = nuevo ? p.lugares.get(porId.get(id)?.padre ?? '') : undefined;
          if (jefe?.mesa) {
            const frente: Lugar = { x: jefe.mesa.x + 60, y: jefe.mesa.y + 22, sala: jefe.sala, pose: 'parado' };
            const ida: Parada[] = camino(p, m, frente);
            ida[ida.length - 1] = { ...ida[ida.length - 1], espera: 2.2, tipo: 'encargo' };
            m.ruta = [...ida, ...camino(p, frente, l)];
            m.clave = k;
          }
        }
        const ag = porId.get(id);
        if (ag && m.estado === 'sin_cupo' && ag.estado !== 'sin_cupo') m.despierta = 1.6;
        if (ag) m.estado = ag.estado;
        if (m.despierta > 0) m.despierta -= dt;
        if (m.clave !== k) {
          const salaAhora = salaDe(p, m);
          const vaADescansar = DESCANSO.has(l.sala) && l.sala !== 'cocina' && !DESCANSO.has(salaAhora ?? '');
          if (m.clave === claveCafe) m.taza = 14;
          m.ruta = vaADescansar ? [...camino(p, m, p.cafetera).slice(0, -1), { x: p.cafetera.x, y: p.cafetera.y, espera: 2.8, tipo: 'cafe' }, ...camino(p, p.cafetera, l)] : camino(p, m, l);
          m.clave = k;
        }
        avanzar(m, dt);
      }
      iniciado = true;
      for (const id of [...movs.current.keys()]) if (!destinos.has(id)) movs.current.delete(id);

      // 3) las salas sin cupo se apagan
      for (const s of p.salas) {
        if (s.tipo !== 'depto') continue;
        const aqui = foto.agentes.filter((a) => p.lugares.get(a.id)?.sala === s.id);
        if (aqui.length && aqui.every((a) => a.estado === 'sin_cupo')) {
          ctx.fillStyle = 'rgba(8,10,24,.5)';
          ctx.fillRect(s.x, s.y + 46, s.w, s.h - 46);
          const v = vuelve(aqui.find((a) => a.cupo)?.cupo);
          texto(ctx, `${tr('sinCupo')}${v ? ` · ${tr('vuelve', { h: v })}` : ''}`, s.x + s.w / 2, s.y + 66, '#ff8a8a', 12, true);
        }
      }

      // 4) todo lo que tiene profundidad, de atrás hacia adelante
      const capas: { z: number; f: () => void }[] = [];
      const encima: (() => void)[] = [];
      const ocupadas = new Map<string, Agente>();
      for (const a of foto.agentes) {
        const l = p.lugares.get(a.id);
        const m = movs.current.get(a.id);
        if (l?.mesa && m && !m.ruta.length) ocupadas.set(`${l.mesa.x},${l.mesa.y}`, a);
      }
      for (const s of p.salas)
        for (const me of s.mesas) {
          const a = ocupadas.get(`${me.x},${me.y}`);
          capas.push({ z: me.y + 12, f: () => dibujarMesa(ctx, me, a, a && sen.get(a.id), t, encima, estiloDe(s).gris, s.tipo !== 'ceo') });
        }
      const mc = p.ceo.mesa!;
      const mceoAntes = movs.current.get(CEO);
      const ceoEnMesa = !!mceoAntes && salaDe(p, mceoAntes) === 'ceo' && !mceoAntes.ruta.length;
      capas.push({ z: mc.y + 12, f: () => dibujarMesaCeo(ctx, mc, t, ceoEnMesa) });
      for (const r of p.comedor) capas.push({ z: r.y + 14, f: () => dibujarMesaComedor(ctx, r, t, foto, p, movs.current) });
      capas.push({ z: p.sofa.y + 14, f: () => dibujarSofaFrente(ctx, p) });

      const ayudantes = new Map<string, number>();
      for (const a of foto.agentes) {
        const l = p.lugares.get(a.id);
        const m = movs.current.get(a.id);
        if (!l || !m) continue;
        const n = a.padre ? (ayudantes.get(a.padre) ?? 0) : 0;
        if (a.padre) ayudantes.set(a.padre, n + 1);
        // quien duerme sin cupo apoya la cabeza sobre la mesa: se pinta después del escritorio
        const duerme = a.estado === 'sin_cupo' && l.pose === 'mesa' && l.mesa && !m.ruta.length && m.espera <= 0;
        const z = duerme ? l.mesa!.y + 13 : pies(m).y;
        capas.push({ z, f: () => dibujarMascota(ctx, a, sen.get(a.id)!, l, m, t, foto, n, a.id === seleccionado, encima) });
      }
      const mceo = movs.current.get(CEO);
      if (mceo) capas.push({ z: pies(mceo).y, f: () => dibujarCeo(ctx, p, mceo, t, encima, ceo) });
      capas.sort((a, b) => a.z - b.z).forEach((c) => c.f());

      // 4b) la noche: un velo azul sobre la oficina y, encima, la luz de las lámparas y de las pantallas
      noche(ctx, p, foto);

      // 5) arriba de todo: nombres, globos y avisos
      encima.forEach((f) => f());
      for (const [sala, n] of p.sobran) {
        const s = p.salas.find((x) => x.id === sala);
        if (s) {
          r(ctx, 'rgba(17,19,27,.85)', s.x + s.w - 74 * LETRA, s.y + 54, 66 * LETRA, 18 * LETRA);
          texto(ctx, tr('nMas', { n }), s.x + s.w - 41 * LETRA, s.y + 54 + 13 * LETRA, '#ffd27a', 12, true);
        }
      }

      const d = performance.now() - inicio;
      medida.cuadros++;
      medida.ms += d;
      if (d > medida.max) medida.max = d;
      if (medida.muestras.length < 10_000) medida.muestras.push(d);
      raf = requestAnimationFrame(dibujar);
    };
    raf = requestAnimationFrame(dibujar);
    return () => {
      cancelAnimationFrame(raf);
      delete window.__petsOffice;
    };
  }, []);

  // Tocar: la mascota más cercana dentro de un radio que en el celular sigue siendo del tamaño de un dedo.
  const click = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const k = r.width / pl.W;
    const x = (e.clientX - r.left) / k;
    const y = (e.clientY - r.top) / k;
    const radio = Math.max(PET * 0.8, 24 / k);
    let mejor: string | undefined;
    let dist = Infinity;
    for (const [id, q] of movs.current) {
      if (id === CEO || !foto.agentes.some((a) => a.id === id)) continue;
      const d = Math.hypot(q.x + PET / 2 - x, q.y + PET / 2 - y);
      if (d < radio && d < dist) ((mejor = id), (dist = d));
    }
    onSeleccionar(mejor);
  };

  return <canvas ref={ref} width={pl.W} height={pl.H} className="oficina" onClick={click} aria-label="La oficina con tus agentes" />;
}

const semilla = (id: string) => hash(id) % 97;

/** El peloteo del ping-pong: 1,4 s de ida y 1,4 s de vuelta. */
const PELOTEO = 1400;
const peloteo = (t: number) => ({ ida: t % (2 * PELOTEO) < PELOTEO, f: (t % PELOTEO) / PELOTEO });
/** ¿Está pegándole a la pelota ahora? (el de la izquierda al empezar la ida; el de la derecha, la vuelta). */
const golpea = (t: number, lado: 0 | 1) => {
  const { ida, f } = peloteo(t);
  return lado === 0 ? (ida && f < 0.12) || (!ida && f > 0.92) : (!ida && f < 0.12) || (ida && f > 0.92);
};

const claveDe = (l: Lugar) => `${l.sala}|${Math.round(l.x)}|${Math.round(l.y)}`;

function avanzar(m: Mov, dt: number) {
  if (m.taza > 0) m.taza -= dt;
  if (m.espera > 0) return void (m.espera -= dt);
  let paso = VEL * dt;
  while (paso > 0 && m.ruta.length) {
    const o = m.ruta[0];
    const d = Math.hypot(o.x - m.x, o.y - m.y);
    if (d <= paso) {
      m.x = o.x;
      m.y = o.y;
      paso -= d;
      m.ruta.shift();
      if (o.espera) {
        m.espera = o.espera;
        m.parada = o.tipo;
        return;
      }
    } else {
      m.x += ((o.x - m.x) / d) * paso;
      m.y += ((o.y - m.y) / d) * paso;
      paso = 0;
    }
  }
}

function hace(ms: number): string {
  const min = Math.round(ms / 60_000);
  return min < 1 ? tr('ahora') : min < 60 ? tr('haceMin', { n: min }) : tr('haceH', { n: Math.round(min / 60) });
}

function r(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function texto(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, color = '#fff', tam = 12, centro: boolean | 'derecha' = false, escala = LETRA) {
  ctx.font = `bold ${Math.round(tam * escala)}px ui-monospace, monospace`;
  ctx.textAlign = centro === 'derecha' ? 'right' : centro ? 'center' : 'left';
  ctx.fillStyle = 'rgba(0,0,0,.6)';
  ctx.fillText(s, x + 1, y + 1);
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

/** Recorta un texto para que quepa en `ancho` px con la letra actual (medir es caro: se recuerda). */
const recortes = new Map<string, string>();
function cabe(ctx: CanvasRenderingContext2D, s: string, ancho: number, tam: number, escala = LETRA): string {
  const font = `bold ${Math.round(tam * escala)}px ui-monospace, monospace`;
  const k = `${font}|${Math.round(ancho)}|${s}`;
  const hecho = recortes.get(k);
  if (hecho !== undefined) return hecho;
  ctx.font = font;
  let out = s;
  if (ctx.measureText(s).width > ancho) {
    // v5 (puesto): se corta por letras como se ven, así un emoji compuesto (👩‍💻) no queda partido
    const l = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(s)].map((x) => x.segment) : Array.from(s);
    let n = l.length;
    while (n > 1 && ctx.measureText(`${l.slice(0, n).join('')}…`).width > ancho) n--;
    out = `${l.slice(0, n).join('')}…`;
  }
  if (recortes.size > 2000) recortes.clear();
  recortes.set(k, out);
  return out;
}

function planta(ctx: CanvasRenderingContext2D, x: number, y: number, _t: number) {
  // la maceta de la maqueta 5 (con contorno); ocupa lo mismo que la de antes: de x−2 a x+28 y hasta y+38
  pon(ctx, arte().planta, x - 8, y - 22);
}

function noche(ctx: CanvasRenderingContext2D, p: Plano, foto: EstadoOficina) {
  const n = nocheA(ahoraLocal());
  if (n <= 0) return;
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  // el atardecer y el amanecer: luz dorada (tiñe y calienta), que se funde sin saltos con el azul de la noche
  const { calido, azul } = velo(n);
  if (calido > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    r(ctx, `rgba(255,178,120,${0.5 * calido})`, 0, 0, W, H);
    ctx.globalCompositeOperation = 'soft-light';
    r(ctx, `rgba(255,120,40,${0.45 * calido})`, 0, 0, W, H);
    ctx.restore();
    // el sol bajo entra largo y naranja por la ventana del despacho
    const c = p.salas.find((x) => x.tipo === 'ceo');
    if (c) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.22 * calido;
      ctx.fillStyle = '#ff9a4a';
      ctx.beginPath();
      ctx.moveTo(c.x + 20, c.y + 106);
      ctx.lineTo(c.x + 92, c.y + 106);
      ctx.lineTo(c.x + c.w - 10, c.y + c.h - 40);
      ctx.lineTo(c.x + 70, c.y + c.h - 40);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  if (azul > 0) r(ctx, `rgba(10,14,42,${azul})`, 0, 0, W, H);
  if (n < 0.3) return;
  const k = Math.min(1, (n - 0.3) / 0.5);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const luz = (x: number, y: number, radio: number, color: string, fuerza: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, radio);
    g.addColorStop(0, color.replace('A', String(fuerza * k)));
    g.addColorStop(1, color.replace('A', '0'));
    ctx.fillStyle = g;
    ctx.fillRect(x - radio, y - radio, radio * 2, radio * 2);
  };
  for (const m of p.comedor) luz(m.x + m.w / 2, m.y - 30, 70, 'rgba(255,200,120,A)', 0.28);
  // las pantallas encendidas iluminan la cara de quien trabaja
  const ocupadas = new Set(foto.agentes.filter((a) => a.estado !== 'termino').map((a) => p.lugares.get(a.id)?.mesa).filter(Boolean));
  for (const s of p.salas) for (const m of s.mesas) if (ocupadas.has(m)) luz(m.x + 69, m.y - 14, 40, 'rgba(120,200,255,A)', 0.3);
  const mc = p.ceo.mesa;
  if (mc) luz(mc.x + 40, mc.y - 10, 60, 'rgba(255,210,140,A)', 0.25);
  // las lámparas de pie (despacho y sala) y la tele
  const c = p.salas.find((x) => x.tipo === 'ceo');
  if (c) luz(c.x + c.w - 25, c.y + c.h - 90, 60, 'rgba(255,214,140,A)', 0.5);
  const sa = p.salas.find((x) => x.tipo === 'sala');
  if (sa) {
    if (sa.x + sa.w - (p.sofa.x + p.sofa.w + 50) > 36) luz(sa.x + sa.w - 25, p.sofa.y - 64, 60, 'rgba(255,214,140,A)', 0.5);
    luz(sa.x + sa.w - 94, sa.y + 44, 80, 'rgba(120,170,255,A)', 0.4);
  }
  ctx.restore();
}

function ventana(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, t: number) {
  // el cielo de la hora local: celeste, atardecer naranja, noche con luna y estrellas
  const n = nocheA(ahoraLocal());
  const c = cielo(n);
  r(ctx, K, x - 3, y - 3, w + 6, h + 12);
  r(ctx, '#e8ecf4', x, y, w, h);
  r(ctx, '#c3cadc', x - 3, y + h, w + 6, 6); // el alféizar
  const ih = h - 8;
  for (let i = 0; i < 4; i++) r(ctx, i < 2 ? c.arriba : c.abajo, x + 4, y + 4 + (i * ih) / 4, w - 8, ih / 4 + 1);
  if (n < 0.6) r(ctx, crepusculo(n) ? '#ffb347' : '#ffe27a', x + w - 22, y + 8 + Math.round(n * 22), 10, 10); // el sol baja al atardecer
  if (n > 0.4) {
    ctx.globalAlpha = Math.min(1, (n - 0.4) / 0.4);
    r(ctx, '#f4f1dc', x + 10, y + 8, 9, 9); // la luna
    r(ctx, c.arriba, x + 13, y + 7, 7, 7);
    for (let i = 0; i < 6; i++) if ((Math.floor(t / 700) + i) % 4) r(ctx, '#e8ecff', x + 22 + ((i * 23) % (w - 30)), y + 8 + ((i * 13) % (h - 18)), 2, 2);
    ctx.globalAlpha = 1;
  }
  r(ctx, '#e8ecf4', x + w / 2 - 2, y, 4, h);
  // nubes de día
  if (n < 0.3) {
    ctx.globalAlpha = 1 - n / 0.3;
    r(ctx, '#ffffff', x + 9, y + 15, 15, 6);
    r(ctx, '#ffffff', x + 12, y + 12, 9, 3);
    r(ctx, '#ffffff', x + 45, y + 30, 12, 3);
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------------------------------------
// El fondo: se pinta una sola vez por plano (pisos, paredes, puertas y muebles que no se mueven).

function pintarFondo(p: Plano, navidad = false): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = p.W;
  cv.height = p.H;
  const ctx = cv.getContext('2d')!;
  const A = arte();
  r(ctx, '#141627', 0, 0, p.W, p.H);
  for (const pa of p.pasillos) {
    // baldosas grises con junta, y la alfombra roja con su guarda
    suelo(ctx, { tipo: 'baldosa', color: '#3a3d4a', linea: '#30333e' }, pa.x, pa.y, pa.w, pa.h);
    r(ctx, '#7a2f3a', 0, pa.camino - 13, p.W, 24);
    ctx.save();
    ctx.globalAlpha = 0.22;
    for (let x = 0; x < p.W; x += 12) r(ctx, '#3a0e18', x, pa.camino - 7, 6, 12);
    ctx.restore();
    r(ctx, '#e8c46a', 0, pa.camino - 11, p.W, 2);
    r(ctx, '#e8c46a', 0, pa.camino + 8, p.W, 2);
    r(ctx, 'rgba(20,10,30,.35)', 0, pa.y, p.W, 10); // la sombra del muro de arriba
  }
  if (p.pozo) {
    // la escalera que une los pisos
    const z = p.pozo;
    r(ctx, '#23262e', z.x, z.y, z.w, z.h);
    for (let y = z.y; y < z.y + z.h; y += 12) {
      r(ctx, '#4a4f5e', z.x + 6, y, z.w - 12, 8);
      r(ctx, '#6a7080', z.x + 6, y, z.w - 12, 2);
      r(ctx, '#2c3040', z.x + 6, y + 8, z.w - 12, 2);
    }
    r(ctx, '#c9a878', z.x + 3, z.y, 3, z.h);
    r(ctx, '#c9a878', z.x + z.w - 6, z.y, 3, z.h);
  }
  for (const s of p.salas) {
    const est = estiloDe(s);
    suelo(ctx, est.suelo, s.x, s.y, s.w, s.h);
    // la pared del fondo: cara con luz arriba, rayas suaves y el zócalo oscuro abajo
    r(ctx, est.cara, s.x, s.y, s.w, PARED);
    ctx.save();
    ctx.globalAlpha = 0.08;
    for (let x = s.x + 6; x < s.x + s.w; x += 18) r(ctx, '#ffffff', x, s.y, 3, PARED - 9);
    ctx.restore();
    r(ctx, est.luz, s.x, s.y + CANTO, s.w, 3);
    r(ctx, est.luz, s.x, s.y + PARED - 9, s.w, 3);
    r(ctx, '#2a2238', s.x, s.y + PARED - 6, s.w, 6);
    // la sombra de la pared sobre el piso, y la del muro de la izquierda
    sombraSuave(ctx, s.x, s.y + PARED, s.w, 16, 'abajo');
    sombraSuave(ctx, s.x, s.y + PARED, 12, s.h - PARED, 'derecha');
    // la puerta: abajo en las salas de arriba (un felpudo), en la pared en las de abajo (el vano)
    if (s.arriba) {
      r(ctx, '#6b4a2e', s.puertaX - 24, s.y + s.h - 18, 48, 10);
      r(ctx, '#8a6240', s.puertaX - 21, s.y + s.h - 16, 42, 6);
    } else {
      suelo(ctx, est.suelo, s.puertaX - 26, s.y, 52, PARED);
      sombraSuave(ctx, s.puertaX - 26, s.y, 52, 14, 'abajo');
    }
    r(ctx, s.color, s.x + 12, s.y + CANTO + 6, 6, 20); // el color del letrero
    if (s.tipo === 'depto') fondoDepto(ctx, s, A);
    if (s.tipo === 'libre') for (let x = s.x + 60; x < s.x + s.w - 60; x += 140) r(ctx, '#5a606e', x, s.y + 150, 80, 6);
    if (s.tipo === 'ceo') fondoDespacho(ctx, s, p, A);
    if (s.tipo === 'cocina') fondoCocina(ctx, s, p, A);
    if (s.tipo === 'comedor') fondoComedor(ctx, s, p, A);
    if (s.tipo === 'sala') fondoSala(ctx, s, p, A);
    if (s.tipo === 'sala' && navidad) arbolito(ctx, p);
  }
  // los muros, con grosor: el canto arriba de cada sala, entre salas y hacia el pasillo (con el hueco de la puerta)
  const canto = (x: number, y: number, w: number, h: number) => {
    r(ctx, '#2b2540', x, y, w, h);
    r(ctx, '#4a4060', x, y, w, 3);
    r(ctx, '#1e1a2e', x, y + h - 3, w, 3);
  };
  for (const s of p.salas) {
    if (s.arriba) canto(s.x, s.y, s.w, CANTO);
    else {
      canto(s.x, s.y - 4, s.puertaX - 26 - s.x, CANTO);
      canto(s.puertaX + 26, s.y - 4, s.x + s.w - s.puertaX - 26, CANTO);
    }
    if (s.arriba) {
      canto(s.x, s.y + s.h - 5, s.puertaX - 26 - s.x, CANTO);
      canto(s.puertaX + 26, s.y + s.h - 5, s.x + s.w - s.puertaX - 26, CANTO);
    }
    canto(s.x - 4, s.y, CANTO, s.h);
    if (s.x + s.w >= p.W - 1 || (p.pozo && s.x + s.w >= p.pozo.x - 1)) canto(s.x + s.w - 5, s.y, CANTO, s.h);
  }
  canto(0, p.H - CANTO, p.W, CANTO);
  return cv;
}

/** Un piso con textura (se pinta una vez en el fondo). */
function suelo(ctx: CanvasRenderingContext2D, su: Suelo, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  r(ctx, su.color, x, y, w, h);
  if (su.tipo === 'madera') {
    // tablas de 24 px con su veta y las juntas desfasadas
    for (let j = 0, fy = y; fy < y + h; j++, fy += 24) {
      r(ctx, 'rgba(255,226,180,.10)', x, fy + 6, w, 3);
      ctx.globalAlpha = 0.55;
      r(ctx, su.linea, x, fy, w, 3);
      ctx.globalAlpha = 0.35;
      for (let fx = x + ((j * 37) % 72) - 72; fx < x + w; fx += 72) r(ctx, su.linea, fx, fy, 3, 24);
      ctx.globalAlpha = 1;
    }
  } else if (su.tipo === 'baldosa') {
    for (let fy = y; fy < y + h; fy += 36) r(ctx, su.linea, x, fy, w, 3);
    for (let fx = x; fx < x + w; fx += 36) r(ctx, su.linea, fx, y, 3, h);
    ctx.globalAlpha = 0.14;
    for (let fy = y + 3; fy < y + h; fy += 36) r(ctx, '#ffffff', x, fy, w, 3);
    ctx.globalAlpha = 1;
  } else if (su.tipo === 'puntos') {
    for (let fy = y, k = 0; fy < y + h; fy += 6, k++) for (let fx = x + (k % 2) * 6; fx < x + w; fx += 12) r(ctx, k % 2 ? '#4a1e2e' : su.linea, fx, fy, 3, 3);
  } else if (su.tipo === 'damero') {
    for (let fy = y, j = 0; fy < y + h; fy += 24, j++) for (let fx = x + (j % 2) * 24; fx < x + w; fx += 48) r(ctx, su.linea, fx, fy, 24, 24);
  } else {
    for (let i = 0; i < (w * h) / 900; i++) r(ctx, su.linea, x + ((i * 131) % w), y + ((i * 71) % h), 3, 3);
  }
  ctx.restore();
}

/** Una sombra que se desvanece (al pie de un muro). */
function sombraSuave(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, hacia: 'abajo' | 'derecha') {
  const g = hacia === 'abajo' ? ctx.createLinearGradient(0, y, 0, y + h) : ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, 'rgba(20,10,30,.38)');
  g.addColorStop(1, 'rgba(20,10,30,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
}

/** Copia un mueble (ya pintado) a su lugar. */
function pon(ctx: CanvasRenderingContext2D, m: Mueble, x: number, y: number) {
  ctx.drawImage(m.cv, Math.round(x), Math.round(y));
}

/** La sombra de un mueble sobre el piso (al pie). */
function sombraDe(ctx: CanvasRenderingContext2D, m: Mueble, x: number, y: number) {
  r(ctx, 'rgba(14,8,34,.32)', x + 6, y + m.h - 9, m.w - 9, 12);
}

/** En un departamento, detrás de cada escritorio: la silla y la sombra del escritorio. */
function fondoDepto(ctx: CanvasRenderingContext2D, s: Sala, A: ReturnType<typeof arte>) {
  for (const m of s.mesas) {
    sombraDe(ctx, A.escritorio, m.x - 3, m.y - 6);
    pon(ctx, A.silla, m.x - 1, m.y - 47);
  }
}

function fondoDespacho(ctx: CanvasRenderingContext2D, s: Sala, p: Plano, A: ReturnType<typeof arte>) {
  // alfombra dorada, librero, la silla del CEO, una planta y la lámpara de pie
  const ax = s.x + 24;
  const aw = s.w - 48;
  r(ctx, '#c9a24a', ax, s.y + 236, aw, 54);
  ctx.save();
  ctx.globalAlpha = 0.28;
  for (let x = ax - 60; x < ax + aw; x += 12) {
    ctx.beginPath();
    ctx.rect(ax, s.y + 236, aw, 54);
    ctx.clip();
    r(ctx, '#78281e', x, s.y + 236, 4, 54);
  }
  ctx.restore();
  ctx.strokeStyle = '#8a6a2a';
  ctx.lineWidth = 3;
  ctx.strokeRect(ax + 1.5, s.y + 237.5, aw - 3, 51);
  ctx.strokeStyle = '#e8c46a';
  ctx.strokeRect(ax + 5.5, s.y + 241.5, aw - 11, 43);
  const v = puestoVigilancia(s);
  sombraDe(ctx, A.estante, s.x + s.w - 74, v.ly + 13);
  pon(ctx, A.estante, s.x + s.w - 74, v.ly + 13);
  const c = p.ceo;
  pon(ctx, A.sillaCeo, c.x + PET / 2 - A.sillaCeo.w / 2, c.y - 12);
  const m = c.mesa!;
  sombraDe(ctx, A.ceoDesk, m.x - 36, m.y - 6);
  pon(ctx, A.planta, s.x + 6, s.y + s.h - 74);
  sombraDe(ctx, A.lampara, s.x + s.w - 40, s.y + s.h - 96);
  pon(ctx, A.lampara, s.x + s.w - 40, s.y + s.h - 96);
  // v4: el puesto de "quien vigila todo", sobre el librero: un monitor pegado a la pared y una laptop. Nada más.
  r(ctx, K, v.mx - 2, v.my - 2, 32, 24);
  r(ctx, '#2c3040', v.mx, v.my, 28, 20);
  r(ctx, '#555c75', v.mx, v.my, 28, 2);
  r(ctx, K, v.lx - 2, v.ly - 2, 22, 15);
  r(ctx, '#c8cfe0', v.lx, v.ly, 18, 10); // la tapa abierta
  r(ctx, '#8a93ab', v.lx - 1, v.ly + 10, 20, 3); // el teclado, sobre el librero
}

/** Lo que muestran el monitor (cuatro cámaras) y la laptop del puesto de vigilancia. */
function vigilancia(ctx: CanvasRenderingContext2D, s: Sala, t: number) {
  const v = puestoVigilancia(s);
  for (let i = 0; i < 4; i++) {
    const qx = v.mx + 2 + (i % 2) * 12;
    const qy = v.my + 3 + Math.floor(i / 2) * 8;
    r(ctx, i % 3 ? '#16302a' : '#1a2a3e', qx, qy, 11, 7);
    // alguien que pasa por la cámara
    const k = ((t / 1000 + i * 1.7) % 4) / 4;
    r(ctx, '#7ee0a1', qx + 1 + Math.round(k * 8), qy + 3, 2, 2);
  }
  if (Math.floor(t / 700) % 2) r(ctx, '#ff4d4d', v.mx + 2, v.my + 3, 2, 2); // REC
  r(ctx, '#0d1a12', v.lx + 2, v.ly + 2, 14, 7);
  const k = Math.floor(t / 400);
  for (let i = 0; i < 3; i++) r(ctx, '#4fd18b', v.lx + 3, v.ly + 3 + i * 2, 3 + ((k + i * 2) % 4) * 3, 1);
}

/** Una cámara de seguridad chiquita, arriba a la derecha de la sala; mira a un lado y al otro, con su luz roja. */
function camara(ctx: CanvasRenderingContext2D, s: Sala, t: number) {
  const x = s.x + s.w - 22;
  const y = s.y + 42;
  r(ctx, K, x + 12, y - 2, 6, 7); // el soporte, a la pared de la derecha
  r(ctx, '#5a6070', x + 13, y - 1, 4, 5);
  r(ctx, K, x - 1, y - 1, 14, 9);
  r(ctx, '#d9deea', x, y, 12, 7);
  r(ctx, '#aab2c8', x, y + 5, 12, 2);
  const mira = Math.floor((t + s.x * 7) / 2600) % 2; // gira despacio
  r(ctx, K, x - 3, y + (mira ? 1 : 2), 3, 5);
  r(ctx, '#3a4a7a', x - 2, y + (mira ? 2 : 3), 1, 3);
  if (Math.floor((t + s.x * 3) / 900) % 2) r(ctx, '#ff4d4d', x + 8, y + 1, 2, 2);
}

/** Lucecitas de colores colgadas del muro de arriba de cada sala (Navidad). */
const COLORES_LUZ = ['#ff5a5a', '#ffd166', '#4fd18b', '#6fa8ff', '#ff7eb6'];
function lucecitas(ctx: CanvasRenderingContext2D, s: Sala, t: number) {
  const y0 = s.arriba ? s.y + 7 : s.y + 3;
  const paso = 18;
  const fase = Math.floor(t / 650);
  ctx.strokeStyle = '#1e3a24';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = s.x + 6; x < s.x + s.w - 6; x += paso) {
    ctx.moveTo(x, y0);
    ctx.quadraticCurveTo(x + paso / 2, y0 + 5, x + paso, y0);
  }
  ctx.stroke();
  for (let i = 0, x = s.x + 6 + paso / 2; x < s.x + s.w - 10; i++, x += paso) {
    const c = COLORES_LUZ[i % COLORES_LUZ.length];
    r(ctx, '#2a3a2e', x - 1, y0 + 2, 2, 2);
    r(ctx, (fase + i) % 3 ? c : '#3a3440', x - 2, y0 + 4, 4, 4);
  }
}

/** Dónde va el arbolito: en la sala de estar, a la izquierda, debajo de la estación de carga. */
const lugarArbol = (s: Sala) => ({ x: s.x + 24, y: s.y + 138 });

function arbolito(ctx: CanvasRenderingContext2D, p: Plano) {
  const s = p.salas.find((x) => x.tipo === 'sala');
  if (!s) return;
  const A = arte();
  const { x, y } = lugarArbol(s);
  sombraDe(ctx, A.arbol, x, y);
  pon(ctx, A.arbol, x, y);
}

/** Las bolitas del arbolito, que titilan, y la estrella. */
function arbolitoLuces(ctx: CanvasRenderingContext2D, p: Plano, t: number) {
  const s = p.salas.find((x) => x.tipo === 'sala');
  if (!s) return;
  const { x, y } = lugarArbol(s);
  const fase = Math.floor(t / 500);
  // en píxeles de arte (×3), dentro de las ramas
  const bolas: [number, number][] = [[8, 5], [6, 8], [11, 9], [4, 10], [9, 12], [3, 14], [13, 14], [7, 15]];
  bolas.forEach(([bx, by], i) => r(ctx, (fase + i) % 4 ? COLORES_LUZ[i % COLORES_LUZ.length] : '#fff6c8', x + bx * 3, y + by * 3, 3, 3));
  if (fase % 2) r(ctx, 'rgba(255,230,120,.35)', x + 18, y, 18, 12);
}

function fondoCocina(ctx: CanvasRenderingContext2D, s: Sala, p: Plano, A: ReturnType<typeof arte>) {
  // refrigerador (con una nota), el mesón, la barra del café (donde se detienen camino al descanso), el agua y la máquina
  sombraDe(ctx, A.refri, s.x + 10, s.y + 30);
  pon(ctx, A.refri, s.x + 10, s.y + 30);
  r(ctx, '#fff6a8', s.x + 20, s.y + 78, 12, 12); // la nota
  const cafe = p.cafetera.x + PET / 2;
  const bx = cafe - 24;
  const mx = s.x + 64;
  if (bx - mx >= 30) pon(ctx, muebleAncho('meson', Math.floor((bx - mx) / 3) + 1), mx, s.y + 78);
  sombraDe(ctx, A.barra, bx, s.y + 50);
  pon(ctx, A.barra, bx, s.y + 50);
  const aw = s.x + s.w - 52;
  sombraDe(ctx, A.agua, aw, s.y + 40);
  pon(ctx, A.agua, aw, s.y + 40);
  sombraDe(ctx, A.maquina, s.x + 12, s.y + 170);
  pon(ctx, A.maquina, s.x + 12, s.y + 170);
  // mesita alta con el frutero
  r(ctx, 'rgba(14,8,34,.32)', s.x + 124, s.y + 316, 68, 10);
  r(ctx, K, s.x + 117, s.y + 287, 76, 36);
  r(ctx, '#c08a58', s.x + 120, s.y + 290, 70, 24);
  r(ctx, '#dba878', s.x + 120, s.y + 290, 70, 3);
  r(ctx, '#8e5c37', s.x + 120, s.y + 314, 70, 6);
  r(ctx, '#c9d1da', s.x + 136, s.y + 288, 30, 8);
  r(ctx, '#e05555', s.x + 140, s.y + 282, 8, 8);
  r(ctx, '#f2c14e', s.x + 148, s.y + 280, 8, 8);
  r(ctx, '#4fd18b', s.x + 155, s.y + 283, 7, 7);
}

function fondoComedor(ctx: CanvasRenderingContext2D, s: Sala, p: Plano, A: ReturnType<typeof arte>) {
  // repisas con platos, vasos y cubiertos, a los lados de la puerta
  for (const x0 of [s.x + 118, s.puertaX + 40]) {
    const w = Math.min(120, s.puertaX - 40 - (s.x + 118));
    if (w < 20) continue;
    r(ctx, K, x0 - 2, s.y + 32, w + 4, 9);
    r(ctx, '#a06a41', x0, s.y + 34, w, 5);
    for (let i = 0; i * 18 < w - 10; i++) {
      if (i % 3 === 0) r(ctx, '#f1ece2', x0 + 4 + i * 18, s.y + 22, 12, 12);
      else if (i % 3 === 1) r(ctx, '#9fd3ff', x0 + 6 + i * 18, s.y + 20, 8, 14);
      else {
        r(ctx, '#c9d1da', x0 + 6 + i * 18, s.y + 16, 2, 18);
        r(ctx, '#c9d1da', x0 + 11 + i * 18, s.y + 16, 2, 18);
      }
    }
  }
  // una alfombra bajo las mesas, y las sillas (detrás de quien se sienta)
  const t0 = p.comedor[0];
  r(ctx, '#7a3a2a', t0.x - 30, t0.y - 56, t0.w + 60, 236);
  ctx.strokeStyle = '#c9a24a';
  ctx.lineWidth = 3;
  ctx.strokeRect(t0.x - 24.5, t0.y - 50.5, t0.w + 49, 223);
  for (const t of p.comedor) {
    sombraDe(ctx, muebleAncho('mesaLarga', Math.floor(t.w / 3)), t.x, t.y - 6);
    for (let i = 0; i * 62 < t.w - 20; i++) pon(ctx, A.sillaComedor, t.x + 18 + i * 62, t.y - 44);
  }
}

function fondoSala(ctx: CanvasRenderingContext2D, s: Sala, p: Plano, A: ReturnType<typeof arte>) {
  // alfombra bajo el sofá, el sofá (su frente se pinta adelante de quien se sienta), la mesa de ping-pong y una lámpara
  const f = p.sofa;
  r(ctx, '#4a8a8a', f.x - 20, f.y - 46, f.w + 40, 96);
  ctx.save();
  ctx.globalAlpha = 0.1;
  for (let y = f.y - 46; y < f.y + 50; y += 12) r(ctx, '#ffffff', f.x - 20, y, f.w + 40, 4);
  ctx.restore();
  ctx.strokeStyle = '#2e6464';
  ctx.lineWidth = 4;
  ctx.strokeRect(f.x - 18, f.y - 44, f.w + 36, 92);
  const so = muebleAncho('sofa', Math.floor(f.w / 3));
  pon(ctx, so, f.x, f.y - 24);
  // el mueble del cargador junto al sofá
  r(ctx, K, f.x + f.w + 9, f.y - 7, 40, 36);
  r(ctx, '#8e5c37', f.x + f.w + 12, f.y - 4, 34, 30);
  r(ctx, '#2b2e36', f.x + f.w + 18, f.y - 14, 22, 12);
  const t = p.pingpong;
  sombraDe(ctx, A.pingpong, t.x, t.y - 3);
  pon(ctx, A.pingpong, t.x, t.y - 3);
  if (s.x + s.w - (f.x + f.w + 50) > 36) {
    sombraDe(ctx, A.lampara, s.x + s.w - 40, f.y - 70);
    pon(ctx, A.lampara, s.x + s.w - 40, f.y - 70);
  }
}

// ---------------------------------------------------------------------------------------------
// Lo que cambia: letreros con datos, pantallas, plantas, el reloj…

function dibujarPasillos(ctx: CanvasRenderingContext2D, p: Plano, foto: EstadoOficina, t: number, abierto: boolean) {
  const abajo = p.pasillos[p.pasillos.length - 1];
  for (const pa of p.pasillos) for (let x = 330 + (pa === abajo ? 200 : 0); x < p.W - 120; x += 420) planta(ctx, x, pa.y + 6, t + x + pa.y);
  // reloj de pared con la hora de verdad (en el pasillo de abajo)
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  r(ctx, '#11131b', 214, abajo.y + 6, 58, 20);
  texto(ctx, `${hh}${d.getSeconds() % 2 ? ':' : ' '}${mm}`, 243, abajo.y + 21, '#ff7a6b', 13, true, 1);
  // el tablero de la empresa: cuántos hay en cada estado ahora
  const estados: Agente['estado'][] = ['trabajando', 'pensando', 'esperando', 'sin_cupo', 'termino'];
  r(ctx, '#11131b', 284, abajo.y + 6, 196, 20);
  estados.forEach((e, i) => {
    const n = foto.agentes.filter((a) => a.estado === e).length;
    r(ctx, e === 'termino' ? '#9aa3b5' : PANTALLA[e], 290 + i * 38, abajo.y + 11, 8, 10);
    texto(ctx, String(n), 302 + i * 38, abajo.y + 21, '#e9e3d6', 11, false, 1);
  });
  // ascensor (por ahí llegan los agentes nuevos), al final del pasillo de abajo
  const ax = p.pozo ? p.pozo.x + 4 : p.W - 70;
  const aw = p.pozo ? p.pozo.w - 8 : 48;
  r(ctx, '#3a3f4c', ax - 4, abajo.y + 2, aw + 8, PASILLO_H - 4);
  const g = abierto ? Math.round(aw * 0.3) : 0;
  r(ctx, '#9aa3b5', ax, abajo.y + 10, aw / 2 - g, PASILLO_H - 20);
  r(ctx, '#9aa3b5', ax + aw / 2 + g, abajo.y + 10, aw / 2 - g, PASILLO_H - 20);
  if (abierto) r(ctx, '#f6e7b0', ax + aw / 2 - g, abajo.y + 10, g * 2, PASILLO_H - 20);
  r(ctx, abierto ? '#4fd18b' : '#556', ax + aw / 2 - 4, abajo.y + 4, 8, 4);
}

function dibujarSala(ctx: CanvasRenderingContext2D, s: Sala, p: Plano, foto: EstadoOficina, porId: Map<string, Agente>, t: number, ahora: number) {
  if (s.tipo === 'depto') return dibujarDepto(ctx, s, porId, t, ahora);
  texto(ctx, cabe(ctx, s.nombre, s.w - 36, 13), s.x + 24, s.y + TITULO_SALA_Y, '#f1ece2', 13);
  if (s.sub) texto(ctx, cabe(ctx, s.sub, s.w - 36, 10), s.x + 24, s.y + 39, '#9aa3b5', 10);
  if (s.tipo === 'libre') planta(ctx, s.x + 10, s.y + s.h - 56, t + s.x);
  if (s.tipo === 'ceo') {
    ventana(ctx, s.x + 20, s.y + 56, 72, 50, t);
    vigilancia(ctx, s, t);
  }
  if (s.tipo === 'cocina') dibujarCocina(ctx, s, p, t);
  if (s.tipo === 'comedor') dibujarComedor(ctx, s, p, foto, t);
  if (s.tipo === 'sala') dibujarSalaEstar(ctx, s, p, foto, t);
}

/** Un departamento: su letrero con datos del proyecto, un tablero de luces (una por agente) y su rincón. */
function dibujarDepto(ctx: CanvasRenderingContext2D, s: Sala, porId: Map<string, Agente>, t: number, ahora: number) {
  const ags = (s.agentes ?? []).map((id) => porId.get(id)).filter((a): a is Agente => !!a);
  // el tablero de luces, a la derecha de la pared: una luz por agente del proyecto, del color de su estado
  const luces = Math.min(ags.length, 10);
  const bx = s.x + s.w - 14 - luces * 11;
  r(ctx, '#11131b', bx - 4, s.y + 8, luces * 11 + 6, 15);
  ags.slice(0, luces).forEach((a, i) => {
    const parpadea = (a.error && a.estado !== 'termino') || a.estado === 'esperando';
    const color = a.error && a.estado !== 'termino' ? '#ff5a5a' : PANTALLA[a.estado];
    if (!parpadea || Math.floor(t / 500) % 2) r(ctx, color, bx + i * 11, s.y + 12, 8, 7);
  });
  if (ags.length > luces) texto(ctx, `+${ags.length - luces}`, bx - 7, s.y + 20, '#9aa3b5', 9, 'derecha', 1);
  const ultima = Math.max(...ags.map((a) => Date.parse(a.ultimaActividad)));
  if (Number.isFinite(ultima)) texto(ctx, hace(ahora - ultima), s.x + s.w - 12, s.y + 39, '#9aa3b5', 9, 'derecha');
  // un cuadro en la pared, si hay espacio: el logo del proyecto (su inicial), a la izquierda del tablero
  const logo = s.w >= 400 ? bx - 52 : undefined;
  if (logo !== undefined) {
    r(ctx, s.color, logo, s.y + 8, 30, 30);
    r(ctx, '#11131b', logo + 3, s.y + 11, 24, 24);
    texto(ctx, (s.nombre[0] ?? '?').toUpperCase(), logo + 15, s.y + 30, s.color, 16, true, 1);
  }
  // el letrero: nombre del proyecto y qué pasa en él (rama, cuántos trabajan, te esperan, errores)
  const ancho = (logo ?? bx) - 12 - (s.x + 24);
  texto(ctx, cabe(ctx, s.nombre, ancho, 13), s.x + 24, s.y + 23, '#f1ece2', 13);
  const esperan = ags.filter((a) => a.estado === 'esperando').length;
  const errores = ags.filter((a) => a.error && a.estado !== 'termino').length;
  const sub = [s.sub, esperan ? tr(esperan > 1 ? 'teEsperaN' : 'teEspera1', { n: esperan }) : '', errores ? tr('conError', { n: errores }) : ''].filter(Boolean).join(' · ');
  if (sub) texto(ctx, cabe(ctx, sub, (logo ?? s.x + s.w - 60) - 10 - (s.x + 24), 10), s.x + 24, s.y + 39, errores ? '#ffb0a0' : '#9aa3b5', 10);
  // la luz de la puerta: lo más urgente del departamento
  const urgente = esperan ? '#f2c14e' : errores ? '#ff5a5a' : ags.some((a) => a.estado === 'trabajando') ? '#4fd18b' : ags.some((a) => a.estado === 'sin_cupo') ? '#7a2a2a' : '#3a3f4c';
  r(ctx, '#11131b', s.puertaX + 26, s.y + s.h - 22, 10, 10);
  if (!esperan || Math.floor(t / 600) % 2) r(ctx, urgente, s.puertaX + 28, s.y + s.h - 20, 6, 6);
  planta(ctx, s.x + 10, s.y + s.h - 56, t + s.x);
  dibujarRincon(ctx, s, ags, t);
}

/** El rincón de cada departamento (abajo a la derecha): cambia según el proyecto, y se mueve con su gente. */
function dibujarRincon(ctx: CanvasRenderingContext2D, s: Sala, ags: Agente[], t: number) {
  const x = s.x + s.w - 52;
  const y = s.y + s.h - 62;
  const trabajan = ags.some((a) => a.estado === 'trabajando');
  switch (rinconDe(s)) {
    case 'impresora': {
      // imprime mientras alguien trabaja
      r(ctx, '#5a6170', x, y + 22, 40, 34);
      r(ctx, '#c9d1da', x + 2, y + 14, 36, 10);
      r(ctx, '#2b2e36', x + 6, y + 30, 28, 4);
      const k = trabajan ? Math.floor(t / 250) % 8 : 0;
      if (trabajan) r(ctx, '#f1ece2', x + 10, y + 34 + k, 20, 8);
      r(ctx, trabajan ? '#4fd18b' : '#556', x + 32, y + 42, 4, 4);
      break;
    }
    case 'acuario': {
      r(ctx, '#5e3f26', x, y + 40, 42, 16);
      r(ctx, '#9fd3ff', x + 2, y + 8, 38, 32);
      r(ctx, '#6fb3e8', x + 2, y + 30, 38, 10);
      const fx = x + 6 + ((Math.sin(t / 900 + s.x) + 1) / 2) * 24;
      r(ctx, '#ff9f5a', fx, y + 18, 8, 5);
      r(ctx, '#ff9f5a', fx + (Math.cos(t / 900 + s.x) > 0 ? -3 : 8), y + 19, 3, 3);
      if (Math.floor(t / 400) % 3 === 0) r(ctx, '#e8f6ff', x + 30, y + 12 + (Math.floor(t / 130) % 14), 2, 2);
      break;
    }
    case 'estante': {
      // carpetas del color del proyecto, una por agente (hasta 8)
      r(ctx, '#5e3f26', x, y + 4, 42, 52);
      r(ctx, '#4a3220', x, y + 28, 42, 3);
      ags.slice(0, 8).forEach((a, i) => r(ctx, i % 2 ? s.color : '#e9e3d6', x + 4 + (i % 4) * 9, y + 8 + Math.floor(i / 4) * 26, 7, 18));
      break;
    }
    case 'grafico': {
      // un tablero con barras: cuántos trabajan, piensan, te esperan y duermen
      r(ctx, '#8a95a3', x + 6, y + 40, 3, 18);
      r(ctx, '#8a95a3', x + 33, y + 40, 3, 18);
      r(ctx, '#e8e6df', x, y + 2, 42, 40);
      (['trabajando', 'pensando', 'esperando', 'sin_cupo'] as const).forEach((e, i) => {
        const n = ags.filter((a) => a.estado === e).length;
        const h = Math.min(30, n * 7);
        r(ctx, PANTALLA[e], x + 5 + i * 9, y + 36 - h, 7, h);
      });
      r(ctx, '#2b2e36', x + 3, y + 37, 36, 1);
      break;
    }
  }
}

function dibujarCocina(ctx: CanvasRenderingContext2D, s: Sala, p: Plano, t: number) {
  // calendario con la fecha de hoy, pegado en el refrigerador
  const hoy = new Date();
  r(ctx, K, s.x + 16, s.y + 40, 28, 30);
  r(ctx, '#f1ece2', s.x + 18, s.y + 42, 24, 26);
  r(ctx, '#e05555', s.x + 18, s.y + 42, 24, 7);
  texto(ctx, String(hoy.getDate()), s.x + 30, s.y + 64, '#2b2e36', 11, true, 1);
  // microondas sobre el mesón, con la luz girando
  const mx = s.x + 74;
  if (p.cafetera.x + PET / 2 - 24 - mx > 50) {
    r(ctx, K, mx - 3, s.y + 51, 50, 32);
    r(ctx, '#2b2e36', mx, s.y + 54, 44, 26);
    r(ctx, Math.floor(t / 900) % 3 ? '#f6e7b0' : '#c9b878', mx + 4, s.y + 58, 28, 18);
    r(ctx, '#4fd18b', mx + 36, s.y + 62, 4, 3);
  }
  // vapor de la cafetera de la barra (aquí se detienen camino al descanso)
  const cx = p.cafetera.x + PET / 2 - 24 + 21;
  const v = Math.floor(t / 300) % 3;
  r(ctx, 'rgba(255,255,255,.6)', cx + v, s.y + 44, 3, 6);
  r(ctx, 'rgba(255,255,255,.5)', cx + 6 - v, s.y + 38, 3, 6);
  // la burbuja del bidón de agua
  const dx = s.x + s.w - 52 + 15;
  if (Math.floor(t / 2500) % 4 === 0) r(ctx, '#e8f6ff', dx, s.y + 50 + (Math.floor(t / 200) % 3) * 5, 3, 3);
  planta(ctx, s.x + s.w - 44, s.y + s.h - 60, t + 300);
}

function dibujarComedor(ctx: CanvasRenderingContext2D, s: Sala, p: Plano, foto: EstadoOficina, t: number) {
  // lámparas colgantes sobre las mesas (se encienden de noche)
  const noche = nocheA(ahoraLocal()) > 0.4;
  for (const m of p.comedor) {
    const lx = m.x + m.w / 2;
    r(ctx, '#11131b', lx - 1, m.y - 70, 2, 14);
    r(ctx, '#2b2e36', lx - 12, m.y - 58, 24, 8);
    if (noche) r(ctx, 'rgba(255,230,150,.12)', lx - 40, m.y - 50, 80, 50);
    r(ctx, noche ? '#ffe9a8' : '#8a7a5a', lx - 6, m.y - 50, 12, 3);
  }
  // la pizarra de piezas: una notita por agente en su columna (hecho, en curso, te espera), con datos reales
  const bx = s.x + 14;
  const by = s.y + 58;
  pon(ctx, arte().pizarra, bx, by);
  const cols: [string, string, number][] = [
    [tr('pzHecho'), '#7ee0a1', foto.agentes.filter((a) => a.estado === 'termino').length],
    [tr('pzEnCurso'), '#ffd166', foto.agentes.filter((a) => a.estado === 'trabajando' || a.estado === 'pensando').length],
    [tr('pzEspera'), '#f6a7ae', foto.agentes.filter((a) => a.estado === 'esperando').length],
  ];
  cols.forEach(([nombre, color, n], i) => {
    const cx = bx + 6 + i * 45;
    texto(ctx, cabe(ctx, nombre, 40, 7, 1), cx + 19, by + 14, '#3a3f52', 7, true, 1);
    for (let k = 0; k < Math.min(n, 4); k++) {
      r(ctx, 'rgba(0,0,0,.18)', cx + 3 + (k % 2) * 19, by + 20 + Math.floor(k / 2) * 12 + 3, 14, 9);
      r(ctx, color, cx + 3 + (k % 2) * 19, by + 20 + Math.floor(k / 2) * 12, 14, 9);
    }
    if (n > 4) texto(ctx, `+${n - 4}`, cx + 19, by + 48, '#3a3f52', 7, true, 1);
  });
  texto(ctx, tr('hoy'), bx + 69, by - 4, '#f1ece2', 9, true, 1);
  planta(ctx, s.x + s.w - 44, s.y + s.h - 60, t + 900);
}

/** La estación de carga: una batería por cuenta, con su cupo de verdad (Codex trae el %; Claude solo dice si se acabó). */
function dibujarCargadores(ctx: CanvasRenderingContext2D, x: number, y: number, foto: EstadoOficina, t: number) {
  const cuentas = foto.cuentas.slice(0, 5);
  const w = Math.max(70, cuentas.length * 24 + 10);
  r(ctx, '#2b2e36', x, y, w, 60);
  r(ctx, '#3a3f4c', x + 2, y + 2, w - 4, 12);
  texto(ctx, tr('carga'), x + w / 2, y + 12, '#c9d1da', 9, true, 1);
  cuentas.forEach((c, i) => {
    const ags = foto.agentes.filter((a) => a.cuentaId === c.id);
    const cupo = ags.find((a) => a.cupo)?.cupo;
    const sinCupo = ags.some((a) => a.estado === 'sin_cupo');
    const queda = sinCupo ? 0 : cupo ? Math.max(0, 100 - cupo.usadoPct) : 100;
    const bx = x + 8 + i * 24;
    r(ctx, '#11131b', bx, y + 18, 16, 28);
    r(ctx, '#11131b', bx + 5, y + 16, 6, 2);
    const h = Math.round((24 * queda) / 100);
    const color = queda <= 10 ? '#e05555' : queda <= 30 ? '#f2c14e' : '#4fd18b';
    if (queda > 10 || Math.floor(t / 500) % 2) r(ctx, color, bx + 2, y + 44 - h, 12, h);
    if (!cupo && !sinCupo) r(ctx, 'rgba(255,255,255,.25)', bx + 2, y + 20, 12, 24); // Claude no dice el %: llena, sin número
    texto(ctx, c.nombre.replace(/^Claude ?/, 'C').replace(/^Codex ?/, 'X').replace(/^Gemini ?/, 'G').slice(0, 2) || '?', bx + 8, y + 57, '#9aa3b5', 8, true, 1);
  });
}

function noticiero(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, foto: EstadoOficina, t: number) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#1d3a6a');
  g.addColorStop(1, '#0f1c3a');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  r(ctx, '#c0384c', x, y, w, 12);
  texto(ctx, tr('noticias'), x + 3, y + 9, '#f4f1ea', 7, false, 1);
  if (Math.floor(t / 550) % 2) texto(ctx, tr('vivo'), x + w - 3, y + 9, '#f4f1ea', 7, 'derecha', 1);
  const ts = titulares(foto);
  const tit = ts[Math.floor(t / 4000) % ts.length];
  // el titular, en dos renglones si hace falta
  ctx.font = `bold 9px ui-monospace, monospace`;
  const palabras = tit.split(' ');
  const lineas: string[] = [''];
  for (const p of palabras) {
    const prueba = lineas[lineas.length - 1] ? `${lineas[lineas.length - 1]} ${p}` : p;
    if (ctx.measureText(prueba).width > w - 8 && lineas[lineas.length - 1]) lineas.push(p);
    else lineas[lineas.length - 1] = prueba;
  }
  lineas.slice(0, 3).forEach((l, i) => texto(ctx, cabe(ctx, l, w - 8, 9, 1), x + 4, y + 24 + i * 11, '#f4f1ea', 9, false, 1));
  // la cinta amarilla que corre
  r(ctx, '#ffd166', x, y + h - 12, w, 12);
  const c = cinta(foto) || tr('tvTranquilo');
  ctx.font = `bold 7px ui-monospace, monospace`;
  const ancho = ctx.measureText(c).width + 40;
  const dx = (t / 40) % ancho;
  ctx.fillStyle = '#1b1726';
  ctx.textAlign = 'left';
  ctx.fillText(c, x + w - dx, y + h - 3);
  ctx.fillText(c, x + w - dx + ancho, y + h - 3);
  ctx.restore();
}

function dibujarSalaEstar(ctx: CanvasRenderingContext2D, s: Sala, p: Plano, foto: EstadoOficina, t: number) {
  // la tele de la pared con el noticiero de la oficina: titulares de datos reales y la cinta de proyectos abajo
  const A = arte();
  const tx = s.x + s.w - 160;
  pon(ctx, A.tele, tx, s.y + 2);
  noticiero(ctx, tx + 9, s.y + 11, 114, 63, foto, t);
  dibujarCargadores(ctx, s.x + 16, s.y + 58, foto, t);
  // las luces del cargador junto al sofá
  const f = p.sofa;
  const cx = f.x + f.w + 12;
  for (let i = 0; i < 3; i++) r(ctx, (Math.floor(t / 600) + i) % 3 ? '#4fd18b' : '#1f5a3c', cx + 9 + i * 6, f.y - 11, 3, 3);
  planta(ctx, s.x + s.w - 44, s.y + s.h - 60, t);
}

function dibujarMesaComedor(ctx: CanvasRenderingContext2D, m: { x: number; y: number; w: number; h: number }, t: number, foto: EstadoOficina, p: Plano, movs: Map<string, Mov>) {
  pon(ctx, muebleAncho('mesaLarga', Math.floor(m.w / 3)), m.x, m.y - 6);
  for (let i = 0; i * 62 < m.w - 20; i++) {
    const px = m.x + 26 + i * 62;
    r(ctx, '#f1ece2', px, m.y + 2, 20, 10);
    r(ctx, '#c9d1da', px + 2, m.y + 9, 16, 2);
    const quien = foto.agentes.find((a) => {
      const l = p.lugares.get(a.id);
      const mv = movs.get(a.id);
      return l?.pose === 'comer' && mv && !mv.ruta.length && Math.abs(l.x - (m.x + 12 + i * 62)) < 2 && Math.abs(l.y - (m.y - 36)) < 2;
    });
    if (quien) {
      r(ctx, '#e8743b', px + 4, m.y + 4, 12, 5); // la comida
      const v = Math.floor(t / 350) % 3;
      r(ctx, 'rgba(255,255,255,.5)', px + 8 + v, m.y - 5, 2, 5);
    }
  }
}

function dibujarSofaFrente(ctx: CanvasRenderingContext2D, p: Plano) {
  // el asiento y los brazos del sofá, adelante de quien se sienta (el sofá entero está en el fondo)
  const f = p.sofa;
  const so = muebleAncho('sofa', Math.floor(f.w / 3));
  const y = f.y - 24;
  ctx.drawImage(so.cv, 0, 30, so.w, so.h - 30, f.x, y + 30, so.w, so.h - 30);
  ctx.drawImage(so.cv, 0, 12, 21, so.h - 12, f.x, y + 12, 21, so.h - 12);
  ctx.drawImage(so.cv, so.w - 21, 12, 21, so.h - 12, f.x + so.w - 21, y + 12, 21, so.h - 12);
}

/** Lo que se ve en el monitor depende de la herramienta que usa de verdad. */
function pantalla(ctx: CanvasRenderingContext2D, x: number, y: number, a: Agente, s: Senales, t: number) {
  // x, y: esquina de la pantalla (26×20)
  if (s.error) {
    const on = Math.floor(t / 400) % 2;
    r(ctx, on ? '#c0392b' : '#8e2a20', x, y, 26, 20);
    for (let i = 0; i < 4; i++) {
      r(ctx, '#ffe0dc', x + 9 + i * 2, y + 6 + i * 2, 2, 2);
      r(ctx, '#ffe0dc', x + 15 - i * 2, y + 6 + i * 2, 2, 2);
    }
    return;
  }
  switch (s.actividad) {
    case 'comando': {
      r(ctx, '#0d1a12', x, y, 26, 20);
      const k = Math.floor(t / 300);
      for (let i = 0; i < 3; i++) r(ctx, '#4fd18b', x + 2, y + 3 + i * 5, 4 + ((k + i * 3) % 5) * 4, 2);
      if (k % 2) r(ctx, '#4fd18b', x + 2, y + 16, 3, 2);
      return;
    }
    case 'edita': {
      r(ctx, '#1b2233', x, y, 26, 20);
      const k = Math.floor(t / 180);
      const cols = ['#c78bff', '#7fd1ff', '#f2c14e', '#ff7eb6'];
      for (let i = 0; i < 4; i++) r(ctx, cols[(i + k) % 4], x + 2 + (i % 2) * 3, y + 2 + i * 4, 6 + ((k + i) % 4) * 3, 2);
      return;
    }
    case 'lee': {
      r(ctx, '#e8ecf2', x, y, 26, 20);
      const k = Math.floor(t / 500) % 4;
      for (let i = 0; i < 4; i++) r(ctx, '#8a95a3', x + 3, y + 2 + ((i * 5 + 20 - k * 2) % 20), 18 - (i % 2) * 6, 2);
      return;
    }
    case 'web': {
      r(ctx, '#1d3c6e', x, y, 26, 20);
      r(ctx, '#6fa8ff', x + 7, y + 3, 12, 14);
      r(ctx, '#6fa8ff', x + 5, y + 5, 16, 10);
      const k = Math.floor(t / 250) % 12;
      r(ctx, '#4fd18b', x + 5 + (k % 12), y + 6, 4, 3);
      r(ctx, '#4fd18b', x + 5 + ((k + 6) % 12), y + 10, 5, 3);
      return;
    }
    case 'delega': {
      r(ctx, '#2a2440', x, y, 26, 20);
      r(ctx, '#ffd27a', x + 10, y + 3, 6, 4);
      r(ctx, '#ffd27a', x + 12, y + 7, 2, 4);
      r(ctx, '#ffd27a', x + 5, y + 10, 16, 2);
      for (const dx of [4, 11, 18]) r(ctx, Math.floor(t / 400) % 3 === dx % 3 ? '#4fd18b' : '#c78bff', x + dx, y + 12, 4, 4);
      return;
    }
    case 'espera_ayudante': {
      r(ctx, '#2a2d36', x, y, 26, 20);
      const arriba = Math.floor(t / 1200) % 2;
      r(ctx, '#e9e3d6', x + 9, y + 3, 8, 2);
      r(ctx, '#e9e3d6', x + 9, y + 15, 8, 2);
      r(ctx, '#f2c14e', x + 11, arriba ? y + 6 : y + 11, 4, 3);
      r(ctx, '#f2c14e', x + 12, y + 9, 2, 2);
      return;
    }
  }
  let color = PANTALLA[a.estado];
  if (a.estado === 'trabajando' && Math.floor(t / 250) % 2) color = '#3cae74';
  r(ctx, color, x, y, 26, 20);
  if (a.estado === 'trabajando') {
    const k = Math.floor(t / 200) % 4;
    for (let i = 0; i < 4; i++) r(ctx, '#103020', x + 2, y + 3 + i * 4, ((i + k) % 4) * 4 + 6, 2);
  } else if (a.estado === 'sin_cupo') {
    r(ctx, '#6e1f1f', x + 4, y + 7, 18, 6);
  }
}

function dibujarMesa(ctx: CanvasRenderingContext2D, m: Punto, a: Agente | undefined, s: Senales | undefined, t: number, encima: (() => void)[], gris: boolean, conMonitor: boolean) {
  // el escritorio de la maqueta 5 (cubierta, frente con cajonera y patas), adelante de quien se sienta
  const A = arte();
  pon(ctx, gris ? A.escritorioGris : A.escritorio, m.x - 3, m.y - 6);
  // teclado (las teclas parpadean cuando escribe; más rápido si edita archivos)
  r(ctx, '#d9deea', m.x + 10, m.y + 1, 30, 7);
  r(ctx, '#aab2c8', m.x + 10, m.y + 5, 30, 3);
  if (a?.estado === 'trabajando') r(ctx, '#4f7cff', m.x + 12 + (Math.floor(t / (s?.actividad === 'edita' ? 50 : 90)) % 6) * 4, m.y + 2, 3, 3);
  r(ctx, '#f7f5ef', m.x + 44, m.y + 2, 6, 7); // mouse
  if (!conMonitor) return; // el CEO tiene su propia laptop
  // monitor a la derecha, con su marco en pixel art
  pon(ctx, A.monitor, m.x + 52, m.y - 30);
  if (a && s) pantalla(ctx, m.x + 57, m.y - 25, a, s, t);
  else r(ctx, '#2a2e3e', m.x + 57, m.y - 25, 26, 20);
  if (!a || !s) return;
  // la banderita de su rama, sobre el monitor
  if (a.rama) {
    r(ctx, '#8a95a3', m.x + 80, m.y - 36, 2, 12);
    r(ctx, colorRama(a.rama), m.x + 82, m.y - 36, 8, 5);
  }
  // una taza vacía por cada media hora en el encargo
  for (let i = 0; i < s.tazas; i++) {
    r(ctx, K, m.x + 51 + i * 8, m.y + 3, 8, 9);
    r(ctx, '#f1ece2', m.x + 52 + i * 8, m.y + 4, 6, 7);
    r(ctx, '#f1ece2', m.x + 58 + i * 8, m.y + 6, 1, 3);
    r(ctx, '#6b3e1f', m.x + 53 + i * 8, m.y + 5, 4, 1);
  }
  // le falló un comando: sale humo del monitor
  if (s.error) {
    encima.push(() => {
      for (let i = 0; i < 4; i++) {
        const k = ((t / 1000 + i * 0.45) % 1.8) / 1.8;
        const g = Math.round(4 + k * 6);
        ctx.fillStyle = `rgba(150,150,160,${0.75 - k * 0.6})`;
        ctx.fillRect(Math.round(m.x + 64 + Math.sin(k * 6 + i) * 6), Math.round(m.y - 30 - k * 34), g, g);
      }
    });
  }
  // muchas ediciones seguidas: los papeles vuelan
  if (s.racha >= 3) {
    encima.push(() => {
      const n = Math.min(4, s.racha - 1);
      for (let i = 0; i < n; i++) {
        const k = ((t / 1000 + i * 0.6) % 2.4) / 2.4;
        const px = m.x + 24 + k * 50 + i * 4;
        const py = m.y - 6 - Math.sin(k * Math.PI) * 40;
        r(ctx, '#f1ece2', px, py, 9, 11);
        r(ctx, '#8a95a3', px + 2, py + 3, 5, 1);
        r(ctx, '#8a95a3', px + 2, py + 6, 5, 1);
      }
      texto(ctx, `×${s.racha}`, m.x + 2, m.y + 28, '#ffd27a', 10);
    });
  }
}

function dibujarMesaCeo(ctx: CanvasRenderingContext2D, m: Punto, t: number, enSuMesa: boolean) {
  const A = arte();
  pon(ctx, A.ceoDesk, m.x - 36, m.y - 6);
  pon(ctx, A.laptop, m.x + 52, m.y - 18);
  // la taza del CEO sobre la mesa (cuando no la tiene en la mano), con vapor
  if (!enSuMesa || !sorbo(t)) {
    pon(ctx, A.taza, m.x + 28, m.y - 4);
    const v = Math.floor(t / 300) % 3;
    if (enSuMesa) {
      r(ctx, 'rgba(255,255,255,.6)', m.x + 32 + v, m.y - 12, 2, 5);
      r(ctx, 'rgba(255,255,255,.5)', m.x + 38 - v, m.y - 17, 2, 5);
    }
  }
}

/** El CEO toma un sorbo cada ~8 s (y lo sostiene ~1,7 s). */
const sorbo = (t: number) => t % 8400 < 1700;

function corazon(ctx: CanvasRenderingContext2D, x: number, y: number) {
  r(ctx, '#ff7eb6', x, y + 1, 3, 3);
  r(ctx, '#ff7eb6', x + 4, y + 1, 3, 3);
  r(ctx, '#ff7eb6', x + 1, y + 3, 5, 2);
  r(ctx, '#ff7eb6', x + 2, y + 5, 3, 2);
}

function taza(ctx: CanvasRenderingContext2D, x: number, y: number, t: number) {
  r(ctx, '#f1ece2', x, y, 8, 8);
  r(ctx, '#f1ece2', x + 8, y + 2, 2, 4);
  r(ctx, '#6b3e1f', x + 1, y + 1, 6, 2);
  if (Math.floor(t / 300) % 2) r(ctx, 'rgba(255,255,255,.5)', x + 3, y - 5, 2, 3);
}

function dibujarCeo(ctx: CanvasRenderingContext2D, p: Plano, m: Mov, t: number, encima: (() => void)[], ceo: AspectoCeo) {
  const camina = m.ruta.length > 0 && m.espera <= 0;
  const dy = camina ? (Math.floor(t / 120) % 2 ? -3 : 0) : Math.floor(t / 900) % 2;
  ctx.drawImage(sprite(ceo.animal, 0, false, camina ? 1 + (Math.floor(t / 160) % 2) : 0, ceo.accesorios), m.x, m.y + dy, PET, PET);
  const enSuMesa = salaDe(p, m) === 'ceo' && !m.ruta.length;
  if ((m.espera > 0 && m.parada === 'cafe') || m.taza > 0 || (salaDe(p, m) === 'cocina' && !m.ruta.length)) taza(ctx, m.x + PET - 10, m.y + 28 + dy, t);
  if (enSuMesa) {
    // en su mesa: café y reels (un sorbo cada tanto; el celular cambia de video y salen corazones)
    if (sorbo(t)) pon(ctx, arte().taza, m.x + 30, m.y + 20 + dy);
    const cx = m.x + 2;
    const cy = m.y + 24 + dy;
    r(ctx, K, cx - 1, cy - 1, 14, 23);
    r(ctx, '#1b1726', cx, cy, 12, 21);
    r(ctx, ['#ff7eb6', '#7fd1ff', '#ffd166', '#7ee0a1'][Math.floor(t / 1100) % 4], cx + 2, cy + 3, 8, 15);
    r(ctx, '#f4f1ea', cx + 4, cy + 8, 4, 4);
    if (!sorbo(t)) {
      const k = (t % 1600) / 1600;
      encima.push(() => {
        ctx.globalAlpha = 1 - k;
        corazon(ctx, cx + 4, cy - 6 - k * 26);
        ctx.globalAlpha = 1;
      });
    }
  }
  encima.push(() => {
    const y = m.y + PET + (enSuMesa ? 52 : 12);
    texto(ctx, tr('tuCeo'), m.x + PET / 2, y, '#ffd27a', 11, true);
    if (ceo.puesto) texto(ctx, cabe(ctx, ceo.puesto, 110, 9), m.x + PET / 2, y + 12 * LETRA, COLOR_PUESTO, 9, true);
  });
}

function dibujarMascota(ctx: CanvasRenderingContext2D, a: Agente, s: Senales, l: Lugar, m: Mov, t: number, foto: EstadoOficina, indiceAyudante: number, sel: boolean, encima: (() => void)[]) {
  const { animal, tono, accesorios } = aspecto(a, foto.cuentas, indiceAyudante);
  const camina = m.ruta.length > 0 && m.espera <= 0;
  const llego = !m.ruta.length && m.espera <= 0;
  const duerme = a.estado === 'sin_cupo' && llego && l.pose === 'mesa';
  const enMesa = llego && l.pose === 'mesa';
  const sem = semilla(a.id);
  const fase = (t / 1000 + sem * 0.37) % 10;
  const seg = t / 1000 + sem;
  let dy = 0;
  let dx = 0;
  if (camina) dy = Math.floor(t / 120) % 2 ? -3 : 0;
  else if (m.despierta > 0) dy = -Math.round(Math.sin((1.6 - m.despierta) * Math.PI * 2) ** 2 * 7);
  else if (duerme) dy = 10; // la cabeza sobre el escritorio (solo se ve de los hombros para arriba)
  else if (enMesa && s.error) dx = Math.floor(t / 110) % 2 ? -1 : 1; // se rasca la cabeza
  else if (enMesa && s.esperaLarga) dy = seg % 2.4 < 0.5 ? -Math.round(Math.sin((seg % 2.4) * 2 * Math.PI) * 8) : 0; // salta para que lo veas
  else if (llego && a.estado === 'trabajando') {
    dy = Math.floor(t / (s.actividad === 'edita' ? 110 : 180)) % 2 ? -1 : 0;
    if (seg % 24 < 1.1) dy = -6; // se estira un ratito
  } else if (llego && a.estado === 'pensando') dy = Math.round(Math.sin(fase * 2) * 2);
  else if (llego && a.estado === 'esperando') dx = Math.floor((t + sem * 100) / 1500) % 3 === 0 ? -2 : Math.floor((t + sem * 100) / 1500) % 3 === 1 ? 2 : 0;
  else if (llego && l.pose === 'pingpong') dy = Math.floor(t / 400) % 2 ? -2 : 0;
  else if (llego && l.pose === 'comer') dy = Math.floor((t + sem * 50) / 700) % 2 ? -1 : 0;
  const x = m.x + dx;
  const y = m.y + dy;
  if (sel) {
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 4, y - 4, PET + 8, PET + 8);
  }
  if (duerme) ctx.drawImage(sprite(animal, tono, true, 0, accesorios), 0, 0, 16, 12, x, y, PET, 36);
  else ctx.drawImage(sprite(animal, tono, false, camina ? 1 + (Math.floor(t / 160) % 2) : 0, accesorios), x, y, PET, PET);
  if ((m.espera > 0 && m.parada === 'cafe') || (m.taza > 0 && !llego)) taza(ctx, x + PET - 10, y + 28, t);
  if (m.espera > 0 && m.parada === 'encargo') {
    r(ctx, '#f1ece2', x + PET - 12, y + 22, 12, 15); // el encargo, en papel
    for (let i = 0; i < 3; i++) r(ctx, '#8a95a3', x + PET - 10, y + 26 + i * 4, 8, 1);
  }

  // lo que hace, encima de todo para que se lea
  encima.push(() => {
    if (m.despierta > 0) {
      texto(ctx, tr('aTrabajar'), x + PET / 2, y - 6, '#ffd27a', 11, true);
    } else if (duerme) {
      const z = Math.floor(t / 500) % 3;
      texto(ctx, 'Z'.padEnd(z + 1, 'z'), x + PET - 4, y + 10 - z * 4, '#cfd8ff', 12);
    } else if (enMesa && s.error) {
      texto(ctx, '?!', x + PET - 2, y + 6, '#ff7a6b', 14);
    } else if (enMesa && s.esperaLarga) {
      // levanta la mano y salta: hace rato que te espera
      r(ctx, '#f1ece2', x + PET - 6, y + 4 - (Math.floor(t / 300) % 2) * 3, 7, 8);
      r(ctx, '#f1ece2', x + PET - 4, y + 12, 3, 12);
      if (Math.floor(t / 500) % 2) texto(ctx, '!', x + PET + 4, y + 8, '#f2c14e', 18);
    } else if (llego && a.estado === 'pensando') {
      r(ctx, '#e8ecff', x + PET - 6, y - 10, 26, 14);
      r(ctx, '#e8ecff', x + PET - 8, y + 4, 5, 4);
      const n = Math.floor(t / 400) % 4;
      for (let i = 0; i < n; i++) r(ctx, '#3a4a7a', x + PET - 2 + i * 6, y - 4, 3, 3);
    } else if (llego && a.estado === 'esperando') {
      if (Math.floor(t / 500) % 2) texto(ctx, '!', x + PET - 2, y + 8, '#f2c14e', 18);
    } else if (enMesa && s.actividad === 'lee') {
      // la lupa
      const b = Math.floor(t / 600) % 2;
      ctx.strokeStyle = '#c9d1da';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + PET - 12, y + 16 + b, 9, 9);
      r(ctx, 'rgba(159,211,255,.5)', x + PET - 11, y + 17 + b, 7, 7);
      r(ctx, '#7a5434', x + PET - 4, y + 25 + b, 3, 7);
    } else if (enMesa && s.actividad === 'delega') {
      // un avioncito de papel con el encargo, hacia el ayudante
      const k = (t % 2200) / 2200;
      const px = x + PET + k * 60;
      const py = y + 10 - Math.sin(k * Math.PI) * 26;
      r(ctx, '#f1ece2', px, py, 10, 3);
      r(ctx, '#c9d1da', px + 2, py + 3, 5, 2);
    } else if (llego && l.pose === 'celular') {
      r(ctx, '#1b1e26', x + 30, y + 26, 10, 16);
      r(ctx, Math.floor(t / 700) % 2 ? '#ff7eb6' : '#7fd1ff', x + 31, y + 28, 8, 11);
      // el cable hasta el cargador
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 35, y + 42);
      ctx.quadraticCurveTo(x + 46, y + 60, x + 56, y + 50);
      ctx.stroke();
    } else if (llego && l.pose === 'pingpong') {
      if (l.lado === 0) {
        // el peloteo: la pelota va y vuelve en arco, pica en la mesa y su sombra corre por la mesa
        const tx = m.x + 52;
        const ty = m.y + 6;
        const { ida, f } = peloteo(t);
        const z = f < 0.7 ? 27 * Math.sin((Math.PI * f) / 0.7) : 12 * Math.sin((Math.PI * (f - 0.7)) / 0.6);
        const bx = ida ? tx - 4 + 158 * f : tx + 154 - 158 * f;
        if (bx > tx && bx < tx + 146) r(ctx, 'rgba(10,30,20,.45)', bx, ty + 28, 6, 3);
        r(ctx, K, bx - 2, ty + 16 - z, 10, 10);
        r(ctx, '#ffffff', bx, ty + 18 - z, 6, 6);
      }
      const golpe = golpea(t, l.lado ?? 0);
      r(ctx, K, (l.lado === 0 ? x + PET - 4 : x - 4) - 2, y + 20 - (golpe ? 6 : 0), 12, 14);
      r(ctx, l.lado === 0 ? '#d64545' : '#2c3040', l.lado === 0 ? x + PET - 4 : x - 4, y + 22 - (golpe ? 6 : 0), 8, 10);
    } else if (llego && l.pose === 'comer') {
      // la cuchara sube y baja
      const up = Math.floor((t + sem * 50) / 700) % 2;
      r(ctx, '#c9d1da', x + 36, y + 30 - up * 8, 2, 10);
    } else if (llego && l.pose === 'sofa' && Math.floor((t + sem * 300) / 1200) % 3 === 0) {
      texto(ctx, '♪', x + PET - 4, y + 4, '#ffd27a', 14);
    }
    // más de hora y media en el mismo encargo: bosteza cada tanto
    if (enMesa && s.cansado && !duerme && seg % 9 < 1.4) {
      r(ctx, '#e8ecff', x - 22, y - 2, 30, 14);
      texto(ctx, tr('ahh'), x - 7, y + 9, '#3a4a7a', 9, true);
    }
    // el cupo casi lleno: una batería parada junto al monitor (en el hueco entre mesas) y una gota de sudor
    if (s.cupoBajo !== undefined && !duerme) {
      const queda = 100 - s.cupoBajo;
      const bx = enMesa ? x + 86 : x - 12;
      const by = y + 4;
      r(ctx, '#11131b', bx + 2, by, 5, 2);
      r(ctx, '#11131b', bx, by + 2, 9, 18);
      const h = Math.max(1, Math.round((16 * queda) / 100));
      if (queda > 10 || Math.floor(t / 400) % 2) r(ctx, queda <= 10 ? '#e05555' : '#f2c14e', bx + 1, by + 19 - h, 7, h);
      const g = (t % 1400) / 1400;
      r(ctx, '#9fd3ff', x + 8, y + 12 + g * 12, 3, 4);
    }
    // el nombre, sin pisarse con el de al lado (en el comedor y el sofá están más juntos)
    const ancho = llego && (l.pose === 'comer' || l.pose === 'sofa' || l.pose === 'celular') ? 54 : 96;
    const nombre = cabe(ctx, a.apodo ?? (a.padre ? tr('ayudante') : a.cuenta), ancho, 11);
    const debajo = enMesa ? 50 : llego && l.pose === 'comer' ? 52 : 12;
    texto(ctx, nombre, x + PET / 2, y - dy + PET + debajo, sel ? '#ffd27a' : '#e9e3d6', 11, true);
    // v5 (puesto): el puesto que escribió la persona, más chico, debajo del nombre (los ayudantes no: son "ayudante")
    const puesto = !a.padre && foto.cuentas.find((c) => c.id === a.cuentaId)?.puesto;
    if (puesto) texto(ctx, cabe(ctx, puesto, ancho, 9), x + PET / 2, y - dy + PET + debajo + 12 * LETRA, COLOR_PUESTO, 9, true);
  });
}
