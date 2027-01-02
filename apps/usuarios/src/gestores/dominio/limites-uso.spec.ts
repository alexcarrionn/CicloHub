import { LimitesUsoNoValidosError } from './errores/limites-uso-no-validos.error';
import { LimitesUso } from './limites-uso';

describe('LimitesUso', () => {
  // Caja blanca: caminos básicos de validarLimite (null, !Number.isInteger, limite < 0)
  // y cortocircuito en create (diario inválido antes que semanal).
  // Caja negra: particiones de equivalencia (null, 0, enteros > 0, negativos, decimales, no finitos)
  // y valores límite (-1, 0, 1).
  describe('create', () => {
    it.each([
      [null, null],
      [0, 0],
      [0, null],
      [null, 180],
      [60, 180],
      [240, 180],
    ])(
      'acepta la combinación válida diario=%s y semanal=%s',
      (limiteDiarioMinutos, limiteSemanalMinutos) => {
        const resultado = LimitesUso.create({
          limiteDiarioMinutos,
          limiteSemanalMinutos,
        });

        expect(resultado.isRight()).toBe(true);
        if (resultado.isRight()) {
          expect(resultado.value.limiteDiarioMinutos).toBe(limiteDiarioMinutos);
          expect(resultado.value.limiteSemanalMinutos).toBe(
            limiteSemanalMinutos,
          );
        }
      },
    );

    it.each([-1, 0.5, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
      'rechaza un límite diario inválido (%s) indicando el campo limiteDiarioMinutos',
      (invalido) => {
        const resultado = LimitesUso.create({
          limiteDiarioMinutos: invalido,
          limiteSemanalMinutos: 180,
        });

        expect(resultado.isLeft()).toBe(true);
        expect(resultado.value).toBeInstanceOf(LimitesUsoNoValidosError);
        expect((resultado.value as LimitesUsoNoValidosError).campo).toBe(
          'limiteDiarioMinutos',
        );
      },
    );

    it.each([-1, 0.5, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
      'rechaza un límite semanal inválido (%s) indicando el campo limiteSemanalMinutos',
      (invalido) => {
        const resultado = LimitesUso.create({
          limiteDiarioMinutos: 60,
          limiteSemanalMinutos: invalido,
        });

        expect(resultado.isLeft()).toBe(true);
        expect(resultado.value).toBeInstanceOf(LimitesUsoNoValidosError);
        expect((resultado.value as LimitesUsoNoValidosError).campo).toBe(
          'limiteSemanalMinutos',
        );
      },
    );

    it('informa primero del campo diario si ambos límites son inválidos', () => {
      const resultado = LimitesUso.create({
        limiteDiarioMinutos: -1,
        limiteSemanalMinutos: -2,
      });

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(LimitesUsoNoValidosError);
      expect((resultado.value as LimitesUsoNoValidosError).campo).toBe(
        'limiteDiarioMinutos',
      );
    });
  });

  describe('sinLimite', () => {
    it('crea unos límites con diario y semanal a null', () => {
      const limites = LimitesUso.sinLimite();

      expect(limites.limiteDiarioMinutos).toBeNull();
      expect(limites.limiteSemanalMinutos).toBeNull();
    });
  });

  describe('equals', () => {
    it('considera iguales dos instancias con los mismos valores (incluidos null y 0)', () => {
      const a = LimitesUso.create({
        limiteDiarioMinutos: 0,
        limiteSemanalMinutos: null,
      }).value as LimitesUso;
      const b = LimitesUso.create({
        limiteDiarioMinutos: 0,
        limiteSemanalMinutos: null,
      }).value as LimitesUso;

      expect(a.equals(b)).toBe(true);
      expect(
        LimitesUso.sinLimite().equals(
          LimitesUso.create({
            limiteDiarioMinutos: null,
            limiteSemanalMinutos: null,
          }).value as LimitesUso,
        ),
      ).toBe(true);
    });

    it('considera distintos dos instancias si difiere diario o semanal (incluido 0 frente a null)', () => {
      const base = LimitesUso.create({
        limiteDiarioMinutos: 0,
        limiteSemanalMinutos: 180,
      }).value as LimitesUso;
      const distintoDiario = LimitesUso.create({
        limiteDiarioMinutos: null,
        limiteSemanalMinutos: 180,
      }).value as LimitesUso;
      const distintoSemanal = LimitesUso.create({
        limiteDiarioMinutos: 0,
        limiteSemanalMinutos: 240,
      }).value as LimitesUso;

      expect(base.equals(distintoDiario)).toBe(false);
      expect(base.equals(distintoSemanal)).toBe(false);
    });
  });
});
