// Mascotitas en pixel art (16×16), dibujadas a mano por Pets Office. Arte propio.
const BASE = ['................', '................', '................', '................', '....oooooooo....', '...offffffffo...', '..offffffffffo..', '..offeffffeffo..', '..offeffffeffo..', '..opffbnnbffpo..', '...offbbbbffo...', '....oooooooo....', '....offbbffo....', '...offbbbbffo...', '...offbbbbffo...', '...oooooooooo...'];
const HAMSTER = ['................', '................', '................', '...ooo....ooo...', '..oiiooooooiio..', '.offffffffffffo.', 'offffffffffffffo', 'offfeffffffefffo', 'offfeffffffefffo', 'obbbbffnnffbbbbo', 'obbpbbbbbbbbpbbo', '.obbbbbbbbbbbbo.', '.offbbbbbbbbffo.', 'offpbbbbbbbbpffo', '.offbbbbbbbbffo.', '..oppoooooooppo.'];
const PINGUINO = ['................', '................', '................', '.....oooooo.....', '....offffffo....', '...offffffffo...', '..offbbffbbffo..', '..ofbbebbebbfo..', '..ofbbbnnbbbfo..', '..ofpbbbbbbpfo..', '.offfbbbbbbfffo.', 'offffbbbbbbffffo', 'offfbbbbbbbbfffo', '.offbbbbbbbbffo.', '..ofbbbbbbbbfo..', '...nnn....nnn...'];
type Capa = Record<number, string>;
const OREJAS: Record<string, Capa> = {
  gato: { 1: '...o........o...', 2: '...oo......oo...', 3: '...oio....oio...', 4: '...ofoooooofo...' },
  perro: { 4: '..ddoooooooodd..', 5: '.ddd........ddd.', 6: '.dd..........dd.', 7: '.dd..........dd.', 8: '..d..........d..' },
  conejo: { 0: '...ooo....ooo...', 1: '...oio....oio...', 2: '...oio....oio...', 3: '...oio....oio...' },
  zorro: { 1: '..o..........o..', 2: '..oo........oo..', 3: '..obo......obo..', 4: '..offooooooffo..' },
  // v4: las que se pueden elegir para Codex y Gemini (mismo cuerpo, otras orejas, caras y colores)
  oso: { 2: '...ooo....ooo...', 3: '..odfo....ofdo..', 4: '..oo........oo..' },
  panda: { 2: '...ooo....ooo...', 3: '..ommo....ommo..', 4: '..oo........oo..', 6: '....mm....mm....', 7: '....m......m....', 8: '....m......m....' },
  mapache: { 1: '...o........o...', 2: '...oo......oo...', 3: '...oio....oio...', 4: '...ofoooooofo...', 6: '....ww....ww....', 7: '...mm.m..m.mm...', 8: '...mm.m..m.mm...' },
  buho: { 2: '..o..........o..', 3: '..oo........oo..', 4: '..ofoooooooofo..', 6: '....www..www....', 7: '....w.w..w.w....', 8: '....w.w..w.w....', 9: '..opwwwnnwwwpo..', 13: '.....v....v.....' },
  pollito: { 2: '.......o........', 3: '......ofo.......' },
  rana: { 3: '...ooo....ooo...', 4: '..owffo..offwo..', 9: '..opfmmmmmmfpo..' },
};
const SOL: Capa = { 7: '..kkkkkkkkkkkk..', 8: '..kskk....kskk..' };
const CORONA: Capa = { 1: '......g..g......', 2: '......gggg......', 3: '......gggg......' };
// v5 (puesto): la tiara, del CEO como la corona: una banda fina de plata, dos puntas y una piedrita rosa con su brillo.
// En el pingüino va una fila más arriba: así no le tapa el borde de la cabeza.
const TIARA: Capa = { 2: '.....V.XP.V.....', 3: '.....VVPPVV.....' };
const TIARA_PINGUINO: Capa = { 1: '.....V.XP.V.....', 2: '.....VVPPVV.....' };
// v5: la corbata nueva: el cuello de la camisa, el nudo, la hoja con su brillo, el pisacorbatas dorado y la punta, que
// cuelga entre los pies (por eso los pies se dibujan antes que los accesorios). El pingüino no tiene cuello: va una fila
// más arriba y sin cuello blanco (no se vería sobre su pecho).
const CORBATA: Capa = { 11: '......QTTQ......', 12: '.......ZC.......', 13: '.......YY.......', 14: '.......CC.......', 15: '.......TT.......' };
const CORBATA_PINGUINO: Capa = { 10: '.......TT.......', 11: '.......ZC.......', 12: '.......YY.......', 13: '.......CC.......', 14: '.......TT.......' };
const DESTELLO_ARRIBA: Capa = { 1: '.............D..', 2: '............DDD.', 3: '.............D..' };

