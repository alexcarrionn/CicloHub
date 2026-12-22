import { UniqueEntityID } from '@app/shared';
import { GestorAutorizadoEvent } from './eventos/gestor-autorizado.event';
import { Gestor } from './gestor';
import { NombrePlan, Plan } from './plan';

const AHORA = new Date('2026-12-21T10:00:00Z');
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
        { organizacion: 'Ayuntamiento de Murcia', plan: plan('BASICO') },
        id,
      );

      expect(gestor.id.equals(id)).toBe(true);
      expect(gestor.plan.nombre).toBe(NombrePlan.BASICO);
      expect(gestor.pullDomainEvents()).toHaveLength(0);
    });
  });
});
