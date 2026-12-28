import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import type { UsuarioSesion } from '../../autenticacion/api/sesion';
import { ServicioEstaciones } from '../aplicacion/servicio-estaciones';

/**
 * Solo deja recoger y dejar bicis en estaciones en las que se está inscrito.
 * La ruta lleva el id de la estación en `:estacionId`, y el guard va detrás de
 * `SesionGuard`: `@UseGuards(SesionGuard, EstacionInscritaGuard)`.
 */
@Injectable()
export class EstacionInscritaGuard implements CanActivate {
  constructor(private readonly servicio: ServicioEstaciones) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const peticion = contexto
      .switchToHttp()
      .getRequest<Request<{ estacionId: string }>>();
    const { id } = peticion.session.usuario as UsuarioSesion;
    if (!(await this.servicio.estaInscrito(id, peticion.params.estacionId))) {
      throw new ForbiddenException();
    }
    return true;
  }
}
