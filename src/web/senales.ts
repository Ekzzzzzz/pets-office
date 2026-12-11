// Los comportamientos de la v2: cada uno sale de un dato real de la sesión, nunca del azar.
// La página los dibuja; aquí solo se decide cuál toca (así se prueban sin navegador).
import type { Agente, Falla } from '../server/tipos';

export type Actividad = 'comando' | 'edita' | 'lee' | 'web' | 'delega' | 'espera_ayudante' | 'otra';

/** Qué tipo de herramienta usa (cambia lo que se ve en su monitor y en su mano). */
export function actividad(h?: string): Actividad {
  if (!h) return 'otra';
  if (/^(Bash|exec|shell|exec_command|BashOutput|KillShell|run_shell_command)$/.test(h)) return 'comando';
  if (/^(Edit|Write|MultiEdit|NotebookEdit|apply_patch|replace|write_file)$/.test(h)) return 'edita';
  // grep_search y search_file_content (Gemini) llevan "search" en el nombre: van antes que 'web'
  if (/^(Read|Grep|Glob|LS|view_image|read_file|read_many_files|grep_search|search_file_content|glob|list_directory)$/.test(h)) return 'lee';
  if (/^Web|^web_|search/i.test(h)) return 'web';
  if (/^(Agent|Task|spawn_agent|invoke_agent)$/.test(h)) return 'delega';
  if (/^(wait|wait_agent|TaskOutput)$/.test(h)) return 'espera_ayudante';
  return 'otra';
}

const MIN = 60_000;
const EN_MESA = new Set<Agente['estado']>(['trabajando', 'pensando', 'esperando']);

export interface Senales {
  actividad?: Actividad; // solo si está trabajando
  error?: Falla; // le falló la última herramienta y sigue en su mesa: humo en el monitor
  racha: number; // ediciones seguidas (desde 3): papeles que vuelan
  minutos: number; // cuánto lleva en este encargo
  tazas: number; // una taza vacía en la mesa por cada media hora en el encargo (hasta 4)
  cansado: boolean; // más de hora y media en el encargo: bosteza
  cupoBajo?: number; // % usado del cupo cuando pasa del 80 % (y todavía no se acaba): batería y sudor
  esperaLarga: boolean; // te espera hace más de 3 minutos: levanta la mano y salta
}

export function senales(a: Agente, ahora: number): Senales {
  const enMesa = EN_MESA.has(a.estado);
  const minutos = enMesa && a.desde ? Math.max(0, Math.floor((ahora - Date.parse(a.desde)) / MIN)) : 0;
  // si el cupo ya se renovó, el % que quedó anotado ya no vale
  const vigente = !a.cupo?.renueva || Date.parse(a.cupo.renueva) > ahora;
  const usado = vigente ? a.cupo?.usadoPct : undefined;
  return {
    actividad: a.estado === 'trabajando' ? actividad(a.herramienta) : undefined,
    error: enMesa ? a.error : undefined,
    racha: enMesa && (a.racha ?? 0) >= 3 ? a.racha! : 0,
    minutos,
    tazas: Math.min(4, Math.floor(minutos / 30)),
    cansado: minutos >= 90,
    cupoBajo: enMesa && usado !== undefined && usado >= 80 && usado < 100 ? usado : undefined,
    esperaLarga: a.estado === 'esperando' && ahora - Date.parse(a.ultimaActividad) > 3 * MIN,
  };
}

/** "1 h 20 min", "35 min". */
export function duracion(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return min % 60 ? `${h} h ${min % 60} min` : `${h} h`;
}
