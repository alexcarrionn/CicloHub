import {
  Body,
  Controller,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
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
import type { Request, Response } from 'express';
import { ServicioAlquileres } from '../aplicacion/servicio-alquileres';
import { AlquilerMapper } from './alquiler.mapper';
import { AlquilerResponseDto } from './dto/alquiler-response.dto';
import { CrearAlquilerRequestDto } from './dto/crear-alquiler-request.dto';
import { ErrorAlquilerHttpMapper } from './error-alquiler-http.mapper';

@ApiTags('alquileres')
@ApiBearerAuth(ESQUEMA_JWT)
@Controller('alquileres')
@UseGuards(AutenticacionGuard, RolesGuard)
export class AlquileresController {
  constructor(private readonly servicio: ServicioAlquileres) {}

  @Post()
  @Roles('USUARIO')
  @ApiOperation({ summary: 'Inicia un alquiler de una bicicleta disponible' })
  @ApiCreatedResponse({
    type: AlquilerResponseDto,
    headers: {
      Location: {
        description: 'URL del alquiler creado',
        schema: { type: 'string' },
      },
    },
  })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'VALIDACION o DATOS_ALQUILER_NO_VALIDOS',
  })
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
    description: 'BICICLETA_NO_ENCONTRADA: no existe o es de otro gestor',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description:
      'BICICLETA_NO_DISPONIBLE, LIMITE_USO_DIARIO o LIMITE_USO_SEMANAL',
  })
  async crear(
    @Body() datos: CrearAlquilerRequestDto,
    @Req() peticion: Request,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Res() respuesta: Response,
  ): Promise<void> {
    const resultado = await this.servicio.alquilar({
      bicicletaId: datos.bicicletaId,
      usuarioId: usuario.usuarioId,
      gestorId: usuario.gestorId ?? '',
    });
    if (resultado.isLeft()) {
      throw ErrorAlquilerHttpMapper.aHttp(resultado.value);
    }

    const dto = AlquilerMapper.aDto(resultado.value);
    const location = `${peticion.protocol}://${peticion.get('host')}${peticion.path}/${dto.id}`;
    respuesta.status(HttpStatus.CREATED).location(location).json(dto);
  }
}
