// Los muebles en pixel art de la maqueta 5 (arte propio de Pets Office).
// Cada mueble es una matriz de píxeles de arte; el contorno oscuro se agrega solo (todo píxel vacío que toca uno
// pintado). Se pinta una sola vez en un canvas a escala ×S y después solo se copia (drawImage): es barato.

/** Píxeles de pantalla por píxel de arte (las mascotas son de 16 px de arte = 48 px). */
export const S = 3;
/** El color del contorno. */
export const K = '#1b1726';

export type Grid = string[][];

/** Una matriz de w×h celdas vacías (''). */
export const vacia = (w: number, h: number): Grid => Array.from({ length: h }, () => new Array<string>(w).fill(''));

/** Agrega el contorno: cada celda vacía con una vecina pintada (arriba, abajo, izquierda o derecha) pasa a `k`. */
export function contorno(g: Grid, k = K): Grid {
  const h = g.length;
  const w = h ? g[0].length : 0;
  const lleno = (i: number, j: number) => j >= 0 && j < h && i >= 0 && i < w && g[j][i] !== '';
  return g.map((fila, j) => fila.map((c, i) => (c !== '' ? c : lleno(i - 1, j) || lleno(i + 1, j) || lleno(i, j - 1) || lleno(i, j + 1) ? k : '')));
}

/** Para armar un mueble: r() pinta un rectángulo, p() un píxel. Las celdas del borde quedan para el contorno. */
export class Dibujo {
  readonly g: Grid;
  readonly w: number;
  readonly h: number;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.g = vacia(w, h);
  }
  r(x: number, y: number, a: number, b: number, c: string): this {
    for (let j = y; j < y + b; j++) for (let i = x; i < x + a; i++) if (j >= 0 && j < this.h && i >= 0 && i < this.w) this.g[j][i] = c;
    return this;
  }
  p(x: number, y: number, c: string): this {
    return this.r(x, y, 1, 1, c);
  }
}

/** Un mueble listo para copiar: su canvas (ya a escala) y su tamaño en píxeles de pantalla. */
export interface Mueble {
  cv: HTMLCanvasElement;
  w: number;
  h: number;
}

function pintar(d: Dibujo, conContorno = true): Mueble {
  const g = conContorno ? contorno(d.g) : d.g;
  const cv = document.createElement('canvas');
  cv.width = d.w * S;
  cv.height = d.h * S;
  const ctx = cv.getContext('2d')!;
  for (let j = 0; j < d.h; j++)
    for (let i = 0; i < d.w; i++) {
      if (!g[j][i]) continue;
      ctx.fillStyle = g[j][i];
      ctx.fillRect(i * S, j * S, S, S);
    }
  return { cv, w: d.w * S, h: d.h * S };
}

const mk = (w: number, h: number) => new Dibujo(w, h);

// --- los muebles -------------------------------------------------------------------------------------

/** Escritorio de 30×18: cubierta, frente con cajonera y patas. Madera o gris. */
function escritorio(T: string, Tl: string, F: string, F2: string, Fd: string, D: string) {
  return mk(30, 18)
    .r(1, 1, 28, 6, T)
    .r(1, 1, 28, 1, Tl)
    .r(1, 7, 28, 7, F)
    .r(1, 7, 28, 1, Fd)
    .r(1, 13, 28, 1, Fd)
    .r(19, 8, 8, 2, F2)
    .r(19, 11, 8, 2, F2)
    .r(19, 10, 8, 1, Fd)
    .r(22, 9, 2, 1, '#e6e9f2')
    .r(22, 12, 2, 1, '#e6e9f2')
    .r(2, 14, 3, 3, D)
    .r(25, 14, 3, 3, D);
}

function estante() {
  const bk = mk(22, 28).r(1, 1, 20, 26, '#6e4426').r(1, 1, 20, 2, '#a06a41').r(1, 25, 20, 2, '#4e2e18');
  const libros = ['#d64545', '#4f7cff', '#f2c14e', '#7ee0a1', '#e8707f', '#7fd1ff', '#c9cde6', '#d97757'];
  [4, 12, 20].forEach((y, k) => {
    bk.r(3, y, 16, 6, '#3a2418');
    let x = 3;
    let i = k * 3;
    while (x < 18) {
      const hh = 3 + ((i * 5) % 3);
      bk.r(x, y + 6 - hh, 2, hh, libros[i % 8]);
      x += 2 + (i % 4 === 3 ? 1 : 0);
      i++;
    }
  });
  return bk;
}

