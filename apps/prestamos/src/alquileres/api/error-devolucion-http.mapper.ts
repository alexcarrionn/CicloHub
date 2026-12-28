import {
  BadRequestException,
  ConflictException,
  HttpException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { EstacionesNoDisponiblesError } from '../aplicacion/errores/estaciones-no-disponibles.error';
import { ErrorDevolver } from '../aplicacion/servicio-devoluciones';
import { AlquilerActivoNoEncontradoError } from '../dominio/errores/alquiler-activo-no-encontrado.error';
import { AlquilerYaFinalizadoError } from '../dominio/errores/alquiler-ya-finalizado.error';
import { BicicletaNoDevolvibleError } from '../dominio/errores/bicicleta-no-devolvible.error';
import { DatosDevolucionNoValidosError } from '../dominio/errores/datos-devolucion-no-validos.error';
import { EstacionDadaDeBajaError } from '../dominio/errores/estacion-dada-de-baja.error';
import { EstacionLlenaError } from '../dominio/errores/estacion-llena.error';

/** Traduce los errores de la devolución (E3-72) al contrato HTTP. */
export class ErrorDevolucionHttpMapper {
  static aHttp(error: ErrorDevolver): HttpException {
    const cuerpo = (codigo: string) => ({
      codigo,
      mensaje: error.errorMessage,
    });

    if (
      error instanceof AlquilerActivoNoEncontradoError ||
      error instanceof AlquilerYaFinalizadoError
    ) {
      // Para el usuario las dos son lo mismo: ese alquiler ya no está abierto
      return new NotFoundException({
        codigo: 'ALQUILER_ACTIVO_NO_ENCONTRADO',
        mensaje: AlquilerActivoNoEncontradoError.create().errorMessage,
      });
    }
    if (error instanceof EstacionLlenaError) {
      return new ConflictException(cuerpo('ESTACION_LLENA'));
    }
    if (error instanceof EstacionDadaDeBajaError) {
      return new ConflictException(cuerpo('ESTACION_DADA_DE_BAJA'));
    }
    if (error instanceof BicicletaNoDevolvibleError) {
      return new ConflictException(cuerpo('BICICLETA_NO_DEVOLVIBLE'));
    }
    if (error instanceof DatosDevolucionNoValidosError) {
      return new BadRequestException(cuerpo('DATOS_DEVOLUCION_NO_VALIDOS'));
    }
    if (error instanceof EstacionesNoDisponiblesError) {
      return new ServiceUnavailableException(
        cuerpo('ESTACIONES_NO_DISPONIBLES'),
      );
    }
    // Queda EstacionNoEncontradaError: no existe o es de otro gestor
    return new NotFoundException(cuerpo('ESTACION_NO_ENCONTRADA'));
  }
}
