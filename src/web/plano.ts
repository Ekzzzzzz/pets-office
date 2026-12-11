// El plano de la oficina (v2): una empresa que crece sola con tus proyectos.
// Arriba: el despacho del CEO y un departamento por proyecto (cada repo o carpeta de trabajo).
// Al medio: el pasillo, por donde caminan de una sala a otra (siempre por las puertas).
// Abajo: la cocina (de paso, por un café), el comedor y la sala de estar con ping-pong y cargadores.
// Quien se queda sin cupo duerme en su mesa, con la cabeza sobre el escritorio.
// En el celular (con `anchoMax`) la oficina crece hacia arriba: los departamentos que no caben pasan a
// otro piso, cada piso con su pasillo, y una escalera a la derecha une los pasillos.
import type { Agente, CuentaVista, EstadoOficina } from '../server/tipos';
import { t as tr } from './i18n.ts';
import { marcasDe } from './sprites.ts';

export const PET = 48; // 16 px × 3
export const ARRIBA = 330; // alto de una fila de departamentos
export const PASILLO_H = 70;
export const TITULO_SALA_Y = 23;
const BAJO = 400; // alto del piso de abajo (cocina, comedor, sala)
const PISO = ARRIBA + PASILLO_H;
const ANCHO_CEO = 200;
const ANCHO_CEO_ANGOSTO = 176;
const POZO = 56; // la escalera que une los pasillos (solo en el plano angosto)
const MAX_DEPTOS = 6;
const PASO_MESA = 104;

export type TipoSala = 'ceo' | 'depto' | 'libre' | 'cocina' | 'comedor' | 'sala';
export interface Punto {
  x: number;
  y: number;
}
export interface Rect extends Punto {
  w: number;
  h: number;
}

export interface Pasillo extends Rect {
  camino: number; // la y por donde pisan
}

export interface Sala extends Rect {
  id: string;
  nombre: string;
  sub?: string;
  tipo: TipoSala;
  mesas: Punto[]; // esquina superior izquierda de cada escritorio (84×30)
  puertaX: number; // centro de la puerta
  arriba: boolean; // fila de arriba (puerta abajo) o de abajo (puerta arriba)
  camino: number; // la y del pasillo al que da su puerta
  color: string; // el color del letrero
  agentes?: string[]; // los agentes del proyecto (departamentos), estén donde estén
}

/** El monitor cuelga debajo del letrero y la laptop va sobre el librero. */
export function puestoVigilancia(s: Sala) {
  const my = s.y + TITULO_SALA_Y + 5;
  return { mx: s.x + s.w - 70, my, lx: s.x + s.w - 34, ly: my + 15 };
}

export type Pose = 'mesa' | 'sofa' | 'pingpong' | 'comer' | 'celular' | 'parado';

export interface Lugar extends Punto {
  // x, y: dónde queda el sprite (esquina superior izquierda)
  sala: string;
  pose: Pose;
  mesa?: Punto;
  lado?: 0 | 1; // en el ping-pong
}

export interface Plano {
  W: number;
  H: number;
  salas: Sala[];
  pasillos: Pasillo[]; // de arriba hacia abajo; el último es el del piso de abajo
  pozo?: Rect; // la escalera (plano angosto)
  ascensor: Punto; // dónde pisa quien llega (en el pasillo de abajo, a la derecha)
  lugares: Map<string, Lugar>;
  sobran: Map<string, number>; // sala → cuántos no entraron
  cafetera: Lugar; // la parada por un café, camino al descanso
  maquina: Lugar; // la máquina expendedora y el agua: para darse una vuelta en el descanso
  agua: Lugar;
  maquinas: Lugar[]; // la fila de la máquina (maquina es el primero)
  aguas: Lugar[]; // la fila del agua (agua es el primero)
  ceo: Lugar; // la mesa del CEO
  pingpong: Rect;
  comedor: Rect[];
  sofa: Rect;
}

export interface OpcionesPlano {
  /** Ancho máximo (celular): los departamentos que no caben pasan a otro piso. Sin él, la oficina crece a lo ancho. */
  anchoMax?: number;
}

