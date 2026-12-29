import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { crearModeloIdioma, type TextosAplicacion } from '../../idioma';

type ErrorEstaciones =
  ForbiddenException | NotFoundException | ServiceUnavailableException;

function mensajeDe(error: ErrorEstaciones, textos: TextosAplicacion): string {
  if (error instanceof ForbiddenException) {
    return textos.estacionNoInscrita;
  }
  return error instanceof NotFoundException
    ? textos.estacionNoEncontrada
    : textos.servidorNoDisponible;
}

/** Responde a axios con el error en el idioma del usuario. */
@Catch(ForbiddenException, NotFoundException, ServiceUnavailableException)
export class ErroresEstacionesFilter implements ExceptionFilter {
  catch(error: ErrorEstaciones, host: ArgumentsHost): void {
    const contexto = host.switchToHttp();
    const { textos } = crearModeloIdioma(contexto.getRequest<Request>());
    const estado = error.getStatus();
    contexto
      .getResponse<Response>()
      .status(estado)
      .json({
        statusCode: estado,
        message: mensajeDe(error, textos),
      });
  }
}
