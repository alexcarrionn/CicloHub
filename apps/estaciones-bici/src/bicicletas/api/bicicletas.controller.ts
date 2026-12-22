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
import type { Request, Response } from 'express';
import {
  AutenticacionGuard,
  ErrorResponseDto,
  ESQUEMA_JWT,
  Roles,
  RolesGuard,
  UsuarioActual,
} from '@app/contratos';
import type { UsuarioAutenticado } from '@app/contratos';
import { ServicioBicicletas } from '../aplicacion/servicio-bicicletas';
import { BiciMapper } from './bicicletas.mapper';
import { BicicletaResponseDto } from './dto/bici-response.dto';
import { CrearBicicletaRequestDto } from './dto/crear-bici.dto';
import { ErrorHttpMapper } from './error-http.mapper';

@ApiTags('bicicletas')
@ApiBearerAuth(ESQUEMA_JWT)
@Controller('bicicletas')
@UseGuards(AutenticacionGuard, RolesGuard)
export class BicicletasController {
  constructor(private readonly servicio: ServicioBicicletas) {}

  @Post()
  @Roles('GESTOR')
  @ApiOperation({ summary: 'Da de alta una bicicleta del gestor autenticado' })
  @ApiCreatedResponse({
    type: BicicletaResponseDto,
    headers: {
      Location: {
        description: 'URL de la bicicleta creada',
        schema: { type: 'string' },
      },
    },
  })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'VALIDACION (con los campos que fallan) o MODELO_NO_VALIDO',
  })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'NO_AUTENTICADO',
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description:
      'ROL_NO_PERMITIDO o LIMITE_BICICLETAS: ha llegado al máximo de su plan',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'ESTACION_NO_ENCONTRADA: no existe o es de otro gestor',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description:
      'ESTACION_SIN_HUECOS: no tiene anclajes operativos y libres, o ESTACION_DADA_DE_BAJA',
  })
  async crear(
    @Body() datos: CrearBicicletaRequestDto,
    // La petición solo hace falta para montar el Location.
    @Req() peticion: Request,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Res() respuesta: Response,
  ): Promise<void> {
    // Primero llamamos a dar de alta con el id de la estacion, el modelo y el gestor Id
    const resultado = await this.servicio.darDeAlta({
      estacionId: datos.estacionId,
      modelo: datos.modelo,
      gestorId: usuario.gestorId ?? '',
    });
    // Si hay algun error entonces lo mostramos
    if (resultado.isLeft()) {
      throw ErrorHttpMapper.aHttp(resultado.value);
    }
    // Si no hay error devolvemos la bici creada
    const bici = BiciMapper.aDto(resultado.value);
    const url = `${peticion.protocol}://${peticion.get('host')}${peticion.path}/${bici.id}`;
    respuesta.status(HttpStatus.CREATED).location(url).json(bici);
  }
}
