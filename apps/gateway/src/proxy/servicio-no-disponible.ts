import type { Socket } from 'node:net';
import { HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { NombreServicio } from '@app/contratos';

const logger = new Logger('Proxy');

/**
 * Crea el manejador de errores del proxy de un servicio: si no se puede hablar
 * con él, responde 502 con el formato común. Sustituye a la respuesta de la
 * librería, que es un texto suelto con la dirección de la petición.
 */
export function responderServicioNoDisponible(servicio: NombreServicio) {
  return (
    error: NodeJS.ErrnoException,
    _req: Request,
    res: Response | Socket,
  ): void => {
    // Solo el servicio y el código: la URL podría llevar datos personales.
    logger.error(`${servicio} no responde (${error.code ?? error.name})`);

    if ('headersSent' in res && !res.headersSent) {
      res.status(HttpStatus.BAD_GATEWAY).json({
        codigo: 'SERVICIO_NO_DISPONIBLE',
        mensaje: 'El servicio no está disponible. Inténtalo más tarde',
      });
      return;
    }
    // La respuesta ya había empezado: se corta para que no parezca completa.
    res.destroy();
  };
}
