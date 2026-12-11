// Registro de adaptadores. Para sumar otra CLI, agrégala aquí (ver tipo.ts).
import { claude } from './claude.js';
import { codex } from './codex.js';
import { gemini } from './gemini.js';
import type { Adaptador } from './tipo.js';

export const adaptadores: readonly Adaptador[] = [claude, codex, gemini];

export function adaptadorDe(tipo: string): Adaptador | undefined {
  return adaptadores.find((a) => a.tipo === tipo);
}
