import { DomainError } from './domain-error';
import { Either, left, Left, right, Right } from './either';

interface CapacidadNoValidaError extends DomainError {
  readonly capacidad: number;
}

/** Operación de ejemplo que puede fallar: valida la capacidad de una estación. */
function validarCapacidad(
  capacidad: number,
): Either<CapacidadNoValidaError, number> {
  if (capacidad <= 0) {
    return left({
      capacidad,
      errorMessage: `La capacidad tiene que ser positiva: ${capacidad}`,
    });
  }
  return right(capacidad);
}

describe('Either', () => {
  describe('left', () => {
    it('guarda el error en el lado izquierdo', () => {
      const resultado = left<string, number>('fallo');

      expect(resultado).toBeInstanceOf(Left);
      expect(resultado.isLeft()).toBe(true);
      expect(resultado.isRight()).toBe(false);
      expect(resultado.value).toBe('fallo');
    });
  });

  describe('right', () => {
    it('guarda el valor en el lado derecho', () => {
      const resultado = right<string, number>(10);

      expect(resultado).toBeInstanceOf(Right);
      expect(resultado.isRight()).toBe(true);
      expect(resultado.isLeft()).toBe(false);
      expect(resultado.value).toBe(10);
    });
  });

  describe('en una operación que puede fallar', () => {
    it('devuelve el valor a la derecha cuando la regla se cumple', () => {
      const resultado = validarCapacidad(10);

      expect(resultado.isRight()).toBe(true);
      expect(resultado.value).toBe(10);
    });

    it('devuelve el error a la izquierda cuando la regla no se cumple', () => {
      const resultado = validarCapacidad(0);

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toEqual({
        capacidad: 0,
        errorMessage: 'La capacidad tiene que ser positiva: 0',
      });
    });

    it('permite usar el valor con su tipo después de comprobar el lado', () => {
      const resultado = validarCapacidad(20);

      const doble = resultado.isRight() ? resultado.value * 2 : 0;

      expect(doble).toBe(40);
    });
  });
});
