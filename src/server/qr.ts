// Codificador de códigos QR, sin dependencias: para mostrar en la terminal el link del celular.
// Alcance acotado a lo que necesitamos: modo byte (UTF-8), corrección M, versiones 1 a 10.
// Sigue la norma ISO/IEC 18004. La máscara se elige por la penalización de la norma.

// Por versión (índice = versión): [palabras de corrección por bloque, bloques del grupo 1,
// datos por bloque del grupo 1, bloques del grupo 2, datos por bloque del grupo 2]. Nivel M.
const BLOQUES_M: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [0, 0, 0, 0, 0],
  [10, 1, 16, 0, 0],
  [16, 1, 28, 0, 0],
  [26, 1, 44, 0, 0],
  [18, 2, 32, 0, 0],
  [24, 2, 43, 0, 0],
  [16, 4, 27, 0, 0],
  [18, 4, 31, 0, 0],
  [22, 2, 38, 2, 39],
  [22, 3, 36, 2, 37],
  [26, 4, 43, 1, 44],
];

// Centros de los patrones de alineación por versión.
const ALINEACION: ReadonlyArray<readonly number[]> = [
  [],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
];

const VERSION_MAX = 10;

function datosDeVersion(v: number): number {
  const [, b1, d1, b2, d2] = BLOQUES_M[v];
  return b1 * d1 + b2 * d2;
}

// ---- Campo de Galois GF(256), polinomio 0x11D ----
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
}

function multiplicar(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return EXP[LOG[a] + LOG[b]];
}

// Polinomio generador de grado n (sin el coeficiente principal, que es 1).
function generador(n: number): number[] {
  let g = [1];
  for (let i = 0; i < n; i++) {
    const nuevo = new Array<number>(g.length + 1).fill(0);
    for (let j = 0; j < g.length; j++) {
      nuevo[j] ^= g[j];
      nuevo[j + 1] ^= multiplicar(g[j], EXP[i]);
    }
    g = nuevo;
  }
  return g.slice(1);
}

// Palabras de corrección Reed-Solomon de un bloque de datos.
function correccion(datos: number[], n: number): number[] {
  const g = generador(n);
  const resto = new Array<number>(n).fill(0);
  for (const d of datos) {
    const factor = d ^ (resto.shift() as number);
    resto.push(0);
    for (let i = 0; i < n; i++) resto[i] ^= multiplicar(g[i], factor);
  }
  return resto;
}

// ---- Datos: bits del mensaje, relleno y bloques intercalados ----
function palabras(bytes: Uint8Array, v: number): number[] {
  const bits: number[] = [];
  const poner = (valor: number, largo: number) => {
    for (let i = largo - 1; i >= 0; i--) bits.push((valor >>> i) & 1);
  };
  poner(0b0100, 4); // modo byte
  poner(bytes.length, v < 10 ? 8 : 16);
  for (const b of bytes) poner(b, 8);
  const capacidad = datosDeVersion(v) * 8;
  poner(0, Math.min(4, capacidad - bits.length)); // terminador
  while (bits.length % 8) bits.push(0);
  const datos: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    datos.push(b);
  }
  for (let relleno = 0xec; datos.length < datosDeVersion(v); relleno ^= 0xec ^ 0x11) datos.push(relleno);

  // Partir en bloques, calcular la corrección de cada uno e intercalar.
  const [nCorr, b1, d1, b2, d2] = BLOQUES_M[v];
  const bloques: number[][] = [];
  let pos = 0;
  for (let i = 0; i < b1 + b2; i++) {
    const largo = i < b1 ? d1 : d2;
    bloques.push(datos.slice(pos, pos + largo));
    pos += largo;
  }
  const correcciones = bloques.map((b) => correccion(b, nCorr));
  const salida: number[] = [];
  for (let i = 0; i < Math.max(d1, d2); i++) for (const b of bloques) if (i < b.length) salida.push(b[i]);
  for (let i = 0; i < nCorr; i++) for (const c of correcciones) salida.push(c[i]);
  return salida;
}

// ---- La matriz ----
type Matriz = boolean[][];

function bit(x: number, i: number): boolean {
  return ((x >>> i) & 1) !== 0;
}

