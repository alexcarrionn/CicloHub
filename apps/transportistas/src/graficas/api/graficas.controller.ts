import {
  Controller,
  Get,
  Header,
  Req,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import type { UsuarioSesion } from '../../autenticacion/api/sesion';
import { SesionGuard } from '../../autenticacion/api/sesion.guard';
import { ActividadNoDisponibleError } from '../../actividad/dominio/actividad-no-disponible.error';
import { ServicioGraficas } from '../aplicacion/servicio-graficas';
import type { DatosGraficas } from '../dominio/datos-graficas';

/** Datos de las gráficas del transportista autenticado (E3-179). */
@Controller('mis-datos')
@UseGuards(SesionGuard)
export class GraficasController {
  constructor(private readonly servicio: ServicioGraficas) {}

  @Get('datos')
  @Header('Cache-Control', 'no-store')
  async datos(@Req() peticion: Request): Promise<DatosGraficas> {
    // El guard ya ha comprobado que hay usuario en la sesión.
    const { id } = peticion.session.usuario as UsuarioSesion;
    try {
      return await this.servicio.consultar(id);
    } catch (error) {
      if (error instanceof ActividadNoDisponibleError) {
        throw new ServiceUnavailableException();
      }
      throw error;
    }
  }
}
