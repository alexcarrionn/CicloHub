import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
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
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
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
import { ServicioDevoluciones } from '../aplicacion/servicio-devoluciones';
import { AlquilerMapper } from './alquiler.mapper';
import { AlquilerResponseDto } from './dto/alquiler-response.dto';
import { CrearAlquilerRequestDto } from './dto/crear-alquiler-request.dto';
import { DevolucionResponseDto } from './dto/devolucion-response.dto';
import { DevolverAlquilerRequestDto } from './dto/devolver-alquiler-request.dto';
import { ErrorAlquilerHttpMapper } from './error-alquiler-http.mapper';
import { ErrorDevolucionHttpMapper } from './error-devolucion-http.mapper';

@ApiTags('alquileres')
@ApiBearerAuth(ESQUEMA_JWT)
@Controller('alquileres')
@UseGuards(AutenticacionGuard, RolesGuard)
export class AlquileresController {
  constructor(
    private readonly servicio: ServicioAlquileres,
    private readonly devoluciones: ServicioDevoluciones,
  ) {}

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
      'ALQUILER_ACTIVO, BICICLETA_NO_DISPONIBLE, LIMITE_USO_DIARIO o LIMITE_USO_SEMANAL',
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

  @Post(':id/devolucion')
  @HttpCode(HttpStatus.OK)
  @Roles('USUARIO')
  @ApiOperation({
    summary: 'Devuelve la bici de un alquiler activo en una estación (E3-72)',
  })
  @ApiOkResponse({ type: DevolucionResponseDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'VALIDACION o DATOS_DEVOLUCION_NO_VALIDOS',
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
    description:
      'ALQUILER_ACTIVO_NO_ENCONTRADO: «No tienes ningún alquiler activo», o ESTACION_NO_ENCONTRADA',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description:
      'ESTACION_LLENA: «La estación está llena» (el alquiler sigue con 2 horas extra), ESTACION_DADA_DE_BAJA o BICICLETA_NO_DEVOLVIBLE',
  })
  @ApiServiceUnavailableResponse({
    type: ErrorResponseDto,
    description: 'ESTACIONES_NO_DISPONIBLES',
  })
  async devolver(
    @Param('id', new ParseUUIDPipe({ version: '4' })) alquilerId: string,
    @Body() datos: DevolverAlquilerRequestDto,
    @Req() peticion: Request,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<DevolucionResponseDto> {
    const resultado = await this.devoluciones.devolver({
      alquilerId,
      usuarioId: usuario.usuarioId,
      gestorId: usuario.gestorId ?? '',
      estacionId: datos.estacionId,
      descripcionAveria:
        datos.averiada === true ? datos.descripcion : undefined,
      // AutenticacionGuard ya ha comprobado que es «Bearer <token>»
      credencial: (peticion.headers.authorization ?? '').split(' ')[1] ?? '',
    });
    if (resultado.isLeft()) {
      throw ErrorDevolucionHttpMapper.aHttp(resultado.value);
    }
    return AlquilerMapper.aDtoDevolucion(resultado.value);
  }
}