// Coloca los patrones fijos. "fijo" marca los módulos que no llevan datos.
function patrones(v: number): { m: Matriz; fijo: Matriz } {
  const n = 17 + 4 * v;
  const m: Matriz = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const fijo: Matriz = Array.from({ length: n }, () => new Array<boolean>(n).fill(false));
  const poner = (x: number, y: number, oscuro: boolean) => {
    m[y][x] = oscuro;
    fijo[y][x] = true;
  };
  // Líneas de sincronía.
  for (let i = 0; i < n; i++) {
    poner(6, i, i % 2 === 0);
    poner(i, 6, i % 2 === 0);
  }
  // Patrones de posición (con su borde claro).
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= n || y >= n) continue;
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        poner(x, y, d !== 2 && d !== 4);
      }
    }
  }
  // Patrones de alineación (menos los que chocan con los de posición).
  const al = ALINEACION[v];
  const ult = al.length - 1;
  for (let i = 0; i < al.length; i++) {
    for (let j = 0; j < al.length; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === ult) || (i === ult && j === 0)) continue;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) poner(al[i] + dx, al[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
  }
  // Reservar el formato (se escribe al final, con la máscara elegida).
  formato(m, fijo, 0);
  // Información de versión (desde la 7).
  if (v >= 7) {
    let resto = v;
    for (let i = 0; i < 12; i++) resto = (resto << 1) ^ ((resto >>> 11) * 0x1f25);
    const bits = (v << 12) | resto;
    for (let i = 0; i < 18; i++) {
      const a = n - 11 + (i % 3);
      const b = Math.floor(i / 3);
      poner(a, b, bit(bits, i));
      poner(b, a, bit(bits, i));
    }
  }
  return { m, fijo };
}

// Escribe los 15 bits de formato (nivel M = 00 y la máscara) en sus dos copias.
function formato(m: Matriz, fijo: Matriz, mascara: number): void {
  const n = m.length;
  const poner = (x: number, y: number, oscuro: boolean) => {
    m[y][x] = oscuro;
    fijo[y][x] = true;
  };
  const dato = mascara; // (0b00 << 3) | mascara
  let resto = dato;
  for (let i = 0; i < 10; i++) resto = (resto << 1) ^ ((resto >>> 9) * 0x537);
  const bits = ((dato << 10) | resto) ^ 0x5412;
  for (let i = 0; i <= 5; i++) poner(8, i, bit(bits, i));
  poner(8, 7, bit(bits, 6));
  poner(8, 8, bit(bits, 7));
  poner(7, 8, bit(bits, 8));
  for (let i = 9; i < 15; i++) poner(14 - i, 8, bit(bits, i));
  for (let i = 0; i < 8; i++) poner(n - 1 - i, 8, bit(bits, i));
  for (let i = 8; i < 15; i++) poner(8, n - 15 + i, bit(bits, i));
  poner(8, n - 8, true); // el módulo oscuro fijo
}

// Coloca las palabras en zigzag, de dos columnas en dos, desde abajo a la derecha.
function colocar(m: Matriz, fijo: Matriz, datos: number[]): void {
  const n = m.length;
  let i = 0;
  for (let der = n - 1; der >= 1; der -= 2) {
    if (der === 6) der = 5; // se salta la columna de sincronía
    const sube = ((der + 1) & 2) === 0;
    for (let k = 0; k < n; k++) {
      const y = sube ? n - 1 - k : k;
      for (let j = 0; j < 2; j++) {
        const x = der - j;
        if (fijo[y][x] || i >= datos.length * 8) continue;
        m[y][x] = bit(datos[i >>> 3], 7 - (i & 7));
        i++;
      }
    }
  }
}

const MASCARAS: ReadonlyArray<(x: number, y: number) => boolean> = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function enmascarar(m: Matriz, fijo: Matriz, mascara: number): Matriz {
  const f = MASCARAS[mascara];
  return m.map((fila, y) => fila.map((oscuro, x) => (fijo[y][x] ? oscuro : oscuro !== f(x, y))));
}

