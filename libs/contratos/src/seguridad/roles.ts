import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { RolToken } from './token';
import type {
  PeticionAutenticada,
  UsuarioAutenticado,
} from './usuario-autenticado';

/** Código de error de la API cuando el rol no tiene permiso. */
export const CODIGO_ROL_NO_PERMITIDO = 'ROL_NO_PERMITIDO';

const CLAVE_ROLES = 'roles';

/**
 * Roles que pueden usar un controlador o un método. Va siempre con
 * `@UseGuards(AutenticacionGuard, RolesGuard)`, en ese orden.
 */
export const Roles = (...roles: RolToken[]) => SetMetadata(CLAVE_ROLES, roles);

/**
 * Responde 403 si el rol del token no está entre los de `@Roles(...)`. Un
 * endpoint sin `@Roles` no deja pasar a nadie: así, si a alguien se le olvida
 * ponerlo, el endpoint queda cerrado y no abierto a cualquiera con token.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexto: ExecutionContext): boolean {
    const permitidos = this.reflector.getAllAndOverride<RolToken[] | undefined>(
      CLAVE_ROLES,
      [contexto.getHandler(), contexto.getClass()],
    );
    const { usuario } = contexto
      .switchToHttp()
      .getRequest<PeticionAutenticada>();
    if (usuario && permitidos?.includes(usuario.rol)) {
      return true;
    }
    throw new ForbiddenException({
      codigo: CODIGO_ROL_NO_PERMITIDO,
      mensaje: 'Tu rol no tiene permiso para esta operación',
    });
  }
}

/** Parámetro de controlador con el usuario que dejó `AutenticacionGuard`. */
export const UsuarioActual = createParamDecorator(
  (_dato: unknown, contexto: ExecutionContext): UsuarioAutenticado => {
    const { usuario } = contexto
      .switchToHttp()
      .getRequest<PeticionAutenticada>();
    if (!usuario) {
      // Solo pasa si el controlador olvidó AutenticacionGuard: es un fallo nuestro.
      throw new Error('@UsuarioActual() necesita AutenticacionGuard');
    }
    return usuario;
  },
);
