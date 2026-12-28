import {
  BadRequestException,
  ConflictException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { BicicletaNoAncladaError } from '../../estaciones/dominio/errores/bicicleta-no-anclada.error';
import {
  ErrorBajaBicicleta,
  ErrorReparacionBicicleta,
} from '../aplicacion/servicio-bicicletas';
import { BicicletaDadaDeBajaError } from '../dominio/errores/bicicleta-dada-de-baja.error';
import { BicicletaEnUsoError } from '../dominio/errores/bicicleta-en-uso.error';
import { BicicletaYaDisponibleError } from '../dominio/errores/bicicleta-ya-disponible.error';
import { MotivoBajaNoValidoError } from '../dominio/errores/motivo-baja-no-valido.error';

/** Traduce los errores de la baja y la reparación (E3-111) a respuestas HTTP. */
export class ErrorEstadoBiciHttpMapper {
  static aHttp(
    error: ErrorBajaBicicleta | ErrorReparacionBicicleta,
  ): HttpException {
    const mensaje = error.errorMessage;

    if (error instanceof MotivoBajaNoValidoError) {
      return new BadRequestException({ codigo: 'MOTIVO_NO_VALIDO', mensaje });
    }
    if (error instanceof BicicletaEnUsoError) {
      return new ConflictException({ codigo: 'BICICLETA_EN_USO', mensaje });
    }
    if (error instanceof BicicletaDadaDeBajaError) {
      return new ConflictException({
        codigo: 'BICICLETA_DADA_DE_BAJA',
        mensaje,
      });
    }
    if (error instanceof BicicletaYaDisponibleError) {
      return new ConflictException({
        codigo: 'BICICLETA_YA_DISPONIBLE',
        mensaje,
      });
    }
    if (error instanceof BicicletaNoAncladaError) {
      return new ConflictException({ codigo: 'BICICLETA_NO_ANCLADA', mensaje });
    }
    // Queda BicicletaNoEncontradaError: no existe o es de otro gestor
    return new NotFoundException({
      codigo: 'BICICLETA_NO_ENCONTRADA',
      mensaje,
    });
  }
}
