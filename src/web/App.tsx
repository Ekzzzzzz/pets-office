import { useEffect, useMemo, useRef, useState } from 'react';

import type { EstadoOficina } from '../server/tipos';
import { conectar } from './conexion';
import { Ficha } from './Ficha';
import { cambiarIdioma, elegir, type Idioma, IDIOMAS, NOMBRE_IDIOMA, t } from './i18n';
import { type EstadoMenu, Menu } from './Menu';
import { Mini } from './Mini';
import { Oficina } from './Oficina';
import { aplicar, aspectoCeo, CLAVE_PERSONAL, leerPersonal, type Personal } from './personal';
import { Personalizar } from './Personalizar';
import { Alias, anonimizar } from './privado';
import { CLAVE_SONIDO, eventos, prendidoGuardado, Sonido } from './sonido';

// En una pantalla angosta (celular) la oficina crece hacia arriba, con pisos, para verla entera.
const CELULAR = '(max-width: 700px)';
const CLAVE_IDIOMA = 'pets-office:lang';
const EN_TOQUE = ['pointerdown', 'keydown', 'touchstart'];

// El idioma: el que eligió la persona en esta página; si no, el de --lang; si no, el del navegador; si no, inglés.
const delNavegador = (): Idioma => {
  for (const l of navigator.languages ?? [navigator.language]) {
    const i = elegir(l);
    if (i) return i;
  }
  return 'en';
};

