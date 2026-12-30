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
import { ActividadNoDisponibleError } from '../../actividad/dominio/actividad-no-disponible.error';
import { crearModeloIdioma } from '../../idioma';
import { ServicioGraficas } from '../aplicacion/servicio-graficas';
import type { DatosGraficas } from '../dominio/datos-graficas';
import {
  aDatosGraficasResponseDto,
  type DatosGraficasResponseDto,
} from './datos-graficas-response.dto';
import { prepararGraficasVista } from './graficas-vista.mapper';

function transportistaIdDe(peticion: Request): string {
  return (peticion.session.usuario as UsuarioSesion).id;
}

/** Gráficas de actividad del transportista autenticado (E3-93). */
@Controller('mis-datos')
@UseGuards(SesionGuard)
export class GraficasController {
  constructor(private readonly servicio: ServicioGraficas) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @Render('mis-datos')
  async ver(
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
  ) {
    const modelo = crearModeloIdioma(peticion);
    const datos = await this.obtenerDatos(transportistaIdDe(peticion));
    if (datos === null) {
      respuesta.status(HttpStatus.SERVICE_UNAVAILABLE);
      return {
        ...modelo,
        titulo: modelo.textos.misDatos,
        datosDisponibles: false,
        datosGraficasJson: '',
        resumenTraslados: '',
        resumenOcupacion: '',
        ocupacion: null,
      };
    }
    const vista = prepararGraficasVista(datos, modelo.idioma, modelo.textos);
    return {
      ...modelo,
      titulo: modelo.textos.misDatos,
      datosDisponibles: true,
      datosGraficasJson: vista.datosJson,
      resumenTraslados: vista.resumenTraslados,
      resumenOcupacion: vista.resumenOcupacion,
      ocupacion: datos.ocupacion,
    };
  }

  @Get('datos')
  @Header('Cache-Control', 'no-store')
  async datos(
    @Req() peticion: Request,
  ): Promise<DatosGraficasResponseDto> {
    const datos = await this.obtenerDatos(transportistaIdDe(peticion));
    if (datos === null) {
      throw new ServiceUnavailableException();
    }
    return aDatosGraficasResponseDto(datos);
  }

  private async obtenerDatos(
    transportistaId: string,
  ): Promise<DatosGraficas | null> {
    try {
      return await this.servicio.consultar(transportistaId);
    } catch (error) {
      if (
        error instanceof ActividadNoDisponibleError ||
        error instanceof ServiceUnavailableException
      ) {
        return null;
      }
      throw error;
    }
  }
}
