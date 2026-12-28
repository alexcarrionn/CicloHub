import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  AutenticacionGuard,
  ErrorResponseDto,
  ESQUEMA_JWT,
  Roles,
  RolesGuard,
  RUTA_INTERNA_DEVOLUCIONES,
  UsuarioActual,
} from '@app/contratos';
import type { UsuarioAutenticado } from '@app/contratos';
import { ServicioDevoluciones } from '../aplicacion/servicio-devoluciones';
import { BiciMapper } from './bicicletas.mapper';
import { BicicletaResponseDto } from './dto/bici-response.dto';
import { OcuparAnclajeRequestDto } from './dto/ocupar-anclaje.dto';
import { ErrorDevolucionesHttpMapper } from './error-devoluciones-http.mapper';

/**
 * Ruta interna que llama prestamos al devolver una bici (E3-72). La pasarela no
 * la reenvía. prestamos manda el token del usuario: el gestor sale de él, así
 * que solo se tocan sus bicis y sus estaciones.
 */
@ApiTags('interno')
@ApiBearerAuth(ESQUEMA_JWT)
@Controller(RUTA_INTERNA_DEVOLUCIONES)
@UseGuards(AutenticacionGuard, RolesGuard)
export class DevolucionesController {
  constructor(private readonly servicio: ServicioDevoluciones) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @Roles('USUARIO')
  @ApiOperation({
    summary:
      'Ancla la bici devuelta en un anclaje libre de la estación (uso interno de prestamos)',
  })
  @ApiOkResponse({ type: BicicletaResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'VALIDACION' })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'NO_AUTENTICADO',
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: 'ROL_NO_PERMITIDO',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'BICICLETA_NO_ENCONTRADA o ESTACION_NO_ENCONTRADA',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description:
      'ESTACION_LLENA: «La estación está llena», BICICLETA_NO_ALQUILADA, ESTACION_DADA_DE_BAJA o DEVOLUCION_ANULADA',
  })
  async ocupar(
    @Body() datos: OcuparAnclajeRequestDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<BicicletaResponseDto> {
    const resultado = await this.servicio.ocuparAnclaje({
      intentoId: datos.intentoId,
      gestorId: usuario.gestorId ?? '',
      usuarioId: usuario.usuarioId,
      bicicletaId: datos.bicicletaId,
      estacionId: datos.estacionId,
      averiada: datos.averiada,
    });
    if (resultado.isLeft()) {
      throw ErrorDevolucionesHttpMapper.aHttp(resultado.value);
    }
    return BiciMapper.aDto(resultado.value);
  }
}