function planta() {
  return mk(14, 20)
    .r(3, 12, 8, 7, '#b0643a')
    .r(2, 11, 10, 2, '#cf8656')
    .r(3, 17, 8, 2, '#83452a')
    .r(5, 3, 4, 9, '#4f9a5a')
    .r(2, 6, 4, 5, '#4f9a5a')
    .r(8, 5, 4, 6, '#4f9a5a')
    .r(6, 1, 2, 3, '#5aa860')
    .p(1, 7, '#4f9a5a')
    .p(12, 6, '#4f9a5a')
    .p(6, 4, '#86cf6f')
    .p(3, 7, '#86cf6f')
    .p(9, 6, '#86cf6f')
    .p(7, 2, '#86cf6f')
    .p(10, 7, '#86cf6f')
    .r(5, 9, 4, 2, '#3a7a45')
    .p(3, 10, '#3a7a45')
    .p(10, 10, '#3a7a45');
}

function maquina() {
  const vd = mk(18, 30).r(1, 1, 16, 28, '#8a2a3e').r(1, 1, 16, 2, '#b0475e').r(14, 3, 3, 26, '#6a2033').r(3, 4, 10, 17, '#202a44').r(3, 4, 1, 17, '#2e3a5a');
  const snacks = ['#f2c14e', '#e8707f', '#7ee0a1', '#7fd1ff', '#d97757'];
  [6, 10, 14, 18].forEach((y, f) => {
    for (let c = 0; c < 3; c++) vd.r(5 + c * 3, y - 1, 2, 2, snacks[(f + c) % 5]);
    vd.r(4, y + 1, 8, 1, '#3a4668');
  });
  return vd.r(14, 6, 2, 7, '#3a3f52').p(14, 8, '#7ee0a1').p(15, 8, '#7ee0a1').r(14, 11, 2, 1, '#c9cde6').r(3, 23, 10, 3, '#141826').r(4, 24, 8, 1, '#2c3040').r(1, 28, 16, 1, '#4a1220');
}

function barra() {
  return mk(32, 24)
    .r(1, 9, 30, 4, '#c08a58')
    .r(1, 9, 30, 1, '#dba878')
    .r(1, 13, 30, 10, '#8e5c37')
    .r(1, 13, 30, 1, '#6e4426')
    .r(15, 14, 1, 8, '#6e4426')
    .r(12, 17, 2, 1, '#e6e9f2')
    .r(17, 17, 2, 1, '#e6e9f2')
    .r(1, 22, 30, 1, '#4e2e18')
    .r(3, 1, 10, 9, '#2c3040')
    .r(3, 1, 10, 1, '#555c75')
    .r(4, 3, 8, 2, '#3a3f52')
    .p(11, 3, '#ff5d5d')
    .r(5, 6, 6, 3, '#141826')
    .r(6, 7, 4, 2, '#7a4a26')
    .p(6, 7, '#a86a3a')
    .r(15, 6, 3, 3, '#f7f5ef')
    .r(15, 4, 3, 2, '#e6e9f2')
    .r(21, 4, 6, 5, '#cfe8ff')
    .r(21, 4, 6, 1, '#e9f4ff')
    .r(22, 6, 2, 2, '#c48a5a')
    .p(25, 7, '#c48a5a')
    .r(22, 3, 4, 1, '#d97757');
}

function agua() {
  return mk(12, 26)
    .r(3, 1, 6, 8, '#8fd3ff')
    .r(4, 2, 1, 6, '#d6f1ff')
    .r(3, 8, 6, 1, '#5aaee0')
    .r(2, 9, 8, 16, '#e8ecf4')
    .r(8, 9, 2, 16, '#c3cadc')
    .p(4, 12, '#ff7b7b')
    .p(6, 12, '#7fd1ff')
    .r(3, 15, 6, 1, '#9aa3bb')
    .r(2, 24, 8, 1, '#9aa3bb');
}

function refri() {
  return mk(16, 32)
    .r(1, 1, 14, 30, '#e8edf2')
    .r(1, 1, 14, 1, '#ffffff')
    .r(12, 2, 3, 29, '#c9d1da')
    .r(1, 11, 14, 1, '#9aa3b5')
    .r(10, 4, 1, 5, '#8a95a3')
    .r(10, 14, 1, 9, '#8a95a3')
    .r(1, 30, 14, 1, '#8a95a3');
}

