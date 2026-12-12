import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Sesion } from './sesiones';

// La ÚNICA verificación de sesión del sistema.
// Desde la Sesión 9 el token es un JWT firmado: cualquier instancia de Cupo que tenga el secreto lo puede
// verificar, sin buscarlo en la memoria de nadie.
@Injectable()
export class SesionGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const peticion = contexto.switchToHttp().getRequest();
    const [tipo, token] = (peticion.headers.authorization ?? '').split(' ');
    if (tipo !== 'Bearer' || !token) {
      throw new UnauthorizedException('Sesión inválida');
    }
    try {
      const datos = await this.jwt.verifyAsync<{ sub: string; rol: string }>(token);
      const sesion: Sesion = { id: datos.sub, rol: datos.rol };
      peticion.sesion = sesion; // la deja disponible para @SesionActual()
      return true;
    } catch {
      throw new UnauthorizedException('Sesión inválida');
    }
  }
}
