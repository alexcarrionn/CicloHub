import {
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Render,
  Req,
  Res,
  ServiceUnavailableException,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { UsuarioSesion } from '../../autenticacion/api/sesion';
import { SesionGuard } from '../../autenticacion/api/sesion.guard';
import { comoTexto } from '../../compartido/api/como-texto';
import { crearModeloIdioma } from '../../idioma';
import { ServicioEstaciones } from '../aplicacion/servicio-estaciones';
import { ServicioDetalleEstacion } from '../aplicacion/servicio-detalle-estacion';
import type { ListadoEstaciones } from '../dominio/listado-estaciones';
import { EstacionVistaMapper } from './estacion-vista.mapper';
import { EstacionInscritaGuard } from './estacion-inscrita.guard';
import { ErroresEstacionesFilter } from './errores-estaciones.filter';
import { ActividadNoDisponibleError } from '../../actividad/dominio/actividad-no-disponible.error';

/** El guard ya ha comprobado que hay usuario en la sesión. */
function idDe(peticion: Request): string {
  return (peticion.session.usuario as UsuarioSesion).id;
}

/** Listado de estaciones e inscripción del transportista (E3-89). */
@Controller('estaciones')
@UseGuards(SesionGuard)
@UseFilters(ErroresEstacionesFilter)
export class EstacionesController {
  constructor(
    private readonly servicio: ServicioEstaciones,
    private readonly servicioDetalle: ServicioDetalleEstacion,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @Render('estaciones')
  async listar(
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
    @Query('buscar') buscar?: unknown,
  ) {
    const modelo = crearModeloIdioma(peticion);
    const busqueda = comoTexto(buscar).trim();
    const listadoReal = await this.pedirListado(idDe(peticion), busqueda);
    if (listadoReal === null) {
      respuesta.status(HttpStatus.SERVICE_UNAVAILABLE);
    }
    const listado =
      listadoReal === null
        ? null
        : EstacionVistaMapper.listado(listadoReal, modelo.textos);
    return {
      ...modelo,
      titulo: modelo.textos.estaciones,
      busqueda,
      listado,
      sinResultados:
        busqueda !== '' &&
        listado?.inscritas.length === 0 &&
        listado.otras.length === 0,
    };
  }

  @Get(':estacionId')
  @Header('Cache-Control', 'no-store')
  @UseGuards(EstacionInscritaGuard)
  @Render('estacion-detalle')
  async consultarDetalle(
    @Req() peticion: Request,
    @Res({ passthrough: true }) respuesta: Response,
    @Param('estacionId', new ParseUUIDPipe({ version: '4' }))
    estacionId: string,
  ) {
    const modelo = crearModeloIdioma(peticion);
    try {
      const detalleReal = await this.servicioDetalle.consultar(
        idDe(peticion),
        estacionId,
      );
      if (detalleReal === null) {
        respuesta.status(HttpStatus.NOT_FOUND);
      }
      return {
        ...modelo,
        titulo: modelo.textos.detalleEstacion,
        detalle:
          detalleReal === null
            ? null
            : EstacionVistaMapper.detalle(detalleReal, modelo.textos),
        actividadDisponible: true,
      };
    } catch (error) {
      if (
        error instanceof ActividadNoDisponibleError ||
        error instanceof ServiceUnavailableException
      ) {
        respuesta.status(HttpStatus.SERVICE_UNAVAILABLE);
        return {
          ...modelo,
          titulo: modelo.textos.detalleEstacion,
          detalle: null,
          actividadDisponible: false,
        };
      }
      throw error;
    }
  }

  @Post(':estacionId/inscripcion')
  @HttpCode(HttpStatus.NO_CONTENT)
  async inscribir(
    @Req() peticion: Request,
    @Param('estacionId') estacionId: string,
  ): Promise<void> {
    const resultado = await this.servicio.inscribir(idDe(peticion), estacionId);
    if (resultado.isLeft()) {
      throw new NotFoundException(resultado.value.errorMessage);
    }
  }

  @Delete(':estacionId/inscripcion')
  @HttpCode(HttpStatus.NO_CONTENT)
  desinscribir(
    @Req() peticion: Request,
    @Param('estacionId') estacionId: string,
  ): Promise<void> {
    return this.servicio.desinscribir(idDe(peticion), estacionId);
  }

  /** `null` si CicloHub o json-server no responden: la vista lo avisa. */
  private async pedirListado(
    transportistaId: string,
    busqueda: string,
  ): Promise<ListadoEstaciones | null> {
    try {
      return await this.servicio.listar(transportistaId, busqueda);
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        return null;
      }
      throw error;
    }
  }
}
