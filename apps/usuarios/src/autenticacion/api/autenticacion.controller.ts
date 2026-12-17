import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ErrorResponseDto } from '@app/contratos';
import { ServicioAutenticacion } from '../aplicacion/servicio-autenticacion';
import { ErrorHttpMapper } from './error-http.mapper';
import { IniciarSesionRequestDto } from './dto/iniciar-sesion-request.dto';
import { SesionResponseDto } from './dto/sesion-response.dto';

@ApiTags('sesiones')
@Controller('sesiones')
export class AutenticacionController {
  constructor(private readonly servicio: ServicioAutenticacion) {}

  /**
   * Es público: quien inicia sesión todavía no tiene token. Responde 200 y no
   * 201 porque la sesión no se guarda, así que no hay recurso que consultar.
   */
  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Inicia sesión y devuelve el token de acceso' })
  @ApiOkResponse({ type: SesionResponseDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description: 'Falta un campo o el email no es válido',
  })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'CREDENCIALES_NO_VALIDAS, sin decir cuál de las dos falla',
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: 'CUENTA_NO_ACTIVADA',
  })
  async iniciarSesion(
    @Body() { email, contrasena }: IniciarSesionRequestDto,
  ): Promise<SesionResponseDto> {
    const resultado = await this.servicio.iniciarSesion({ email, contrasena });
    if (resultado.isLeft()) {
      throw ErrorHttpMapper.aHttp(resultado.value);
    }
    return { token: resultado.value };
  }
}
