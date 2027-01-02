import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import type { ErrorEstaciones } from '../aplicacion/servicio-estaciones';
import { AnclajeNoEncontradoError } from '../dominio/errores/anclaje-no-encontrado.error';
import { AnclajeOcupadoError } from '../dominio/errores/anclaje-ocupado.error';
import { CapacidadNoValidaError } from '../dominio/errores/capacidad-no-valida.error';
import { CoordenadasNoValidasError } from '../dominio/errores/coordenadas-no-validas.error';
import { DireccionNoValidaError } from '../dominio/errores/direccion-no-valida.error';
import { EstacionDadaDeBajaError } from '../dominio/errores/estacion-dada-de-baja.error';
import { EstacionDuplicadaError } from '../dominio/errores/estacion-duplicada.error';
import { EstacionNoEncontradaError } from '../dominio/errores/estacion-no-encontrada.error';
import { EstacionNoVaciaError } from '../dominio/errores/estacion-no-vacia.error';
import { LimiteEstacionesError } from '../dominio/errores/limite-estaciones.error';

/** Traduce los errores del dominio a respuestas HTTP con su código. */
export class ErrorHttpMapper {
  static aHttp(error: ErrorEstaciones): HttpException {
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
    if (error instanceof LimiteEstacionesError) {
      return new ForbiddenException({ codigo: 'LIMITE_ESTACIONES', mensaje });
    }
    if (error instanceof EstacionNoEncontradaError) {
      return new NotFoundException({
        codigo: 'ESTACION_NO_ENCONTRADA',
        mensaje,
      });
    }
    if (error instanceof AnclajeNoEncontradoError) {
      return new NotFoundException({
        codigo: 'ANCLAJE_NO_ENCONTRADO',
        mensaje,
      });
    }
    if (error instanceof AnclajeOcupadoError) {
      return new ConflictException({ codigo: 'ANCLAJE_OCUPADO', mensaje });
    }
    if (error instanceof EstacionDadaDeBajaError) {
      return new ConflictException({
        codigo: 'ESTACION_DADA_DE_BAJA',
        mensaje,
      });
    }
    if (error instanceof EstacionNoVaciaError) {
      // El criterio de aceptación pide el mensaje del error de dominio
      return new ConflictException({ codigo: 'ESTACION_NO_VACIA', mensaje });
    }
    // Queda GestorNecesarioError: el token no es de un gestor
    return new ForbiddenException({ codigo: 'GESTOR_NECESARIO', mensaje });
  }
}
