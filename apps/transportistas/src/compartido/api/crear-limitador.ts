import { HttpStatus } from '@nestjs/common';
import type { Request } from 'express';
import { rateLimit, type RateLimitRequestHandler } from 'express-rate-limit';
import { crearModeloIdioma } from '../../idioma';

interface OpcionesLimitador {
  intentos: number;
  ventanaMs: number;
}

/**
 * Limita las peticiones de cada IP. Al pasarse responde 429 con el aviso en el
 * idioma del usuario, en el mismo formato que los errores de los formularios.
 *
 * Cuentan todas, también las correctas: las que crean una cuenta o entran
 * gastan bcrypt igual. Los contadores están en memoria, así que cada réplica
 * lleva los suyos y se pierden al reiniciar.
 */
export function crearLimitador({
  intentos,
  ventanaMs,
}: OpcionesLimitador): RateLimitRequestHandler {
  return rateLimit({
    windowMs: ventanaMs,
    limit: intentos,
    // Cabeceras estándar, con `Retry-After` al pasarse del límite.
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: (peticion: Request) => ({
      statusCode: HttpStatus.TOO_MANY_REQUESTS,
      message: crearModeloIdioma(peticion).textos.demasiadosIntentos,
    }),
  });
}
