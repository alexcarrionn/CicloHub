import {
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import type { UsuarioSesion } from '../../autenticacion/api/sesion';
import { SesionGuard } from '../../autenticacion/api/sesion.guard';
import type { Either } from '../../compartido/dominio/either';
import { EstacionInscritaGuard } from '../../estaciones/api/estacion-inscrita.guard';
import { crearModeloIdioma } from '../../idioma';
import { ServicioTraslados } from '../aplicacion/servicio-traslados';
import type { BiciEnTransito } from '../dominio/bici-en-transito';
import type { ErrorTraslado } from '../dominio/errores/error-traslado';
import {
  aRespuestaTraslado,
  RespuestaTrasladoDto,
} from './bici-en-transito.dto';
import { ErrorTrasladoHttpMapper } from './error-traslado-http.mapper';
import { NoInscritoFilter } from './no-inscrito.filter';

/**
 * Recoger y dejar bicis (E3-91). Los botones del detalle de la estación
 * (E3-90) llaman a estas rutas con axios y pintan la lista que devuelven. Sin
 * sesión, el `SesionFilter` de E3-88 responde 401 en JSON. Solo se opera en
 * estaciones en las que se está inscrito: lo comprueba `EstacionInscritaGuard`
 * (E3-89), y su 403 sale como `NO_INSCRITO`.
 */
@Controller('estaciones/:estacionId/bicis/:bicicletaId')
@UseGuards(SesionGuard, EstacionInscritaGuard)
@UseFilters(NoInscritoFilter)
export class TrasladosController {
  constructor(private readonly servicio: ServicioTraslados) {}

  @Post('recogida')
  @HttpCode(HttpStatus.OK)
  async recoger(
    @Param('estacionId', ParseUUIDPipe) estacionId: string,
    @Param('bicicletaId', ParseUUIDPipe) bicicletaId: string,
    @Req() peticion: Request,
  ): Promise<RespuestaTrasladoDto> {
    const resultado = await this.servicio.recoger({
      transportistaId: TrasladosController.transportistaDe(peticion),
      estacionId,
      bicicletaId,
    });
    return TrasladosController.responder(resultado, peticion);
  }

  @Post('entrega')
  @HttpCode(HttpStatus.OK)
  async dejar(
    @Param('estacionId', ParseUUIDPipe) estacionId: string,
    @Param('bicicletaId', ParseUUIDPipe) bicicletaId: string,
    @Req() peticion: Request,
  ): Promise<RespuestaTrasladoDto> {
    const resultado = await this.servicio.dejar({
      transportistaId: TrasladosController.transportistaDe(peticion),
      estacionId,
      bicicletaId,
    });
    return TrasladosController.responder(resultado, peticion);
  }

  /** El guard ya ha comprobado que hay usuario en la sesión. */
  private static transportistaDe(peticion: Request): string {
    return (peticion.session.usuario as UsuarioSesion).id;
  }

  private static responder(
    resultado: Either<ErrorTraslado, BiciEnTransito[]>,
    peticion: Request,
  ): RespuestaTrasladoDto {
    if (resultado.isLeft()) {
      const { idioma } = crearModeloIdioma(peticion);
      throw ErrorTrasladoHttpMapper.aHttp(resultado.value, idioma);
    }
    return aRespuestaTraslado(resultado.value);
  }
}
