import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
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
import { VistaIncidencias } from '../aplicacion/vista-incidencias';
import { IncidenciaResponseDto } from './dto/incidencia-response.dto';
import { ListarIncidenciasRequestDto } from './dto/listar-incidencias-request.dto';
import { IncidenciaMapper } from './incidencia.mapper';

/**
 * Consulta de incidencias (E3-113). Lee del modelo de lectura, así que una
 * incidencia recién creada puede tardar un momento en aparecer.
 */
@ApiTags('incidencias')
@ApiBearerAuth(ESQUEMA_JWT)
@Controller('incidencias')
@UseGuards(AutenticacionGuard, RolesGuard)
export class IncidenciasController {
  constructor(private readonly vista: VistaIncidencias) {}

  @Get()
  @Roles('GESTOR')
  @ApiOperation({
    summary: 'Lista las incidencias del gestor, de la más reciente a la última',
  })
  @ApiOkResponse({ type: IncidenciaResponseDto, isArray: true })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'VALIDACION: el estado o el tipo no existen, o el filtro no está admitido',
  })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'NO_AUTENTICADO: falta el token o no es válido',
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: 'ROL_NO_PERMITIDO: solo para el gestor',
  })
  async listar(
    @Query() { estado, tipo }: ListarIncidenciasRequestDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<IncidenciaResponseDto[]> {
    const incidencias = await this.vista.listarDeGestor(
      usuario.gestorId ?? '',
      { estado, tipo },
    );
    return incidencias.map((incidencia) => IncidenciaMapper.aDto(incidencia));
  }
}
