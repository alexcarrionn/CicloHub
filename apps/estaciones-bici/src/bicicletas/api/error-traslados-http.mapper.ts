import {
  ConflictException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { AnclajeNoDisponibleError } from '../../estaciones/dominio/errores/anclaje-no-disponible.error';
import { BicicletaEnOtraEstacionError } from '../../estaciones/dominio/errores/bicicleta-en-otra-estacion.error';
import { BicicletaNoAncladaError } from '../../estaciones/dominio/errores/bicicleta-no-anclada.error';
import { EstacionDadaDeBajaError } from '../../estaciones/dominio/errores/estacion-dada-de-baja.error';
import { EstacionNoEncontradaError } from '../../estaciones/dominio/errores/estacion-no-encontrada.error';
import { ErrorTraslado } from '../aplicacion/servicio-traslados';
import { BicicletaNoDisponibleError } from '../dominio/errores/bicicleta-no-disponible.error';
import { BicicletaNoEnTransitoError } from '../dominio/errores/bicicleta-no-en-transito.error';

/** Traduce los errores de recoger y entregar bicis a respuestas HTTP. */
export class ErrorTrasladosHttpMapper {
  static aHttp(error: ErrorTraslado): HttpException {
    const mensaje = error.errorMessage;

    if (error instanceof BicicletaNoDisponibleError) {
      return new ConflictException({
        codigo: 'BICICLETA_NO_DISPONIBLE',
        mensaje,
      });
    }
    if (error instanceof BicicletaNoEnTransitoError) {
      return new ConflictException({
        codigo: 'BICICLETA_NO_EN_TRANSITO',
        mensaje,
      });
    }
    if (error instanceof BicicletaEnOtraEstacionError) {
      return new ConflictException({
        codigo: 'BICICLETA_EN_OTRA_ESTACION',
        mensaje,
      });
    }
    if (error instanceof BicicletaNoAncladaError) {
      return new ConflictException({ codigo: 'BICICLETA_NO_ANCLADA', mensaje });
    }
    if (error instanceof EstacionDadaDeBajaError) {
      return new ConflictException({
        codigo: 'ESTACION_DADA_DE_BAJA',
        mensaje,
      });
    }
    if (error instanceof AnclajeNoDisponibleError) {
      // El criterio de aceptación pide este mensaje exacto
      return new ConflictException({
        codigo: 'ESTACION_LLENA',
        mensaje: 'La estación está llena',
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
