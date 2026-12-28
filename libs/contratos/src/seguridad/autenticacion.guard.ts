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
  RolToken,
} from './token';
import type {
  PeticionAutenticada,
  UsuarioAutenticado,
} from './usuario-autenticado';

/** Código de error de la API cuando falta el token o no es válido. */
export const CODIGO_NO_AUTENTICADO = 'NO_AUTENTICADO';

const ROLES: readonly RolToken[] = [
  'ADMIN',
  'GESTOR',
  'USUARIO',
  'TRANSPORTISTA',
];

/**
 * Comprueba el JWT de la cabecera `Authorization: Bearer <token>`: firma,
 * caducidad, algoritmo, emisor y audiencia. Si es válido, deja en
 * `request.usuario` quién hace la petición; si no, responde 401.
 *
 * Cada servicio lo aplica aunque la pasarela ya lo haya comprobado: ningún
 * servicio confía en que la petición venga de la pasarela.
 */
@Injectable()
export class AutenticacionGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const peticion = contexto.switchToHttp().getRequest<PeticionAutenticada>();
    const token = AutenticacionGuard.tokenDe(peticion);
    if (token === null) {
      throw AutenticacionGuard.noAutenticado();
    }

    let contenido: ContenidoToken;
    try {
      contenido = await this.jwt.verifyAsync<ContenidoToken>(token, {
        algorithms: [ALGORITMO_TOKEN],
        issuer: EMISOR_TOKEN,
        audience: AUDIENCIA_TOKEN,
      });
    } catch {
      // No se dice si ha caducado o si la firma está mal: no ayuda a un atacante.
      throw AutenticacionGuard.noAutenticado();
    }

    const usuario = AutenticacionGuard.usuarioDe(contenido);
    if (usuario === null) {
      throw AutenticacionGuard.noAutenticado();
    }
    peticion.usuario = usuario;
    return true;
  }

  private static tokenDe(peticion: PeticionAutenticada): string | null {
    const [tipo, token] = (peticion.headers.authorization ?? '').split(' ');
    return tipo === 'Bearer' && token ? token : null;
  }

  /**
   * Comprueba que el contenido tiene la forma que emite `usuarios`. Un token
   * bien firmado pero sin rol conocido, o sin gestor sin ser ADMIN, no se
   * acepta.
   */
  private static usuarioDe(
    contenido: ContenidoToken,
  ): UsuarioAutenticado | null {
    const { sub, rol, gestorId } = contenido;
    if (typeof sub !== 'string' || !ROLES.includes(rol)) {
      return null;
    }
    if (rol !== 'ADMIN' && typeof gestorId !== 'string') {
      return null;
    }
    return { usuarioId: sub, rol, gestorId: gestorId ?? null };
  }

  private static noAutenticado(): UnauthorizedException {
    return new UnauthorizedException({
      codigo: CODIGO_NO_AUTENTICADO,
      mensaje: 'Hace falta un token de acceso válido',
    });
  }
}
