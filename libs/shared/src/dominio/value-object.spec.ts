import { ValueObject } from './value-object';

interface CoordenadasProps {
  latitud: number;
  longitud: number;
}

/** Valor mínimo para probar la clase base */
class Coordenadas extends ValueObject<CoordenadasProps> {
  get latitud(): number {
    return this.props.latitud;
  }

  static create(props: CoordenadasProps): Coordenadas {
    return new Coordenadas(props);
  }
}

describe('ValueObject', () => {
  it('es igual a otro valor con las mismas propiedades', () => {
    const murcia = Coordenadas.create({ latitud: 37.98, longitud: -1.13 });
    const mismasCoordenadas = Coordenadas.create({
      latitud: 37.98,
      longitud: -1.13,
    });

    expect(murcia.equals(mismasCoordenadas)).toBe(true);
  });

  it('no es igual a otro valor con alguna propiedad distinta', () => {
    const murcia = Coordenadas.create({ latitud: 37.98, longitud: -1.13 });
    const cartagena = Coordenadas.create({ latitud: 37.6, longitud: -0.98 });

    expect(murcia.equals(cartagena)).toBe(false);
  });

  it('no es igual a null ni a undefined', () => {
    const murcia = Coordenadas.create({ latitud: 37.98, longitud: -1.13 });

    expect(murcia.equals(undefined)).toBe(false);
    expect(murcia.equals(null as unknown as Coordenadas)).toBe(false);
  });

  it('no cambia aunque se modifique el objeto con el que se creó', () => {
    const props = { latitud: 37.98, longitud: -1.13 };
    const murcia = Coordenadas.create(props);

    props.latitud = 0;

    expect(murcia.latitud).toBe(37.98);
  });

  it('tiene sus propiedades congeladas', () => {
    const murcia = Coordenadas.create({ latitud: 37.98, longitud: -1.13 });

    // eslint-disable-next-line @typescript-eslint/dot-notation -- se accede a `props` (protegida) solo para comprobar que está congelada
    expect(Object.isFrozen(murcia['props'])).toBe(true);
  });
});
