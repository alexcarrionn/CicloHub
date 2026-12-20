import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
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
import { ErrorResponseDto, ESQUEMA_JWT } from '@app/contratos';
import { JwtGuard } from '../../seguridad/jwt.guard';
import type { PeticionAutenticada } from '../../seguridad/peticion-autenticada';
import { Roles } from '../../seguridad/roles.decorator';
import { RolesGuard } from '../../seguridad/roles.guard';
import { ServicioTraslados } from '../aplicacion/servicio-traslados';
import { BiciMapper } from './bicicletas.mapper';
import { BicicletaResponseDto } from './dto/bici-response.dto';
import { EntregarBicicletaRequestDto } from './dto/entregar-bici.dto';
import { PasoPorEstacionResponseDto } from './dto/paso-por-estacion-response.dto';
import { ErrorTrasladosHttpMapper } from './error-traslados-http.mapper';
import { PasoPorEstacionMapper } from './paso-por-estacion.mapper';

/**
 * Llevar bicis de una estación a otra (E3-132). Por ahora lo hace el gestor
 * con sus bicis y sus estaciones; el rol de transportista llegará con E3-88.
 */
@ApiTags('bicicletas')
@ApiBearerAuth(ESQUEMA_JWT)
@Controller('bicicletas')
@UseGuards(JwtGuard, RolesGuard)
@ApiUnauthorizedResponse({
  type: ErrorResponseDto,
  description: 'NO_AUTENTICADO',
})
@ApiForbiddenResponse({ type: ErrorResponseDto, description: 'SIN_PERMISOS' })
export class TrasladosController {
  constructor(private readonly servicio: ServicioTraslados) {}

  @Post(':id/recogida')
  @HttpCode(HttpStatus.OK)
  @Roles('GESTOR')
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
      'BICICLETA_NO_DISPONIBLE (alquilada, en tránsito, de baja…) o BICICLETA_NO_ANCLADA',
  })
  async recoger(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() peticion: PeticionAutenticada,
  ): Promise<BicicletaResponseDto> {
    const resultado = await this.servicio.recoger({
      gestorId: peticion.usuario.gestorId ?? '',
      bicicletaId: id,
    });
    if (resultado.isLeft()) {
      throw ErrorTrasladosHttpMapper.aHttp(resultado.value);
    }
    return BiciMapper.aDto(resultado.value);
  }

  @Post(':id/entrega')
  @HttpCode(HttpStatus.OK)
  @Roles('GESTOR')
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
      'BICICLETA_NO_EN_TRANSITO o ESTACION_LLENA: «La estación está llena»',
  })
  async entregar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: EntregarBicicletaRequestDto,
    @Req() peticion: PeticionAutenticada,
  ): Promise<BicicletaResponseDto> {
    const resultado = await this.servicio.entregar({
      gestorId: peticion.usuario.gestorId ?? '',
      bicicletaId: id,
      estacionId: datos.estacionId,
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
    @Req() peticion: PeticionAutenticada,
  ): Promise<PasoPorEstacionResponseDto[]> {
    const resultado = await this.servicio.historial({
      gestorId: peticion.usuario.gestorId ?? '',
      bicicletaId: id,
    });
    if (resultado.isLeft()) {
      throw ErrorTrasladosHttpMapper.aHttp(resultado.value);
    }
    return resultado.value.map((paso) => PasoPorEstacionMapper.aDto(paso));
  }
}
