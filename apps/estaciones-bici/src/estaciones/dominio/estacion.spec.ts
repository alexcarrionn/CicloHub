import { UniqueEntityID } from '@app/shared';
import { Capacidad } from './capacidad';
import { EstacionDuplicadaError } from './errores/estacion-duplicada.error';
import { GestorNecesarioError } from './errores/gestor-necesario.error';
import { Estacion, EstacionProps } from './estacion';
import { EstadoEstacion } from './estado-estacion';
import { Ubicacion } from './ubicacion';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';

function propsEstacion(cambios: Partial<EstacionProps> = {}): EstacionProps {
  return {
    gestorId: GESTOR_ID,
    estado: EstadoEstacion.ACTIVA,
    ubicacion: Ubicacion.create({
      nombre: 'Calle Mayor',
      codigoPostal: '30001',
      latitud: 37.98,
      longitud: -1.13,
    }).value as Ubicacion,
    capacidad: Capacidad.create(10).value as Capacidad,
    ...cambios,
  };
}

function ubicacionEn(latitud: number, longitud: number): Ubicacion {
  return Ubicacion.create({
    nombre: 'Calle Mayor',
    codigoPostal: '30001',
    latitud,
    longitud,
  }).value as Ubicacion;
}

/** Estación del gestor a esos metros al norte del punto 0, 0. */
function estacionA(metros: number): Estacion {
  const METROS_POR_GRADO = (6_371_000 * Math.PI) / 180;
  return Estacion.create(
    propsEstacion({ ubicacion: ubicacionEn(metros / METROS_POR_GRADO, 0) }),
  ).value as Estacion;
}

describe('Estacion', () => {
  it('crea la estación con sus datos y le genera un id', () => {
    const props = propsEstacion();

    const resultado = Estacion.create(props);

    expect(resultado.isRight()).toBe(true);
    const estacion = resultado.value as Estacion;
    expect(estacion.id).toBeInstanceOf(UniqueEntityID);
    expect(estacion.gestorId).toBe(GESTOR_ID);
    expect(estacion.estado).toBe(EstadoEstacion.ACTIVA);
    expect(estacion.ubicacion).toBe(props.ubicacion);
    expect(estacion.capacidad).toBe(props.capacidad);
  });

  it('conserva el id de una estación guardada', () => {
    const id = UniqueEntityID.create();

    const estacion = Estacion.create(propsEstacion(), id).value as Estacion;

    expect(estacion.id.equals(id)).toBe(true);
  });

  it.each(['', '   '])('rechaza una estación sin gestor ("%s")', (gestorId) => {
    const resultado = Estacion.create(propsEstacion({ gestorId }));

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(GestorNecesarioError);
    expect((resultado.value as GestorNecesarioError).errorMessage).toBe(
      'La estación necesita el id de su gestor',
    );
  });

  describe('darDeAlta', () => {
    it('da de alta la estación ACTIVA y asociada a su gestor', () => {
      const { gestorId, ubicacion, capacidad } = propsEstacion();

      const resultado = Estacion.darDeAlta(
        { gestorId, ubicacion, capacidad },
        [],
      );

      expect(resultado.isRight()).toBe(true);
      const estacion = resultado.value as Estacion;
      expect(estacion.estado).toBe(EstadoEstacion.ACTIVA);
      expect(estacion.gestorId).toBe(GESTOR_ID);
      expect(estacion.ubicacion).toBe(ubicacion);
      expect(estacion.capacidad).toBe(capacidad);
    });

    it('no da de alta una estación sin gestor', () => {
      const { ubicacion, capacidad } = propsEstacion();

      const resultado = Estacion.darDeAlta(
        { gestorId: '', ubicacion, capacidad },
        [],
      );

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(GestorNecesarioError);
    });

    // Valores límite: «a menos de 50 metros» no incluye los 50
    it.each([0, 49.9])('rechaza la estación si hay otra a %s m', (metros) => {
      const { gestorId, capacidad } = propsEstacion();

      const resultado = Estacion.darDeAlta(
        { gestorId, capacidad, ubicacion: ubicacionEn(0, 0) },
        [estacionA(metros)],
      );

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(EstacionDuplicadaError);
      expect((resultado.value as EstacionDuplicadaError).errorMessage).toBe(
        'Ya existe una estación en esa ubicación',
      );
    });

    it.each([50, 50.1])(
      'acepta la estación si la otra está a %s m',
      (metros) => {
        const { gestorId, capacidad } = propsEstacion();

        const resultado = Estacion.darDeAlta(
          { gestorId, capacidad, ubicacion: ubicacionEn(0, 0) },
          [estacionA(metros)],
        );

        expect(resultado.isRight()).toBe(true);
      },
    );

    it('rechaza la estación aunque la cercana no sea la primera', () => {
      const { gestorId, capacidad } = propsEstacion();

      const resultado = Estacion.darDeAlta(
        { gestorId, capacidad, ubicacion: ubicacionEn(0, 0) },
        [estacionA(500), estacionA(10)],
      );

      expect(resultado.value).toBeInstanceOf(EstacionDuplicadaError);
    });
  });
});