/** La mesa de ping-pong de 50×28 (la red al medio, de arriba a abajo). */
function pingpong() {
  const pp = mk(50, 28)
    .r(1, 1, 48, 16, '#2f8a62')
    .r(1, 1, 48, 1, '#e8f4ec')
    .r(1, 16, 48, 1, '#e8f4ec')
    .r(1, 1, 1, 16, '#e8f4ec')
    .r(48, 1, 1, 16, '#e8f4ec')
    .r(2, 8, 46, 1, '#cfe8da')
    .r(24, 0, 2, 18, '#f4f1ea')
    .p(24, 0, '#3a3f52')
    .p(25, 0, '#3a3f52')
    .p(24, 17, '#3a3f52')
    .p(25, 17, '#3a3f52')
    .r(1, 17, 48, 3, '#22694a')
    .r(4, 20, 3, 7, '#3a3f52')
    .r(43, 20, 3, 7, '#3a3f52')
    .r(23, 20, 4, 6, '#3a3f52');
  for (let j = 1; j < 17; j += 2) pp.p(24, j, '#c3cadc');
  return pp;
}

/** El sofá visto de frente (el respaldo atrás, el asiento y los brazos adelante). */
function sofa(w: number) {
  const d = mk(w, 18)
    .r(1, 1, w - 2, 10, '#3e6a8a')
    .r(1, 1, w - 2, 2, '#5a8ab0')
    .r(1, 5, 5, 12, '#335c7a')
    .r(w - 6, 5, 5, 12, '#335c7a')
    .r(1, 5, 5, 1, '#4f7fa5')
    .r(w - 6, 5, 5, 1, '#4f7fa5')
    .r(1, 11, w - 2, 5, '#2e5270')
    .r(3, 16, 3, 1, '#3a2418')
    .r(w - 6, 16, 3, 1, '#3a2418');
  for (let x = 6 + Math.floor((w - 12) / 3); x < w - 7; x += Math.floor((w - 12) / 3)) d.r(x, 3, 1, 8, '#2e5270');
  return d;
}

function tele() {
  return mk(44, 28).r(1, 1, 42, 25, '#1f2233').r(1, 1, 42, 1, '#3a3f52').r(3, 3, 38, 21, '#0d101a').p(40, 24, '#ff5d5d').r(18, 26, 8, 1, '#3a3f52');
}

function rack() {
  const rk = mk(18, 32).r(1, 1, 16, 30, '#2c3040').r(1, 1, 16, 2, '#555c75').r(1, 30, 16, 1, '#1b1d2a');
  [4, 10, 16, 22].forEach((y) => rk.r(3, y, 12, 5, '#3a3f52').r(3, y, 12, 1, '#4a5068').r(4, y + 2, 6, 1, '#23263a').r(4, y + 3, 6, 1, '#23263a'));
  return rk;
}

/** La pizarra blanca (tres columnas para las notas: hecho, en curso, te espera). */
function pizarra() {
  return mk(46, 18).r(1, 1, 44, 14, '#9aa3bb').r(2, 2, 42, 12, '#f7f8fb').r(15, 3, 1, 10, '#d9deea').r(30, 3, 1, 10, '#d9deea').r(4, 15, 38, 1, '#6a7391').r(8, 14, 4, 1, '#d64545').r(14, 14, 4, 1, '#4f7cff');
}

function corcho() {
  const ck = mk(32, 18).r(1, 1, 30, 16, '#8e5c37').r(2, 2, 28, 14, '#c99a5e');
  for (let i = 0; i < 14; i++) ck.p(((i * 7) % 27) + 2, ((i * 5) % 13) + 2, '#b5844a');
  return ck
    .r(4, 4, 7, 9, '#f7f5ef')
    .r(5, 6, 5, 1, '#9aa3bb')
    .r(5, 8, 5, 1, '#9aa3bb')
    .r(5, 10, 3, 1, '#9aa3bb')
    .p(7, 4, '#d64545')
    .r(13, 3, 7, 6, '#ffd166')
    .r(14, 5, 5, 1, '#c9a040')
    .p(16, 3, '#4f7cff')
    .r(22, 5, 6, 9, '#cfe8ff')
    .r(23, 7, 4, 1, '#7fa3d0')
    .r(23, 9, 4, 1, '#7fa3d0')
    .p(25, 5, '#7ee0a1');
}

function poster() {
  return mk(16, 14).r(1, 1, 14, 12, '#f7f5ef').r(3, 8, 2, 4, '#d64545').r(6, 6, 2, 6, '#4f7cff').r(9, 3, 2, 9, '#7ee0a1').r(12, 7, 2, 5, '#f2c14e').r(2, 12, 12, 1, '#9aa3bb').r(3, 2, 6, 1, '#9aa3bb');
}

