// Puerto: cobrar la matrícula (contexto Pagos). La inscripción no sabe quién cobra ni cómo.
export const COBROS = 'COBROS';

export interface Cobros {
  cobrar(estudianteId: string, monto: number, glosa: string, gestion: string, idempotencia: string): Promise<{ id: string }>;
}

// En el lenguaje de Inscripción: "ahora no se puede cobrar, pero no es culpa del estudiante".
export class CobroNoDisponible extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = 'CobroNoDisponible';
  }
}
