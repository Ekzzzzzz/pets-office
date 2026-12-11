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
const ACC: Record<string, Capa> = {
  ninguno: {},
  ceo: { 1: '......g..g......', 2: '......gggg......', 3: '......gggg......', 12: '.......aa.......', 13: '.......aa.......', 14: '......aaaa......' },
  gerente: { 3: '.....kkkkkk.....', 4: '...k........k...', 5: '..k..........k..', 6: '.kk..........kk.', 7: '.kk..........kk.', 8: '.k..............', 9: '.k..............', 10: '..aa............' },
  jefe: { 6: '....kkk..kkk....', 7: '....k.kkkk.k....', 8: '....k.k..k.k....', 9: '....kkk..kkk....', 13: '.....a..........' },
  codex: SOL,
  // v4: el de Gemini lleva un destello azul al lado
  gemini: { 11: '.............a..', 12: '............aaa.', 13: '.............a..' },
};

// v4: los accesorios que elige la persona. Uno por lugar: la cabeza, el cuello y el cuerpo.
// Cada uno tiene su dibujo para el cuerpo de siempre y para el del hámster (la cabeza es más ancha).
// Los gorros tapan las orejas: lo que hay arriba de la cabeza se borra antes de ponerlos.
interface Accesorio {
  lugar: 'cabeza' | 'cuello' | 'cuerpo';
  base: Capa;
  hamster: Capa;
  tapa?: boolean;
}
export const ACCESORIOS: Record<string, Accesorio> = {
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
};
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
  pinguino: [{}, { f: '#24242e', p: '#f2c14e' }, { o: '#1e2f4f', f: '#4a7fc1' }, { o: '#3e3a36', f: '#8d8a86', b: '#cfcac3', n: '#6a5a4a' }],
  hamster: [{}, { o: '#6a5a5a', f: '#f2f2f2', b: '#ffffff' }, { o: '#33333f', f: '#a3a3b0', b: '#e6e6ee' }, { o: '#4a2a18', f: '#c9834a', b: '#f6dcc0' }],
  oso: [{}, { o: '#2a1810', f: '#6e4426', d: '#4e2e18' }, { o: '#5a4a48', f: '#f4f0e8', b: '#ffffff', d: '#d8c4a8' }, { f: '#c08a58', d: '#8e5c37' }],
  panda: [{}, { f: '#f0e2cc' }, { m: '#4a4a60', o: '#2a2a3a' }, { f: '#fff4e0', b: '#fffaf0' }],
  mapache: [{}, { f: '#7a6a5a', b: '#d8cbb8' }, { f: '#b8b8c4' }, { f: '#6a6a78', m: '#22222a' }],
  buho: [{}, { o: '#3a3a46', f: '#c8c8d0', b: '#f4f4f8', v: '#9a9aa8' }, { f: '#6a4a30', v: '#8a6a4a' }, { f: '#a8783a', b: '#f0d8a8' }],
  pollito: [{}, { o: '#7a6a4a', f: '#f4f0e8', b: '#ffffff' }, { f: '#ffb84a', b: '#ffe0a0' }, { f: '#f2e08a' }],
  rana: [{}, { o: '#1e3a5a', f: '#4fa8d8', b: '#c8e8f8', m: '#2a5a8a', n: '#2a5a8a' }, { o: '#5a3a10', f: '#e8a83a', b: '#f8e0a8', m: '#a86a1a', n: '#a86a1a' }, { f: '#8ad06a' }],
};
const ROLEC: Record<string, string> = { ninguno: '#000', ceo: '#d64545', gerente: '#d97757', jefe: '#e0a33a', codex: '#7fd1ff', gemini: '#8fa8ff' };

export const ANIMALES = ['gato', 'perro', 'pinguino', 'hamster', 'conejo', 'zorro', 'oso', 'panda', 'mapache', 'buho', 'pollito', 'rana'];

/** v4: las 4 mascotas que se pueden elegir para cada programa (la primera es la de siempre). */
export const MASCOTAS: Record<string, string[]> = {
  claude: ['gato', 'perro', 'conejo', 'zorro'],
  codex: ['hamster', 'oso', 'panda', 'mapache'],
  gemini: ['buho', 'pollito', 'rana', 'panda'],
};

/** Los colores de la mascota, píxel por píxel (16×16; '' = vacío), sin pintar: así se prueba sin navegador. */
export function pixeles(animal: string, tono: number, rol: string, paso = 0, accesorios: readonly string[] = []): string[][] {
  const src = animal === 'hamster' ? HAMSTER : animal === 'pinguino' ? PINGUINO : BASE;
  const g = src.map((r) => r.split(''));
  const capa = (o: Capa) => {
    for (const k in o) for (let c = 0; c < 16; c++) if (o[k][c] !== '.') g[+k][c] = o[k][c];
  };
  capa(OREJAS[animal] ?? {});
  // el pingüino es el CEO ("Tú"): no se viste
  const puestos = animal === 'pinguino' ? [] : accesorios.filter((a) => Object.hasOwn(ACCESORIOS, a)).map((a) => ACCESORIOS[a]);
  if (puestos.some((a) => a.tapa)) for (let y = 0; y < 4; y++) g[y].fill('.');
  if (animal === 'hamster' && rol !== 'jefe') capa(SOL);
  capa(ACC[rol] ?? {});
  for (const a of puestos) capa(animal === 'hamster' ? a.hamster : a.base);
  if (paso) g[15] = (paso === 1 ? '...ooo.....ooo..' : '..ooo.....ooo...').split('');
  const t = (TONOS[animal] ?? [])[tono % 4] ?? {};
  const pal: Pal = { k: '#1d1d26', s: '#8fb3ff', g: '#f2c14e', a: ROLEC[rol] ?? '#000', ...PAL_ACC, ...(PAL[animal] ?? PAL.gato), ...t };
  return g.map((fila) => fila.map((ch) => (ch === '.' || !pal[ch] ? '' : pal[ch])));
}

const cache = new Map<string, HTMLCanvasElement>();

/** Devuelve un canvas de 16×16 con la mascota (se escala al dibujar). `paso` 1 o 2: los pies al caminar. */
export function sprite(animal: string, tono: number, rol: string, gris = false, paso = 0, accesorios: readonly string[] = []): HTMLCanvasElement {
  const clave = `${animal}|${tono}|${rol}|${gris}|${paso}|${accesorios.join(',')}`;
  const hecho = cache.get(clave);
  if (hecho) return hecho;
  const px = pixeles(animal, tono, rol, paso, accesorios);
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
