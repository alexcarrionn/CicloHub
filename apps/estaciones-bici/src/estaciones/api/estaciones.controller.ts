import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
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
  ApiQuery,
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
import { ServicioEstaciones } from '../aplicacion/servicio-estaciones';
import { ConsultaEstadosBicicletasAnclajes } from '../aplicacion/consulta-estados-bicicletas-anclajes';
import { ServicioEstacionesCercanas } from '../aplicacion/servicio-estaciones-cercanas';
import { ServicioResumenEstaciones } from '../aplicacion/servicio-resumen-estaciones';
import { AnclajeMapper } from './anclaje.mapper';
import { AnclajeResponseDto } from './dto/anclaje-response.dto';
import { AnclajesEstacionResponseDto } from './dto/anclajes-estacion-response.dto';
import { CambiarEstadoAnclajeRequestDto } from './dto/cambiar-estado-anclaje-request.dto';
import { BuscarEstacionesCercanasRequestDto } from './dto/buscar-estaciones-cercanas-request.dto';
import { EstacionCercanaResponseDto } from './dto/estacion-cercana-response.dto';
import { CrearEstacionRequestDto } from './dto/crear-estacion-request.dto';
import { EditarEstacionRequestDto } from './dto/editar-estacion-request.dto';
import { EstacionResponseDto } from './dto/estacion-response.dto';
import { EstacionDisponibilidadResponseDto } from './dto/estacion-disponibilidad-response.dto';
import { ErrorHttpMapper } from './error-http.mapper';
import { EstacionMapper } from './estacion.mapper';
import { EstacionCercanaMapper } from './estacion-cercana.mapper';

