import { Either, left, right } from '../../compartido/dominio/either';
import { DatoNoValidoError } from './errores/dato-no-valido.error';

/** La misma longitud mínima que en el servicio de usuarios. */
export const LONGITUD_MINIMA_CONTRASENA = 8;

/**
 * Contraseña en claro, ya validada. Solo vive hasta que se cifra: lo que se
 * guarda es su hash.
 */
export class Contrasena {
  private constructor(readonly valor: string) {}

  static create(texto: string): Either<DatoNoValidoError, Contrasena> {
    // No se recortan los espacios: forman parte de la contraseña.
    if (texto === '') {
      return left(DatoNoValidoError.create('contrasenaObligatoria'));
    }
    if (texto.length < LONGITUD_MINIMA_CONTRASENA) {
      return left(DatoNoValidoError.create('contrasenaCorta'));
    }
    return right(new Contrasena(texto));
  }
}
