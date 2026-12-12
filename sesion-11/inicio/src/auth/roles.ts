import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Sesion } from './sesiones';

const ROLES = 'roles';

// En un handler: @Roles('director') @UseGuards(RolesGuard)
// La autorización se decide en el SERVIDOR. Que el frontend esconda un botón no protege nada.
export const Roles = (...roles: string[]) => SetMetadata(ROLES, roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexto: ExecutionContext): boolean {
    const permitidos = this.reflector.getAllAndOverride<string[]>(ROLES, [contexto.getHandler(), contexto.getClass()]) ?? [];
    const sesion: Sesion | undefined = contexto.switchToHttp().getRequest().sesion;
    if (!sesion || !permitidos.includes(sesion.rol)) {
      throw new ForbiddenException('No tienes permiso para ver esto');
    }
    return true;
  }
}
