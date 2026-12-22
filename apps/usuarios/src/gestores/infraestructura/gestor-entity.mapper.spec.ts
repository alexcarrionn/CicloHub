import { Gestor } from '../dominio/gestor';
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
  it('pasa a la fila el id, la organización y el plan como texto', () => {
    const gestor = gestorDePrueba();

    const fila = GestorEntityMapper.aPersistencia(gestor);

    expect(fila).toBeInstanceOf(GestorEntity);
    expect(fila).toEqual({
      id: gestor.id.value,
      organizacion: 'Ayuntamiento de Murcia',
      plan: 'PREMIUM',
    });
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
});
