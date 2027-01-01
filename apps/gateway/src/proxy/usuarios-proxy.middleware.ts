import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { SERVICIOS, urlServicio } from '@app/contratos';
import { prepararRespuestaServicio } from './respuesta-servicio';
import { responderServicioNoDisponible } from './servicio-no-disponible';

/**
 * Reenvía a `usuarios` las peticiones de sus recursos. Es la pasarela como
 * proxy inverso de la sesión 9 de DFS.
 */
@Injectable()
export class UsuariosProxyMiddleware implements NestMiddleware {
  private readonly proxy = createProxyMiddleware<Request, Response>({
    target: urlServicio(SERVICIOS.USUARIOS),
    // La versión solo existe de cara a fuera: el servicio recibe `/sesiones`.
    // A la vuelta, prepararRespuestaServicio vuelve a ponerla en la cabecera Location.
    pathRewrite: { '^/api/v1': '' },
    on: {
      proxyRes: prepararRespuestaServicio,
      error: responderServicioNoDisponible(SERVICIOS.USUARIOS),
    },
  });

  use(req: Request, res: Response, next: NextFunction): Promise<void> {
    return this.proxy(req, res, next);
  }
}