function impresora() {
  return mk(18, 14).r(4, 1, 10, 4, '#ffffff').r(5, 2, 8, 1, '#c3cadc').r(1, 4, 16, 8, '#d9deea').r(1, 4, 16, 2, '#f4f1ea').r(3, 8, 12, 1, '#9aa3bb').p(14, 6, '#7ee0a1').r(1, 11, 16, 2, '#9aa3bb');
}

function basura() {
  return mk(10, 11).r(1, 1, 8, 2, '#9aa3bb').r(2, 3, 6, 7, '#6a7391').r(3, 3, 1, 7, '#7a83a1').p(3, 0, '#f4f1ea').p(5, 0, '#f4f1ea').p(4, 0, '#e6e9f2');
}

function lampara() {
  return mk(10, 28).r(1, 1, 8, 6, '#ffe6a8').r(1, 1, 8, 1, '#fff3cf').r(1, 6, 8, 1, '#e0b86a').r(4, 7, 2, 18, '#3a3f52').r(2, 25, 6, 2, '#2c3040');
}

function puf() {
  return mk(16, 12).r(2, 1, 12, 4, '#e8916e').r(1, 2, 14, 2, '#e8916e').r(1, 4, 14, 6, '#d97757').r(2, 10, 12, 1, '#b0573b').p(7, 2, '#b0573b').p(8, 2, '#b0573b');
}

function archivo() {
  const cab = mk(14, 24).r(1, 1, 12, 3, '#a7b0c8').r(1, 1, 12, 1, '#c8cfe0').r(1, 4, 12, 19, '#6a7391').r(1, 22, 12, 1, '#3a4058');
  [5, 11, 17].forEach((y) => cab.r(2, y, 10, 5, '#7a83a1').r(2, y + 4, 10, 1, '#4f5672').r(5, y + 2, 4, 1, '#e6e9f2'));
  return cab;
}

/** Un mueble de cocina bajo (mesón) de `w` de ancho, con puertas. */
function meson(w: number) {
  const d = mk(w, 14).r(1, 1, w - 2, 3, '#a7b0c8').r(1, 1, w - 2, 1, '#c8cfe0').r(1, 4, w - 2, 9, '#6a7391').r(1, 12, w - 2, 1, '#3a4058');
  for (let x = 2; x + 7 < w - 1; x += 8) d.r(x, 5, 7, 6, '#7a83a1').r(x + 3, 7, 1, 2, '#e6e9f2');
  return d;
}

/** La mesa larga del comedor, de `w` de ancho. */
function mesaLarga(w: number) {
  return mk(w, 14)
    .r(1, 1, w - 2, 6, '#c08a58')
    .r(1, 1, w - 2, 1, '#dba878')
    .r(1, 7, w - 2, 3, '#8e5c37')
    .r(1, 7, w - 2, 1, '#6e4426')
    .r(2, 10, 3, 3, '#4e2e18')
    .r(w - 5, 10, 3, 3, '#4e2e18');
}

/** Respaldo de silla de comedor (atrás de quien se sienta). */
function sillaComedor() {
  return mk(12, 10).r(1, 1, 10, 7, '#7a4a26').r(1, 1, 10, 1, '#a06a41').r(2, 3, 8, 1, '#5e3a1e').r(2, 5, 8, 1, '#5e3a1e').r(2, 8, 2, 1, '#3a2418').r(8, 8, 2, 1, '#3a2418');
}

/** v4: el arbolito de Navidad (las bolitas que titilan se pintan encima, en cada cuadro). */
function arbol() {
  const d = mk(18, 26);
  const verde = '#2f8a4a';
  const claro = '#4fae5e';
  const sombra = '#226a38';
  // tres pisos de ramas, cada uno más ancho que el de arriba
  const pisos: [number, number][][] = [
    [[8, 2], [7, 4], [6, 6], [5, 8]],
    [[6, 6], [5, 8], [4, 10], [3, 12]],
    [[5, 8], [4, 10], [3, 12], [2, 14], [1, 16]],
  ];
  let y = 3;
  for (const piso of pisos)
    for (const [x, w] of piso) {
      d.r(x, y, w, 1, verde).p(x, y, claro).r(x + Math.ceil(w / 2), y, Math.floor(w / 2), 1, sombra);
      y++;
    }
  return d
    .r(8, 1, 2, 2, '#f2c14e') // la estrella
    .p(7, 1, '#ffe08a')
    .p(10, 2, '#ffe08a')
    .r(8, 0, 2, 1, '#ffe08a')
    .r(8, 16, 2, 4, '#6e4426') // el tronco
    .r(5, 20, 8, 5, '#c0384c') // la maceta
    .r(4, 20, 10, 1, '#d64545')
    .r(5, 24, 8, 1, '#8e2a2a');
}

