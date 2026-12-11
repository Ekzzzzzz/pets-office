// v5: el menú del celular, el Telón: una cortina que corre desde el costado con la personalización, el sonido, ocultar,
// el idioma y la conexión. El estilo y la animación son solo CSS (menu.css).
import './menu.css';

import { type CSSProperties, type KeyboardEvent, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

import { type Idioma, IDIOMAS, NOMBRE_IDIOMA, t } from './i18n';
import { Mini } from './Mini';

export type EstadoMenu = 'cerrado' | 'abierto' | 'cerrando';

interface Props {
  estado: EstadoMenu;
  /** Empieza a cerrar (con su animación). */
  cerrar: () => void;
  /** Ya terminó de cerrar: se quita del todo. */
  cerrado: () => void;
  conectado: boolean;
  conSonido: boolean;
  alternarSonido: () => void;
  ocultar: boolean;
  setOcultar: (v: boolean) => void;
  navidad: boolean;
  personalizar: () => void;
  lang: Idioma;
  elegirIdioma: (i: Idioma) => void;
}

const ENFOCABLES = 'button:not([disabled]), select, [tabindex]:not([tabindex="-1"])';
// Si la animación de salida no avisa (movimiento reducido, pestaña en segundo plano), se cierra igual.
const PLAZO_SALIDA_MS = 700;

export function Menu(p: Props) {
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // el foco va al panel (sin anillo sobre el primer botón al abrir con el dedo); Tab sigue al primero
    panel.current?.focus({ preventScroll: true });
    // La página no se desliza por debajo mientras el menú está abierto.
    const antes = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = antes;
    };
  }, []);

  useEffect(() => {
    if (p.estado !== 'cerrando') return;
    const reloj = setTimeout(p.cerrado, PLAZO_SALIDA_MS);
    return () => clearTimeout(reloj);
  }, [p.estado]);

  useEffect(() => {
    const tecla = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && p.cerrar();
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  }, [p.cerrar]);

  // El foco da vueltas dentro del panel (Tab y Mayús+Tab), como en un diálogo.
  const encerrarFoco = (e: KeyboardEvent) => {
    if (e.key !== 'Tab' || !panel.current) return;
    const lista = Array.from(panel.current.querySelectorAll<HTMLElement>(ENFOCABLES));
    const [a, z] = [lista[0], lista[lista.length - 1]];
    if (e.shiftKey && (document.activeElement === a || document.activeElement === panel.current)) (e.preventDefault(), z?.focus());
    else if (!e.shiftKey && document.activeElement === z) (e.preventDefault(), a?.focus());
  };

  const item = (i: number): CSSProperties => ({ '--i': i }) as CSSProperties;
  // Va directo en <body>, fuera de la página: así el velo desenfoca la página aunque esté achicada.
  return createPortal(
    <>
      <div className="menu-velo" data-estado={p.estado} onClick={p.cerrar} aria-hidden="true" />
      <div
        id="menu-panel"
        className="menu-panel"
        data-estado={p.estado}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-menu"
        tabIndex={-1}
        ref={panel}
        onKeyDown={encerrarFoco}
        onAnimationEnd={(e) => e.target === e.currentTarget && p.estado === 'cerrando' && p.cerrado()}
      >
        <div className="menu-cabeza">
          <h2 id="titulo-menu">{t('menu')}</h2>
          <button className="menu-cerrar" onClick={p.cerrar} aria-label={t('menuCerrar')} title={t('menuCerrar')}>
            ✕
          </button>
        </div>

        <div className="menu-items">
          <button className="menu-item menu-ancho" style={item(0)} onClick={p.personalizar} aria-haspopup="dialog">
            <span className="menu-icono" aria-hidden="true"><Mini animal="gato" tam={24} /></span>
            <span className="menu-texto">
              <b>{t('personalizar')}</b>
              <small>{p.navidad ? `🎄 ${t('p_decoracion')}` : `${t('p_mascota')} · ${t('p_accesorios')}`}</small>
            </span>
            <span className="menu-fin" aria-hidden="true">›</span>
          </button>

          <button className="menu-item" style={item(1)} role="switch" aria-checked={p.conSonido} onClick={p.alternarSonido}>
            <span className="menu-icono" aria-hidden="true">{p.conSonido ? '🔊' : '🔇'}</span>
            <span className="menu-texto">
              <b>{t('sonido')}</b>
              <small>{p.conSonido ? t('si') : t('no')}</small>
            </span>
            <span className="menu-interruptor" aria-hidden="true" />
          </button>

          <button className="menu-item" style={item(2)} role="switch" aria-checked={p.ocultar} onClick={() => p.setOcultar(!p.ocultar)}>
            <span className="menu-icono" aria-hidden="true">{p.ocultar ? '🙈' : '👀'}</span>
            <span className="menu-texto">
              <b>{t('ocultar')}</b>
              <small>{p.ocultar ? t('si') : t('no')}</small>
            </span>
            <span className="menu-interruptor" aria-hidden="true" />
          </button>

          <label className="menu-item menu-ancho menu-idioma" style={item(3)}>
            <span className="menu-icono" aria-hidden="true">🌐</span>
            <span className="menu-texto">
              <b>{t('idioma')}</b>
            </span>
            <select value={p.lang} onChange={(e) => p.elegirIdioma(e.target.value as Idioma)}>
              {IDIOMAS.map((i) => (
                <option key={i} value={i}>{NOMBRE_IDIOMA[i]}</option>
              ))}
            </select>
          </label>
        </div>

        <p className="menu-conexion" style={item(4)} role="status">
          <span className={p.conectado ? 'punto ok' : 'punto'} aria-hidden="true" />
          <span>
            <b>{p.conectado ? t('enVivo') : t('reconectando')}</b> · {t('soloMira')}
          </span>
        </p>
      </div>
    </>,
    document.body,
  );
}
