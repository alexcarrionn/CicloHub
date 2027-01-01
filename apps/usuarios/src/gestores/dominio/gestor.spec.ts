import { UniqueEntityID } from '@app/shared';
import { GestorAutorizadoEvent } from './eventos/gestor-autorizado.event';
import { LimitesGestorCambiadosEvent } from './eventos/limites-gestor-cambiados.event';
import { LimitesUsoNoValidosError } from './errores/limites-uso-no-validos.error';
import { Gestor } from './gestor';
import { NombrePlan, Plan } from './plan';
import { LimitesUso } from './limites-uso';

const AHORA = new Date('2026-12-21T10:00:00Z');
const DESPUES = new Date('2026-12-21T12:00:00Z');
const ID_GESTOR = '0b5d8a3e-7c41-4f2a-9e6b-1d2c3b4a5f60';

function plan(nombre: string): Plan {
  return Plan.create(nombre).value as Plan;
}

describe('Gestor', () => {
  describe('darDeAlta', () => {
    it('crea el gestor con su organización y su plan', () => {
      const gestor = Gestor.darDeAlta(
        { organizacion: 'Ayuntamiento de Murcia', plan: plan('PREMIUM') },
        AHORA,
      );

      expect(gestor.organizacion).toBe('Ayuntamiento de Murcia');
      expect(gestor.plan.nombre).toBe(NombrePlan.PREMIUM);
    });

    it.each([NombrePlan.BASICO, NombrePlan.PREMIUM])(
      'registra GestorAutorizadoEvent con su id y el plan %s',
      (nombre) => {
        const gestor = Gestor.darDeAlta(
          { organizacion: 'Ayuntamiento de Murcia', plan: plan(nombre) },
          AHORA,
        );

        const eventos = gestor.pullDomainEvents();

        expect(eventos).toHaveLength(1);
        expect(eventos[0]).toBeInstanceOf(GestorAutorizadoEvent);
        expect(eventos[0]).toEqual(
          new GestorAutorizadoEvent(gestor.id.toString(), nombre, AHORA),
        );
      },
    );

    it('inicializa los límites de uso sin límite y no emite LimitesGestorCambiadosEvent', () => {
      const gestor = Gestor.darDeAlta(
        { organizacion: 'Ayuntamiento de Murcia', plan: plan('BASICO') },
        AHORA,
      );

      expect(gestor.limitesUso.equals(LimitesUso.sinLimite())).toBe(true);
      const eventos = gestor.pullDomainEvents();
      expect(eventos).toHaveLength(1);
      expect(
        eventos.some((evento) => evento instanceof LimitesGestorCambiadosEvent),
      ).toBe(false);
    });

    it('cada gestor nuevo tiene un id distinto', () => {
      const props = { organizacion: 'Ayuntamiento', plan: plan('BASICO') };

      const uno = Gestor.darDeAlta(props, AHORA);
      const otro = Gestor.darDeAlta(props, AHORA);

      expect(uno.id.equals(otro.id)).toBe(false);
    });
  });

  describe('create', () => {
    it('reconstruye un gestor guardado con su id y sin eventos', () => {
      const id = UniqueEntityID.create(ID_GESTOR);

      const gestor = Gestor.create(
        {
          organizacion: 'Ayuntamiento de Murcia',
          plan: plan('BASICO'),
          limitesUso: LimitesUso.sinLimite(),
        },
        id,
      );

      expect(gestor.id.equals(id)).toBe(true);
      expect(gestor.plan.nombre).toBe(NombrePlan.BASICO);
      expect(gestor.pullDomainEvents()).toHaveLength(0);
    });
  });

  // Caja blanca: caminos básicos de cambiarLimitesUso (valores por defecto, validación, igualdad, mutación + evento).
  describe('cambiarLimitesUso', () => {
    function gestorSinLimites(): Gestor {
      const gestor = Gestor.darDeAlta(
        { organizacion: 'Ayuntamiento de Murcia', plan: plan('PREMIUM') },
        AHORA,
      );
      gestor.pullDomainEvents();
      return gestor;
    }

    it('actualiza ambos límites y emite LimitesGestorCambiadosEvent', () => {
      const gestor = gestorSinLimites();

      const resultado = gestor.cambiarLimitesUso(
        { limiteDiarioMinutos: 120, limiteSemanalMinutos: 600 },
        DESPUES,
      );

      expect(resultado.isRight()).toBe(true);
      expect(gestor.limitesUso.limiteDiarioMinutos).toBe(120);
      expect(gestor.limitesUso.limiteSemanalMinutos).toBe(600);
      expect(gestor.pullDomainEvents()).toEqual([
        new LimitesGestorCambiadosEvent(
          gestor.id.toString(),
          null,
          120,
          null,
          600,
          DESPUES,
        ),
      ]);
    });

    it('actualiza solo el límite diario conservando el semanal actual', () => {
      const gestor = gestorSinLimites();
      gestor.cambiarLimitesUso(
        { limiteDiarioMinutos: 120, limiteSemanalMinutos: 600 },
        AHORA,
      );
      gestor.pullDomainEvents();

      const resultado = gestor.cambiarLimitesUso(
        { limiteDiarioMinutos: 90 },
        DESPUES,
      );

      expect(resultado.isRight()).toBe(true);
      expect(gestor.limitesUso.limiteDiarioMinutos).toBe(90);
      expect(gestor.limitesUso.limiteSemanalMinutos).toBe(600);
      expect(gestor.pullDomainEvents()).toEqual([
        new LimitesGestorCambiadosEvent(
          gestor.id.toString(),
          120,
          90,
          600,
          600,
          DESPUES,
        ),
      ]);
    });

    it('actualiza solo el límite semanal conservando el diario actual', () => {
      const gestor = gestorSinLimites();
      gestor.cambiarLimitesUso(
        { limiteDiarioMinutos: 90, limiteSemanalMinutos: 600 },
        AHORA,
      );
      gestor.pullDomainEvents();

      const resultado = gestor.cambiarLimitesUso(
        { limiteSemanalMinutos: 480 },
        DESPUES,
      );

      expect(resultado.isRight()).toBe(true);
      expect(gestor.limitesUso.limiteDiarioMinutos).toBe(90);
      expect(gestor.limitesUso.limiteSemanalMinutos).toBe(480);
      expect(gestor.pullDomainEvents()).toEqual([
        new LimitesGestorCambiadosEvent(
          gestor.id.toString(),
          90,
          90,
          600,
          480,
          DESPUES,
        ),
      ]);
    });

    it('permite cambiar límites a 0 y luego quitarlos pasando a null', () => {
      const gestor = gestorSinLimites();

      const aCero = gestor.cambiarLimitesUso(
        { limiteDiarioMinutos: 0, limiteSemanalMinutos: 0 },
        AHORA,
      );
      expect(aCero.isRight()).toBe(true);
      expect(gestor.limitesUso.limiteDiarioMinutos).toBe(0);
      expect(gestor.limitesUso.limiteSemanalMinutos).toBe(0);
      gestor.pullDomainEvents();

      const aNull = gestor.cambiarLimitesUso(
        { limiteDiarioMinutos: null, limiteSemanalMinutos: null },
        DESPUES,
      );
      expect(aNull.isRight()).toBe(true);
      expect(gestor.limitesUso.limiteDiarioMinutos).toBeNull();
      expect(gestor.limitesUso.limiteSemanalMinutos).toBeNull();
      expect(gestor.pullDomainEvents()).toEqual([
        new LimitesGestorCambiadosEvent(
          gestor.id.toString(),
          0,
          null,
          0,
          null,
          DESPUES,
        ),
      ]);
    });

    it('devuelve left sin mutar ni emitir evento si algún límite es inválido', () => {
      const gestor = gestorSinLimites();
      gestor.cambiarLimitesUso(
        { limiteDiarioMinutos: 120, limiteSemanalMinutos: 600 },
        AHORA,
      );
      gestor.pullDomainEvents();

      const resultado = gestor.cambiarLimitesUso(
        { limiteDiarioMinutos: -1, limiteSemanalMinutos: 300 },
        DESPUES,
      );

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(LimitesUsoNoValidosError);
      expect(gestor.limitesUso.limiteDiarioMinutos).toBe(120);
      expect(gestor.limitesUso.limiteSemanalMinutos).toBe(600);
      expect(gestor.pullDomainEvents()).toHaveLength(0);
    });

    it('devuelve right sin emitir evento si los límites no cambian realmente', () => {
      const gestor = gestorSinLimites();
      gestor.cambiarLimitesUso(
        { limiteDiarioMinutos: 120, limiteSemanalMinutos: null },
        AHORA,
      );
      gestor.pullDomainEvents();

      const resultado = gestor.cambiarLimitesUso(
        { limiteDiarioMinutos: 120 },
        DESPUES,
      );

      expect(resultado.isRight()).toBe(true);
      expect(gestor.pullDomainEvents()).toHaveLength(0);
    });
  });
});
