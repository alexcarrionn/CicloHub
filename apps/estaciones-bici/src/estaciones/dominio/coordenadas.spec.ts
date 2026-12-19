import { CoordenadasNoValidasError } from './errores/coordenadas-no-validas.error';
import { Coordenadas } from './coordenadas';

describe('Coordenadas (caja negra: equivalencias y límites)', () => {
  it.each([
    { latitud: -90, longitud: -180 },
    { latitud: 90, longitud: 180 },
    { latitud: 0, longitud: 0 },
  ])('acepta coordenadas dentro de los rangos: %j', (props) => {
    const resultado = Coordenadas.create(props);

    expect(resultado.isRight()).toBe(true);
    expect(resultado.value).toMatchObject(props);
  });

  it.each([
    { latitud: -90.1, longitud: 0 },
    { latitud: 90.1, longitud: 0 },
    { latitud: 0, longitud: -180.1 },
    { latitud: 0, longitud: 180.1 },
    { latitud: Number.NaN, longitud: 0 },
    { latitud: 0, longitud: Number.NaN },
  ])('rechaza coordenadas fuera de rango: $latitud, $longitud', (props) => {
    const resultado = Coordenadas.create(props);

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(CoordenadasNoValidasError);
  });

  describe('distanciaEnMetros (caminos: identidad y puntos distintos)', () => {
    it('devuelve cero para el mismo punto', () => {
      const punto = Coordenadas.create({ latitud: 38, longitud: -1 })
        .value as Coordenadas;

      expect(punto.distanciaEnMetros(punto)).toBe(0);
    });

    it('calcula la distancia entre dos puntos', () => {
      const origen = Coordenadas.create({ latitud: 0, longitud: 0 })
        .value as Coordenadas;
      const destino = Coordenadas.create({ latitud: 0.001, longitud: 0 })
        .value as Coordenadas;

      expect(origen.distanciaEnMetros(destino)).toBeCloseTo(111.19, 1);
    });
  });
});
