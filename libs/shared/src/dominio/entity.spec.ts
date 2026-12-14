import { Entity } from './entity';
import { UniqueEntityID } from './unique-entity-id';

interface ModeloPruebaProps {
  nombre: string;
}

/** Entidad mínima para probar la clase base */
class ModeloPrueba extends Entity<ModeloPruebaProps> {
  get nombre(): string {
    return this.props.nombre;
  }

  static create(props: ModeloPruebaProps, id?: UniqueEntityID): ModeloPrueba {
    return new ModeloPrueba(props, id);
  }
}

const UUID_VALIDO = '3b241101-e2bb-4255-8caf-4136c566a962';

describe('Entity', () => {
  it('genera un identificador si se crea sin él', () => {
    const entidad = ModeloPrueba.create({ nombre: 'A' });

    expect(entidad.id).toBeInstanceOf(UniqueEntityID);
  });

  it('conserva el identificador cuando se reconstruye con uno existente', () => {
    const id = UniqueEntityID.create(UUID_VALIDO);

    const entidad = ModeloPrueba.create({ nombre: 'A' }, id);

    expect(entidad.id.value).toBe(UUID_VALIDO);
    expect(entidad.nombre).toBe('A');
  });

  it('es igual a otra entidad con el mismo identificador aunque cambien sus propiedades', () => {
    const id = UniqueEntityID.create(UUID_VALIDO);
    const entidad = ModeloPrueba.create({ nombre: 'A' }, id);
    const otraVersion = ModeloPrueba.create({ nombre: 'B' }, id);

    expect(entidad.equals(otraVersion)).toBe(true);
  });

  it('no es igual a otra entidad con las mismas propiedades y distinto identificador', () => {
    const entidad = ModeloPrueba.create({ nombre: 'A' });
    const otra = ModeloPrueba.create({ nombre: 'A' });

    expect(entidad.equals(otra)).toBe(false);
  });

  it('es igual a sí misma', () => {
    const entidad = ModeloPrueba.create({ nombre: 'A' });

    expect(entidad.equals(entidad)).toBe(true);
  });

  it('no es igual a null ni a undefined', () => {
    const entidad = ModeloPrueba.create({ nombre: 'A' });

    expect(entidad.equals(undefined)).toBe(false);
    expect(entidad.equals(null as unknown as ModeloPrueba)).toBe(false);
  });
});
