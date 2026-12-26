import { Either, left, right } from '../../compartido/dominio/either';
import { DatoNoValidoError } from './errores/dato-no-valido.error';

/** Longitud máxima de una dirección de email. */
export const LONGITUD_MAXIMA_EMAIL = 254;

/** Algo, una sola @, y un dominio con punto; sin espacios. */
const FORMATO_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Email normalizado, con las mismas reglas que el servicio de usuarios. */
export class Email {
  private constructor(readonly valor: string) {}

  static create(texto: string): Either<DatoNoValidoError, Email> {
    const valor = texto.trim().toLowerCase();
    if (valor === '') {
      return left(DatoNoValidoError.create('emailObligatorio'));
    }
    if (valor.length > LONGITUD_MAXIMA_EMAIL || !FORMATO_EMAIL.test(valor)) {
      return left(DatoNoValidoError.create('emailNoValido'));
    }
    return right(new Email(valor));
  }
}
