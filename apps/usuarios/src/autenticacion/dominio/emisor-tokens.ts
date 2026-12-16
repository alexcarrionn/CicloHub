import { Rol } from './rol';

/** Lo que el token dice de quien ha iniciado sesión. */
export interface DatosToken {
  usuarioId: string;
  rol: Rol;
  /** `null` si es un ADMIN. */
  gestorId: string | null;
}

/** Puerto que emite los tokens de acceso firmados. */
export abstract class EmisorTokens {
  abstract emitir(datos: DatosToken): Promise<string>;
}
