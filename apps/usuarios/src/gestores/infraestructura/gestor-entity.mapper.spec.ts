import { UniqueEntityID } from '@app/shared';
import { Gestor } from '../dominio/gestor';
import { LimitesUso } from '../dominio/limites-uso';
import { NombrePlan, Plan } from '../dominio/plan';
import { GestorEntityMapper } from './gestor-entity.mapper';
import { GestorEntity } from './gestor.entity';

function gestorDePrueba(): Gestor {
  return Gestor.darDeAlta(
    {
      organizacion: 'Ayuntamiento de Murcia',
      plan: Plan.create('PREMIUM').value as Plan,
    },
    new Date('2026-12-21T10:00:00Z'),
  );
}

describe('GestorEntityMapper', () => {
  it('pasa a la fila el id, la organización, el plan y los límites', () => {
    const gestor = gestorDePrueba();

    const fila = GestorEntityMapper.aPersistencia(gestor);

    expect(fila).toBeInstanceOf(GestorEntity);
    expect(fila).toMatchObject({
      id: gestor.id.value,
      organizacion: 'Ayuntamiento de Murcia',
      plan: 'PREMIUM',
      limiteDiarioMinutos: null,
      limiteSemanalMinutos: null,
    });
  });

  it('conserva límites con enteros, 0 y null en ambos sentidos', () => {
    const id = UniqueEntityID.create('0b5d8a3e-7c41-4f2a-9e6b-1d2c3b4a5f60');
    const gestor = Gestor.create(
      {
        organizacion: 'Ayuntamiento de Murcia',
        plan: Plan.create('BASICO').value as Plan,
        limitesUso: LimitesUso.create({
          limiteDiarioMinutos: 0,
          limiteSemanalMinutos: 600,
        }).value as LimitesUso,
      },
      id,
    );

    const fila = GestorEntityMapper.aPersistencia(gestor);
    const reconstruido = GestorEntityMapper.aDominio(fila);

    expect(fila.limiteDiarioMinutos).toBe(0);
    expect(fila.limiteSemanalMinutos).toBe(600);
    expect(reconstruido.limitesUso.equals(gestor.limitesUso)).toBe(true);
  });

  it('reconstruye el mismo gestor, con su id y sin eventos', () => {
    const gestor = gestorDePrueba();

    const reconstruido = GestorEntityMapper.aDominio(
      GestorEntityMapper.aPersistencia(gestor),
    );

    expect(reconstruido.equals(gestor)).toBe(true);
    expect(reconstruido.organizacion).toBe('Ayuntamiento de Murcia');
    expect(reconstruido.plan.nombre).toBe(NombrePlan.PREMIUM);
    expect(reconstruido.pullDomainEvents()).toHaveLength(0);
  });

  it('lanza un error si la fila tiene un plan no válido', () => {
    const fila = {
      ...GestorEntityMapper.aPersistencia(gestorDePrueba()),
      plan: 'ORO',
    };

    expect(() => GestorEntityMapper.aDominio(fila)).toThrow(/plan no válido/);
  });

  it.each([
    { limiteDiarioMinutos: -1, limiteSemanalMinutos: null },
    { limiteDiarioMinutos: null, limiteSemanalMinutos: -5 },
  ])(
    'lanza un error si la fila tiene un límite negativo (%j)',
    (limitesInvalidos) => {
      const fila = {
        ...GestorEntityMapper.aPersistencia(gestorDePrueba()),
        ...limitesInvalidos,
      };

      expect(() => GestorEntityMapper.aDominio(fila)).toThrow(
        /límites de uso no válidos/,
      );
    },
  );
});
