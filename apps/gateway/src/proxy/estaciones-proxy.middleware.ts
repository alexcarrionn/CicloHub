import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { createProxyMiddleware, type Options } from 'http-proxy-middleware';
import { SERVICIOS, urlServicio } from '@app/contratos';
import { responderServicioNoDisponible } from './servicio-no-disponible';
import { prepararRespuestaServicio } from './respuesta-servicio';

/** Opciones comunes de los proxies hacia `estaciones-bici`. */
export function opcionesProxyEstaciones() {
  return {
    target: urlServicio(SERVICIOS.ESTACIONES_BICI),
    // La versión solo existe de cara a fuera: el servicio recibe `/estaciones` o `/bicicletas`.
    // A la vuelta, prepararRespuestaServicio vuelve a ponerla en la cabecera Location.
    pathRewrite: { '^/api/v1': '' },
    on: {
      proxyRes: prepararRespuestaServicio,
      error: responderServicioNoDisponible(SERVICIOS.ESTACIONES_BICI),
    },
  } satisfies Options<Request, Response>;
}

/** Reenvía a `estaciones-bici` las peticiones sobre estaciones y bicicletas. */
@Injectable()
export class EstacionesProxyMiddleware implements NestMiddleware {
  private readonly proxy = createProxyMiddleware<Request, Response>(
    opcionesProxyEstaciones(),
  );

  use(req: Request, res: Response, next: NextFunction): Promise<void> {
    return this.proxy(req, res, next);
  }
}
