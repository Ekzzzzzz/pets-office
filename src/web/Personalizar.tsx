// v4: el panel de personalización: la mascota y los accesorios de cada cuenta, y el paquete navideño.
// v5: las marcas de siempre están en la lista de accesorios (se quitan y se cambian), y el CEO tiene su pestaña,
// con los mismos accesorios. v5 (especies): todos (las cuentas y el CEO) eligen entre todas las mascotas.
// v5 (vitrina): como elegir personaje en un juego. A la izquierda (en el celular, arriba) la lista de personajes;
// al centro, el elegido en grande con su nombre y su puesto. Es el mismo sprite de la oficina (`aspectoCuenta`,
// `aspectoCeo` y `sprite`), solo que más grande, y cambia al instante con cada elección (la `key` de la figura
// cambia con lo puesto, y así el "pop" vuelve a saltar).
// v5 (puesto): en la vitrina se escribe el puesto de cada personaje; vacío, el de siempre. La corona y la tiara solo
// aparecen en la lista del CEO.
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';

import type { CuentaVista } from '../server/tipos';
import { type Clave, t } from './i18n';
import { accesoriosDe, aspectoCeo, aspectoCuenta, CLAVE_CEO, claveDe, elegirMascota, limpiarPuesto, MASCOTA_CEO, mascotaPropia, NADA, type Personal, PUESTO_MAX, ponerAccesorio, ponerNavidad, ponerPuesto, quitarNavidad, recortarPuesto } from './personal';
import { Mini } from './Mini';
import { rolDe } from './plano';
import { MARCAS, marcasDe, MASCOTAS } from './sprites';

const ICONO: Record<string, string> = {
  audifonosGerente: '🎙️',
  lentes: '👓',
  lentesSol: '🕶️',
  destello: '✨',
  corona: '👑',
  tiara: '👸',
  corbata: '👔',
  gorroNavidad: '🎅',
  bufanda: '🧣',
  sueter: '🎄',
  gorro: '🧶',
  audifonos: '🎧',
  corbatin: '🎀',
};

/** El puesto de cada rol, como se lee en la lista y en la vitrina. */
const PUESTO: Record<string, Clave> = { ceo: 'r_ceo', gerente: 'r_gerente', jefe: 'r_jefe', codex: 'r_codex', gemini: 'r_gemini' };

interface Props {
  /** Las cuentas de verdad (sin elección aplicada): la mascota de siempre sale de aquí. */
  cuentas: CuentaVista[];
  /** Los nombres que se muestran (con "ocultar", los alias), en el mismo orden que `cuentas`. */
  nombres?: string[];
  personal: Personal;
  cambiar: (p: Personal) => void;
  cerrar: () => void;
  /** v5 (puesto): con "ocultar", los puestos escritos no se ven (pueden llevar un nombre) y el campo no aparece. */
  ocultar?: boolean;
}

/** Quien se viste: una cuenta o el CEO, con su puesto, cómo se ve ahora y sus marcas de siempre. */
interface Quien {
  clave: string;
  nombre: string;
  /** El que se lee: el escrito por la persona o, si no hay, el de siempre. */
  puesto: string;
  /** v5 (puesto): el de siempre (lo que se ve con el campo vacío) y el escrito. */
  porDefecto: string;
  escrito: string;
  animal: string;
  tono: number;
  /** Lo que lleva puesto ahora (sus marcas, menos las quitadas, y lo elegido encima). */
  lleva: string[];
  marcas: readonly string[];
  /** La mascota de siempre (elegirla es volver a ella). */
  propia: string;
}