// v4: los accesorios que elige la persona. Uno por lugar: la cabeza, el cuello y el cuerpo.
// Cada uno tiene su dibujo para el cuerpo de siempre y para el del hámster (la cabeza es más ancha),
// y si hace falta, para el pingüino del CEO (la cabeza más arriba y los ojos más juntos).
// Los gorros tapan las orejas: lo que hay arriba de la cabeza se borra antes de ponerlos.
// v5: las marcas de siempre (los audífonos del gerente, los lentes, los lentes de sol, el destello, y la corona y la
// corbata del CEO) también son accesorios. Las de las mascotas van en lugares propios (orejas, cara, brillo): así se
// combinan con los de la v4 como antes y lo guardado en la v4 se ve igual. Se dibujan primero, como antes.
interface Accesorio {
  lugar: 'cabeza' | 'cuello' | 'cuerpo' | 'orejas' | 'cara' | 'brillo';
  base: Capa;
  hamster: Capa;
  pinguino?: Capa;
  tapa?: boolean;
}
export const ACCESORIOS: Record<string, Accesorio> = {
  audifonosGerente: {
    lugar: 'orejas',
    base: { 3: '.....kkkkkk.....', 4: '...k........k...', 5: '..k..........k..', 6: '.kk..........kk.', 7: '.kk..........kk.', 8: '.k..............', 9: '.k..............', 10: '..MM............' },
    hamster: { 2: '.....kkkkkk.....', 3: '...k........k...', 4: '..k..........k..', 5: '.k............k.', 6: 'kk............kk', 7: 'kk............kk', 8: 'k...............', 9: 'k...............', 10: '.MM.............' },
    pinguino: { 2: '.....kkkkkk.....', 3: '...k........k...', 4: '..k..........k..', 5: '.kk..........kk.', 6: '.kk..........kk.', 7: '.k..............', 8: '.k..............', 9: '..MM............' },
  },
  lentes: {
    lugar: 'cara',
    base: { 6: '....kkk..kkk....', 7: '....k.kkkk.k....', 8: '....k.k..k.k....', 9: '....kkk..kkk....', 13: '.....J..........' },
    hamster: { 6: '...kkk....kkk...', 7: '...k.kkkkkk.k...', 8: '...k.k....k.k...', 9: '...kkk....kkk...', 13: '....J...........' },
    pinguino: { 6: '.....kkkkkk.....', 7: '.....k.kk.k.....', 8: '.....kkkkkk.....', 13: '.....J..........' },
  },
  lentesSol: {
    lugar: 'cara',
    base: SOL,
    hamster: SOL,
    pinguino: { 7: '....kkkkkkkk....', 8: '....ksk..ksk....' },
  },
  destello: {
    lugar: 'brillo',
    base: { 11: '.............D..', 12: '............DDD.', 13: '.............D..' },
    // el hámster y el pingüino son anchos abajo: el destello va arriba, al lado de la cabeza
    hamster: DESTELLO_ARRIBA,
    pinguino: DESTELLO_ARRIBA,
  },
  corona: { lugar: 'cabeza', base: CORONA, hamster: CORONA },
  tiara: { lugar: 'cabeza', base: TIARA, hamster: TIARA, pinguino: TIARA_PINGUINO },
  corbata: { lugar: 'cuello', base: CORBATA, hamster: CORBATA, pinguino: CORBATA_PINGUINO },
  audifonos: {
    lugar: 'cabeza',
    base: { 2: '.....kkkkkk.....', 3: '....k......k....', 4: '...k........k...', 5: '..k..........k..', 6: '.HH..........HH.', 7: '.HH..........HH.', 8: '.HH..........HH.' },
    hamster: { 1: '.....kkkkkk.....', 2: '....k......k....', 3: '...k........k...', 4: '..k..........k..', 5: '.k............k.', 6: 'HH............HH', 7: 'HH............HH', 8: 'HH............HH' },
  },
  gorro: {
    lugar: 'cabeza',
    tapa: true,
    base: { 1: '.......WW.......', 2: '......LLLL......', 3: '.....LLLLLL.....', 4: '....LLLLLLLL....', 5: '...llllllllll...' },
    hamster: { 1: '.......WW.......', 2: '.....LLLLLL.....', 3: '....LLLLLLLL....', 4: '...LLLLLLLLLL...', 5: '..llllllllllll..' },
  },
  gorroNavidad: {
    lugar: 'cabeza',
    tapa: true,
    base: { 0: '............WW..', 1: '..........rRWW..', 2: '........rRRr....', 3: '.....rRRRRRr....', 4: '....rRRRRRRRr...', 5: '...WWWWWWWWWW...' },
    hamster: { 0: '............WW..', 1: '..........rRWW..', 2: '.......rRRRr....', 3: '....rRRRRRRRr...', 4: '...rRRRRRRRRRr..', 5: '..WWWWWWWWWWWW..' },
  },
  bufanda: {
    lugar: 'cuello',
    base: { 11: '...GGRRGGRRGG...', 12: '...GGRRGGRRGG...', 13: '.........RG.....', 14: '.........GR.....' },
    hamster: { 11: '.GGRRGGRRGGRRGG.', 12: '..GGRRGGRRGGRG..', 13: '..........RG....', 14: '..........GR....' },
  },
  corbatin: {
    lugar: 'cuello',
    base: { 12: '.....BB..BB.....', 13: '.....BBNNBB.....', 14: '.....BB..BB.....' },
    hamster: { 12: '.....BB..BB.....', 13: '.....BBNNBB.....', 14: '.....BB..BB.....' },
  },
  sueter: {
    lugar: 'cuerpo',
    base: { 12: '.....SSSSSS.....', 13: '....SSWSSWSS....', 14: '....GGGGGGGG....' },
    hamster: { 12: '..SSSSSSSSSSSS..', 13: '..SSWSSWSSWSSS..', 14: '..GGGGGGGGGGGG..' },
  },
};
/** Los colores de los accesorios (en mayúsculas: no chocan con los de las mascotas). */
const PAL_ACC: Record<string, string> = {
  H: '#ff7eb6', // las orejeras de los audífonos
  L: '#4f7cff', // la lana del gorro
  l: '#3a5ccc', // su borde
  W: '#f7f5ef', // el pompón y la piel blanca
  R: '#d63a3a', // rojo navidad
  r: '#a82828',
  G: '#2f8a4a', // verde navidad
  B: '#d64545', // el corbatín
  N: '#8e2a2a',
  S: '#c0384c', // el suéter
  // v5: las marcas, con el color que tenían en la v4
  M: '#d97757', // el micrófono de los audífonos de gerente
  J: '#e0a33a', // la insignia de los lentes
  D: '#8fa8ff', // el destello
  C: '#d64545', // la corbata del CEO
  T: '#962c3a', // su nudo y su sombra
  Z: '#ff9a8a', // su brillo
  Q: '#ffffff', // el cuello de la camisa
  Y: '#f2c14e', // el pisacorbatas
  // v5 (puesto): la tiara
  V: '#c3cde4', // la plata
  P: '#e2559b', // la piedrita
  X: '#ffffff', // su brillo
};

