import { Body, Controller, HttpStatus, Post, Req, Res } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { ErrorResponseDto } from '@app/contratos';
import { ServicioActivacionCuentas } from '../aplicacion/servicio-activacion-cuentas';
import { CuentaMapper } from './cuenta.mapper';
import { ActivarCuentaRequestDto } from './dto/activar-cuenta-request.dto';
import { CuentaResponseDto } from './dto/cuenta-response.dto';
import { ErrorHttpMapper } from './error-http.mapper';

@ApiTags('cuentas')
@Controller('cuentas')
export class CuentasController {
  constructor(private readonly servicio: ServicioActivacionCuentas) {}

  /** Es público: quien activa su cuenta todavía no tiene token. */
  @Post()
  @ApiOperation({
    summary:
      'Un usuario completa su alta con el código de activación de su gestor',
  })
  @ApiCreatedResponse({
    type: CuentaResponseDto,
    headers: {
      Location: {
        description: 'URL de la cuenta creada',
        schema: { type: 'string' },
      },
    },
  })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'VALIDACION (con el campo: CAMPO_OBLIGATORIO, EMAIL_NO_VALIDO, TELEFONO_NO_VALIDO, FECHA_NACIMIENTO_NO_VALIDA…), CONTRASENA_NO_VALIDA, POLITICA_NO_ACEPTADA, EDAD_MINIMA_NO_ALCANZADA o CODIGO_NO_VALIDO',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'CODIGO_YA_USADO, CODIGO_CADUCADO o EMAIL_YA_REGISTRADO',
  })
  async activar(
    @Body() datos: ActivarCuentaRequestDto,
    @Req() peticion: Request,
    @Res() respuesta: Response,
  ): Promise<void> {
    const resultado = await this.servicio.activar({
      codigo: datos.codigo,
      email: datos.email,
      contrasena: datos.contrasena,
      nombre: datos.nombre,
      apellidos: datos.apellidos,
      telefono: datos.telefono,
      fechaNacimiento: datos.fechaNacimiento,
      aceptaPrivacidad: datos.aceptaPrivacidad,
    });
    if (resultado.isLeft()) {
      throw ErrorHttpMapper.aHttp(resultado.value);
    }

    const cuenta = CuentaMapper.aDto(resultado.value);
    const url = `${peticion.protocol}://${peticion.get('host')}${peticion.path}/${cuenta.id}`;
    respuesta.status(HttpStatus.CREATED).location(url).json(cuenta);
  }
}