@ApiTags('estaciones')
@ApiBearerAuth(ESQUEMA_JWT)
@Controller('estaciones')
@UseGuards(AutenticacionGuard, RolesGuard)
export class EstacionesController {
  constructor(
    private readonly servicio: ServicioEstaciones,
    private readonly servicioCercanas: ServicioEstacionesCercanas,
    private readonly servicioResumen: ServicioResumenEstaciones,
    private readonly consultaEstadosBicicletas: ConsultaEstadosBicicletasAnclajes,
  ) {}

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
    description:
      'ROL_NO_PERMITIDO o LIMITE_ESTACIONES: ha llegado al máximo de su plan',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'ESTACION_DUPLICADA: ya tiene otra a menos de 50 metros',
  })
  async crear(
    @Body() datos: CrearEstacionRequestDto,
    // La petición solo hace falta para montar el Location.
    @Req() peticion: Request,
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Res() respuesta: Response,
  ): Promise<void> {
    const resultado = await this.servicio.darDeAlta({
      nombre: datos.nombre,
      codigoPostal: datos.codigoPostal,
      latitud: datos.latitud,
      longitud: datos.longitud,
      capacidad: datos.capacidad,
      // Sale siempre del token. Si falta, el dominio rechaza el alta.
      gestorId: usuario.gestorId ?? '',
    });
    if (resultado.isLeft()) {
      throw ErrorHttpMapper.aHttp(resultado.value);
    }

    const estacion = EstacionMapper.aDto(resultado.value);
    const url = `${peticion.protocol}://${peticion.get('host')}${peticion.path}/${estacion.id}`;
    respuesta.status(HttpStatus.CREATED).location(url).json(estacion);
  }

  @Get()
  @Roles('GESTOR', 'TRANSPORTISTA')
  @ApiOperation({
    summary: 'Lista las estaciones activas del gestor, por nombre (E3-89)',
  })
  @ApiOkResponse({ type: EstacionResponseDto, isArray: true })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'NO_AUTENTICADO',
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: 'ROL_NO_PERMITIDO',
  })
  async listar(
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<EstacionResponseDto[]> {
    // Sale siempre del token. Si falta, no encuentra ninguna estación.
    const estaciones = await this.servicio.listar(usuario.gestorId ?? '');
    return estaciones.map((estacion) => EstacionMapper.aDto(estacion));
  }

  // Va aparte porque cambia con cada alquiler y la pasarela guarda en caché
  // el listado de arriba.
  @Get('disponibilidad')
  @Roles('GESTOR', 'TRANSPORTISTA')
  @ApiOperation({
    summary:
      'Lista las estaciones activas del gestor con su disponibilidad (E3-90)',
  })
  @ApiOkResponse({ type: EstacionDisponibilidadResponseDto, isArray: true })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'NO_AUTENTICADO',
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: 'ROL_NO_PERMITIDO',
  })
  async listarDisponibilidad(
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<EstacionDisponibilidadResponseDto[]> {
    // Sale siempre del token. Si falta, no encuentra ninguna estación.
    const estaciones = await this.servicioResumen.listar(
      usuario.gestorId ?? '',
    );
    return estaciones.map((estacion) =>
      EstacionMapper.aDtoConDisponibilidad(estacion),
    );
  }

  @Get('cercanas')
  @Roles('USUARIO')
  @ApiOperation({
    summary: 'Consulta las estaciones próximas con bicis disponibles (E3-83)',
  })
  @ApiQuery({ name: 'latitud', type: Number, required: true })
  @ApiQuery({ name: 'longitud', type: Number, required: true })
  @ApiQuery({
    name: 'radioKm',
    type: Number,
    required: false,
    description: 'Radio en kilómetros; por defecto, 1 km',
  })
  @ApiOkResponse({ type: EstacionCercanaResponseDto, isArray: true })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'VALIDACION o COORDENADAS_NO_VALIDAS',
  })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'NO_AUTENTICADO',
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: 'ROL_NO_PERMITIDO',
  })
  async buscarCercanas(
    @Query() datos: BuscarEstacionesCercanasRequestDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<EstacionCercanaResponseDto[]> {
    const resultado = await this.servicioCercanas.buscar({
      gestorId: usuario.gestorId ?? '',
      latitud: datos.latitud,
      longitud: datos.longitud,
      radioKm: datos.radioKm,
    });
    if (resultado.isLeft()) {
      throw ErrorHttpMapper.aHttp(resultado.value);
    }
    return resultado.value.map((estacion) =>
      EstacionCercanaMapper.aDto(estacion),
    );
  }

  @Get(':id/anclajes')
  @Roles('GESTOR', 'TRANSPORTISTA')
  @ApiOperation({
    summary:
      'Consulta los anclajes de una estación del gestor autenticado (E3-90)',
  })
  @ApiParam({ name: 'id', description: 'Id de la estación' })
  @ApiOkResponse({ type: AnclajesEstacionResponseDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'El id no es un UUID',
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
    description: 'ESTACION_NO_ENCONTRADA: no existe o es de otro gestor',
  })
  async consultarAnclajes(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<AnclajesEstacionResponseDto> {
    const resultado = await this.servicio.consultarAnclajes(
      id,
      usuario.gestorId ?? '',
    );
    if (resultado.isLeft()) {
      throw ErrorHttpMapper.aHttp(resultado.value);
    }
    const bicicletaIds = resultado.value.anclajes.flatMap((anclaje) =>
      anclaje.bicicletaId === null ? [] : [anclaje.bicicletaId],
    );
    const estadosBicicletas =
      await this.consultaEstadosBicicletas.buscarPorGestor(
        usuario.gestorId ?? '',
        bicicletaIds,
      );
    return AnclajeMapper.deEstacion(resultado.value, estadosBicicletas);
  }

  @Patch(':id/anclajes/:numero')
  @Roles('GESTOR')
  @ApiOperation({
    summary: 'Marca un anclaje como OPERATIVO o AVERIADO (E3-110)',
  })
  @ApiParam({ name: 'id', description: 'Id de la estación' })
  @ApiParam({
    name: 'numero',
    description: 'Número del anclaje en la estación',
  })
  @ApiOkResponse({ type: AnclajeResponseDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'VALIDACION, o el id o el número no son válidos',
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
    description: 'ESTACION_NO_ENCONTRADA o ANCLAJE_NO_ENCONTRADO',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'ANCLAJE_OCUPADO: tiene una bici anclada',
  })
  async cambiarEstadoAnclaje(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('numero', ParseIntPipe) numero: number,
    @Body() datos: CambiarEstadoAnclajeRequestDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<AnclajeResponseDto> {
    const resultado = await this.servicio.cambiarEstadoAnclaje({
      estacionId: id,
      numero,
      estado: datos.estado,
      // Sale siempre del token. Si falta, no encuentra ninguna estación.
      gestorId: usuario.gestorId ?? '',
    });
    if (resultado.isLeft()) {
      throw ErrorHttpMapper.aHttp(resultado.value);
    }
    return AnclajeMapper.aDto(resultado.value);
  }

  @Patch(':id')
  @Roles('GESTOR')
  @ApiOperation({
    summary: 'Cambia la dirección o las coordenadas de una estación (E3-109)',
  })
  @ApiParam({ name: 'id', description: 'Id de la estación' })
  @ApiOkResponse({ type: EstacionResponseDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'VALIDACION (también si llega la capacidad), DIRECCION_NO_VALIDA, COORDENADAS_NO_VALIDAS o el id no es un UUID',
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
    description: 'ESTACION_NO_ENCONTRADA: no existe o es de otro gestor',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description:
      'ESTACION_DADA_DE_BAJA, o ESTACION_DUPLICADA: quedaría a menos de 50 metros de otra',
  })
  async editar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() datos: EditarEstacionRequestDto,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<EstacionResponseDto> {
    const resultado = await this.servicio.editar({
      estacionId: id,
      nombre: datos.nombre,
      codigoPostal: datos.codigoPostal,
      latitud: datos.latitud,
      longitud: datos.longitud,
      // Sale siempre del token. Si falta, no encuentra ninguna estación.
      gestorId: usuario.gestorId ?? '',
    });
    if (resultado.isLeft()) {
      throw ErrorHttpMapper.aHttp(resultado.value);
    }
    return EstacionMapper.aDto(resultado.value);
  }

  @Delete(':id')
  @Roles('GESTOR')
  @ApiOperation({
    summary:
      'Da de baja una estación vacía: queda en estado BAJA y deja de usarse (E3-109)',
  })
  @ApiParam({ name: 'id', description: 'Id de la estación' })
  @ApiOkResponse({
    type: EstacionResponseDto,
    description: 'La estación, ya en estado BAJA',
  })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'El id no es un UUID',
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
    description: 'ESTACION_NO_ENCONTRADA: no existe o es de otro gestor',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description:
      'ESTACION_NO_VACIA: «Solo se puede dar de baja una estación vacía», o ESTACION_DADA_DE_BAJA',
  })
  async darDeBaja(
    @Param('id', ParseUUIDPipe) id: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<EstacionResponseDto> {
    const resultado = await this.servicio.darDeBaja(id, usuario.gestorId ?? '');
    if (resultado.isLeft()) {
      throw ErrorHttpMapper.aHttp(resultado.value);
    }
    return EstacionMapper.aDto(resultado.value);
  }
}
