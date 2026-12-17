import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { SERVICIOS, urlServicio } from '@app/contratos';
import { responderServicioNoDisponible } from './servicio-no-disponible';

/** Reenvía a `estaciones-bici` las peticiones sobre estaciones y bicicletas. */
@Injectable()
export class EstacionesProxyMiddleware implements NestMiddleware {
  private readonly proxy = createProxyMiddleware<Request, Response>({
    target: urlServicio(SERVICIOS.ESTACIONES_BICI),
    // La versión solo existe de cara a fuera: el servicio recibe `/estaciones` o `/bicicletas`.
    pathRewrite: { '^/api/v1': '' },
    on: { error: responderServicioNoDisponible(SERVICIOS.ESTACIONES_BICI) },
  });

  use(req: Request, res: Response, next: NextFunction): Promise<void> {
    return this.proxy(req, res, next);
  }
}