const COLORES = ['#d97757', '#6fa8ff', '#4fd18b', '#c78bff', '#f2c14e', '#ff7eb6', '#7fd1ff'];
export function hash(s: string): number {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}
export const colorDe = (s: string): string => COLORES[hash(s) % COLORES.length];

/** El sprite sentado en un escritorio: queda a la izquierda; el monitor, a la derecha. */
export const enMesa = (m: Punto): Punto => ({ x: m.x + 2, y: m.y - 38 });
/** Convierte "dónde pisa" en la esquina del sprite. */
export const sprite = (p: Punto): Punto => ({ x: p.x - PET / 2, y: p.y - PET + 4 });
/** Dónde pisa un sprite. */
export const pies = (p: Punto): Punto => ({ x: p.x + PET / 2, y: p.y + PET - 4 });

function mesasEn(x: number, y: number, w: number): Punto[] {
  const cols = Math.max(1, Math.floor((w - 24) / PASO_MESA));
  const margen = (w - cols * PASO_MESA) / 2;
  const out: Punto[] = [];
  for (const fy of [y + 116, y + 232]) for (let c = 0; c < cols; c++) out.push({ x: x + margen + c * PASO_MESA + 10, y: fy });
  return out;
}

const SIN_PROYECTO = '\u0000sin-proyecto';
const OTROS = '\u0000otros';
const deptoDe = (a: Agente) => a.proyecto || SIN_PROYECTO;
/** El nombre que se ve (los departamentos internos se traducen; los proyectos, nunca). */
const visible = (n: string) => (n === OTROS ? tr('otrosProyectos') : n === SIN_PROYECTO ? tr('sinProyecto') : n);

/**
 * La memoria de la oficina: para que nadie se cambie de sitio sin motivo.
 * Cada proyecto conserva su lugar en el piso, cada agente su escritorio y su lugar de descanso.
 */
export interface Memoria {
  orden: string[]; // los departamentos, en el orden en que aparecieron
  cols: Map<string, number>; // columnas de escritorios de cada departamento (solo crece)
  mesa: Map<string, number>; // agente → índice de su escritorio
  descanso: Map<string, string>; // agente → su lugar de descanso (pp0, pp1, c3, s1…)
}
export const memoriaNueva = (): Memoria => ({ orden: [], cols: new Map(), mesa: new Map(), descanso: new Map() });

/** Los departamentos: los que ya estaban, en su lugar; los nuevos, al final (el más reciente primero). */
function departamentos(foto: EstadoOficina, mem: Memoria): { nombre: string; agentes: Agente[] }[] {
  const por = new Map<string, Agente[]>();
  for (const a of foto.agentes) por.set(deptoDe(a), [...(por.get(deptoDe(a)) ?? []), a]);
  const reciente = (ags: Agente[]) => ags.reduce((m, a) => (a.ultimaActividad > m ? a.ultimaActividad : m), '');
  const nuevos = [...por.keys()].filter((n) => !mem.orden.includes(n)).sort((x, y) => reciente(por.get(y)!).localeCompare(reciente(por.get(x)!)) || x.localeCompare(y));
  mem.orden.push(...nuevos);
  const lista = mem.orden.filter((n) => por.has(n)).map((nombre) => ({ nombre, agentes: por.get(nombre)! }));
  if (lista.length <= MAX_DEPTOS) return lista;
  const otros = lista.slice(MAX_DEPTOS - 1).flatMap((d) => d.agentes);
  return [...lista.slice(0, MAX_DEPTOS - 1), { nombre: OTROS, agentes: otros }];
}

function ordenar(a: Agente[]): Agente[] {
  // Primero los jefes de Claude, después sus ayudantes, al final los Codex y los Gemini.
  const peso = (x: Agente) => (x.tipo !== 'claude' ? 2 : x.padre ? 1 : 0);
  return [...a].sort((x, y) => peso(x) - peso(y) || x.id.localeCompare(y.id));
}

type Pieza = { tipo: 'ceo' | 'depto' | 'libre'; w: number; depto?: { nombre: string; agentes: Agente[] } };

