import {
  Body,
  Controller,
  Delete,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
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
  ApiParam,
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
import { CambiarEstadoBicicletaRequestDto } from './dto/cambiar-estado-bicicleta-request.dto';
import { CrearBicicletaRequestDto } from './dto/crear-bici.dto';
import { DarDeBajaBicicletaRequestDto } from './dto/dar-de-baja-bicicleta-request.dto';
import { ErrorEstadoBiciHttpMapper } from './error-estado-bici-http.mapper';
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

  @Patch(':id/estado')
  @Roles('GESTOR')
  @ApiOperation({
    summary: 'Vuelve a poner DISPONIBLE una bici reparada (E3-111)',
  })
  @ApiParam({ name: 'id', description: 'Id de la bicicleta' })
  @ApiOkResponse({
    type: BicicletaResponseDto,
    description: 'La bicicleta, ya DISPONIBLE',
  })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'VALIDACION: solo se admite DISPONIBLE, o el id no es un UUID',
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
      'BICICLETA_EN_USO: «La bicicleta está en uso», BICICLETA_YA_DISPONIBLE, BICICLETA_DADA_DE_BAJA o BICICLETA_NO_ANCLADA',
  })
  async cambiarEstado(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    // Solo se valida: el único estado que admite es DISPONIBLE
    @Body() _datos: CambiarEstadoBicicletaRequestDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<BicicletaResponseDto> {
    const resultado = await this.servicio.marcarReparada({
      // Sale siempre del token. Si falta, no encuentra ninguna bicicleta.
      gestorId: usuario.gestorId ?? '',
      bicicletaId: id,
    });
    if (resultado.isLeft()) {
      throw ErrorEstadoBiciHttpMapper.aHttp(resultado.value);
    }
    return BiciMapper.aDto(resultado.value);
  }

  @Delete(':id')
  @Roles('GESTOR')
  @ApiOperation({
    summary:
      'Da de baja una bici con su motivo y libera su anclaje: queda en estado BAJA (E3-111)',
  })
  @ApiParam({ name: 'id', description: 'Id de la bicicleta' })
  @ApiOkResponse({
    type: BicicletaResponseDto,
    description: 'La bicicleta, ya en estado BAJA',
  })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'VALIDACION, MOTIVO_NO_VALIDO: vacío o de más de 500 caracteres, o el id no es un UUID',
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
      'BICICLETA_EN_USO: «La bicicleta está en uso», o BICICLETA_DADA_DE_BAJA',
  })
  async darDeBaja(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() datos: DarDeBajaBicicletaRequestDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<BicicletaResponseDto> {
    const resultado = await this.servicio.darDeBaja({
      // Sale siempre del token. Si falta, no encuentra ninguna bicicleta.
      gestorId: usuario.gestorId ?? '',
      bicicletaId: id,
      motivo: datos.motivo,
    });
    if (resultado.isLeft()) {
      throw ErrorEstadoBiciHttpMapper.aHttp(resultado.value);
    }
    return BiciMapper.aDto(resultado.value);
  }
}
