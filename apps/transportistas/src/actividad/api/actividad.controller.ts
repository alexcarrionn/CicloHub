import {
  Controller,
  Get,
  Header,
  HttpStatus,
  Render,
  Req,
  Res,
  ServiceUnavailableException,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { UsuarioSesion } from '../../autenticacion/api/sesion';
import { SesionGuard } from '../../autenticacion/api/sesion.guard';
import { crearModeloIdioma } from '../../idioma';
import { ServicioActividadTransportista } from '../aplicacion/servicio-actividad-transportista';
import { ActividadNoDisponibleError } from '../dominio/actividad-no-disponible.error';
import type { ActividadTransportista } from '../dominio/actividad-transportista';

function transportistaIdDe(peticion: Request): string {
  return (peticion.session.usuario as UsuarioSesion).id;
}

@Controller()
@UseGuards(SesionGuard)
export class ActividadController {
  constructor(private readonly servicio: ServicioActividadTransportista) {}

  @Get('bicis-en-transito')
  @Header('Cache-Control', 'no-store')
  @Render('bicis-en-transito')
  async bicisEnTransito(
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ) {
    const actividad = await this.obtenerActividad(peticion, respuesta);
    const modelo = crearModeloIdioma(peticion);
    return {
      ...modelo,
      titulo: modelo.textos.bicisEnTransito,
      actividadDisponible: actividad !== null,
      bicisEnTransito: actividad?.bicisEnTransito ?? [],
    };
  }

  @Get('traslados')
  @Header('Cache-Control', 'no-store')
  @Render('traslados')
  async traslados(
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ) {
    const actividad = await this.obtenerActividad(peticion, respuesta);
    const modelo = crearModeloIdioma(peticion);
    const locale = modelo.idioma === 'es' ? 'es-ES' : 'en-GB';
    return {
      ...modelo,
      titulo: modelo.textos.traslados,
      actividadDisponible: actividad !== null,
      traslados:
        actividad?.traslados.map((traslado) => ({
          ...traslado,
          fechaISO: traslado.fecha.toISOString(),
          fechaTexto: new Intl.DateTimeFormat(locale, {
            dateStyle: 'medium',
            timeZone: 'UTC',
          }).format(traslado.fecha),
        })) ?? [],
    };
  }

  private async obtenerActividad(
    peticion: Request,
    respuesta: Response,
  ): Promise<ActividadTransportista | null> {
    try {
      return await this.servicio.consultar(transportistaIdDe(peticion));
    } catch (error) {
      if (
        error instanceof ActividadNoDisponibleError ||
        error instanceof ServiceUnavailableException
      ) {
        respuesta.status(HttpStatus.SERVICE_UNAVAILABLE);
        return null;
      }
      throw error;
    }
  }
}
