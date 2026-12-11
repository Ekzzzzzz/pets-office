import type { Agente, EstadoOficina, Falla, Paso } from '../server/tipos';
import { ALGUNA, ETIQUETAS, etiquetaSegura, MCP } from '../server/verbos';
import { type Clave, DICCIONARIOS, horaCorta, t } from './i18n';
import { OCULTO } from './privado';
import { actividad, duracion, senales } from './senales';

const NOMBRE_ESTADO = (e: Agente['estado']) => t(`e_${e}` as Clave);
const ANIMAL = (m?: string) => (m && `m_${m}` in DICCIONARIOS.en ? t(`m_${m}` as Clave) : undefined);
const PROYECTO = (a: Agente) => a.proyecto || t('sinProyecto');
// La etiqueta de un paso o un error en el idioma de la página; el nombre de una herramienta va tal cual.
const VERBO = (e: string) => (ETIQUETAS.has(e) ? t(e as Clave) : e);

export function enSimple(a: Agente, ocultar = false): string {
  if (a.estado !== 'trabajando') return t(`s_${a.estado}` as Clave);
  const act = actividad(a.herramienta);
  if (act !== 'otra') return t(`h_${act}` as Clave);
  const h = a.herramienta && ocultar ? etiquetaSegura(a.herramienta) : a.herramienta;
  return h === MCP ? t('h_mcp') : h === ALGUNA ? t('h_alguna') : t('h_otra', { h: h ?? t('desconocida') });
}

/** El nombre de la herramienta que usa: con "ocultar", solo uno de los conocidos; si no, "una herramienta (MCP)". */
function herramientaVisible(h: string | undefined, ocultar: boolean): string | undefined {
  if (!h) return undefined;
  return ocultar ? VERBO(etiquetaSegura(h)) : h;
}

function hace(iso: string): string {
  const s = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
  if (s < 60) return t('haceS', { n: s });
  if (s < 3600) return t('haceMin', { n: Math.round(s / 60) });
  return t('haceH', { n: Math.round(s / 3600) });
}
function cuanto(iso: string): string {
  return duracion(Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60_000)));
}

function hora(iso?: string): string | undefined {
  return iso ? horaCorta(new Date(iso)) : undefined;
}

// "Ocultar rutas y comandos" es solo para la pantalla (capturas, compartir pantalla): los datos siguen llegando a la página.
// Con la casilla puesta no se ve ningún texto libre del agente (rutas, comandos, pedidos, mensajes), y la página
// le pasa a la ficha la foto con alias (privado.ts) en vez de los nombres de proyectos, ramas y agentes.
// De un paso o un error queda solo su etiqueta ("Command", "Said", "Bash"); si no es conocida, "A tool" o "An MCP tool".

interface Props {
  foto: EstadoOficina;
  agente?: Agente;
  ocultar: boolean;
  onSeleccionar: (id: string) => void;
}

