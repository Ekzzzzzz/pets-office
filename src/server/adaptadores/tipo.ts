// Un adaptador por programa (CLI). Para sumar uno nuevo (Gemini CLI, OpenCode…):
// crea adaptadores/<cli>.ts que cumpla esta interfaz y regístralo en adaptadores/index.ts.
// El modelo (DeepSeek, Gemini…) no es un adaptador: es una etiqueta del agente.
import type { Agente, TipoCli } from '../tipos.js';

export interface CuentaConfig {
  id: string;
  nombre: string;
  tipo: TipoCli;
  carpeta: string; // ruta absoluta (~/.claude, ~/.claude-b, ~/.codex…)
  mascota: string;
}

export interface Adaptador {
  tipo: TipoCli;
  /** Carpeta por defecto dentro del home, para encontrarla sola. */
  carpetaPorDefecto: string;
  /** Lee las sesiones con actividad en los últimos `ventanaMs` y devuelve un agente por sesión. */
  leer(cuenta: CuentaConfig, ahora: number, ventanaMs: number): Agente[];
}