export function Personalizar({ cuentas, nombres, personal, cambiar, cerrar, ocultar = false }: Props) {
  const [cual, setCual] = useState(() => (cuentas[0] ? claveDe(cuentas[0]) : CLAVE_CEO));
  const panel = useRef<HTMLDivElement>(null);
  const claves = cuentas.map(claveDe);

  useEffect(() => {
    panel.current?.focus();
    // v5 (puesto): el Escape que cancela una conversión del teclado (japonés, chino) no cierra el panel
    const tecla = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && !e.isComposing && cerrar();
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  }, []);

  const ceo = aspectoCeo(personal);
  const quienes: Quien[] = [
    ...cuentas.map((c, i) => {
      const rol = rolDe(c, cuentas);
      const a = aspectoCuenta(c, cuentas, personal);
      const porDefecto = Object.hasOwn(PUESTO, rol) ? t(PUESTO[rol]) : rol;
      const escrito = ocultar ? '' : (personal.cuentas[claveDe(c)]?.puesto ?? '');
      return { clave: claveDe(c), nombre: nombres?.[i] ?? c.nombre, puesto: escrito || porDefecto, porDefecto, escrito, animal: a.animal, tono: a.tono, lleva: a.accesorios, marcas: marcasDe(rol), propia: mascotaPropia(c) };
    }),
    { clave: CLAVE_CEO, nombre: t('tuCeo'), puesto: (!ocultar && ceo.puesto) || t('r_ceo'), porDefecto: t('r_ceo'), escrito: ocultar ? '' : (ceo.puesto ?? ''), animal: ceo.animal, tono: 0, lleva: ceo.accesorios, marcas: MARCAS.ceo, propia: MASCOTA_CEO },
  ];
  const quien = quienes.find((q) => q.clave === cual) ?? quienes[0];
  const actual = quienes.indexOf(quien);

  // El botón sigue a la decoración (lucecitas y arbolito): quitarle una bufanda a mano no la deja prendida sin salida.
  const navidad = !!personal.navidad;

  // Las flechas pasan de un personaje a otro, como en una lista de pestañas.
  const lista = useRef<HTMLDivElement>(null);
  const mover = (e: KeyboardEvent) => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: -actual, End: quienes.length - 1 - actual }[e.key];
    if (d === undefined) return;
    e.preventDefault();
    const i = (actual + d + quienes.length) % quienes.length;
    setCual(quienes[i].clave);
    (lista.current?.children[i] as HTMLElement | undefined)?.focus();
  };

  return (
    <div className="velo" onClick={(e) => e.target === e.currentTarget && cerrar()}>
      <div className="personal" role="dialog" aria-modal="true" aria-labelledby="titulo-personal" tabIndex={-1} ref={panel}>
        <div className="personal-cabeza">
          <h2 id="titulo-personal"><Mini animal="gato" tam={24} /> {t('p_titulo')}</h2>
          <button className="cerrar" onClick={cerrar} aria-label={t('p_cerrar')} title={t('p_cerrar')}>✕</button>
        </div>
        <p className="tenue">{t('p_ayuda')}</p>

        <button className={navidad ? 'paquete puesto' : 'paquete'} aria-pressed={navidad} onClick={() => cambiar(navidad ? quitarNavidad(personal, claves) : ponerNavidad(personal, claves))}>
          <span className="paquete-icono">🎄</span>
          <span>
            <b>{navidad ? t('p_quitarNavidad') : t('p_navidad')}</b>
            <small>{t('p_navidadAyuda')}</small>
          </span>
        </button>

        {!cuentas.length && <p className="tenue">{t('p_sinCuentas')}</p>}
        <div className="personal-cuerpo">
          <div className="quienes" role="tablist" ref={lista} onKeyDown={mover}>
            {quienes.map((q, i) => (
              <button key={q.clave} id={`quien-${i}`} role="tab" aria-selected={q === quien} aria-controls="vitrina" tabIndex={q === quien ? 0 : -1} className={q === quien ? 'quien activa' : 'quien'} onClick={() => setCual(q.clave)}>
                <Mini animal={q.animal} tono={q.tono} accesorios={q.lleva} tam={32} />
                <span>
                  <small>{q.puesto}</small>
                  <b>{q.nombre}</b>
                </span>
              </button>
            ))}
          </div>

          <div className="vitrina" id="vitrina" role="tabpanel" aria-labelledby={`quien-${actual}`}>
            <div className="escenario">
              <span className="figura" key={`${quien.clave}|${quien.animal}|${quien.tono}|${quien.lleva.join(',')}`}>
                <Mini animal={quien.animal} tono={quien.tono} accesorios={quien.lleva} tam={16} clase="mini grande-pixel" />
              </span>
            </div>
            <div className="vitrina-texto">
              <small className="vitrina-puesto">{quien.puesto}</small>
              <b className="vitrina-nombre">{quien.nombre}</b>
              <span className="tenue">{t(`m_${quien.animal}` as Clave)}</span>
              {quien.lleva.length > 0 && (
                <span className="vitrina-lleva">
                  {quien.lleva.map((a) => (
                    <span key={a} title={t(`a_${a}` as Clave)}>{ICONO[a]}</span>
                  ))}
                </span>
              )}
              {ocultar ? (
                <small className="tenue">{t('p_puestoOculto')}</small>
              ) : (
                <CampoPuesto key={quien.clave} escrito={quien.escrito} porDefecto={quien.porDefecto} cambiar={(s) => cambiar(ponerPuesto(personal, quien.clave, s))} />
              )}
            </div>
          </div>

          <div className="personal-opciones">
            <h3>{t('p_mascota')}</h3>
            <div className="opciones">
              {MASCOTAS.map((m) => (
                <button key={m} className={m === quien.animal ? 'opcion activa' : 'opcion'} aria-pressed={m === quien.animal} onClick={() => cambiar(elegirMascota(personal, quien.clave, m === quien.propia ? undefined : m))}>
                  <Mini animal={m} accesorios={quien.lleva} />
                  <span>{t(`m_${m}` as Clave)}</span>
                </button>
              ))}
            </div>

            <h3>{t('p_accesorios')}</h3>
            <div className="opciones">
              {accesoriosDe(quien.clave).map((a) => {
                const puesto = quien.lleva.includes(a);
                return (
                  <button key={a} className={puesto ? 'opcion activa' : 'opcion'} aria-pressed={puesto} onClick={() => cambiar(ponerAccesorio(personal, quien.clave, a, !puesto, quien.marcas))}>
                    <Mini animal={quien.animal} tono={quien.tono} accesorios={[a]} />
                    <span>
                      {ICONO[a]} {t(`a_${a}` as Clave)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="personal-pie">
          <button className="enlace" onClick={() => cambiar(NADA)}>{t('p_original')}</button>
          <button className="listo" onClick={cerrar}>{t('p_cerrar')}</button>
        </div>
      </div>
    </div>
  );
}

/**
 * v5 (puesto): el campo del puesto. Muestra lo que se escribe (con sus espacios, mientras se escribe) y guarda el
 * puesto limpio; si lo guardado cambia por otro lado ("Volver al original"), el campo lo sigue.
 */
function CampoPuesto({ escrito, porDefecto, cambiar }: { escrito: string; porDefecto: string; cambiar: (s: string) => void }) {
  const [borrador, setBorrador] = useState(escrito);
  // con un teclado que compone (japonés, chino), se recorta y se guarda al terminar la palabra, no a la mitad
  const componiendo = useRef(false);
  useEffect(() => {
    if ((limpiarPuesto(borrador) ?? '') !== escrito) setBorrador(escrito);
  }, [escrito]);
  const escribir = (texto: string) => {
    const s = recortarPuesto(texto);
    setBorrador(s);
    cambiar(s);
  };
  return (
    <label className="campo-puesto">
      <span>{t('p_puesto')}</span>
      <input
        type="text"
        value={borrador}
        placeholder={porDefecto}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="done"
        aria-describedby="puesto-ayuda"
        onCompositionStart={() => (componiendo.current = true)}
        onCompositionEnd={(e) => {
          componiendo.current = false;
          escribir(e.currentTarget.value);
        }}
        onChange={(e) => (componiendo.current ? setBorrador(e.target.value) : escribir(e.target.value))}
      />
      <small id="puesto-ayuda" className="tenue">{t('p_puestoAyuda', { n: PUESTO_MAX })}</small>
    </label>
  );
}