// Penalización de la norma: rachas, bloques 2x2, patrones parecidos a los de posición y balance.
function penalizacion(m: Matriz): number {
  const n = m.length;
  let p = 0;
  for (let eje = 0; eje < 2; eje++) {
    for (let a = 0; a < n; a++) {
      const en = (b: number) => (eje === 0 ? m[a][b] : m[b][a]);
      let racha = 1;
      for (let b = 1; b < n; b++) {
        if (en(b) === en(b - 1)) {
          racha++;
        } else {
          if (racha >= 5) p += racha - 2;
          racha = 1;
        }
      }
      if (racha >= 5) p += racha - 2;
      // 1011101 con cuatro claros antes o después.
      for (let b = 0; b + 10 < n; b++) {
        const s = Array.from({ length: 11 }, (_, k) => (en(b + k) ? 1 : 0)).join('');
        if (s === '10111010000' || s === '00001011101') p += 40;
      }
    }
  }
  for (let y = 0; y + 1 < n; y++) {
    for (let x = 0; x + 1 < n; x++) {
      const c = m[y][x];
      if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) p += 3;
    }
  }
  let oscuros = 0;
  for (const fila of m) for (const c of fila) if (c) oscuros++;
  p += Math.abs(Math.ceil((oscuros * 100) / (n * n) / 5) - 10) * 10;
  return p;
}

/** Versión mínima (1–10) en que cabe el texto en modo byte con corrección M. Lanza si no cabe. */
export function versionQr(texto: string): number {
  const largo = new TextEncoder().encode(texto).length;
  for (let v = 1; v <= VERSION_MAX; v++) {
    const bits = 4 + (v < 10 ? 8 : 16) + largo * 8;
    if (bits <= datosDeVersion(v) * 8) return v;
  }
  throw new Error(
    `El texto es demasiado largo para el QR: ${largo} bytes, y el máximo es ${datosDeVersion(VERSION_MAX) - 3} (versión ${VERSION_MAX}, corrección M).`,
  );
}

/**
 * La matriz del QR: true = módulo oscuro. Modo byte (UTF-8), corrección M, versión mínima que quepa
 * (1–10), máscara elegida por penalización. `mascara` (0–7) solo sirve para pruebas: fuerza esa máscara.
 */
export function matrizQr(texto: string, mascara?: number): boolean[][] {
  const v = versionQr(texto);
  const { m, fijo } = patrones(v);
  colocar(m, fijo, palabras(new TextEncoder().encode(texto), v));
  let mejor: Matriz | null = null;
  let mejorP = Infinity;
  const opciones = mascara === undefined ? [0, 1, 2, 3, 4, 5, 6, 7] : [mascara];
  for (const k of opciones) {
    const candidata = enmascarar(m, fijo, k);
    formato(candidata, fijo, k);
    const pk = opciones.length === 1 ? 0 : penalizacion(candidata);
    if (pk < mejorP) {
      mejor = candidata;
      mejorP = pk;
    }
  }
  return mejor as Matriz;
}

/**
 * El QR para la terminal, con medios bloques: cada línea lleva dos filas de módulos, y hay un margen
 * de 2 módulos. Pensado para terminal de FONDO OSCURO (lo común): los módulos claros se dibujan con
 * bloques (color del texto) y los oscuros quedan como fondo, así el QR se ve en su forma normal.
 * En una terminal de fondo claro se vería invertido (la cámara del iPhone suele leerlo igual).
 */
export function qrTerminal(texto: string): string {
  const m = matrizQr(texto);
  const margen = 2;
  const n = m.length + 2 * margen;
  // Claro = fuera del QR (margen) o módulo claro. Más allá del borde inferior no se dibuja nada.
  const claro = (x: number, y: number): boolean => {
    if (y >= n) return false;
    const xx = x - margen;
    const yy = y - margen;
    if (xx < 0 || yy < 0 || xx >= m.length || yy >= m.length) return true;
    return !m[yy][xx];
  };
  const lineas: string[] = [];
  for (let y = 0; y < n; y += 2) {
    let linea = '';
    for (let x = 0; x < n; x++) {
      const arriba = claro(x, y);
      const abajo = claro(x, y + 1);
      linea += arriba ? (abajo ? '█' : '▀') : abajo ? '▄' : ' ';
    }
    lineas.push(linea);
  }
  return lineas.join('\n');
}
