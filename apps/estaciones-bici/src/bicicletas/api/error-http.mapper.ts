import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { ErrorAltaBicicleta } from '../aplicacion/servicio-bicicletas';
import { LimiteBicicletasError } from '../dominio/errores/limite-bicicletas.error';
import { AnclajeNoDisponibleError } from '../../estaciones/dominio/errores/anclaje-no-disponible.error';
import { EstacionDadaDeBajaError } from '../../estaciones/dominio/errores/estacion-dada-de-baja.error';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { ModeloNoValidoError } from '../dominio/errores/modelo-no-valido.error';

/** Traduce los errores del dominio a respuestas HTTP con su código. */
export class ErrorHttpMapper {
  static aHttp(error: ErrorAltaBicicleta): HttpException {
    const mensaje = error.errorMessage;

    if (error instanceof ModeloNoValidoError) {
      return new BadRequestException({
        codigo: 'MODELO_NO_VALIDO',
        mensaje,
      });
    }
    if (error instanceof EstacionNoEncontradaError) {
      return new NotFoundException({
        codigo: 'ESTACION_NO_ENCONTRADA',
        mensaje,
      });
    }
    if (error instanceof EstacionDadaDeBajaError) {
      return new ConflictException({
        codigo: 'ESTACION_DADA_DE_BAJA',
        mensaje,
      });
    }
    if (error instanceof AnclajeNoDisponibleError) {
      return new ConflictException({
        codigo: 'ESTACION_SIN_HUECOS',
        mensaje,
      });
    }
    if (error instanceof LimiteBicicletasError) {
      return new ForbiddenException({
        codigo: 'LIMITE_BICICLETAS',
        mensaje,
      });
    }
    // Queda GestorNecesarioError: el token no es de un gestor
    return new ForbiddenException({ codigo: 'GESTOR_NECESARIO', mensaje });
  }
}
