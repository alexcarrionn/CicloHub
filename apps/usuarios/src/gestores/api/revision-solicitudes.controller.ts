import {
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
} from '@app/contratos';
import { ServicioRevisionSolicitudes } from '../aplicacion/servicio-revision-solicitudes';
import { AutorizacionSolicitudResponseDto } from './dto/autorizacion-solicitud-response.dto';
import { SolicitudAltaResponseDto } from './dto/solicitud-alta-response.dto';
import { ErrorRevisionHttpMapper } from './error-revision-http.mapper';
import { SolicitudAltaMapper } from './solicitud-alta.mapper';

/**
 * Revisión de las solicitudes de alta (E3-85). Solo para el admin. El POST de
 * `/solicitudes-alta`, que es público, está en `SolicitudesAltaController`.
 */
@ApiTags('solicitudes-alta')
@ApiBearerAuth(ESQUEMA_JWT)
@ApiUnauthorizedResponse({
  type: ErrorResponseDto,
  description: 'NO_AUTENTICADO: falta el token o no es válido',
})
@ApiForbiddenResponse({
  type: ErrorResponseDto,
  description: 'ROL_NO_PERMITIDO: solo para el admin',
})
@Controller('solicitudes-alta')
@UseGuards(AutenticacionGuard, RolesGuard)
@Roles('ADMIN')
export class RevisionSolicitudesController {
  constructor(private readonly servicio: ServicioRevisionSolicitudes) {}

  @Get()
  @ApiOperation({
    summary: 'Lista las solicitudes pendientes, de la más antigua a la última',
  })
  @ApiOkResponse({ type: SolicitudAltaResponseDto, isArray: true })
  async listarPendientes(): Promise<SolicitudAltaResponseDto[]> {
    const pendientes = await this.servicio.listarPendientes();
    return pendientes.map((solicitud) => SolicitudAltaMapper.aDto(solicitud));
  }

  /** 200 y no 201: el recurso que cambia es la solicitud, que ya existía. */
  @Post(':id/autorizacion')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Autoriza la solicitud: crea el gestor con su plan y su cuenta',
  })
  @ApiOkResponse({ type: AutorizacionSolicitudResponseDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'El id no es un UUID',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'SOLICITUD_NO_ENCONTRADA',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description:
      'SOLICITUD_YA_REVISADA, o SOLICITUD_DUPLICADA si ya hay una cuenta con su email',
  })
  async autorizar(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AutorizacionSolicitudResponseDto> {
    const resultado = await this.servicio.autorizar(id);
    if (resultado.isLeft()) {
      throw ErrorRevisionHttpMapper.aHttp(resultado.value);
    }
    return SolicitudAltaMapper.aDtoAutorizacion(resultado.value);
  }

  @Post(':id/rechazo')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rechaza la solicitud. No se crea ningún gestor' })
  @ApiOkResponse({ type: SolicitudAltaResponseDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'El id no es un UUID',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'SOLICITUD_NO_ENCONTRADA',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'SOLICITUD_YA_REVISADA',
  })
  async rechazar(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SolicitudAltaResponseDto> {
    const resultado = await this.servicio.rechazar(id);
    if (resultado.isLeft()) {
      throw ErrorRevisionHttpMapper.aHttp(resultado.value);
    }
    return SolicitudAltaMapper.aDto(resultado.value);
  }
}
