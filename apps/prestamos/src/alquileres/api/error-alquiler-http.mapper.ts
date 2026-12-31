import {
  BadRequestException,
  ConflictException,
  HttpException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { ErrorAlquilar } from '../aplicacion/servicio-alquileres';
import { AlquilerActivoError } from '../dominio/errores/alquiler-activo.error';
import { BicicletaNoDisponibleError } from '../dominio/errores/bicicleta-no-disponible.error';
import { BicicletaNoEncontradaError } from '../dominio/errores/bicicleta-no-encontrada.error';
import { DatosAlquilerNoValidosError } from '../dominio/errores/datos-alquiler-no-validos.error';
import { LimiteUsoDiarioSuperadoError } from '../dominio/errores/limite-uso-diario-superado.error';
import { LimiteUsoSemanalSuperadoError } from '../dominio/errores/limite-uso-semanal-superado.error';

/** Traduce los errores de dominio del alquiler al contrato HTTP acordado. */
export class ErrorAlquilerHttpMapper {
  static aHttp(error: ErrorAlquilar): HttpException {
    const mensaje = error.errorMessage;

    if (error instanceof BicicletaNoEncontradaError) {
      return new NotFoundException({
        codigo: 'BICICLETA_NO_ENCONTRADA',
        mensaje,
      });
    }
    if (error instanceof BicicletaNoDisponibleError) {
      return new ConflictException({
        codigo: 'BICICLETA_NO_DISPONIBLE',
        mensaje,
      });
    }
    if (error instanceof LimiteUsoDiarioSuperadoError) {
      return new ConflictException({
        codigo: 'LIMITE_USO_DIARIO',
        mensaje,
      });
    }
    if (error instanceof LimiteUsoSemanalSuperadoError) {
      return new ConflictException({
        codigo: 'LIMITE_USO_SEMANAL',
        mensaje,
      });
    }
    if (error instanceof DatosAlquilerNoValidosError) {
      return new BadRequestException({
        codigo: 'DATOS_ALQUILER_NO_VALIDOS',
        mensaje,
      });
    }
    if (error instanceof AlquilerActivoError) {
      return new ConflictException({
        codigo: 'ALQUILER_ACTIVO',
        mensaje,
      });
    }

    return new InternalServerErrorException({
      codigo: 'ERROR_ALQUILER_NO_ESPERADO',
      mensaje: 'No se ha podido completar el alquiler',
    });
  }
}
