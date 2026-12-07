// El kardex en el lenguaje de Cupo (ver docs/dominio/lenguaje-ubicuo.md).
export type EstadoDeMateria = 'APROBADA' | 'REPROBADA' | 'ABANDONADA' | 'CONVALIDADA';

export interface MateriaCursada {
  sigla: string; // con guion: SIS-111
  nota: number;
  estado: EstadoDeMateria;
  gestion: string;
}

export class Kardex {
  constructor(readonly materias: MateriaCursada[]) {}

  // Una materia convalidada cuenta como aprobada (reglamento de traspasos).
  siglasAprobadas(): string[] {
    return this.materias.filter((m) => m.estado === 'APROBADA' || m.estado === 'CONVALIDADA').map((m) => m.sigla);
  }
}
