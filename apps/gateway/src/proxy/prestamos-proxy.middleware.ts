import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { SERVICIOS, urlServicio } from '@app/contratos';
import { prepararRespuestaServicio } from './respuesta-servicio';
import { responderServicioNoDisponible } from './servicio-no-disponible';

/** Reenvía las peticiones de alquileres al microservicio prestamos. */
@Injectable()
export class PrestamosProxyMiddleware implements NestMiddleware {
  private readonly proxy = createProxyMiddleware<Request, Response>({
    target: urlServicio(SERVICIOS.PRESTAMOS),
    pathRewrite: { '^/api/v1': '' },
    on: {
      proxyRes: prepararRespuestaServicio,
      error: responderServicioNoDisponible(SERVICIOS.PRESTAMOS),
    },
  });

  use(req: Request, res: Response, next: NextFunction): Promise<void> {
    return this.proxy(req, res, next);
  }
}
