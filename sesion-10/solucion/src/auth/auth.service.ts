import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsuariosRepositorio } from '../usuarios/usuarios.repositorio';
import { contrasenaCorrecta } from './contrasenas';

// Capa de negocio: iniciar sesión. Devuelve un JWT firmado que vence en 2 horas.
@Injectable()
export class AuthService {
  constructor(
    private readonly usuarios: UsuariosRepositorio,
    private readonly jwt: JwtService,
  ) {}

  async login(codigo: string, password: string) {
    const usuario = this.usuarios.buscarPorCodigo(codigo);
    // El mismo mensaje si el código no existe o la contraseña está mal: no se revela qué falló
    if (!usuario || !contrasenaCorrecta(String(password ?? ''), usuario.hashContrasena)) {
      throw new UnauthorizedException('Código o contraseña incorrectos');
    }

    const token = await this.jwt.signAsync({ sub: usuario.id, rol: usuario.rol });

    return {
      token,
      usuario: { id: usuario.id, codigo: usuario.codigo, nombre: usuario.nombre, rol: usuario.rol, tipo: usuario.tipo },
    };
  }
}
