import { randomInt } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ALFABETO_CODIGO, Codigo, LONGITUD_CODIGO } from '../dominio/codigo';
import { GeneradorCodigo } from '../dominio/generador-codigo';

/**
 * Genera códigos con `crypto.randomInt`, un generador criptográficamente
 * seguro: con `Math.random` los códigos se podrían predecir (OWASP A02).
 */
@Injectable()
export class GeneradorCodigoAleatorio extends GeneradorCodigo {
  generar(): Codigo {
    const caracteres = Array.from(
      { length: LONGITUD_CODIGO },
      () => ALFABETO_CODIGO[randomInt(ALFABETO_CODIGO.length)],
    );
    const resultado = Codigo.create(caracteres.join(''));
    if (resultado.isLeft()) {
      // Solo pasaría si el alfabeto y el formato dejaran de coincidir.
      throw new Error(resultado.value.errorMessage);
    }
    return resultado.value;
  }
}