let hechos: ReturnType<typeof armar> | undefined;

function armar() {
  const ceoDesk = mk(46, 20)
    .r(1, 1, 44, 6, '#7a3a2a')
    .r(1, 1, 44, 1, '#a0563e')
    .r(1, 7, 44, 1, '#f2c14e')
    .r(1, 8, 44, 8, '#5e2a1e')
    .r(4, 9, 11, 5, '#6e3426')
    .r(31, 9, 11, 5, '#6e3426')
    .p(9, 11, '#f2c14e')
    .p(36, 11, '#f2c14e')
    .r(1, 15, 44, 1, '#3e1c14')
    .r(2, 16, 4, 3, '#3e1c14')
    .r(40, 16, 4, 3, '#3e1c14')
    .r(18, 3, 10, 2, '#f2c14e')
    .r(19, 3, 8, 1, '#ffe08a');
  const sc = mk(22, 15).r(2, 1, 18, 12, '#4a2236').r(2, 1, 18, 1, '#f2c14e').r(3, 2, 1, 10, '#6a3450').r(2, 12, 18, 1, '#2e1422');
  [6, 11, 16].forEach((i) => sc.p(i, 5, '#2e1422').p(i, 9, '#2e1422'));
  return {
    escritorio: pintar(escritorio('#c08a58', '#dba878', '#8e5c37', '#a06a41', '#6e4426', '#4e2e18')),
    escritorioGris: pintar(escritorio('#a7b0c8', '#c8cfe0', '#6a7391', '#7a83a1', '#4f5672', '#3a4058')),
    /** El marco del monitor (la pantalla de 26×20 se pinta encima, con lo que hace el agente). */
    monitor: pintar(mk(12, 12).r(1, 1, 10, 8, '#3a3f52').r(1, 1, 10, 1, '#5a6280').r(5, 9, 2, 1, '#2a2e3e').r(3, 10, 6, 1, '#3a3f52')),
    silla: pintar(mk(18, 12).r(2, 1, 14, 8, '#8e2f45').r(2, 1, 14, 1, '#b0475e').r(3, 2, 1, 6, '#b0475e').r(2, 8, 14, 1, '#6a2033').r(8, 9, 2, 2, '#2c3040')),
    sillaCeo: pintar(sc),
    ceoDesk: pintar(ceoDesk),
    laptop: pintar(mk(12, 9).r(1, 1, 10, 6, '#c8cfe0').r(1, 1, 10, 1, '#e6e9f2').r(5, 3, 2, 1, '#ffd166').r(1, 7, 10, 1, '#8a93ab')),
    taza: pintar(mk(6, 6).r(1, 1, 3, 4, '#d64545').r(1, 1, 3, 1, '#6b4a33').r(4, 2, 1, 2, '#d64545')),
    estante: pintar(estante()),
    planta: pintar(planta()),
    archivo: pintar(archivo()),
    maquina: pintar(maquina()),
    barra: pintar(barra()),
    agua: pintar(agua()),
    refri: pintar(refri()),
    pingpong: pintar(pingpong()),
    tele: pintar(tele()),
    rack: pintar(rack()),
    pizarra: pintar(pizarra()),
    corcho: pintar(corcho()),
    poster: pintar(poster()),
    impresora: pintar(impresora()),
    basura: pintar(basura()),
    lampara: pintar(lampara()),
    puf: pintar(puf()),
    sillaComedor: pintar(sillaComedor()),
    arbol: pintar(arbol()),
    reloj: pintar(
      mk(12, 12)
        .r(3, 1, 6, 1, '#f4f1ea')
        .r(2, 2, 8, 1, '#f4f1ea')
        .r(1, 3, 10, 6, '#f4f1ea')
        .r(2, 9, 8, 1, '#f4f1ea')
        .r(3, 10, 6, 1, '#f4f1ea'),
    ),
  };
}

/** Los muebles fijos (se arman la primera vez que se piden; necesitan `document`). */
export function arte() {
  hechos ??= armar();
  return hechos;
}

const porAncho = new Map<string, Mueble>();
/** Muebles que cambian de ancho según la sala (en píxeles de arte): se recuerdan por ancho. */
export function ancho(tipo: 'sofa' | 'meson' | 'mesaLarga', w: number): Mueble {
  const k = `${tipo}|${w}`;
  let m = porAncho.get(k);
  if (!m) {
    m = pintar(tipo === 'sofa' ? sofa(w) : tipo === 'meson' ? meson(w) : mesaLarga(w));
    porAncho.set(k, m);
  }
  return m;
}
