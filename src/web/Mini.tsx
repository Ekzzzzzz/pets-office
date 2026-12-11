import { useEffect, useRef } from 'react';

import { sprite } from './sprites';

const SIN_ACCESORIOS: readonly string[] = [];

/**
 * Una mascota dibujada en chico (con sus accesorios), para los botones del panel.
 * v5: también la vitrina, con `tam={16}`: el sprite de la oficina tal cual, y el CSS lo agranda en píxeles nítidos.
 */
export function Mini({ animal, tono = 0, accesorios = SIN_ACCESORIOS, tam = 48, clase = 'mini' }: { animal: string; tono?: number; accesorios?: readonly string[]; tam?: number; clase?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, tam, tam);
    ctx.drawImage(sprite(animal, tono, false, 0, accesorios), 0, 0, tam, tam);
  }, [animal, tono, accesorios.join(','), tam]);
  return <canvas ref={ref} width={tam} height={tam} className={clase} aria-hidden="true" />;
}
