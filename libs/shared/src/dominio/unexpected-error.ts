import { DomainError } from './domain-error';

/**
 * Fallo inesperado de infraestructura (la base de datos no responde, Kafka
 * rechaza un mensaje…) que llega al dominio o a la aplicación.
 *
 * Se envuelve en este error para devolverlo en un `Either` como el resto. El
 * mensaje es genérico a propósito: la causa original se guarda en `error`
 * para registrarla, pero no se envía al cliente.
 */
export class UnexpectedError implements DomainError {
  readonly errorMessage = 'Se ha producido un error inesperado';

  readonly error: unknown;

  private constructor(error: unknown) {
    this.error = error;
  }

  static create(error: unknown): UnexpectedError {
    return new UnexpectedError(error);
  }
}
