import { Either, left, right, ValueObject } from '@app/shared';
import { CodigoActivacionMalFormadoError } from './errores/codigo-activacion-mal-formado.error';

/**
 * Caracteres que puede tener un código: letras mayúsculas y dígitos, sin 0,
 * O, 1 ni I, para que no se confundan al leerlo o dictarlo.
 */
export const ALFABETO_CODIGO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Número de caracteres de un código de activación. */
export const LONGITUD_CODIGO = 8;

const FORMATO_CODIGO = new RegExp(`^[${ALFABETO_CODIGO}]{${LONGITUD_CODIGO}}$`);

/**
 * Texto de un código de activación, por ejemplo `K7MX2QPA`. Es un valor:
 * inmutable y dos códigos son iguales si tienen el mismo texto.
 */
export class Codigo extends ValueObject<{ valor: string }> {
  private constructor(valor: string) {
    super({ valor });
  }

  get valor(): string {
    return this.props.valor;
  }

  static create(
    valor: string,
  ): Either<CodigoActivacionMalFormadoError, Codigo> {
    if (!FORMATO_CODIGO.test(valor)) {
      return left(CodigoActivacionMalFormadoError.create(valor));
    }
    return right(new Codigo(valor));
  }
}
