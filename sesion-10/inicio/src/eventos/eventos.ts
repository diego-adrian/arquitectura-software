// Un EVENTO cuenta algo que ya pasó, en pasado: "InscripcionConfirmada".
// Quien publica no sabe quién escucha; quien escucha no sabe quién publicó.
export const EVENTOS = 'EVENTOS';

export interface Evento {
  readonly tipo: string;
}

export type Manejador<E extends Evento> = (evento: E) => Promise<void> | void;

export interface BusDeEventos {
  publicar(evento: Evento): Promise<void>;
  suscribir<E extends Evento>(tipo: E['tipo'], manejador: Manejador<E>): void;
}