/** v5: la marca de siempre de cada rol (sin elegir nada, cada mascota y el CEO la llevan puesta). */
export const MARCAS: Record<string, readonly string[]> = {
  ninguno: [],
  ceo: ['corona', 'corbata'],
  gerente: ['audifonosGerente'],
  jefe: ['lentes'],
  codex: ['lentesSol'],
  gemini: ['destello'],
};
/** v5 (puesto): lo que solo lleva el CEO. Las cuentas no lo ven en la lista y, si lo tenían guardado, no lo llevan. */
export const SOLO_CEO: readonly string[] = ['corona', 'tiara'];
export const marcasDe = (rol: string): readonly string[] => (Object.hasOwn(MARCAS, rol) ? MARCAS[rol] : []);
type Pal = Record<string, string>;
const PAL: Record<string, Pal> = {
  gato: { o: '#3a2a22', f: '#f29c4b', b: '#ffe6c7', e: '#2a1a12', n: '#e8707f', p: '#f6a7ae', i: '#f6a7ae' },
  perro: { o: '#3a2a22', f: '#e0b07a', d: '#7a4a26', b: '#fff4e0', e: '#2a1a12', n: '#3a2a22', p: '#f6a7ae' },
  conejo: { o: '#5b4a5e', f: '#f3eee8', b: '#ffffff', e: '#2a1a2a', n: '#e8707f', p: '#f6a7ae', i: '#f6a7ae' },
  zorro: { o: '#3a2218', f: '#e8743b', b: '#fff6ec', e: '#2a1a12', n: '#2a1a12', p: '#f6a7ae' },
  hamster: { o: '#4a3420', f: '#e9b36b', b: '#fff3dc', e: '#2a1a12', n: '#e8707f', p: '#f6a7ae', i: '#f6a7ae' },
  pinguino: { o: '#0e1220', f: '#2f3d62', b: '#f7f7f7', e: '#141a2b', n: '#f2a33a', p: '#f6a7ae' },
  oso: { o: '#3a2418', f: '#a0683c', b: '#ecd0a8', e: '#1a1010', n: '#2a1a12', p: '#e0907e', d: '#6e4426' },
  panda: { o: '#1b1b24', f: '#f4f4f0', b: '#ffffff', e: '#101016', n: '#2a2a34', p: '#f6a7ae', m: '#2a2a34' },
  mapache: { o: '#2c2c34', f: '#9a9aa8', b: '#e6e6ee', e: '#101016', n: '#1b1b24', p: '#d0a8b0', i: '#5a5a68', m: '#3a3a46', w: '#f4f4f8' },
  buho: { o: '#3a2a1e', f: '#8a6a4a', b: '#ecd8b4', e: '#1a1208', n: '#f2a33a', p: '#e0907e', w: '#f6eedc', v: '#b08a5a' },
  pollito: { o: '#8a5a10', f: '#ffd84a', b: '#fff2a8', e: '#2a1a08', n: '#f28a2a', p: '#ffa0a0' },
  rana: { o: '#1e4a22', f: '#6cc05a', b: '#d8f0a8', e: '#101010', n: '#2a6a2e', p: '#f6a7ae', w: '#ffffff', m: '#2a6a2e' },
};
const TONOS: Record<string, Pal[]> = {
  gato: [{}, { o: '#2c3242', f: '#8e9ab3', b: '#dde2ee' }, { o: '#101016', f: '#3a3a50', b: '#5e5e7a', e: '#f2d14e' }, { f: '#f3e3c8', b: '#fff8ec', i: '#5a4030', o: '#4a3828' }],
  perro: [{}, { f: '#8a5a3a', d: '#4a2a16', b: '#e6c8a2' }, { o: '#111116', f: '#4c4c5c', d: '#24242e', b: '#7a7a8c' }, { o: '#5a4a48', f: '#f4f0e8', d: '#d8c4a8', b: '#ffffff' }],
  hamster: [{}, { o: '#6a5a5a', f: '#f2f2f2', b: '#ffffff' }, { o: '#33333f', f: '#a3a3b0', b: '#e6e6ee' }, { o: '#4a2a18', f: '#c9834a', b: '#f6dcc0' }],
  oso: [{}, { o: '#2a1810', f: '#6e4426', d: '#4e2e18' }, { o: '#5a4a48', f: '#f4f0e8', b: '#ffffff', d: '#d8c4a8' }, { f: '#c08a58', d: '#8e5c37' }],
  panda: [{}, { f: '#f0e2cc' }, { m: '#4a4a60', o: '#2a2a3a' }, { f: '#fff4e0', b: '#fffaf0' }],
  mapache: [{}, { f: '#7a6a5a', b: '#d8cbb8' }, { f: '#b8b8c4' }, { f: '#6a6a78', m: '#22222a' }],
  buho: [{}, { o: '#3a3a46', f: '#c8c8d0', b: '#f4f4f8', v: '#9a9aa8' }, { f: '#6a4a30', v: '#8a6a4a' }, { f: '#a8783a', b: '#f0d8a8' }],
  pollito: [{}, { o: '#7a6a4a', f: '#f4f0e8', b: '#ffffff' }, { f: '#ffb84a', b: '#ffe0a0' }, { f: '#f2e08a' }],
  rana: [{}, { o: '#1e3a5a', f: '#4fa8d8', b: '#c8e8f8', m: '#2a5a8a', n: '#2a5a8a' }, { o: '#5a3a10', f: '#e8a83a', b: '#f8e0a8', m: '#a86a1a', n: '#a86a1a' }, { f: '#8ad06a' }],
};
export const ANIMALES = ['gato', 'perro', 'pinguino', 'hamster', 'conejo', 'zorro', 'oso', 'panda', 'mapache', 'buho', 'pollito', 'rana'];

