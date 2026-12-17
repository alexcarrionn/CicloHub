import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
} from '@nestjs/common';
import type { ErrorAltaEstacion } from '../aplicacion/servicio-estaciones';
import { CapacidadNoValidaError } from '../dominio/errores/capacidad-no-valida.error';
import { CoordenadasNoValidasError } from '../dominio/errores/coordenadas-no-validas.error';
import { DireccionNoValidaError } from '../dominio/errores/direccion-no-valida.error';
import { EstacionDuplicadaError } from '../dominio/errores/estacion-duplicada.error';

/** Traduce los errores del dominio a respuestas HTTP con su código. */
export class ErrorHttpMapper {
  static aHttp(error: ErrorAltaEstacion): HttpException {
    const mensaje = error.errorMessage;

    if (error instanceof DireccionNoValidaError) {
      return new BadRequestException({
        codigo: 'DIRECCION_NO_VALIDA',
        mensaje,
      });
    }
    if (error instanceof CoordenadasNoValidasError) {
      return new BadRequestException({
        codigo: 'COORDENADAS_NO_VALIDAS',
        mensaje,
      });
    }
    if (error instanceof CapacidadNoValidaError) {
      return new BadRequestException({
        codigo: 'CAPACIDAD_NO_VALIDA',
        mensaje,
      });
    }
    if (error instanceof EstacionDuplicadaError) {
      return new ConflictException({ codigo: 'ESTACION_DUPLICADA', mensaje });
    }
    // Queda GestorNecesarioError: el token no es de un gestor
    return new ForbiddenException({ codigo: 'GESTOR_NECESARIO', mensaje });
  }
}
