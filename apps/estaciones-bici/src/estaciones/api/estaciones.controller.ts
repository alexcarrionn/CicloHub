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
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { ErrorResponseDto, ESQUEMA_JWT } from '@app/contratos';
import { JwtGuard } from '../../seguridad/jwt.guard';
import type { PeticionAutenticada } from '../../seguridad/peticion-autenticada';
import { Roles } from '../../seguridad/roles.decorator';
import { RolesGuard } from '../../seguridad/roles.guard';
import { ServicioEstaciones } from '../aplicacion/servicio-estaciones';
import { CrearEstacionRequestDto } from './dto/crear-estacion-request.dto';
import { EstacionResponseDto } from './dto/estacion-response.dto';
import { ErrorHttpMapper } from './error-http.mapper';
import { EstacionMapper } from './estacion.mapper';

@ApiTags('estaciones')
@ApiBearerAuth(ESQUEMA_JWT)
@Controller('estaciones')
@UseGuards(JwtGuard, RolesGuard)
export class EstacionesController {
  constructor(private readonly servicio: ServicioEstaciones) {}

  @Post()
  @Roles('GESTOR')
  @ApiOperation({ summary: 'Da de alta una estación del gestor autenticado' })
  @ApiCreatedResponse({
    type: EstacionResponseDto,
    headers: {
      Location: {
        description: 'URL de la estación creada',
        schema: { type: 'string' },
      },
    },
  })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'VALIDACION (con los campos que fallan), DIRECCION_NO_VALIDA, COORDENADAS_NO_VALIDAS o CAPACIDAD_NO_VALIDA',
  })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'NO_AUTENTICADO',
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: 'SIN_PERMISOS o GESTOR_NECESARIO',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'ESTACION_DUPLICADA: ya tiene otra a menos de 50 metros',
  })
  async crear(
    @Body() datos: CrearEstacionRequestDto,
    @Req() peticion: PeticionAutenticada,
    @Res() respuesta: Response,
  ): Promise<void> {
    const resultado = await this.servicio.darDeAlta({
      nombre: datos.nombre,
      codigoPostal: datos.codigoPostal,
      latitud: datos.latitud,
      longitud: datos.longitud,
      capacidad: datos.capacidad,
      // Sale siempre del token. Si falta, el dominio rechaza el alta.
      gestorId: peticion.usuario.gestorId ?? '',
    });
    if (resultado.isLeft()) {
      throw ErrorHttpMapper.aHttp(resultado.value);
    }

    const estacion = EstacionMapper.aDto(resultado.value);
    const url = `${peticion.protocol}://${peticion.get('host')}${peticion.path}/${estacion.id}`;
    respuesta.status(HttpStatus.CREATED).location(url).json(estacion);
  }
}
