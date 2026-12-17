import { Capacidad } from './capacidad';
import { CapacidadNoValidaError } from './errores/capacidad-no-valida.error';

describe('Capacidad', () => {
  it.each([1, 2, 39, 40])('acepta una capacidad de %s', (valor) => {
    const resultado = Capacidad.create(valor);

    expect(resultado.isRight()).toBe(true);
    expect((resultado.value as Capacidad).valor).toBe(valor);
  });

  it.each([0, -1, 41, 2.5, NaN])('rechaza una capacidad de %s', (valor) => {
    const resultado = Capacidad.create(valor);

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(CapacidadNoValidaError);
    expect((resultado.value as CapacidadNoValidaError).errorMessage).toBe(
      'La capacidad debe ser un número entero entre 1 y 40',
    );
  });
});
