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
import { ServicioSolicitudesAlta } from '../aplicacion/servicio-solicitudes-alta';
import { SolicitarAltaRequestDto } from './dto/solicitar-alta-request.dto';
import { SolicitudAltaResponseDto } from './dto/solicitud-alta-response.dto';
import { ErrorHttpMapper } from './error-http.mapper';
import { SolicitudAltaMapper } from './solicitud-alta.mapper';

@ApiTags('solicitudes-alta')
@Controller('solicitudes-alta')
export class SolicitudesAltaController {
  constructor(private readonly servicio: ServicioSolicitudesAlta) {}

  /** Es público: quien pide el alta todavía no tiene cuenta ni token. */
  @Post()
  @ApiOperation({
    summary: 'Un gestor solicita el alta con un plan (se queda pendiente)',
  })
  @ApiCreatedResponse({
    type: SolicitudAltaResponseDto,
    headers: {
      Location: {
        description: 'URL de la solicitud creada',
        schema: { type: 'string' },
      },
    },
  })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'VALIDACION (con los campos que fallan), PLAN_NO_VALIDO o CONTRASENA_NO_VALIDA',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description:
      'SOLICITUD_DUPLICADA: hay una solicitud pendiente o una cuenta con ese email',
  })
  async solicitar(
    @Body() datos: SolicitarAltaRequestDto,
    @Req() peticion: Request,
    @Res() respuesta: Response,
  ): Promise<void> {
    const resultado = await this.servicio.solicitar({
      nombre: datos.nombre,
      apellidos: datos.apellidos,
      organizacion: datos.organizacion,
      telefono: datos.telefono,
      email: datos.email,
      contrasena: datos.contrasena,
      plan: datos.plan,
    });
    if (resultado.isLeft()) {
      throw ErrorHttpMapper.aHttp(resultado.value);
    }

    const solicitud = SolicitudAltaMapper.aDto(resultado.value);
    const url = `${peticion.protocol}://${peticion.get('host')}${peticion.path}/${solicitud.id}`;
    respuesta.status(HttpStatus.CREATED).location(url).json(solicitud);
  }
}
