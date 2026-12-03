import { Injectable } from '@nestjs/common';
import { HistorialAcademico } from '../aplicacion/historial-academico';
import { EstadoDeMateria, Kardex } from '../dominio/kardex';
import { SistemaAcademicoClient } from './sistema-academico.client';

// CAPA ANTICORRUPCIÓN (Evans): el ÚNICO lugar de Cupo que conoce el modelo del sistema académico legado.
//   Afuera (legado): CSV con ';', códigos sin guion (20231001, SIS111), estados abreviados (APROB, CONV…)
//   Adentro (Cupo):  el lenguaje ubicuo (2023-1001, SIS-111, APROBADA, CONVALIDADA…)
// Si el legado manda algo que no conocemos, fallamos aquí, con un mensaje claro, en lugar de dejarlo pasar.

const ESTADOS: Record<string, EstadoDeMateria> = {
  APROB: 'APROBADA',
  REPROB: 'REPROBADA',
  ABAND: 'ABANDONADA',
  CONV: 'CONVALIDADA',
};

export function codigoParaElLegado(codigoEstudiante: string): string {
  return codigoEstudiante.replace(/-/g, ''); // 2023-1001 -> 20231001
}

export function siglaDeCupo(siglaDelLegado: string): string {
  const partes = /^([A-Z]{3})(\d{3})$/.exec(siglaDelLegado); // SIS111 -> SIS-111
  if (!partes) {
    throw new Error(`Sigla del sistema académico no reconocida: "${siglaDelLegado}"`);
  }
  return `${partes[1]}-${partes[2]}`;
}

export function estadoDeCupo(estadoDelLegado: string): EstadoDeMateria {
  const estado = ESTADOS[estadoDelLegado];
  if (!estado) {
    throw new Error(`Estado del sistema académico no reconocido: "${estadoDelLegado}"`);
  }
  return estado;
}

// COD_EST;SIGLA;NOTA;ESTADO;GESTION
export function traducirKardex(csv: string): Kardex {
  const materias = csv
    .trim()
    .split('\n')
    .slice(1)
    .filter((linea) => linea.trim().length > 0)
    .map((linea) => {
      const [, sigla, nota, estado, gestion] = linea.split(';');
      return { sigla: siglaDeCupo(sigla), nota: Number(nota), estado: estadoDeCupo(estado), gestion };
    });
  return new Kardex(materias);
}

@Injectable()
export class SistemaAcademicoAcl implements HistorialAcademico {
  constructor(private readonly cliente: SistemaAcademicoClient) {}

  async kardexDe(codigoEstudiante: string): Promise<Kardex> {
    return traducirKardex(await this.cliente.kardexCsv(codigoParaElLegado(codigoEstudiante)));
  }
}
