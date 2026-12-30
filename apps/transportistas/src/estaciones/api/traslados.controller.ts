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
import { ZONA_HORARIA_CICLOHUB } from '../../compartido/zona-horaria';
import { crearModeloIdioma } from '../../idioma';
import { ActividadNoDisponibleError } from '../../actividad/dominio/actividad-no-disponible.error';
import { ServicioTrasladosConEstaciones } from '../aplicacion/servicio-traslados-con-estaciones';

const LOCALE: Readonly<Record<'es' | 'en', string>> = {
  es: 'es-ES',
  en: 'en-GB',
};

function transportistaIdDe(peticion: Request): string {
  return (peticion.session.usuario as UsuarioSesion).id;
}

@Controller()
@UseGuards(SesionGuard)
export class TrasladosController {
  constructor(private readonly servicio: ServicioTrasladosConEstaciones) {}

  @Get('traslados')
  @Header('Cache-Control', 'no-store')
  @Render('traslados')
  async consultar(
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ) {
    const modelo = crearModeloIdioma(peticion);
    try {
      const traslados = await this.servicio.consultar(
        transportistaIdDe(peticion),
      );
      return {
        ...modelo,
        titulo: modelo.textos.traslados,
        actividadDisponible: true,
        traslados: traslados.map((traslado) => ({
          ...traslado,
          fechaISO: traslado.fecha.toISOString(),
          fechaTexto: new Intl.DateTimeFormat(LOCALE[modelo.idioma], {
            dateStyle: 'medium',
            timeZone: ZONA_HORARIA_CICLOHUB,
          }).format(traslado.fecha),
        })),
      };
    } catch (error) {
      if (
        error instanceof ActividadNoDisponibleError ||
        error instanceof ServiceUnavailableException
      ) {
        respuesta.status(HttpStatus.SERVICE_UNAVAILABLE);
        return {
          ...modelo,
          titulo: modelo.textos.traslados,
          actividadDisponible: false,
          traslados: [],
        };
      }
      throw error;
    }
  }
}
