// Día y noche por la hora local del equipo, sin botón (decisión del dueño, 10-dic).
// Noche plena de 18:30 a 05:30; atardecer suave de 17:30 a 18:30 y amanecer de 05:30 a 06:30.
// Para capturas y pruebas: `?hora=18:00` en la URL simula la hora.

/** Cuánta noche hay a esa hora: 0 = día pleno, 1 = noche plena (entre medio, colores de atardecer o amanecer). */
export function nocheA(d: Date): number {
  const h = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
  const suave = (x: number) => x * x * (3 - 2 * x); // smoothstep: sin saltos al empezar ni al terminar
  if (h >= 17.5 && h < 18.5) return suave(h - 17.5);
  if (h >= 18.5 || h < 5.5) return 1;
  if (h >= 5.5 && h < 6.5) return 1 - suave(h - 5.5);
  return 0;
}

/**
 * El velo de luz sobre la oficina: `calido` (0–1) es la luz dorada del atardecer y el amanecer, máxima a la mitad;
 * `azul` es la opacidad del velo de la noche (0,45 en la noche plena, igual que en la v3 aprobada). Sin saltos.
 */
export function velo(n: number): { calido: number; azul: number } {
  const k = Math.min(1, Math.max(0, n));
  return { calido: 4 * k * (1 - k), azul: 0.45 * k * k * (3 - 2 * k) };
}

/** true en el atardecer o el amanecer (el cielo se pone naranja). */
export const crepusculo = (n: number) => n > 0.02 && n < 0.98;

let simulada: { h: number; m: number } | undefined;
try {
  const q = new URLSearchParams(globalThis.location?.search ?? '').get('hora');
  const m = q?.match(/^(\d{1,2}):(\d{2})$/);
  if (m && +m[1] < 24 && +m[2] < 60) simulada = { h: +m[1], m: +m[2] };
} catch {
  // sin location (pruebas en Node)
}

/** La hora "de la oficina": la real, o la de `?hora=HH:MM`. */
export function ahoraLocal(): Date {
  const d = new Date();
  if (simulada) d.setHours(simulada.h, simulada.m, 0, 0);
  return d;
}

const mezcla = (a: string, b: string, k: number) => {
  const x = parseInt(a.slice(1), 16);
  const y = parseInt(b.slice(1), 16);
  const c = (s: number) => Math.round(((x >> s) & 255) * (1 - k) + ((y >> s) & 255) * k);
  return `#${((1 << 24) | (c(16) << 16) | (c(8) << 8) | c(0)).toString(16).slice(1)}`;
};

/** El color del cielo en la ventana: celeste de día, naranja en el crepúsculo, azul noche. */
export function cielo(n: number): { arriba: string; abajo: string } {
  if (n <= 0.5) {
    const k = n * 2;
    return { arriba: mezcla('#7fc4ff', '#6a5aa8', k), abajo: mezcla('#cfe9ff', '#ff9a5a', k) };
  }
  const k = (n - 0.5) * 2;
  return { arriba: mezcla('#6a5aa8', '#0e1330', k), abajo: mezcla('#ff9a5a', '#1c2350', k) };
}
