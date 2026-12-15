import { ALFABETO_CODIGO, LONGITUD_CODIGO } from '../dominio/codigo';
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
});
