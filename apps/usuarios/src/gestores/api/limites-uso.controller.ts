import { Controller, Get, Patch, Body, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
} from '@nestjs/swagger';
import {
  AutenticacionGuard,
  ESQUEMA_JWT,
  Roles,
  RolesGuard,
  UsuarioActual,
  type UsuarioAutenticado,
} from '@app/contratos';
import { ServicioLimitesUso } from '../aplicacion/servicio-limites-uso';
import { LimitesUsoResponseDto } from './dto/limites-uso-response.dto';
import { ActualizarLimitesUsoRequestDto } from './dto/actualizar-limites-uso-request.dto';
import { LimitesUsoMapper } from './limites-uso.mapper';
import { ErrorLimitesHttpMapper } from './error-limites-http.mapper';

@ApiTags('limites-uso')
@ApiBearerAuth(ESQUEMA_JWT)
@ApiUnauthorizedResponse({ description: 'No autenticado o token inválido.' })
@ApiForbiddenResponse({ description: 'Rol insuficiente.' })
@Controller('limites-uso')
@UseGuards(AutenticacionGuard, RolesGuard)
@Roles('GESTOR')
export class LimitesUsoController {
  constructor(private readonly servicioLimitesUso: ServicioLimitesUso) {}

  @Get()
  @ApiOperation({ summary: 'Consultar límites de uso del gestor' })
  @ApiResponse({ status: 200, type: LimitesUsoResponseDto })
  async consultar(
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<LimitesUsoResponseDto> {
    const resultado = await this.servicioLimitesUso.consultar(
      usuario.gestorId!,
    );
    if (resultado.isLeft()) {
      throw ErrorLimitesHttpMapper.aHttp(resultado.value);
    }
    return LimitesUsoMapper.aDto(resultado.value);
  }

  @Patch()
  @ApiOperation({ summary: 'Cambiar límites de uso del gestor' })
  @ApiResponse({ status: 200, type: LimitesUsoResponseDto })
  async cambiar(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() dto: ActualizarLimitesUsoRequestDto,
  ): Promise<LimitesUsoResponseDto> {
    const resultado = await this.servicioLimitesUso.cambiar(
      usuario.gestorId!,
      dto,
    );
    if (resultado.isLeft()) {
      throw ErrorLimitesHttpMapper.aHttp(resultado.value);
    }
    return LimitesUsoMapper.aDto(resultado.value);
  }
}
