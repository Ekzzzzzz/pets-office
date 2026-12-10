// Junta lo que leen los adaptadores en una sola foto de la oficina.
import { adaptadorDe } from './adaptadores/index.js';
import type { Config } from './config.js';
import type { Agente, EstadoOficina } from './tipos.js';

export function fotoOficina(cfg: Config, ahora = Date.now()): EstadoOficina {
  const agentes: Agente[] = [];
  for (const c of cfg.cuentas) {
    const a = adaptadorDe(c.tipo);
    if (!a) continue;
    try {
      agentes.push(...a.leer(c, ahora, cfg.ventanaMs));
    } catch (e) {
      console.error(`[pets-office] Could not read the account ${c.nombre}: ${(e as Error).message}`);
    }
  }
  // Un subagente cuyo jefe no está a la vista queda sin padre.
  const ids = new Set(agentes.map((a) => a.id));
  for (const a of agentes) if (a.padre && !ids.has(a.padre)) a.padre = undefined;
  agentes.sort((x, y) => x.id.localeCompare(y.id));
  return {
    generado: new Date(ahora).toISOString(),
    ...(cfg.idioma ? { idioma: cfg.idioma } : {}),
    cuentas: cfg.cuentas.map(({ id, nombre, tipo, mascota, carpeta }) => ({ id, nombre, tipo, mascota, carpeta })),
    agentes,
  };
}
