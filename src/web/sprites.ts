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
};
const SOL: Capa = { 7: '..kkkkkkkkkkkk..', 8: '..kskk....kskk..' };
const ACC: Record<string, Capa> = {
  ninguno: {},
  ceo: { 1: '......g..g......', 2: '......gggg......', 3: '......gggg......', 12: '.......aa.......', 13: '.......aa.......', 14: '......aaaa......' },
  gerente: { 3: '.....kkkkkk.....', 4: '...k........k...', 5: '..k..........k..', 6: '.kk..........kk.', 7: '.kk..........kk.', 8: '.k..............', 9: '.k..............', 10: '..aa............' },
  jefe: { 6: '....kkk..kkk....', 7: '....k.kkkk.k....', 8: '....k.k..k.k....', 9: '....kkk..kkk....', 13: '.....a..........' },
  codex: SOL,
};
type Pal = Record<string, string>;
const PAL: Record<string, Pal> = {
  gato: { o: '#3a2a22', f: '#f29c4b', b: '#ffe6c7', e: '#2a1a12', n: '#e8707f', p: '#f6a7ae', i: '#f6a7ae' },
  perro: { o: '#3a2a22', f: '#e0b07a', d: '#7a4a26', b: '#fff4e0', e: '#2a1a12', n: '#3a2a22', p: '#f6a7ae' },
  conejo: { o: '#5b4a5e', f: '#f3eee8', b: '#ffffff', e: '#2a1a2a', n: '#e8707f', p: '#f6a7ae', i: '#f6a7ae' },
  zorro: { o: '#3a2218', f: '#e8743b', b: '#fff6ec', e: '#2a1a12', n: '#2a1a12', p: '#f6a7ae' },
  hamster: { o: '#4a3420', f: '#e9b36b', b: '#fff3dc', e: '#2a1a12', n: '#e8707f', p: '#f6a7ae', i: '#f6a7ae' },
  pinguino: { o: '#0e1220', f: '#2f3d62', b: '#f7f7f7', e: '#141a2b', n: '#f2a33a', p: '#f6a7ae' },
};
const TONOS: Record<string, Pal[]> = {
  gato: [{}, { o: '#2c3242', f: '#8e9ab3', b: '#dde2ee' }, { o: '#101016', f: '#3a3a50', b: '#5e5e7a', e: '#f2d14e' }, { f: '#f3e3c8', b: '#fff8ec', i: '#5a4030', o: '#4a3828' }],
  perro: [{}, { f: '#8a5a3a', d: '#4a2a16', b: '#e6c8a2' }, { o: '#111116', f: '#4c4c5c', d: '#24242e', b: '#7a7a8c' }, { o: '#5a4a48', f: '#f4f0e8', d: '#d8c4a8', b: '#ffffff' }],
  pinguino: [{}, { f: '#24242e', p: '#f2c14e' }, { o: '#1e2f4f', f: '#4a7fc1' }, { o: '#3e3a36', f: '#8d8a86', b: '#cfcac3', n: '#6a5a4a' }],
  hamster: [{}, { o: '#6a5a5a', f: '#f2f2f2', b: '#ffffff' }, { o: '#33333f', f: '#a3a3b0', b: '#e6e6ee' }, { o: '#4a2a18', f: '#c9834a', b: '#f6dcc0' }],
};
const ROLEC: Record<string, string> = { ninguno: '#000', ceo: '#d64545', gerente: '#d97757', jefe: '#e0a33a', codex: '#7fd1ff' };

export const ANIMALES = ['gato', 'perro', 'pinguino', 'hamster', 'conejo', 'zorro'];

const cache = new Map<string, HTMLCanvasElement>();

/** Devuelve un canvas de 16×16 con la mascota (se escala al dibujar). `paso` 1 o 2: los pies al caminar. */
export function sprite(animal: string, tono: number, rol: string, gris = false, paso = 0): HTMLCanvasElement {
  const clave = `${animal}|${tono}|${rol}|${gris}|${paso}`;
  const hecho = cache.get(clave);
  if (hecho) return hecho;
  const src = animal === 'hamster' ? HAMSTER : animal === 'pinguino' ? PINGUINO : BASE;
  const g = src.map((r) => r.split(''));
  const capa = (o: Capa) => {
    for (const k in o) for (let c = 0; c < 16; c++) if (o[k][c] !== '.') g[+k][c] = o[k][c];
  };
  capa(OREJAS[animal] ?? {});
  if (animal === 'hamster' && rol !== 'jefe') capa(SOL);
  capa(ACC[rol] ?? {});
  if (paso) g[15] = (paso === 1 ? '...ooo.....ooo..' : '..ooo.....ooo...').split('');
  const t = (TONOS[animal] ?? [])[tono % 4] ?? {};
  const pal: Pal = { k: '#1d1d26', s: '#8fb3ff', g: '#f2c14e', a: ROLEC[rol] ?? '#000', ...(PAL[animal] ?? PAL.gato), ...t };
  const cv = document.createElement('canvas');
  cv.width = 16;
  cv.height = 16;
  const ctx = cv.getContext('2d')!;
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const ch = g[y][x];
      if (ch === '.' || !pal[ch]) continue;
      let color = pal[ch];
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
