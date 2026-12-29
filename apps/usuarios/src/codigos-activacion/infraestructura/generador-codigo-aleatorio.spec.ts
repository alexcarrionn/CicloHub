import { left } from '@app/shared';
import { ALFABETO_CODIGO, Codigo, LONGITUD_CODIGO } from '../dominio/codigo';
import { CodigoActivacionMalFormadoError } from '../dominio/errores/codigo-activacion-mal-formado.error';
import { GeneradorCodigoAleatorio } from './generador-codigo-aleatorio';

describe('GeneradorCodigoAleatorio', () => {
  const generador = new GeneradorCodigoAleatorio();

  it('genera códigos de 8 caracteres del alfabeto permitido', () => {
    const codigos = Array.from(
      { length: 500 },
      () => generador.generar().valor,
    );

    codigos.forEach((valor) => {
      expect(valor).toHaveLength(LONGITUD_CODIGO);
      [...valor].forEach((caracter) =>
        expect(ALFABETO_CODIGO).toContain(caracter),
      );
    });
  });

  it('no repite códigos en 1000 generaciones', () => {
    const codigos = new Set(
      Array.from({ length: 1000 }, () => generador.generar().valor),
    );

    expect(codigos.size).toBe(1000);
  });

  // Caja blanca: la rama defensiva, que solo se da si el alfabeto deja de
  // cumplir el formato del código. Se fuerza con un doble de Codigo.create.
  it('lanza un error si el código generado no cumple el formato', () => {
    const crear = jest
      .spyOn(Codigo, 'create')
      .mockReturnValueOnce(
        left(CodigoActivacionMalFormadoError.create('????????')),
      );

    expect(() => generador.generar()).toThrow(Error);
    crear.mockRestore();
  });
});
