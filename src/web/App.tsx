import { useEffect, useMemo, useRef, useState } from 'react';

import type { EstadoOficina } from '../server/tipos';
import { conectar } from './conexion';
import { Ficha } from './Ficha';
import { cambiarIdioma, elegir, type Idioma, IDIOMAS, NOMBRE_IDIOMA, t } from './i18n';
import { Oficina } from './Oficina';
import { Alias, anonimizar } from './privado';

// En una pantalla angosta (celular) la oficina crece hacia arriba, con pisos, para verla entera.
const CELULAR = '(max-width: 700px)';
const CLAVE_IDIOMA = 'pets-office:lang';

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
  // Con "ocultar", el dibujo, la tele y la ficha ven la foto con alias ("Project 1", "Agent 2"), siempre los mismos.
  const alias = useRef(new Alias());
  const vista = useMemo(() => (foto && ocultar ? anonimizar(foto, alias.current) : foto), [foto, ocultar, lang]);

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
  return (
    <div className="app">
      <header>
        <h1>🐾 Pets Office</h1>
        <span className={conectado ? 'punto ok' : 'punto'} title={conectado ? t('enVivo') : t('sinConexion')} />
        <span className="tenue">{conectado ? t('enVivo') : t('reconectando')} · {t('soloMira')}</span>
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
      {sinLlave && <p className="alerta aviso-llave">🔑 {avisoLlave} {t('ultimaFoto')}</p>}
      <main>
        <Oficina foto={vista} seleccionado={sel} onSeleccionar={seleccionar} angosto={angosto} lang={lang} />
        <aside ref={ficha}>
          {agente && <button className="volver" onClick={volver}>{t('volver')}</button>}
          <Ficha foto={vista} agente={agente} ocultar={ocultar} onSeleccionar={seleccionar} />
        </aside>
      </main>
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
