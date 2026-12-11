// v4: sonidos cortos y suaves para los momentos clave: alguien empieza un encargo, alguien termina, algo falla.
// Apagado al abrir (decisión del dueño); el botón de arriba lo prende y la página lo recuerda.
// Los sonidos se arman en el momento con Web Audio (osciladores): no hay archivos de audio, ni propios ni ajenos.
import type { Agente, EstadoOficina } from '../server/tipos';

export const CLAVE_SONIDO = 'pets-office:sonido';
export type Evento = 'empieza' | 'termina' | 'error';

/** ¿Lo prendió la persona? Solo un "1" guardado lo prende: sin nada guardado, callado. */
export const prendidoGuardado = (guardado: string | null | undefined) => guardado === '1';

const EN_MARCHA = new Set<Agente['estado']>(['trabajando', 'pensando']);
const CORTE = new Set<Agente['estado']>(['esperando', 'termino']);
const claveError = (a: Agente) => (a.error ? `${a.error.etiqueta}|${a.error.texto ?? ''}|${a.error.codigo ?? ''}` : '');

/**
 * Qué pasó entre dos fotos, de lo más importante a lo menos (sin repetir). La primera foto no suena:
 * al abrir la página no se anuncia todo lo que ya estaba pasando.
 */
export function eventos(antes: EstadoOficina | null | undefined, ahora: EstadoOficina): Evento[] {
  if (!antes) return [];
  const previo = new Map(antes.agentes.map((a) => [a.id, a]));
  const vistos = new Set<Evento>();
  for (const a of ahora.agentes) {
    const p = previo.get(a.id);
    if (a.error && a.estado !== 'termino' && claveError(a) !== (p ? claveError(p) : '')) vistos.add('error');
    if (p && EN_MARCHA.has(p.estado) && CORTE.has(a.estado)) vistos.add('termina');
    const nuevoEncargo = p ? (!EN_MARCHA.has(p.estado) || (!!a.desde && a.desde !== p.desde)) : true;
    if (EN_MARCHA.has(a.estado) && nuevoEncargo) vistos.add('empieza');
  }
  return (['error', 'termina', 'empieza'] as const).filter((e) => vistos.has(e));
}

// Cada sonido: notas (frecuencia en Hz, cuándo empieza y cuánto dura, en segundos) y la forma de la onda.
const NOTAS: Record<Evento, { tipo: OscillatorType; notas: [number, number, number][] }> = {
  empieza: { tipo: 'sine', notas: [[523.25, 0, 0.12], [659.25, 0.09, 0.16]] }, // do–mi, hacia arriba
  termina: { tipo: 'triangle', notas: [[659.25, 0, 0.14], [783.99, 0.1, 0.14], [1046.5, 0.2, 0.28]] }, // mi–sol–do
  error: { tipo: 'triangle', notas: [[392, 0, 0.16], [311.13, 0.14, 0.26]] }, // sol–mi bemol, hacia abajo
};
const VOLUMEN = 0.07;
const ESPACIO_MS = 1500; // entre un sonido y el siguiente, para que una ráfaga de cambios no sea un concierto

type Contexto = Pick<AudioContext, 'currentTime' | 'destination' | 'state' | 'resume' | 'createOscillator' | 'createGain'>;

export class Sonido {
  prendido: boolean;
  /** Nada suena hasta que la persona toca la página en esta visita, aunque lo guardado diga "prendido". */
  armado = false;
  private ctx?: Contexto;
  private ultimo = -Infinity;
  private crear: () => Contexto;
  /** `crear` arma el AudioContext la primera vez que de verdad hay que sonar (nunca si está apagado). */
  constructor(prendido = false, crear: () => Contexto = () => new AudioContext()) {
    this.prendido = prendido;
    this.crear = crear;
  }

  /** La persona tocó la página (clic, tecla o toque): desde ahora puede sonar, si está prendido. */
  armar() {
    this.armado = true;
  }

  /** Toca el más importante de los eventos (si está prendido y armado, y pasó un rato desde el último). */
  avisar(evs: Evento[], ahora = Date.now()): Evento | undefined {
    if (!this.prendido || !this.armado || !evs.length || ahora - this.ultimo < ESPACIO_MS) return;
    this.ultimo = ahora;
    this.tocar(evs[0]);
    return evs[0];
  }

  tocar(e: Evento) {
    if (!this.prendido || !this.armado) return;
    try {
      this.ctx ??= this.crear();
      const ctx = this.ctx;
      if (ctx.state === 'suspended') void ctx.resume();
      const t0 = ctx.currentTime + 0.02;
      for (const [f, desde, dura] of NOTAS[e].notas) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = NOTAS[e].tipo;
        o.frequency.value = f;
        // sube rápido y se apaga suave: sin clics
        g.gain.setValueAtTime(0.0001, t0 + desde);
        g.gain.exponentialRampToValueAtTime(VOLUMEN, t0 + desde + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + desde + dura);
        o.connect(g).connect(ctx.destination);
        o.start(t0 + desde);
        o.stop(t0 + desde + dura + 0.05);
      }
    } catch {
      // sin audio en este navegador: la oficina sigue igual, callada
    }
  }
}
