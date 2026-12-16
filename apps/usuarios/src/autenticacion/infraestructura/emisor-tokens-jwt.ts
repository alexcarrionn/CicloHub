import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ALGORITMO_TOKEN,
  AUDIENCIA_TOKEN,
  ContenidoToken,
  EMISOR_TOKEN,
} from '@app/contratos';
import { DatosToken, EmisorTokens } from '../dominio/emisor-tokens';

/** Una hora. No hay token de renovación: al caducar se vuelve a entrar. */
export const SEGUNDOS_VALIDEZ_TOKEN = 3600;

/**
 * Emite los tokens como JWT firmados. El secreto lo pone el `JwtModule` al
 * registrarse; el resto de opciones van aquí, junto al contenido.
 */
@Injectable()
export class EmisorTokensJwt extends EmisorTokens {
  constructor(private readonly jwt: JwtService) {
    super();
  }

  emitir({ usuarioId, rol, gestorId }: DatosToken): Promise<string> {
    const contenido: ContenidoToken = {
      sub: usuarioId,
      rol,
      // Un ADMIN no tiene gestor, y entonces el token no lleva el campo.
      ...(gestorId !== null && { gestorId }),
    };

    return this.jwt.signAsync(contenido, {
      algorithm: ALGORITMO_TOKEN,
      issuer: EMISOR_TOKEN,
      audience: AUDIENCIA_TOKEN,
      expiresIn: SEGUNDOS_VALIDEZ_TOKEN,
    });
  }
}
