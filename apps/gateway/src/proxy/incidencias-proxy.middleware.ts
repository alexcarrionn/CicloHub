import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { SERVICIOS, urlServicio } from '@app/contratos';
import { responderServicioNoDisponible } from './servicio-no-disponible';

/**
 * Reenvía las consultas de incidencias a su microservicio. No reescribe el
 * Location porque por HTTP no se crea ninguna: llegan por eventos.
 */
@Injectable()
export class IncidenciasProxyMiddleware implements NestMiddleware {
  private readonly proxy = createProxyMiddleware<Request, Response>({
    target: urlServicio(SERVICIOS.INCIDENCIAS),
    pathRewrite: { '^/api/v1': '' },
    on: { error: responderServicioNoDisponible(SERVICIOS.INCIDENCIAS) },
  });

  use(req: Request, res: Response, next: NextFunction): Promise<void> {
    return this.proxy(req, res, next);
  }
}