export function plano(foto: EstadoOficina, mem: Memoria = memoriaNueva(), op: OpcionesPlano = {}): Plano {
  const deptos = departamentos(foto, mem);
  const angosto = op.anchoMax !== undefined;
  const anchoCeo = angosto ? ANCHO_CEO_ANGOSTO : ANCHO_CEO;
  const enMesaN = (d: { agentes: Agente[] }) => d.agentes.filter((a) => a.estado !== 'termino').length;
  // Las columnas de cada departamento solo crecen: así nadie se corre de lugar cuando llega alguien.
  const cols = deptos.map((d) => {
    const c = Math.max(2, Math.ceil(enMesaN(d) / 2), mem.cols.get(d.nombre) ?? 0);
    mem.cols.set(d.nombre, c);
    return c;
  });

  // Las filas de salas de arriba. A lo ancho: una sola. Angosto: las que hagan falta.
  let W: number;
  const filas: Pieza[][] = [[{ tipo: 'ceo', w: anchoCeo }]];
  if (!angosto) {
    const suma = cols.reduce((s, c) => s + c * PASO_MESA + 40, 0);
    W = Math.max(1280, anchoCeo + suma);
    deptos.forEach((d, i) => filas[0].push({ tipo: 'depto', w: cols[i] * PASO_MESA + 40, depto: d }));
    const libre = W - anchoCeo - suma;
    if (libre > 60) filas[0].push({ tipo: 'libre', w: libre });
    else filas[0][filas[0].length - 1].w += libre;
  } else {
    W = Math.max(op.anchoMax!, 900); // más angosto, el ping-pong y sus jugadores ya no caben en la sala de estar
    const limite = W - POZO;
    const maxCols = Math.max(2, Math.floor((limite - anchoCeo - 40) / PASO_MESA)); // así cualquiera cabe al lado del CEO
    let usado = anchoCeo;
    deptos.forEach((d, i) => {
      const w = Math.min(cols[i], maxCols) * PASO_MESA + 40;
      if (usado + w > limite) {
        filas[filas.length - 1].at(-1)!.w += limite - usado; // el último de la fila se estira hasta la pared
        filas.push([]);
        usado = 0;
      }
      filas[filas.length - 1].push({ tipo: 'depto', w, depto: d });
      usado += w;
    });
    const fila = filas[filas.length - 1];
    if (limite - usado > 150 || fila.length === 1) fila.push({ tipo: 'libre', w: limite - usado });
    else fila[fila.length - 1].w += limite - usado;
  }

  const salas: Sala[] = [];
  const pasillos: Pasillo[] = filas.map((_, k) => ({ x: 0, y: k * PISO + ARRIBA, w: W, h: PASILLO_H, camino: k * PISO + ARRIBA + 42 }));
  const idDepto = new Map<string, string>();
  filas.forEach((fila, k) => {
    let x = 0;
    const y = k * PISO;
    const camino = pasillos[k].camino;
    for (const pz of fila) {
      const w = pz.w;
      if (pz.tipo === 'ceo') {
        salas.push({ id: 'ceo', nombre: tr('despachoCeo'), tipo: 'ceo', x, y, w, h: ARRIBA, mesas: [{ x: 58, y: y + 170 }], puertaX: x + w / 2, arriba: true, camino, color: '#d64545' });
      } else if (pz.tipo === 'depto') {
        const d = pz.depto!;
        const id = `depto:${d.nombre}`;
        for (const a of d.agentes) idDepto.set(a.id, id);
        const ramas = [...new Set(d.agentes.map((a) => a.rama).filter(Boolean))];
        const activos = d.agentes.filter((a) => a.estado === 'trabajando' || a.estado === 'pensando').length;
        const sub = [ramas.length === 1 ? tr('rama', { r: ramas[0]! }) : ramas.length > 1 ? tr('nRamas', { n: ramas.length }) : '', activos ? tr('nTrabajando', { n: activos }) : tr('tranquilo')]
          .filter(Boolean)
          .join(' · ');
        salas.push({ id, nombre: visible(d.nombre), sub, tipo: 'depto', x, y, w, h: ARRIBA, mesas: mesasEn(x, y, w), puertaX: x + w / 2, arriba: true, camino, color: colorDe(d.nombre), agentes: d.agentes.map((a) => a.id) });
      } else {
        // Lo que sobra del piso queda libre para el próximo proyecto.
        salas.push({ id: 'libre', nombre: deptos.length ? tr('espacioLibre') : tr('oficina'), sub: deptos.length ? tr('paraProximo') : tr('esperandoAgentes'), tipo: 'libre', x, y, w, h: ARRIBA, mesas: [], puertaX: x + w / 2, arriba: true, camino, color: '#9aa3b5' });
      }
      x += w;
    }
  });

  // El piso de abajo, bajo el último pasillo.
  const yBajo = filas.length * PISO;
  const H = yBajo + BAJO;
  const caminoBajo = pasillos[pasillos.length - 1].camino;
  const wCocina = Math.round(W * (angosto ? 0.3 : 0.27));
  const wComedor = Math.round(W * (angosto ? 0.3 : 0.33));
  salas.push({ id: 'cocina', nombre: tr('cocina'), tipo: 'cocina', x: 0, y: yBajo, w: wCocina, h: BAJO, mesas: [], puertaX: wCocina - 60, arriba: false, camino: caminoBajo, color: '#4fd18b' });
  salas.push({ id: 'comedor', nombre: tr('comedor'), tipo: 'comedor', x: wCocina, y: yBajo, w: wComedor, h: BAJO, mesas: [], puertaX: wCocina + wComedor / 2, arriba: false, camino: caminoBajo, color: '#f2c14e' });
  salas.push({ id: 'sala', nombre: tr('salaEstar'), tipo: 'sala', x: wCocina + wComedor, y: yBajo, w: W - wCocina - wComedor, h: BAJO, mesas: [], puertaX: wCocina + wComedor + 175, arriba: false, camino: caminoBajo, color: '#c78bff' });
  const pozo = angosto ? { x: W - POZO, y: pasillos[0].y, w: POZO, h: pasillos[pasillos.length - 1].y + PASILLO_H - pasillos[0].y } : undefined;
  const ascensor = { x: angosto ? W - POZO / 2 : W - 46, y: caminoBajo };

  const lugares = new Map<string, Lugar>();
  const sobran = new Map<string, number>();
  const suma1 = (id: string) => sobran.set(id, (sobran.get(id) ?? 0) + 1);

  // En su departamento: cada uno en su escritorio (el que está sin cupo, dormido en la suya).
  for (const s of salas) {
    if (s.tipo !== 'depto') continue;
    const ags = ordenar(foto.agentes.filter((a) => idDepto.get(a.id) === s.id && a.estado !== 'termino'));
    const ocupada = new Set<number>();
    const indice = new Map<string, number>();
    for (const a of ags) {
      const k = mem.mesa.get(a.id);
      if (k !== undefined && k < s.mesas.length && !ocupada.has(k)) (indice.set(a.id, k), ocupada.add(k));
    }
    for (const a of ags) {
      if (indice.has(a.id)) continue;
      const libre = s.mesas.findIndex((_, k) => !ocupada.has(k));
      if (libre < 0) {
        suma1(s.id);
        continue;
      }
      indice.set(a.id, libre);
      ocupada.add(libre);
    }
    for (const [id, k] of indice) {
      mem.mesa.set(id, k);
      const m = s.mesas[k];
      lugares.set(id, { ...enMesa(m), mesa: m, sala: s.id, pose: 'mesa' });
    }
  }

  // El descanso, para los que terminaron: los dos más recientes juegan ping-pong; después, el comedor; después, el sofá.
  const sala = salas.find((s) => s.id === 'sala')!;
  const comedor = salas.find((s) => s.id === 'comedor')!;
  const cocina = salas.find((s) => s.id === 'cocina')!;
  const pingpong: Rect = { x: sala.x + 150, y: sala.y + 140, w: 150, h: 56 };
  const sofa: Rect = { x: sala.x + 40, y: sala.y + 300, w: Math.min(340, sala.w - 110), h: 40 };
  const mesasComedor: Rect[] = [0, 1].map((k) => ({ x: comedor.x + 60, y: comedor.y + 160 + k * 120, w: comedor.w - 120, h: 40 }));
  const asientos: Punto[] = mesasComedor.flatMap((t) => Array.from({ length: Math.max(1, Math.floor((t.w - 20) / 62)) }, (_, i) => ({ x: t.x + 12 + i * 62, y: t.y - 36 })));
  const enSofa = Math.max(1, Math.floor((sofa.w - 20) / 56));
  const enElSofa = (k: number): Punto => ({ x: sofa.x + 12 + k * 56, y: sofa.y - 34 });

  // Cada uno conserva su lugar de descanso. El ping-pong necesita a dos: si se queda uno solo, se va al sofá;
  // si la mesa está libre y hay dos que descansan, los dos más recientes se van a jugar.
  const slot = (k: string): Lugar | undefined => {
    const n = Number(k.slice(k.startsWith('pp') ? 2 : 1));
    if (k === 'pp0' || k === 'pp1') return { x: n === 0 ? pingpong.x - 52 : pingpong.x + pingpong.w + 4, y: pingpong.y - 6, sala: 'sala', pose: 'pingpong', lado: n as 0 | 1 };
    if (k[0] === 'c' && n < asientos.length) return { ...asientos[n], sala: 'comedor', pose: 'comer' };
    if (k[0] === 's' && n < enSofa) return { ...enElSofa(n), sala: 'sala', pose: n % 2 ? 'sofa' : 'celular' };
  };
  const descanso = foto.agentes.filter((a) => a.estado === 'termino').sort((x, y) => y.ultimaActividad.localeCompare(x.ultimaActividad));
  const asignado = new Map<string, string>();
  for (const a of descanso) {
    const k = mem.descanso.get(a.id);
    if (k && slot(k) && ![...asignado.values()].includes(k)) asignado.set(a.id, k);
  }
  const jugando = descanso.filter((a) => asignado.get(a.id)?.startsWith('pp'));
  if (jugando.length === 1) asignado.delete(jugando[0].id);
  if (jugando.length !== 2 && descanso.length >= 2) {
    const pareja = [...descanso.filter((a) => !asignado.has(a.id)), ...descanso.filter((a) => asignado.has(a.id))].slice(0, 2);
    pareja.forEach((a, i) => asignado.set(a.id, `pp${i}`));
  }
  const libres = [...asientos.map((_, i) => `c${i}`), ...Array.from({ length: enSofa }, (_, i) => `s${i}`)];
  for (const a of descanso) {
    if (asignado.has(a.id)) continue;
    const usados = new Set(asignado.values());
    const k = descanso.length === 1 && !usados.has('s0') ? 's0' : libres.find((x) => !usados.has(x));
    if (k) asignado.set(a.id, k);
    else suma1('sala');
  }
  mem.descanso = asignado;
  for (const [id, k] of asignado) lugares.set(id, slot(k)!);
  for (const id of [...mem.mesa.keys()]) if (!lugares.get(id)?.mesa) mem.mesa.delete(id);

  const cafetera: Lugar = { ...sprite({ x: cocina.x + 175, y: cocina.y + 126 }), sala: 'cocina', pose: 'parado' };
  // en la máquina y en el agua se hace fila (tres lugares en cada una), así nadie se encima
  const parado = (x: number, y: number): Lugar => ({ ...sprite({ x, y }), sala: 'cocina', pose: 'parado' });
  const maquinas = [0, 1, 2].map((k) => parado(cocina.x + 84 + k * 52, cocina.y + 256));
  const aguas = [0, 1, 2].map((k) => parado(cocina.x + cocina.w - 34, cocina.y + 140 + k * 52));
  const [maquina, agua] = [maquinas[0], aguas[0]];
  const ceoSala = salas.find((s) => s.id === 'ceo')!;
  const ceo: Lugar = { ...enMesa(ceoSala.mesas[0]), mesa: ceoSala.mesas[0], sala: 'ceo', pose: 'mesa' };
  return { W, H, salas, pasillos, pozo, ascensor, lugares, sobran, cafetera, maquina, agua, maquinas, aguas, ceo, pingpong, comedor: mesasComedor, sofa };
}

