import { Either, left, right } from '../../compartido/dominio/either';
import { DatoNoValidoError } from './errores/dato-no-valido.error';

/** Nombre y apellidos del transportista. */
export class NombreCompleto {
  private constructor(readonly valor: string) {}

  static create(texto: string): Either<DatoNoValidoError, NombreCompleto> {
    const valor = texto.trim();
    if (valor === '') {
      return left(DatoNoValidoError.create('nombreObligatorio'));
    }
    return right(new NombreCompleto(valor));
  }
}
