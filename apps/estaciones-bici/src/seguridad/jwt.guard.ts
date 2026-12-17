import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ALGORITMO_TOKEN,
  AUDIENCIA_TOKEN,
  ContenidoToken,
  EMISOR_TOKEN,
} from '@app/contratos';
import type { PeticionAutenticada } from './peticion-autenticada';

const PREFIJO_BEARER = 'Bearer ';

/**
 * Comprueba el JWT y guarda su contenido en la petición. La pasarela ya lo ha
 * comprobado, pero el servicio no se fía de quien le llama: lo verifica otra
 * vez para sacar el usuario, el rol y el `gestorId`.
 */
@Injectable()
export class JwtGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const peticion = contexto.switchToHttp().getRequest<PeticionAutenticada>();
    const { authorization } = peticion.headers;
    if (!authorization?.startsWith(PREFIJO_BEARER)) {
      throw JwtGuard.noAutenticado();
    }

    try {
      peticion.usuario = await this.jwt.verifyAsync<ContenidoToken>(
        authorization.slice(PREFIJO_BEARER.length).trim(),
        {
          algorithms: [ALGORITMO_TOKEN],
          issuer: EMISOR_TOKEN,
          audience: AUDIENCIA_TOKEN,
        },
      );
    } catch {
      // No se dice qué falla (firma, caducidad...) para no dar pistas.
      throw JwtGuard.noAutenticado();
    }

    return true;
  }

  private static noAutenticado(): UnauthorizedException {
    return new UnauthorizedException({
      codigo: 'NO_AUTENTICADO',
      mensaje: 'Falta el token de acceso o no es válido',
    });
  }
}
