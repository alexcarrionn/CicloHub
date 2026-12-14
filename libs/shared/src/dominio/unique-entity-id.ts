import { v4 as uuidv4, validate } from 'uuid';

/**
 * Identificador de una entidad: un UUID v4.
 *
 * Una entidad nueva se crea sin identificador y se le genera uno. Si viene de
 * la base de datos o de una petición, se reconstruye con el que ya tiene, y
 * entonces se comprueba que sea un UUID v4 válido.
 */
export class UniqueEntityID {
  readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  static create(plainId?: string): UniqueEntityID {
    if (plainId === undefined) {
      return new UniqueEntityID(uuidv4());
    }
    if (!validate(plainId)) {
      throw new Error(`UUID v4 no válido: ${plainId}`);
    }
    return new UniqueEntityID(plainId);
  }

  equals(other?: UniqueEntityID): boolean {
    if (other === null || other === undefined) {
      return false;
    }
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
