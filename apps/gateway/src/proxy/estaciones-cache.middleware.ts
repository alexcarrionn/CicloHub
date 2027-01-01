import { HttpStatus, Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import {
  createProxyMiddleware,
  responseInterceptor,
} from 'http-proxy-middleware';
import type { PeticionAutenticada, RolToken } from '@app/contratos';
import { CacheEstaciones } from '../cache/cache-estaciones';
import { opcionesProxyEstaciones } from './estaciones-proxy.middleware';
import { prepararRespuestaServicio } from './respuesta-servicio';

/** Dice si la respuesta sale de la caché (HIT) o del microservicio (MISS). */
const CABECERA_CACHE = 'X-Cache';

/** Los mismos roles que admite `GET /estaciones` en `estaciones-bici`. */
const ROLES_LISTADO: readonly RolToken[] = ['GESTOR', 'TRANSPORTISTA'];

/**
 * Responde el listado de estaciones desde la caché y la borra cuando el gestor
 * cambia una estación. Lo que no se puede cachear sigue hacia el proxy normal.
 */
@Injectable()
export class EstacionesCacheMiddleware implements NestMiddleware {
  private readonly proxy = this.crearProxy();

  constructor(private readonly cache: CacheEstaciones) {}

  async use(
    req: PeticionAutenticada,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    const gestorId = EstacionesCacheMiddleware.gestorConListado(req);
    if (gestorId === null) {
      next();
      return;
    }

    if (req.method === 'GET') {
      const listado = await this.cache.leer(gestorId);
      if (listado !== null) {
        res.setHeader(CABECERA_CACHE, 'HIT');
        res.type('json').send(listado);
        return;
      }
      // Con un 304 no llegaría el listado y no habría nada que guardar
      delete req.headers['if-none-match'];
      res.locals.versionListado = this.cache.version(gestorId);
    }

    await this.proxy(req, res, next);
  }

  private crearProxy() {
    const opciones = opcionesProxyEstaciones();
    // La respuesta no se envía hasta que termina la operación en Redis: así,
    // quien cambia una estación ya ve el cambio en su siguiente consulta.
    const actualizarCache = responseInterceptor<Request, Response>(
      async (cuerpo, _respuestaServicio, req, res) => {
        await this.actualizar(req, res, cuerpo);
        return cuerpo;
      },
    );
    return createProxyMiddleware<Request, Response>({
      ...opciones,
      selfHandleResponse: true,
      on: {
        ...opciones.on,
        proxyRes: (respuestaServicio, req, res) => {
          prepararRespuestaServicio(respuestaServicio);
          // Si el servicio corta a medias, se corta también al cliente: la
          // librería respondería 200 con el texto del error.
          respuestaServicio.once('error', () => res.destroy());
          actualizarCache(respuestaServicio, req, res).catch(() =>
            res.destroy(),
          );
        },
      },
    });
  }

  private async actualizar(
    req: PeticionAutenticada,
    res: Response,
    cuerpo: Buffer,
  ): Promise<void> {
    const gestorId = req.usuario?.gestorId;
    if (!gestorId) {
      return;
    }
    if (req.method === 'GET') {
      res.setHeader(CABECERA_CACHE, 'MISS');
      if (res.statusCode === Number(HttpStatus.OK)) {
        await this.cache.guardar(
          gestorId,
          cuerpo.toString('utf8'),
          res.locals.versionListado as number,
        );
      }
      return;
    }
    if (res.statusCode >= 200 && res.statusCode < 300) {
      await this.cache.borrar(gestorId);
    }
  }

  /**
   * Gestor del token si la petición puede usar la caché, o `null` si no. Fuera
   * quedan los roles sin permiso (responde el microservicio), las lecturas con
   * parámetros y HEAD, que Express atiende como un GET pero no trae cuerpo.
   */
  private static gestorConListado(req: PeticionAutenticada): string | null {
    const { usuario } = req;
    if (!usuario || !ROLES_LISTADO.includes(usuario.rol)) {
      return null;
    }
    const conParametros = Object.keys(req.query).length > 0;
    if (req.method === 'HEAD' || (req.method === 'GET' && conParametros)) {
      return null;
    }
    return usuario.gestorId;
  }
}
