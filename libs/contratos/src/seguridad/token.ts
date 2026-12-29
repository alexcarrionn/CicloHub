/** Roles que puede llevar el token. */
export type RolToken = 'ADMIN' | 'GESTOR' | 'USUARIO' | 'TRANSPORTISTA';

/**
 * Contenido propio del JWT de acceso. Lo emite `usuarios` al iniciar sesión, y
 * la pasarela y los demás servicios lo leen después de comprobar la firma. El
 * `gestorId` de una operación sale siempre de aquí, nunca de la petición.
 */
export interface ContenidoToken {
  /** Identificador del usuario. */
  sub: string;
  rol: RolToken;
  /** Gestor al que pertenece. No está si el rol es ADMIN. */
  gestorId?: string;
}

/** Quién emite el token (`iss`). */
export const EMISOR_TOKEN = 'ciclohub-usuarios';

/** Para quién es el token (`aud`). */
export const AUDIENCIA_TOKEN = 'ciclohub-api';

/**
 * Único algoritmo de firma admitido. Quien compruebe un token tiene que
 * indicarlo, para no aceptar tokens sin firmar o con otro algoritmo.
 */
export const ALGORITMO_TOKEN = 'HS256';

/** Variable de entorno con el secreto que firma y comprueba los tokens. */
export const VARIABLE_SECRETO_TOKEN = 'JWT_SECRET';

/** HS256 necesita una clave de al menos 256 bits (RFC 7518, 3.2). */
export const BYTES_MINIMOS_SECRETO = 32;

/**
 * Secreto de los tokens, tomado del entorno. Lanza un error si falta o es
 * demasiado corto, para que el servicio no arranque con una firma insegura.
 */
export function secretoToken(entorno: NodeJS.ProcessEnv = process.env): string {
  const secreto = entorno[VARIABLE_SECRETO_TOKEN] ?? '';
  if (Buffer.byteLength(secreto) < BYTES_MINIMOS_SECRETO) {
    throw new Error(
      `${VARIABLE_SECRETO_TOKEN} tiene que tener al menos ${BYTES_MINIMOS_SECRETO} bytes`,
    );
  }
  return secreto;
}
