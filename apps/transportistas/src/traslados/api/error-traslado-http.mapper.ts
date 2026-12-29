import {
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import type { Idioma } from '../../idioma';
import type {
  CodigoErrorTraslado,
  ErrorTraslado,
} from '../dominio/errores/error-traslado';
import { MENSAJES_ERROR_TRASLADO } from './textos-traslados';

type CrearExcepcion = (cuerpo: object) => HttpException;

const EXCEPCION_POR_CODIGO: Record<CodigoErrorTraslado, CrearExcepcion> = {
  NO_INSCRITO: (cuerpo) => new ForbiddenException(cuerpo),
  BICI_NO_ENCONTRADA: (cuerpo) => new NotFoundException(cuerpo),
  ESTACION_NO_ENCONTRADA: (cuerpo) => new NotFoundException(cuerpo),
  BICI_NO_DISPONIBLE: (cuerpo) => new ConflictException(cuerpo),
  BICI_NO_EN_TRANSITO: (cuerpo) => new ConflictException(cuerpo),
  ESTACION_LLENA: (cuerpo) => new ConflictException(cuerpo),
  MISMA_ESTACION: (cuerpo) => new ConflictException(cuerpo),
};

/**
 * Traduce un error del traslado a HTTP. El cuerpo lleva el código, para que el
 * navegador decida qué hacer, y el mensaje en el idioma del transportista.
 */
export class ErrorTrasladoHttpMapper {
  static aHttp(error: ErrorTraslado, idioma: Idioma): HttpException {
    const { codigo } = error;
    return EXCEPCION_POR_CODIGO[codigo]({
      codigo,
      mensaje: MENSAJES_ERROR_TRASLADO[idioma][codigo],
    });
  }
}
