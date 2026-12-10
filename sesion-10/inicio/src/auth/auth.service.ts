import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsuariosRepositorio } from '../usuarios/usuarios.repositorio';

// Capa de negocio: iniciar sesión. Devuelve un JWT firmado que vence en 2 horas.
@Injectable()
export class AuthService {
  constructor(
    private readonly usuarios: UsuariosRepositorio,
    private readonly jwt: JwtService,
  ) {}

  async login(codigo: string, password: string) {
    const usuario = this.usuarios.buscarPorCredenciales(codigo, password);
    if (!usuario) {
      throw new UnauthorizedException('Código o contraseña incorrectos');
    }

    const token = await this.jwt.signAsync({ sub: usuario.id, rol: usuario.rol });

    return {
      token,
      usuario: { id: usuario.id, codigo: usuario.codigo, nombre: usuario.nombre, rol: usuario.rol, tipo: usuario.tipo },
    };
  }
}
