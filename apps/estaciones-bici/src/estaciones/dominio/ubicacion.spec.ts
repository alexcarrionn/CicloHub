import { CoordenadasNoValidasError } from './errores/coordenadas-no-validas.error';
import { DireccionNoValidaError } from './errores/direccion-no-valida.error';
import { Ubicacion, UbicacionProps } from './ubicacion';

function propsUbicacion(cambios: Partial<UbicacionProps> = {}): UbicacionProps {
  return {
    nombre: 'Calle Mayor',
    codigoPostal: '03001',
    latitud: 38.34,
    longitud: -0.48,
    ...cambios,
  };
}

// Caja negra: particiones de equivalencia y valores límite
describe('Ubicacion', () => {
  it('crea la ubicación con sus datos', () => {
    const resultado = Ubicacion.create(propsUbicacion());

    expect(resultado.isRight()).toBe(true);
    const ubicacion = resultado.value as Ubicacion;
    expect(ubicacion.nombre).toBe('Calle Mayor');
    expect(ubicacion.codigoPostal).toBe('03001');
    expect(ubicacion.latitud).toBe(38.34);
    expect(ubicacion.longitud).toBe(-0.48);
    expect(ubicacion.coordenadas.latitud).toBe(38.34);
    expect(ubicacion.coordenadas.longitud).toBe(-0.48);
  });

  it('quita los espacios de los extremos de la dirección', () => {
    const resultado = Ubicacion.create(
      propsUbicacion({ nombre: '  Calle Mayor ', codigoPostal: ' 03001 ' }),
    );

    const ubicacion = resultado.value as Ubicacion;
    expect(ubicacion.nombre).toBe('Calle Mayor');
    expect(ubicacion.codigoPostal).toBe('03001');
  });

  it.each([
    { nombre: '' },
    { nombre: '   ' },
    { codigoPostal: '' },
    { codigoPostal: '   ' },
  ])('rechaza una dirección incompleta: %j', (cambios) => {
    const resultado = Ubicacion.create(propsUbicacion(cambios));

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(DireccionNoValidaError);
    expect((resultado.value as DireccionNoValidaError).errorMessage).toBe(
      'La dirección no es válida',
    );
  });

  it.each([
    { latitud: -90 },
    { latitud: 90 },
    { longitud: -180 },
    { longitud: 180 },
    { latitud: 0, longitud: 0 },
  ])('acepta las coordenadas dentro del rango: %j', (cambios) => {
    const resultado = Ubicacion.create(propsUbicacion(cambios));

    expect(resultado.isRight()).toBe(true);
    expect(resultado.value).toMatchObject(cambios);
  });

  // Con $latitud y $longitud se ve el NaN, que %j escribiría como null
  it.each([
    { latitud: -90.1, longitud: 0 },
    { latitud: 90.1, longitud: 0 },
    { latitud: NaN, longitud: 0 },
    { latitud: 0, longitud: -180.1 },
    { latitud: 0, longitud: 180.1 },
    { latitud: 0, longitud: NaN },
  ])(
    'rechaza las coordenadas fuera de rango: $latitud, $longitud',
    (cambios) => {
      const resultado = Ubicacion.create(propsUbicacion(cambios));

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(CoordenadasNoValidasError);
      expect((resultado.value as CoordenadasNoValidasError).errorMessage).toBe(
        'Coordenadas no válidas',
      );
    },
  );

  it('considera iguales dos ubicaciones con los mismos datos', () => {
    const una = Ubicacion.create(propsUbicacion()).value as Ubicacion;
    const otra = Ubicacion.create(propsUbicacion()).value as Ubicacion;

    expect(una.equals(otra)).toBe(true);
  });

  describe('distanciaEnMetros', () => {
    function ubicacionEn(latitud: number, longitud: number): Ubicacion {
      return Ubicacion.create(propsUbicacion({ latitud, longitud }))
        .value as Ubicacion;
    }

    // En la Tierra, 0,001 grados de meridiano o de ecuador son 111,19 metros
    it.each([
      { caso: 'el mismo punto', desde: [38, -1], hasta: [38, -1], metros: 0 },
      {
        caso: 'cambia la latitud',
        desde: [0, 0],
        hasta: [0.001, 0],
        metros: 111.19,
      },
      {
        caso: 'cambia la longitud en el ecuador',
        desde: [0, 0],
        hasta: [0, 0.001],
        metros: 111.19,
      },
      {
        caso: 'cambia la longitud a 60 grados, donde mide la mitad',
        desde: [60, 0],
        hasta: [60, 0.001],
        metros: 55.6,
      },
    ])('calcula la distancia: $caso', ({ desde, hasta, metros }) => {
      const origen = ubicacionEn(desde[0], desde[1]);
      const destino = ubicacionEn(hasta[0], hasta[1]);

      const distancia = origen.distanciaEnMetros(destino);

      expect(distancia).toBeCloseTo(metros, 1);
    });
  });
});
