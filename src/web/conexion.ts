// La conexión con el servidor: la llave (si Pets Office está abierta a la red) y la foto en vivo (/api/eventos).
// Sin cookie: la llave llega en el enlace después del # y se guarda en localStorage, que es solo de esta
// dirección y este puerto (una cookie se mandaría también a cualquier otro servicio de la misma IP o nombre).
const CLAVE = 'pets-office:llave';
const CABECERA = 'X-Pets-Office-Key'; // la misma que espera servidor.ts

/** Toma la llave del enlace (#llave=…), la guarda y la borra de la barra de direcciones; si no viene, la guardada. */
export function tomarLlave(): string | undefined {
  const enlace = new URLSearchParams(location.hash.slice(1)).get('llave');
  if (enlace) {
    try {
      localStorage.setItem(CLAVE, enlace);
    } catch {
      // sin almacenamiento: sirve mientras la página esté abierta
    }
    history.replaceState(null, '', location.pathname + location.search);
    return enlace;
  }
  try {
    return localStorage.getItem(CLAVE) ?? undefined;
  } catch {
    return undefined;
  }
}

/** Separa los eventos completos de lo que llegó del stream ("data: …\n\n"); lo que queda a medias, para la próxima vez. */
export function separarEventos(texto: string): { datos: string[]; resto: string } {
  const partes = texto.split(/\r?\n\r?\n/);
  const resto = partes.pop() ?? '';
  const datos = partes
    .map((ev) => ev.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(l.startsWith('data: ') ? 6 : 5)).join('\n'))
    .filter(Boolean);
  return { datos, resto };
}

/**
 * Escucha con la llave del enlace (o la guardada). Si se abre un enlace nuevo en la misma pestaña, solo cambia el #
 * y la página no se vuelve a cargar: se toma esa llave, se limpia la barra de direcciones y se vuelve a conectar.
 */
export function conectar(o: Oyente): () => void {
  let cortar = escuchar(tomarLlave(), o);
  const alCambiar = () => {
    if (!new URLSearchParams(location.hash.slice(1)).has('llave')) return;
    cortar();
    cortar = escuchar(tomarLlave(), o);
  };
  addEventListener('hashchange', alCambiar);
  return () => {
    removeEventListener('hashchange', alCambiar);
    cortar();
  };
}

interface Oyente {
  foto: (json: string) => void;
  conectado: (si: boolean) => void;
  sinLlave: () => void;
}

/**
 * Escucha /api/eventos con fetch (EventSource no deja mandar la llave en una cabecera) y se reconecta sola.
 * Con 401, la llave ya no sirve (Pets Office se reinició): avisa y deja de intentar. Devuelve con qué cortar.
 */
export function escuchar(llave: string | undefined, o: Oyente): () => void {
  const corte = new AbortController();
  const headers: Record<string, string> = llave ? { [CABECERA]: llave } : {};
  (async () => {
    while (!corte.signal.aborted) {
      try {
        const r = await fetch('/api/eventos', { headers, signal: corte.signal, cache: 'no-store' });
        if (r.status === 401) return o.sinLlave();
        if (!r.ok || !r.body) throw new Error(String(r.status));
        const lector = r.body.getReader();
        const decodificar = new TextDecoder();
        let resto = '';
        for (;;) {
          const { value, done } = await lector.read();
          if (done) break;
          const { datos, resto: r2 } = separarEventos(resto + decodificar.decode(value, { stream: true }));
          resto = r2;
          for (const d of datos) {
            o.foto(d);
            o.conectado(true);
          }
        }
      } catch {
        // se cortó o no hubo respuesta: se vuelve a intentar
      }
      if (corte.signal.aborted) return;
      o.conectado(false);
      await new Promise((ok) => setTimeout(ok, 3000));
    }
  })();
  return () => corte.abort();
}