/**
 * Las mascotas que se pueden elegir. v4: 4 por programa. v5: todas para todos (cada cuenta y el CEO), en el orden de
 * `ANIMALES`; la de siempre de cada uno no cambia (la pone el servidor, y el CEO es el pingüino).
 */
export const MASCOTAS: readonly string[] = ANIMALES;

/**
 * Los colores de la mascota, píxel por píxel (16×16; '' = vacío), sin pintar: así se prueba sin navegador.
 * v5: la marca de siempre ya no sale del rol: es un accesorio más de la lista (ver `MARCAS`), y se dibujan en orden.
 */
export function pixeles(especie: string, tono: number, paso = 0, accesorios: readonly string[] = []): string[][] {
  // v5 especies: una mascota que no existe (escrita a mano en la configuración, o "constructor") se dibuja como gatito
  const animal = ANIMALES.includes(especie) ? especie : 'gato';
  const src = animal === 'hamster' ? HAMSTER : animal === 'pinguino' ? PINGUINO : BASE;
  const g = src.map((r) => r.split(''));
  const capa = (o: Capa) => {
    for (const k in o) for (let c = 0; c < 16; c++) if (o[k][c] !== '.') g[+k][c] = o[k][c];
  };
  capa(OREJAS[animal] ?? {});
  if (paso) g[15] = (paso === 1 ? '...ooo.....ooo..' : '..ooo.....ooo...').split('');
  // v5 especies: la corbata va encima de todo (con el suéter, queda como un chaleco y no se parte en dos)
  const lista = accesorios.filter((a) => Object.hasOwn(ACCESORIOS, a));
  const puestos = [...lista.filter((a) => a !== 'corbata'), ...lista.filter((a) => a === 'corbata')].map((a) => ACCESORIOS[a]);
  if (puestos.some((a) => a.tapa)) for (let y = 0; y < 4; y++) g[y].fill('.');
  for (const a of puestos) capa(animal === 'hamster' ? a.hamster : animal === 'pinguino' ? (a.pinguino ?? a.base) : a.base);
  const t = (TONOS[animal] ?? [])[tono % 4] ?? {};
  const pal: Pal = { k: '#1d1d26', s: '#8fb3ff', g: '#f2c14e', ...PAL_ACC, ...(PAL[animal] ?? PAL.gato), ...t };
  return g.map((fila) => fila.map((ch) => (ch === '.' || !pal[ch] ? '' : pal[ch])));
}

const cache = new Map<string, HTMLCanvasElement>();

/** Devuelve un canvas de 16×16 con la mascota (se escala al dibujar). `paso` 1 o 2: los pies al caminar. */
export function sprite(animal: string, tono: number, gris = false, paso = 0, accesorios: readonly string[] = []): HTMLCanvasElement {
  const clave = `${animal}|${tono}|${gris}|${paso}|${accesorios.join(',')}`;
  const hecho = cache.get(clave);
  if (hecho) return hecho;
  const px = pixeles(animal, tono, paso, accesorios);
  const cv = document.createElement('canvas');
  cv.width = 16;
  cv.height = 16;
  const ctx = cv.getContext('2d')!;
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      let color = px[y][x];
      if (!color) continue;
      if (gris) {
        const n = parseInt(color.slice(1), 16);
        const l = Math.round(((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11);
        const v = Math.round(l * 0.7 + 60);
        color = `rgb(${v},${v},${v})`;
      }
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  cache.set(clave, cv);
  return cv;
}
