import { PlanNoValidoError } from './errores/plan-no-valido.error';
import {
  MAX_BICICLETAS_BASICO,
  MAX_ESTACIONES_BASICO,
  NombrePlan,
  Plan,
} from './plan';

describe('Plan', () => {
  // Caja negra: clases de equivalencia válidas (los dos planes, escritos de
  // varias formas) y no válidas (otro plan, vacío, con tilde).
  describe('create: clases de equivalencia', () => {
    it.each([
      ['BASICO', NombrePlan.BASICO],
      ['PREMIUM', NombrePlan.PREMIUM],
      ['premium', NombrePlan.PREMIUM],
      ['  Basico  ', NombrePlan.BASICO],
    ])('acepta "%s" como %s', (texto, esperado) => {
      const resultado = Plan.create(texto);

      expect(resultado.isRight()).toBe(true);
      expect((resultado.value as Plan).nombre).toBe(esperado);
    });

    it.each([['ORO'], [''], ['   '], ['BÁSICO']])('rechaza "%s"', (texto) => {
      const resultado = Plan.create(texto);

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(PlanNoValidoError);
    });
  });

  describe('limitesPorDefecto', () => {
    it('el Básico tiene 10 estaciones y 100 bicis', () => {
      const plan = Plan.create('BASICO').value as Plan;

      expect(plan.limitesPorDefecto).toEqual({
        maxEstaciones: MAX_ESTACIONES_BASICO,
        maxBicicletas: MAX_BICICLETAS_BASICO,
      });
      expect(MAX_ESTACIONES_BASICO).toBe(10);
      expect(MAX_BICICLETAS_BASICO).toBe(100);
    });

    it('el Premium no tiene límite', () => {
      const plan = Plan.create('PREMIUM').value as Plan;

      expect(plan.limitesPorDefecto).toEqual({
        maxEstaciones: null,
        maxBicicletas: null,
      });
    });

    it('devuelve una copia: cambiarla no cambia los del plan', () => {
      const plan = Plan.create('BASICO').value as Plan;

      plan.limitesPorDefecto.maxEstaciones = 0;

      expect(plan.limitesPorDefecto.maxEstaciones).toBe(MAX_ESTACIONES_BASICO);
    });
  });

  it('dos planes con el mismo nombre son iguales', () => {
    const basico = Plan.create('BASICO').value as Plan;

    expect(basico.equals(Plan.create('basico').value as Plan)).toBe(true);
    expect(basico.equals(Plan.create('PREMIUM').value as Plan)).toBe(false);
  });
});
