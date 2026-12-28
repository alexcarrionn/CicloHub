import {
  ConflictException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { AnclajeNoDisponibleError } from '../../estaciones/dominio/errores/anclaje-no-disponible.error';
import { EstacionDadaDeBajaError } from '../../estaciones/dominio/errores/estacion-dada-de-baja.error';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { ErrorOcupacion } from '../aplicacion/servicio-devoluciones';
import { BicicletaNoAlquiladaError } from '../dominio/errores/bicicleta-no-alquilada.error';
import { DevolucionAnuladaError } from '../dominio/errores/devolucion-anulada.error';

/** Traduce los errores de ocupar un anclaje a HTTP. prestamos lee el código. */
export class ErrorDevolucionesHttpMapper {
  static aHttp(error: ErrorOcupacion): HttpException {
    const mensaje = error.errorMessage;

    if (error instanceof AnclajeNoDisponibleError) {
      // El criterio de aceptación de E3-72 pide este mensaje exacto
      return new ConflictException({
        codigo: 'ESTACION_LLENA',
        mensaje: 'La estación está llena',
      });
    }
    if (error instanceof BicicletaNoAlquiladaError) {
      return new ConflictException({
        codigo: 'BICICLETA_NO_ALQUILADA',
        mensaje,
      });
    }
    if (error instanceof DevolucionAnuladaError) {
      return new ConflictException({
        codigo: 'DEVOLUCION_ANULADA',
        mensaje,
      });
    }
    if (error instanceof EstacionDadaDeBajaError) {
      return new ConflictException({
        codigo: 'ESTACION_DADA_DE_BAJA',
        mensaje,
      });
    }
    if (error instanceof EstacionNoEncontradaError) {
      return new NotFoundException({
        codigo: 'ESTACION_NO_ENCONTRADA',
        mensaje,
      });
    }
    // Queda BicicletaNoEncontradaError: no existe o es de otro gestor
    return new NotFoundException({
      codigo: 'BICICLETA_NO_ENCONTRADA',
      mensaje,
    });
  }
}
