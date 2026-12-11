// Tipos compartidos entre el servidor y la página.

export type TipoCli = 'claude' | 'codex' | 'gemini';

export type Estado =
  | 'trabajando' // está usando una herramienta (comando, archivo…)
  | 'pensando' // el modelo está generando su siguiente paso
  | 'esperando' // terminó su turno y espera a la persona
  | 'termino' // terminó su encargo (se va al café)
  | 'sin_cupo'; // se quedó sin cupo (duerme en su mesa)

export interface Paso {
  ts: string; // ISO
  etiqueta: string; // qué fue: una clave de verbos.ts (v_comando, v_dijo…, la traduce la página) o el nombre de la herramienta
  texto: string; // el detalle, tal cual: "npm test", "src/a.ts", lo que dijo
}

/** La última herramienta falló: cuál (como en Paso.etiqueta), qué dijo y, si es un comando de Codex, con qué código salió. */
export interface Falla {
  etiqueta: string;
  texto?: string;
  codigo?: number;
}

export interface Cupo {
  usadoPct: number; // 0-100
  renueva?: string; // ISO
  texto?: string; // el mensaje tal cual, si lo hay
}

export interface Agente {
  id: string;
  cuenta: string; // nombre de la cuenta ("Claude", "Claude B", "Codex")
  cuentaId: string;
  tipo: TipoCli;
  padre?: string; // id del agente que lo lanzó
  apodo?: string; // nombre que le dio su jefe (Codex: agent_nickname)
  proyecto: string; // nombre de la carpeta de trabajo ('' si no se sabe: la página dice "sin proyecto")
  cwd?: string;
  rama?: string;
  modelo?: string;
  estado: Estado;
  ultimaActividad: string; // ISO
  herramienta?: string;
  detalle?: string; // el comando o el archivo
  encargo?: string; // el primer pedido que recibió
  descripcion?: string; // la descripción con la que lo lanzaron (subagentes)
  ultimoMensaje?: string;
  desde?: string; // ISO: cuándo empezó el encargo actual (el último pedido)
  error?: Falla; // la última herramienta falló (un comando con error, por ejemplo)
  racha?: number; // cuántas ediciones de archivos seguidas lleva, contando desde la última
  pasos: Paso[];
  cupo?: Cupo;
  fuente: string; // archivo del que sale todo esto
}

export interface CuentaVista {
  id: string;
  nombre: string;
  tipo: TipoCli;
  mascota: string;
  carpeta: string;
  /** Lo que eligió la persona en la página (gorro, bufanda…); el servidor nunca lo manda. */
  accesorios?: string[];
  /** v5: el puesto que escribió la persona en la página ("Revisor"); el servidor nunca lo manda. */
  puesto?: string;
}

export interface EstadoOficina {
  generado: string;
  /** El idioma pedido con --lang (la página lo usa si la persona no eligió otro). */
  idioma?: string;
  cuentas: CuentaVista[];
  agentes: Agente[];
}
