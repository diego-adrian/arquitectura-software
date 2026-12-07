// Puerto: cobrar la matrícula (contexto Pagos). La inscripción no sabe quién cobra ni cómo.
export const COBROS = 'COBROS';

export interface Cobros {
  cobrar(estudianteId: string, monto: number, glosa: string, gestion: string): Promise<{ id: string }>;
}
