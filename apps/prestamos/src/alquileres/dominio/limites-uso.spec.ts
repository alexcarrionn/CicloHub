import { LimitesUso } from './limites-uso';
import { LimitesUsoNoValidosError } from './errores/limites-uso-no-validos.error';

describe('LimitesUso (particiones y valores límite)', () => {
  it.each([
    [0, 0],
    [60, 180],
    [null, null],
    [0, null],
    [null, 180],
  ])('acepta los límites diario %s y semanal %s', (diario, semanal) => {
    const resultado = LimitesUso.create({
      limiteDiarioMinutos: diario,
      limiteSemanalMinutos: semanal,
    });

    expect(resultado.isRight()).toBe(true);
    expect(resultado.value).toMatchObject({
      limiteDiarioMinutos: diario,
      limiteSemanalMinutos: semanal,
    });
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rechaza un límite diario no entero no negativo: %s',
    (limiteDiarioMinutos) => {
      const resultado = LimitesUso.create({
        limiteDiarioMinutos,
        limiteSemanalMinutos: null,
      });

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(LimitesUsoNoValidosError);
    },
  );

  it('rechaza un límite semanal inválido aunque el diario sea válido', () => {
    const resultado = LimitesUso.create({
      limiteDiarioMinutos: 60,
      limiteSemanalMinutos: -1,
    });

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(LimitesUsoNoValidosError);
  });

  it('crea por defecto límites diario y semanal sin tope', () => {
    expect(LimitesUso.sinLimite()).toMatchObject({
      limiteDiarioMinutos: null,
      limiteSemanalMinutos: null,
    });
  });
});
