import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RolToken } from '@app/contratos';
import type { PeticionAutenticada } from './peticion-autenticada';
import { CLAVE_ROLES } from './roles.decorator';

/**
 * Deja pasar solo a los roles indicados con `@Roles`. Va siempre después de
 * `JwtGuard`, que es quien guarda el usuario en la petición. Si el endpoint no
 * tiene `@Roles` no pasa nadie: un olvido no puede dejarlo abierto.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexto: ExecutionContext): boolean {
    const roles =
      this.reflector.getAllAndOverride<RolToken[] | undefined>(CLAVE_ROLES, [
        contexto.getHandler(),
        contexto.getClass(),
      ]) ?? [];
    const { usuario } = contexto
      .switchToHttp()
      .getRequest<PeticionAutenticada>();

    if (!roles.includes(usuario.rol)) {
      throw new ForbiddenException({
        codigo: 'SIN_PERMISOS',
        mensaje: 'No tienes permisos para realizar esta acción',
      });
    }
    return true;
  }
}
