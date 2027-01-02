import {
  Injectable,
  NestMiddleware,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { NextFunction, Response } from 'express';
import {
  ALGORITMO_TOKEN,
  AUDIENCIA_TOKEN,
  ContenidoToken,
  EMISOR_TOKEN,
  type PeticionAutenticada,
} from '@app/contratos';

const PREFIJO_BEARER = 'Bearer ';

/**
 * Comprueba el JWT antes de reenviar la petición. Si falta o no es válido
 * responde 401 y la petición no llega al microservicio. Si es válido, deja en
 * `req.usuario` quién la hace. Las rutas públicas se excluyen al registrarlo en
 * el módulo.
 */
@Injectable()
export class JwtMiddleware implements NestMiddleware {
  constructor(private readonly jwt: JwtService) {}

  async use(
    req: PeticionAutenticada,
    _res: Response,
    next: NextFunction,
  ): Promise<void> {
    const { authorization } = req.headers;
    if (!authorization?.startsWith(PREFIJO_BEARER)) {
      throw JwtMiddleware.noAutenticado();
    }

    try {
      const { sub, rol, gestorId } = await this.jwt.verifyAsync<ContenidoToken>(
        authorization.slice(PREFIJO_BEARER.length).trim(),
        {
          algorithms: [ALGORITMO_TOKEN],
          issuer: EMISOR_TOKEN,
          audience: AUDIENCIA_TOKEN,
        },
      );
      req.usuario = { usuarioId: sub, rol, gestorId: gestorId ?? null };
    } catch {
      // No se dice qué falla (firma, caducidad...) para no dar pistas.
      throw JwtMiddleware.noAutenticado();
    }

    next();
  }

  private static noAutenticado(): UnauthorizedException {
    return new UnauthorizedException({
      codigo: 'NO_AUTENTICADO',
      mensaje: 'Falta el token de acceso o no es válido',
    });
  }
}
