import { Either, left, right, ValueObject } from '@app/shared';
import { EmailNoValidoError } from './errores/email-no-valido.error';

/** Longitud máxima de una dirección de email. */
export const LONGITUD_MAXIMA_EMAIL = 254;

/** Algo, una sola @, y un dominio con punto; sin espacios. */
const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface EmailProps {
  valor: string;
}

export class Email extends ValueObject<EmailProps> {
  private constructor(props: EmailProps) {
    super(props);
  }

  static create(texto: string): Either<EmailNoValidoError, Email> {
    // Primero normalizamos
    const valor = texto.trim().toLowerCase();

    // Luego comprobamos la longitud máxima y el formato
    // devolvemos left o right
    if (valor.length > LONGITUD_MAXIMA_EMAIL) {
      return left(EmailNoValidoError.create());
    }
    if (!FORMATO_EMAIL.test(valor)) {
      return left(EmailNoValidoError.create());
    }

    return right(new Email({ valor }));
  }

  get valor(): string {
    return this.props.valor;
  }
}
