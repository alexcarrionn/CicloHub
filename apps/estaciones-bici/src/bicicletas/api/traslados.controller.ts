import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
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
  UsuarioActual,
} from '@app/contratos';
import type { UsuarioAutenticado } from '@app/contratos';
import { ServicioTraslados } from '../aplicacion/servicio-traslados';
import { BiciMapper } from './bicicletas.mapper';
import { BicicletaResponseDto } from './dto/bici-response.dto';
import { EntregarBicicletaRequestDto } from './dto/entregar-bici.dto';
import { RecogerBicicletaRequestDto } from './dto/recoger-bici.dto';
import { PasoPorEstacionResponseDto } from './dto/paso-por-estacion-response.dto';
import { ErrorTrasladosHttpMapper } from './error-traslados-http.mapper';
import { PasoPorEstacionMapper } from './paso-por-estacion.mapper';

/**
 * Llevar bicis de una estación a otra (E3-132). Lo hacen el gestor con sus
 * bicis y sus estaciones, y la app de transportistas con su cuenta
 * TRANSPORTISTA (E3-89, E3-91).
 */
@ApiTags('bicicletas')
@ApiBearerAuth(ESQUEMA_JWT)
@Controller('bicicletas')
@UseGuards(AutenticacionGuard, RolesGuard)
@ApiUnauthorizedResponse({
  type: ErrorResponseDto,
  description: 'NO_AUTENTICADO',
})
@ApiForbiddenResponse({
  type: ErrorResponseDto,
  description: 'ROL_NO_PERMITIDO',
})
export class TrasladosController {
  constructor(private readonly servicio: ServicioTraslados) {}

  @Post(':id/recogida')
  @HttpCode(HttpStatus.OK)
  // La app de transportistas entra con su cuenta TRANSPORTISTA (E3-89, E3-91).
  @Roles('GESTOR', 'TRANSPORTISTA')
  @ApiOperation({
    summary: 'Recoge una bici: pasa a EN_TRANSITO y deja libre su anclaje',
  })
  @ApiOkResponse({ type: BicicletaResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'VALIDACION' })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'BICICLETA_NO_ENCONTRADA: no existe o es de otro gestor',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description:
      'BICICLETA_NO_DISPONIBLE (alquilada, en tránsito, de baja…), BICICLETA_NO_ANCLADA o BICICLETA_EN_OTRA_ESTACION',
  })
  async recoger(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: RecogerBicicletaRequestDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<BicicletaResponseDto> {
    const resultado = await this.servicio.recoger({
      gestorId: usuario.gestorId ?? '',
      bicicletaId: id,
      estacionId: datos.estacionId,
    });
    if (resultado.isLeft()) {
      throw ErrorTrasladosHttpMapper.aHttp(resultado.value);
    }
    return BiciMapper.aDto(resultado.value);
  }

  @Post(':id/entrega')
  @HttpCode(HttpStatus.OK)
  // La app de transportistas entra con su cuenta TRANSPORTISTA (E3-89, E3-91).
  @Roles('GESTOR', 'TRANSPORTISTA')
  @ApiOperation({
    summary:
      'Deja una bici EN_TRANSITO en la estación de destino: vuelve a DISPONIBLE',
  })
  @ApiOkResponse({ type: BicicletaResponseDto })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'VALIDACION' })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'BICICLETA_NO_ENCONTRADA o ESTACION_NO_ENCONTRADA',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description:
      'BICICLETA_NO_EN_TRANSITO, ESTACION_LLENA: «La estación está llena» o ESTACION_DADA_DE_BAJA',
  })
  async entregar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: EntregarBicicletaRequestDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<BicicletaResponseDto> {
    const resultado = await this.servicio.entregar({
      gestorId: usuario.gestorId ?? '',
      bicicletaId: id,
      estacionId: datos.estacionId,
      usuarioId: usuario.usuarioId,
    });
    if (resultado.isLeft()) {
      throw ErrorTrasladosHttpMapper.aHttp(resultado.value);
    }
    return BiciMapper.aDto(resultado.value);
  }

  @Get(':id/historial')
  @Roles('GESTOR')
  @ApiOperation({
    summary:
      'Estaciones por las que ha pasado la bici, desde la del alta hasta la última',
  })
  @ApiOkResponse({ type: PasoPorEstacionResponseDto, isArray: true })
  @ApiBadRequestResponse({ type: ErrorResponseDto, description: 'VALIDACION' })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'BICICLETA_NO_ENCONTRADA: no existe o es de otro gestor',
  })
  async historial(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<PasoPorEstacionResponseDto[]> {
    const resultado = await this.servicio.historial({
      gestorId: usuario.gestorId ?? '',
      bicicletaId: id,
    });
    if (resultado.isLeft()) {
      throw ErrorTrasladosHttpMapper.aHttp(resultado.value);
    }
    return resultado.value.map((paso) => PasoPorEstacionMapper.aDto(paso));
  }
}
