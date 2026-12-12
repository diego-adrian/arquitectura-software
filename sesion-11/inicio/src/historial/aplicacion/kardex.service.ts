import { Inject, Injectable } from '@nestjs/common';
import { UsuariosRepositorio } from '../../usuarios/usuarios.repositorio';
import { HISTORIAL, HistorialAcademico } from './historial-academico';

// Capa de negocio: el kardex del estudiante, ya traducido por la capa anticorrupción.
@Injectable()
export class KardexService {
  constructor(
    private readonly usuarios: UsuariosRepositorio,
    @Inject(HISTORIAL) private readonly historial: HistorialAcademico,
  ) {}

  async kardexDe(estudianteId: string) {
    const usuario = this.usuarios.buscarPorId(estudianteId);
    const kardex = await this.historial.kardexDe(usuario.codigo);
    return { codigo: usuario.codigo, nombre: usuario.nombre, materias: kardex.materias };
  }
}