/**
 * Cuando el plano cambia (un departamento crece o pasa a otro piso), quien está dentro de una sala se mueve con ella:
 * así no camina desde donde estaba la sala antes, cruzando paredes ajenas. Fuera de las salas, no se mueve.
 */
export function trasladar(viejo: Plano, nuevo: Plano, p: Punto): Punto {
  const id = salaDe(viejo, p);
  const a = viejo.salas.find((s) => s.id === id);
  const b = nuevo.salas.find((s) => s.id === id);
  return a && b ? { x: p.x + b.x - a.x, y: p.y + b.y - a.y } : p;
}

/** En qué sala está un sprite (según dónde pisa), o undefined si está en un pasillo o en la escalera. */
export function salaDe(pl: Plano, p: Punto): string | undefined {
  const q = pies(p);
  return pl.salas.find((s) => q.x >= s.x && q.x < s.x + s.w && q.y >= s.y && q.y < s.y + s.h)?.id;
}

const dentro = (r: Rect | undefined, q: Punto) => !!r && q.x >= r.x && q.x <= r.x + r.w && q.y >= r.y && q.y <= r.y + r.h;

/** El camino de un sprite hasta su lugar, siempre por las puertas, los pasillos y la escalera (en coordenadas de sprite). */
export function camino(pl: Plano, desde: Punto, hasta: Lugar): Punto[] {
  const salaDesde = salaDe(pl, desde);
  if (salaDesde === hasta.sala) return [{ x: hasta.x, y: hasta.y }];
  const pts: Punto[] = [];
  const umbral = (s: Sala) => (s.arriba ? s.y + s.h - 22 : s.y + 70);
  const a = pl.salas.find((s) => s.id === salaDesde);
  const b = pl.salas.find((s) => s.id === hasta.sala);
  let pie = pies(desde);
  if (a) {
    // sale hacia la puerta: primero hasta la altura del umbral, después de lado, y cruza
    pts.push(sprite({ x: pie.x, y: umbral(a) }), sprite({ x: a.puertaX, y: umbral(a) }), sprite({ x: a.puertaX, y: a.camino }));
    pie = { x: a.puertaX, y: a.camino };
  }
  // ¿hay que cambiar de piso? por la escalera de la derecha
  const destinoY = b ? b.camino : pl.pasillos[pl.pasillos.length - 1].camino;
  const pasilloAhora = pl.pasillos.find((p) => dentro(p, pie));
  if (pl.pozo && (dentro(pl.pozo, pie) ? Math.abs(pie.y - destinoY) > 1 : pasilloAhora?.camino !== destinoY)) {
    const xp = pl.pozo.x + pl.pozo.w / 2;
    if (!dentro(pl.pozo, pie)) pts.push(sprite({ x: xp, y: pasilloAhora ? pasilloAhora.camino : pie.y }));
    pts.push(sprite({ x: xp, y: destinoY }));
  }
  if (b) {
    const pb = pies(hasta);
    pts.push(sprite({ x: b.puertaX, y: b.camino }), sprite({ x: b.puertaX, y: umbral(b) }), sprite({ x: pb.x, y: umbral(b) }));
  }
  pts.push({ x: hasta.x, y: hasta.y });
  return pts;
}

/** La marca de cada cuenta: el primer Claude lleva audífonos de gerente; los otros, lentes; Codex, lentes de sol; Gemini, un destello. */
export function rolDe(c: Pick<CuentaVista, 'id' | 'tipo'>, cuentas: CuentaVista[]): string {
  if (c.tipo !== 'claude') return c.tipo;
  return cuentas.find((x) => x.tipo === 'claude')?.id === c.id ? 'gerente' : 'jefe';
}

/**
 * Qué mascota, marca y accesorios lleva cada agente (los accesorios los elige la persona en la página).
 * v5: la marca es un accesorio más; si la persona no eligió nada para esa cuenta, lleva la de siempre.
 */
export function aspecto(a: Agente, cuentas: CuentaVista[], indiceAyudante: number) {
  const c = cuentas.find((x) => x.id === a.cuentaId);
  const rol = rolDe({ id: a.cuentaId, tipo: a.tipo }, cuentas);
  return { animal: c?.mascota ?? 'gato', tono: a.padre ? 1 + (indiceAyudante % 3) : 0, rol, accesorios: c?.accesorios ?? [...marcasDe(rol)] };
}