export function App() {
  const [foto, setFoto] = useState<EstadoOficina | null>(null);
  const [conectado, setConectado] = useState(false);
  const [sel, setSel] = useState<string | undefined>();
  const [ocultar, setOcultar] = useState(() => leer('pets-office:ocultar') === '1');
  const [angosto, setAngosto] = useState(() => matchMedia(CELULAR).matches);
  const [sinLlave, setSinLlave] = useState(false);
  const [elegido, setElegido] = useState(() => elegir(leer(CLAVE_IDIOMA)));
  const lang: Idioma = elegido ?? elegir(foto?.idioma) ?? delNavegador();
  cambiarIdioma(lang);
  const ficha = useRef<HTMLElement>(null);
  // v4: la mascota y los accesorios que eligió la persona (sin elegir nada, la foto pasa tal cual)
  const [personal, setPersonal] = useState<Personal>(() => leerPersonal(leer(CLAVE_PERSONAL)));
  const [panel, setPanel] = useState(false);
  // v4: el sonido, apagado al abrir salvo que la persona lo haya prendido antes
  const sonido = useRef(new Sonido(prendidoGuardado(leer(CLAVE_SONIDO))));
  const [conSonido, setConSonido] = useState(sonido.current.prendido);
  // v5: en el celular los controles viven en un menú lateral (☰)
  const [menu, setMenu] = useState<EstadoMenu>('cerrado');
  const botonMenu = useRef<HTMLButtonElement>(null);
  const fotoAntes = useRef<EstadoOficina | null>(null);
  // Con "ocultar", el dibujo, la tele y la ficha ven la foto con alias ("Project 1", "Agent 2"), siempre los mismos.
  const alias = useRef(new Alias());
  const vista = useMemo(() => {
    const p = foto && aplicar(foto, personal);
    return p && ocultar ? anonimizar(p, alias.current) : p;
  }, [foto, ocultar, lang, personal]);
  // v5: el CEO también se viste
  // v5 (puesto): con "ocultar", el puesto escrito no se ve (puede llevar un nombre), como el de las cuentas en privado.ts
  const ceo = useMemo(() => {
    const a = aspectoCeo(personal);
    return ocultar ? { animal: a.animal, accesorios: a.accesorios } : a;
  }, [personal, ocultar]);

  useEffect(() => {
    if (!foto) return;
    sonido.current.avisar(eventos(fotoAntes.current, foto));
    fotoAntes.current = foto;
  }, [foto]);
  const cambiarPersonal = (p: Personal) => {
    setPersonal(p);
    guardar(CLAVE_PERSONAL, JSON.stringify(p));
  };
  // El sonido espera el primer toque de la persona en esta visita (clic, tecla o toque), aunque lo guardado diga "prendido".
  useEffect(() => {
    const armar = () => {
      sonido.current.armar();
      for (const e of EN_TOQUE) removeEventListener(e, armar, true);
    };
    for (const e of EN_TOQUE) addEventListener(e, armar, true);
    return () => {
      for (const ev of EN_TOQUE) removeEventListener(ev, armar, true);
    };
  }, []);
  const alternarSonido = () => {
    const s = sonido.current;
    s.armar();
    s.prendido = !s.prendido;
    setConSonido(s.prendido);
    guardar(CLAVE_SONIDO, s.prendido ? '1' : '0');
    // al prenderlo, una campanita: así se sabe que suena (y el navegador deja sonar tras el clic)
    if (s.prendido) s.tocar('empieza');
  };

  // Si Pets Office se reinició con --host, la llave cambió: se avisa y se queda la última foto (hasta abrir el enlace nuevo).
  useEffect(
    () =>
      conectar({
        foto: (j) => (setFoto(JSON.parse(j)), setSinLlave(false)),
        conectado: setConectado,
        sinLlave: () => (setSinLlave(true), setConectado(false)),
      }),
    [],
  );

  useEffect(() => {
    const mq = matchMedia(CELULAR);
    const cambio = () => setAngosto(mq.matches);
    mq.addEventListener('change', cambio);
    return () => mq.removeEventListener('change', cambio);
  }, []);

  useEffect(() => guardar('pets-office:ocultar', ocultar ? '1' : '0'), [ocultar]);
  // si la pantalla se ensancha con el menú abierto (girar el celular), el menú se va
  useEffect(() => {
    if (!angosto) setMenu('cerrado');
  }, [angosto]);
  const cerrarMenu = () => setMenu((m) => (m === 'abierto' ? 'cerrando' : m));
  const menuCerrado = () => {
    setMenu('cerrado');
    // el foco vuelve al ☰, salvo que ya esté en otro lado (el panel de personalización que se abrió desde el menú)
    const a = document.activeElement;
    if (!a || a === document.body || !a.isConnected || a.closest('.menu-panel')) botonMenu.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const elegirIdioma = (i: Idioma) => {
    setElegido(i);
    guardar(CLAVE_IDIOMA, i);
  };

  // En el celular la ficha queda debajo: al tocar una mascota se baja hasta ella; "← La oficina" vuelve arriba.
  const seleccionar = (id: string | undefined) => {
    setSel(id);
    if (angosto && id) requestAnimationFrame(() => ficha.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const volver = () => {
    setSel(undefined);
    if (angosto) scrollTo({ top: 0, behavior: 'smooth' });
  };

  const avisoLlave = t('llaveCambio');
  if (!vista) return <div className="cargando">{sinLlave ? `🔑 ${avisoLlave}` : t('abriendo')}</div>;
  const agente = vista.agentes.find((a) => a.id === sel);
  const conMenu = angosto && menu !== 'cerrado';
  // mientras el menú está abierto, lo de atrás no recibe foco ni toques (el panel es el único diálogo)
  const atras = angosto && menu === 'abierto';
  return (
    <div className={conMenu ? 'app con-menu' : 'app'} data-menu={conMenu ? menu : undefined}>
      {angosto ? (
        // v5: en el celular, solo el ☰, el nombre y el punto de conexión; lo demás está en el menú
        <header className="cabecera-celular" inert={atras}>
          <button ref={botonMenu} className="boton-menu" onClick={() => setMenu('abierto')} aria-label={t('menuAbrir')} title={t('menuAbrir')} aria-haspopup="dialog" aria-expanded={menu === 'abierto'} aria-controls="menu-panel">
            <span aria-hidden="true" />
          </button>
          <h1>🐾 Pets Office</h1>
          <span className={conectado ? 'punto ok' : 'punto'} role="img" aria-label={conectado ? t('enVivo') : t('sinConexion')} title={conectado ? t('enVivo') : t('sinConexion')} />
        </header>
      ) : (
        <header>
          <h1>🐾 Pets Office</h1>
          <span className={conectado ? 'punto ok' : 'punto'} title={conectado ? t('enVivo') : t('sinConexion')} />
          <span className="tenue">{conectado ? t('enVivo') : t('reconectando')} · {t('soloMira')}</span>
          <button className="boton personalizar" onClick={() => setPanel(true)} aria-haspopup="dialog">
            <Mini animal="gato" tam={20} /> {t('personalizar')}
          </button>
          <button className={conSonido ? 'boton sonido prendido' : 'boton sonido'} onClick={alternarSonido} aria-pressed={conSonido} title={conSonido ? t('sonidoApagar') : t('sonidoPrender')} aria-label={conSonido ? t('sonidoApagar') : t('sonidoPrender')}>
            {conSonido ? '🔊' : '🔇'} <span className="etiqueta-sonido">{t('sonido')}</span>
          </button>
          <label className="interruptor">
            <input type="checkbox" checked={ocultar} onChange={(e) => setOcultar(e.target.checked)} /> {t('ocultar')}
          </label>
          <label className="idioma" title={t('idioma')}>
            🌐{' '}
            <select aria-label={t('idioma')} value={lang} onChange={(e) => elegirIdioma(e.target.value as Idioma)}>
              {IDIOMAS.map((i) => (
                <option key={i} value={i}>{NOMBRE_IDIOMA[i]}</option>
              ))}
            </select>
          </label>
        </header>
      )}
      {sinLlave && <p className="alerta aviso-llave">🔑 {avisoLlave} {t('ultimaFoto')}</p>}
      <main inert={atras}>
        <Oficina foto={vista} seleccionado={sel} onSeleccionar={seleccionar} angosto={angosto} lang={lang} navidad={!!personal.navidad} ceo={ceo} />
        <aside ref={ficha}>
          {agente && <button className="volver" onClick={volver}>{t('volver')}</button>}
          <Ficha foto={vista} agente={agente} ocultar={ocultar} onSeleccionar={seleccionar} />
        </aside>
      </main>
      {conMenu && (
        <Menu
          estado={menu}
          cerrar={cerrarMenu}
          cerrado={menuCerrado}
          conectado={conectado}
          conSonido={conSonido}
          alternarSonido={alternarSonido}
          ocultar={ocultar}
          setOcultar={setOcultar}
          navidad={!!personal.navidad}
          personalizar={() => (setMenu('cerrando'), setPanel(true))}
          lang={lang}
          elegirIdioma={elegirIdioma}
        />
      )}
      {panel && foto && <Personalizar cuentas={foto.cuentas} nombres={vista.cuentas.map((c) => c.nombre)} personal={personal} cambiar={cambiarPersonal} cerrar={() => setPanel(false)} ocultar={ocultar} />}
    </div>
  );
}

// localStorage puede fallar (modo privado, datos bloqueados): la página sigue igual sin él.
function leer(k: string): string | null {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function guardar(k: string, v: string) {
  try {
    localStorage.setItem(k, v);
  } catch {
    // sin almacenamiento: no se recuerda, y nada más
  }
}
