import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import './sesion';

/** Protege las rutas privadas: `@UseGuards(SesionGuard)` en el controlador. */
@Injectable()
export class SesionGuard implements CanActivate {
  canActivate(contexto: ExecutionContext): boolean {
    const peticion = contexto.switchToHttp().getRequest<Request>();
    if (!peticion.session.usuario) {
      // SesionFilter la convierte en una redirección al login.
      throw new UnauthorizedException();
    }
    return true;
  }
}
