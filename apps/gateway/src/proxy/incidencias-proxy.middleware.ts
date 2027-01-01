import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { SERVICIOS, urlServicio } from '@app/contratos';
import { prepararRespuestaServicio } from './respuesta-servicio';
import { responderServicioNoDisponible } from './servicio-no-disponible';

/**
 * Reenvía las consultas de incidencias a su microservicio. Por HTTP no se crea
 * ninguna (llegan por eventos), así que no hay Location, pero se limpian las
 * cabeceras igual que en los demás.
 */
@Injectable()
export class IncidenciasProxyMiddleware implements NestMiddleware {
  private readonly proxy = createProxyMiddleware<Request, Response>({
    target: urlServicio(SERVICIOS.INCIDENCIAS),
    pathRewrite: { '^/api/v1': '' },
    on: {
      proxyRes: prepararRespuestaServicio,
      error: responderServicioNoDisponible(SERVICIOS.INCIDENCIAS),
    },
  });

  use(req: Request, res: Response, next: NextFunction): Promise<void> {
    return this.proxy(req, res, next);
  }
}
