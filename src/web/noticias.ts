// Las noticias de la tele de la sala: salen de los datos de la oficina (nada inventado).
import type { Agente, EstadoOficina } from '../server/tipos';
import { horaCorta, t as tr } from './i18n.ts';

/** "03:00" a partir del cupo (la hora exacta si la hay; si no, lo que diga el mensaje). */
export function vuelve(c?: Agente['cupo']): string | undefined {
  if (!c) return;
  if (c.renueva) return horaCorta(new Date(c.renueva));
  return c.texto?.match(/resets?\s+(?:at\s+)?([0-9:]+\s*[ap]m)/i)?.[1];
}

/** Los titulares del noticiero, con los datos de la oficina (cambian cada 4 s). */
export function titulares(foto: EstadoOficina): string[] {
  const cuenta = (e: Agente['estado']) => foto.agentes.filter((a) => a.estado === e).length;
  const out: string[] = [];
  const trabajan = cuenta('trabajando') + cuenta('pensando');
  if (trabajan) out.push(tr('tvTrabajan', { n: trabajan }));
  if (cuenta('esperando')) out.push(tr('tvEsperan', { n: cuenta('esperando') }));
  const sinCupo = foto.agentes.filter((a) => a.estado === 'sin_cupo');
  if (sinCupo.length) {
    const v = vuelve(sinCupo.find((a) => a.cupo)?.cupo);
    out.push(tr('tvSinCupo', { n: sinCupo.length }) + (v ? ` · ${tr('tvVuelve', { h: v })}` : ''));
  }
  if (cuenta('termino')) out.push(tr('tvTerminaron', { n: cuenta('termino') }));
  const porProyecto = new Map<string, number>();
  for (const a of foto.agentes) if (a.proyecto && (a.estado === 'trabajando' || a.estado === 'pensando')) porProyecto.set(a.proyecto, (porProyecto.get(a.proyecto) ?? 0) + 1);
  const mas = [...porProyecto].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0];
  if (mas) out.push(tr('tvProyecto', { p: mas[0] }));
  return out.length ? out : [tr('tvTranquilo')];
}

/** La cinta de abajo: cada proyecto con cuántos trabajan en él. */
export function cinta(foto: EstadoOficina): string {
  const por = new Map<string, number>();
  for (const a of foto.agentes) if (a.proyecto) por.set(a.proyecto, (por.get(a.proyecto) ?? 0) + (a.estado === 'trabajando' || a.estado === 'pensando' ? 1 : 0));
  return [...por].map(([k, n]) => `${k.toUpperCase()} ${n}`).join(' · ');
}
