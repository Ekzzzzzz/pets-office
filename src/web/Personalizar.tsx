// v4: el panel "Hazla tuya": la mascota y los accesorios de cada cuenta, y el paquete navideño.
import { useEffect, useRef, useState } from 'react';

import type { CuentaVista } from '../server/tipos';
import { type Clave, t } from './i18n';
import { claveDe, elegirMascota, LISTA_ACCESORIOS, NADA, type Personal, ponerAccesorio, ponerNavidad, quitarNavidad } from './personal';
import { rolDe } from './plano';
import { MASCOTAS, sprite } from './sprites';

/** Una mascota dibujada en chico (con sus accesorios), para los botones del panel. */
function Mini({ animal, rol, accesorios, tam = 48 }: { animal: string; rol: string; accesorios: readonly string[]; tam?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, tam, tam);
    ctx.drawImage(sprite(animal, 0, rol, false, 0, accesorios), 0, 0, tam, tam);
  }, [animal, rol, accesorios.join(','), tam]);
  return <canvas ref={ref} width={tam} height={tam} className="mini" aria-hidden="true" />;
}

const ICONO: Record<string, string> = { gorroNavidad: '🎅', bufanda: '🧣', sueter: '🎄', gorro: '🧶', audifonos: '🎧', corbatin: '🎀' };

interface Props {
  /** Las cuentas de verdad (sin elección aplicada): la mascota de siempre sale de aquí. */
  cuentas: CuentaVista[];
  /** Los nombres que se muestran (con "ocultar", los alias), en el mismo orden que `cuentas`. */
  nombres?: string[];
  personal: Personal;
  cambiar: (p: Personal) => void;
  cerrar: () => void;
}

export function Personalizar({ cuentas, nombres, personal, cambiar, cerrar }: Props) {
  const [cual, setCual] = useState(() => (cuentas[0] ? claveDe(cuentas[0]) : ''));
  const panel = useRef<HTMLDivElement>(null);
  const claves = cuentas.map(claveDe);
  const cuenta = cuentas.find((c) => claveDe(c) === cual) ?? cuentas[0];

  useEffect(() => {
    panel.current?.focus();
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && cerrar();
    addEventListener('keydown', tecla);
    return () => removeEventListener('keydown', tecla);
  }, []);

  // El botón sigue a la decoración (lucecitas y arbolito): quitarle una bufanda a mano no la deja prendida sin salida.
  const navidad = !!personal.navidad;
  const eleccion = cuenta ? personal.cuentas[claveDe(cuenta)] : undefined;
  const mascota = cuenta ? (eleccion?.mascota ?? cuenta.mascota) : '';
  const puestos = eleccion?.accesorios ?? [];
  const rol = cuenta ? rolDe(cuenta, cuentas) : 'ninguno';

  return (
    <div className="velo" onClick={(e) => e.target === e.currentTarget && cerrar()}>
      <div className="personal" role="dialog" aria-modal="true" aria-labelledby="titulo-personal" tabIndex={-1} ref={panel}>
        <div className="personal-cabeza">
          <h2 id="titulo-personal">🎨 {t('personalizar')}</h2>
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

        {!cuenta ? (
          <p className="tenue">{t('p_sinCuentas')}</p>
        ) : (
          <>
            <div className="pestanas" role="tablist">
              {cuentas.map((c, i) => (
                <button key={c.id} role="tab" aria-selected={claveDe(c) === claveDe(cuenta)} className={claveDe(c) === claveDe(cuenta) ? 'pestana activa' : 'pestana'} onClick={() => setCual(claveDe(c))}>
                  <Mini animal={personal.cuentas[claveDe(c)]?.mascota ?? c.mascota} rol={rolDe(c, cuentas)} accesorios={personal.cuentas[claveDe(c)]?.accesorios ?? []} tam={32} />
                  {nombres?.[i] ?? c.nombre}
                </button>
              ))}
            </div>

            <h3>{t('p_mascota')}</h3>
            <div className="opciones">
              {(MASCOTAS[cuenta.tipo] ?? [cuenta.mascota]).map((m) => (
                <button key={m} className={m === mascota ? 'opcion activa' : 'opcion'} aria-pressed={m === mascota} onClick={() => cambiar(elegirMascota(personal, claveDe(cuenta), m === cuenta.mascota ? undefined : m))}>
                  <Mini animal={m} rol={rol} accesorios={puestos} />
                  <span>{t(`m_${m}` as Clave)}</span>
                </button>
              ))}
            </div>

            <h3>{t('p_accesorios')}</h3>
            <div className="opciones">
              {LISTA_ACCESORIOS.map((a) => {
                const puesto = puestos.includes(a);
                return (
                  <button key={a} className={puesto ? 'opcion activa' : 'opcion'} aria-pressed={puesto} onClick={() => cambiar(ponerAccesorio(personal, claveDe(cuenta), a, !puesto))}>
                    <Mini animal={mascota} rol={rol} accesorios={[a]} />
                    <span>
                      {ICONO[a]} {t(`a_${a}` as Clave)}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        <div className="personal-pie">
          <button className="enlace" onClick={() => cambiar(NADA)}>{t('p_original')}</button>
          <button className="listo" onClick={cerrar}>{t('p_cerrar')}</button>
        </div>
      </div>
    </div>
  );
}
