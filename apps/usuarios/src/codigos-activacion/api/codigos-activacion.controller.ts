import {
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiInternalServerErrorResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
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
  type UsuarioAutenticado,
} from '@app/contratos';
import { ServicioCodigosActivacion } from '../aplicacion/servicio-codigos-activacion';
import { CodigoActivacionResponseDto } from './codigo-activacion-response.dto';
import { CodigoActivacionMapper } from './codigo-activacion.mapper';
import { ErrorHttpMapper } from './error-http.mapper';

/**
 * Códigos de activación (E3-22). Solo para gestores: el código queda ligado al
 * gestor del token, nunca a uno que llegue en la petición.
 */
@ApiTags('codigos-activacion')
@ApiBearerAuth(ESQUEMA_JWT)
@ApiUnauthorizedResponse({
  type: ErrorResponseDto,
  description: 'NO_AUTENTICADO: falta el token o no es válido',
})
@ApiForbiddenResponse({
  type: ErrorResponseDto,
  description: 'ROL_NO_PERMITIDO: solo para gestores',
})
@Controller('codigos-activacion')
@UseGuards(AutenticacionGuard, RolesGuard)
@Roles('GESTOR')
export class CodigosActivacionController {
  constructor(private readonly servicio: ServicioCodigosActivacion) {}

  @Post()
  @ApiOperation({
    summary: 'Genera un código de activación para un usuario aceptado',
  })
  @ApiCreatedResponse({ type: CodigoActivacionResponseDto })
  @ApiInternalServerErrorResponse({ type: ErrorResponseDto })
  async generar(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    // Un GESTOR siempre tiene gestorId: lo comprueba AutenticacionGuard.
    const resultado = await this.servicio.generar(usuario.gestorId as string);
    if (resultado.isLeft()) {
      throw ErrorHttpMapper.aHttp(resultado.value);
    }
    const dto = CodigoActivacionMapper.aDto(resultado.value);
    const url = `${req.protocol}://${req.get('host')}${req.path}/${dto.id}`;
    res.status(HttpStatus.CREATED).location(url).json(dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consulta un código de activación del gestor' })
  @ApiOkResponse({ type: CodigoActivacionResponseDto })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'No existe o es de otro gestor',
  })
  async consultar(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<CodigoActivacionResponseDto> {
    const resultado = await this.servicio.consultar(
      id,
      usuario.gestorId as string,
    );
    if (resultado.isLeft()) {
      throw ErrorHttpMapper.aHttp(resultado.value);
    }
    return CodigoActivacionMapper.aDto(resultado.value);
  }
}
