import { Either, left, right, ValueObject } from '@app/shared';
import { ContrasenaNoValidaError } from './errores/contrasena-no-valida.error';

/** Longitud mínima de la contraseña de un gestor, acordada por el equipo. */
export const LONGITUD_MINIMA_CONTRASENA = 8;

interface ContrasenaProps {
  valor: string;
}

/**
 * Contraseña en claro que elige el gestor, ya validada. Solo vive hasta que
 * se cifra: lo que se guarda es su hash.
 */
export class Contrasena extends ValueObject<ContrasenaProps> {
  private constructor(props: ContrasenaProps) {
    super(props);
  }

  static create(texto: string): Either<ContrasenaNoValidaError, Contrasena> {
    // No se recortan los espacios: forman parte de la contraseña.
    if (texto.length < LONGITUD_MINIMA_CONTRASENA) {
      return left(ContrasenaNoValidaError.create());
    }
    return right(new Contrasena({ valor: texto }));
  }

  get valor(): string {
    return this.props.valor;
  }
}