export function Ficha({ foto, agente: a, ocultar, onSeleccionar }: Props) {
  if (!a) return <Resumen foto={foto} onSeleccionar={onSeleccionar} />;
  const cuenta = foto.cuentas.find((c) => c.id === a.cuentaId);
  const padre = a.padre ? foto.agentes.find((x) => x.id === a.padre) : undefined;
  const ayudantes = foto.agentes.filter((x) => x.padre === a.id);
  const quien = `${t('quienDe', { animal: ANIMAL(cuenta?.mascota) ?? t('m_otra'), cuenta: a.cuenta })}${a.padre ? ` · ${t('ayudante')}` : ''}`;
  const velo = (s: string) => (ocultar ? OCULTO : s);
  const soloEtiqueta = (e: string) => VERBO(etiquetaSegura(e));
  const paso = (p: Paso) => (ocultar ? soloEtiqueta(p.etiqueta) : t('v_paso', { e: VERBO(p.etiqueta), d: p.texto }));
  const falla = (f: Falla) =>
    ocultar
      ? soloEtiqueta(f.etiqueta)
      : `${t('v_paso', { e: VERBO(f.etiqueta), d: f.texto || t('v_fallo') })}${f.codigo ? ` ${t('v_salioCon', { n: f.codigo })}` : ''}`;
  const s = senales(a, Date.now());
  return (
    <div className="ficha">
      {cuenta?.puesto && !a.padre && <small className="ficha-puesto">{cuenta.puesto}</small>}
      <h2>{a.apodo ? `${a.apodo} · ` : ''}{quien}</h2>
      <span className={`estado e-${a.estado}`}>{NOMBRE_ESTADO(a.estado)}</span>
      <span className="tenue"> · {hace(a.ultimaActividad)}</span>

      <section>
        <h3>{t('t_queHace')}</h3>
        <p className="grande">{enSimple(a, ocultar)}</p>
        {s.error && <p className="alerta">{t('leFallo')} <code>{falla(s.error)}</code></p>}
        {s.esperaLarga && <p className="alerta">{t('teEsperaHace', { t: cuanto(a.ultimaActividad) })}</p>}
      </section>

      <section>
        <h3>{t('t_deDonde')}</h3>
        <ol className="cadena">
          <li>{t('tuA', { cuenta: a.cuenta })}</li>
          {padre && (
            <li>
              {t('suJefe')}{' '}
              <button className="enlace" onClick={() => onSeleccionar(padre.id)}>
                {padre.apodo ?? PROYECTO(padre)}
              </button>
              {padre.encargo && <q>{velo(padre.encargo.slice(0, 140))}</q>}
            </li>
          )}
          {a.descripcion && <li>{t('loLanzaron')} <q>{velo(a.descripcion)}</q></li>}
          {a.encargo && <li>{t('suPedido')} <q>{velo(a.encargo)}</q></li>}
        </ol>
      </section>

      <section>
        <h3>{t('t_ahoraMismo')}</h3>
        <dl>
          <dt>{t('d_proyecto')}</dt>
          <dd>{PROYECTO(a)}{a.rama ? ` · ${t('rama', { r: a.rama })}` : ''}</dd>
          {a.herramienta && (<><dt>{t('d_herramienta')}</dt><dd>{herramientaVisible(a.herramienta, ocultar)}</dd></>)}
          {a.detalle && (<><dt>{t('d_detalle')}</dt><dd><code>{ocultar ? OCULTO : a.detalle}</code></dd></>)}
          {a.modelo && (<><dt>{t('d_modelo')}</dt><dd>{a.modelo}</dd></>)}
          {s.minutos > 0 && (<><dt>{t('d_encargo')}</dt><dd>{duracion(s.minutos)}{s.tazas ? ` ${t('tazas', { n: s.tazas })}` : ''}</dd></>)}
          {s.racha > 0 && (<><dt>{t('d_racha')}</dt><dd>{s.racha}</dd></>)}
          {ayudantes.length > 0 && (
            <>
              <dt>{t('d_ayudantes')}</dt>
              <dd>
                {ayudantes.map((h) => (
                  <button key={h.id} className="enlace" onClick={() => onSeleccionar(h.id)}>
                    {h.apodo ?? t('ayudante')} ({NOMBRE_ESTADO(h.estado)})
                  </button>
                ))}
              </dd>
            </>
          )}
        </dl>
      </section>

      {a.cupo && (
        <section>
          <h3>{t('t_cupo')}</h3>
          <div className="barra"><div style={{ width: `${Math.min(100, a.cupo.usadoPct)}%` }} className={a.cupo.usadoPct >= 100 ? 'lleno' : ''} /></div>
          <p className="tenue">
            {t('usado', { n: Math.round(a.cupo.usadoPct) })}
            {a.cupo.renueva ? ` · ${t('vuelveA', { h: hora(a.cupo.renueva)! })}` : ''}
            {a.cupo.texto ? ` · «${velo(a.cupo.texto)}»` : ''}
          </p>
        </section>
      )}

      {a.pasos.length > 0 && (
        <section>
          <h3>{t('t_pasos')}</h3>
          <ul className="pasos">
            {[...a.pasos].reverse().map((p, i) => (
              <li key={i}><span className="tenue">{hora(p.ts)}</span> {paso(p)}</li>
            ))}
          </ul>
        </section>
      )}

      {a.ultimoMensaje && (
        <section>
          <h3>{t('t_mensaje')}</h3>
          <blockquote>{velo(a.ultimoMensaje)}</blockquote>
        </section>
      )}

      <section>
        <h3>{t('t_fuente')}</h3>
        <p className="tenue"><code>{ocultar ? OCULTO : a.fuente}</code> {t('soloLee')}</p>
      </section>
    </div>
  );
}

function Resumen({ foto, onSeleccionar }: { foto: EstadoOficina; onSeleccionar: (id: string) => void }) {
  const cuenta = (e: Agente['estado']) => foto.agentes.filter((a) => a.estado === e).length;
  return (
    <div className="ficha">
      <h2>{t('oficinaAhora')}</h2>
      <p className="grande">{t('tocaMascota')}</p>
      <ul className="contadores">
        <li>🛠️ {t('c_trabajando', { n: cuenta('trabajando') })}</li>
        <li>💭 {t('c_pensando', { n: cuenta('pensando') })}</li>
        <li>✋ {t('c_esperando', { n: cuenta('esperando') })}</li>
        <li>😴 {t('c_sin_cupo', { n: cuenta('sin_cupo') })}</li>
        <li>☕ {t('c_termino', { n: cuenta('termino') })}</li>
      </ul>
      <section>
        <h3>{t('cuentasQueMira')}</h3>
        <ul className="pasos">
          {foto.cuentas.map((c) => {
            const ags = foto.agentes.filter((a) => a.cuentaId === c.id);
            return (
              <li key={c.id}>
                <b>{c.nombre}</b>{c.puesto ? ` · ${c.puesto}` : ''} ({ANIMAL(c.mascota) ?? c.mascota}):{t('sesiones', { n: ags.length })}
                {ags.filter((a) => a.estado !== 'termino').slice(0, 6).map((a) => (
                  <button key={a.id} className="enlace" onClick={() => onSeleccionar(a.id)}>{a.apodo ?? PROYECTO(a)}</button>
                ))}
              </li>
            );
          })}
        </ul>
      </section>
      {foto.agentes.length === 0 && <p className="tenue">{t('sinSesiones')}</p>}
    </div>
  );
}
