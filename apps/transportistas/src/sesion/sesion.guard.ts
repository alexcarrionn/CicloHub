import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { PeticionConSesion } from './transportista-en-sesion';

/**
 * Deja pasar solo si hay un transportista en la sesión. Si no, lanza 401 y el
 * filtro `RedirigirAlLoginFilter` lo convierte en una redirección al login.
 */
@Injectable()
export class SesionGuard implements CanActivate {
  canActivate(contexto: ExecutionContext): boolean {
    const peticion = contexto.switchToHttp().getRequest<PeticionConSesion>();
    if (!peticion.session?.transportista) {
      throw new UnauthorizedException();
    }
    return true;
  }
}
