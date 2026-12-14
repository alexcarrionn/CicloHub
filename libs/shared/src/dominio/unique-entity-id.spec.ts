import { validate, version } from 'uuid';
import { UniqueEntityID } from './unique-entity-id';

const UUID_VALIDO = '3b241101-e2bb-4255-8caf-4136c566a962';

describe('UniqueEntityID', () => {
  it('genera un UUID v4 cuando se crea sin identificador', () => {
    const id = UniqueEntityID.create();

    expect(validate(id.value)).toBe(true);
    expect(version(id.value)).toBe(4);
  });

  it('genera un identificador distinto en cada creación', () => {
    const primero = UniqueEntityID.create();
    const segundo = UniqueEntityID.create();

    expect(primero.equals(segundo)).toBe(false);
  });

  it('conserva el identificador que recibe si es un UUID válido', () => {
    const id = UniqueEntityID.create(UUID_VALIDO);

    expect(id.value).toBe(UUID_VALIDO);
    expect(id.toString()).toBe(UUID_VALIDO);
  });

  it('rechaza un identificador que no es un UUID', () => {
    expect(() => UniqueEntityID.create('bici-1')).toThrow(
      'UUID v4 no válido: bici-1',
    );
  });

  it('considera iguales dos identificadores con el mismo valor', () => {
    const id = UniqueEntityID.create(UUID_VALIDO);
    const mismo = UniqueEntityID.create(UUID_VALIDO);

    expect(id.equals(mismo)).toBe(true);
  });

  it('no es igual a null ni a undefined', () => {
    const id = UniqueEntityID.create(UUID_VALIDO);

    expect(id.equals(undefined)).toBe(false);
    expect(id.equals(null as unknown as UniqueEntityID)).toBe(false);
  });
});
