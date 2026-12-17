import { UniqueEntityID } from '@app/shared';
import { Anclaje } from './anclaje';
import { Capacidad } from './capacidad';
import { AnclajeNoEncontradoError } from './errores/anclaje-no-encontrado.error';
import { AnclajeOcupadoError } from './errores/anclaje-ocupado.error';
import { EstacionDuplicadaError } from './errores/estacion-duplicada.error';
import { GestorNecesarioError } from './errores/gestor-necesario.error';
import { Estacion, EstacionProps } from './estacion';
import { EstadoAnclaje } from './estado-anclaje';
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
    anclajes: [],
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

  it('al reconstruirla conserva sus anclajes y no crea otros', () => {
    const anclajes = [Anclaje.nuevo(1), Anclaje.nuevo(2)];

    const estacion = Estacion.create(propsEstacion({ anclajes }))
      .value as Estacion;

    expect(estacion.anclajes).toEqual(anclajes);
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

  describe('anclajes al dar de alta (E3-110)', () => {
    function altaCon(capacidad: number): Estacion {
      const { gestorId, ubicacion } = propsEstacion();
      return Estacion.darDeAlta(
        {
          gestorId,
          ubicacion,
          capacidad: Capacidad.create(capacidad).value as Capacidad,
        },
        [],
      ).value as Estacion;
    }

    // Valores límite de la capacidad: 1, 2 y 40
    it.each([1, 2, 40])(
      'con capacidad %s crea esos anclajes, todos OPERATIVO y libres',
      (capacidad) => {
        const estacion = altaCon(capacidad);

        expect(estacion.anclajes).toHaveLength(capacidad);
        expect(estacion.anclajes.map((a) => a.numero)).toEqual(
          Array.from({ length: capacidad }, (_, i) => i + 1),
        );
        expect(
          estacion.anclajes.every(
            (a) => a.estado === EstadoAnclaje.OPERATIVO && a.estaLibre(),
          ),
        ).toBe(true);
        expect(estacion.capacidadUtil).toBe(capacidad);
      },
    );

    it('cada anclaje tiene su propio id', () => {
      const ids = altaCon(3).anclajes.map((a) => a.id.value);

      expect(new Set(ids).size).toBe(3);
    });

    it('no deja cambiar los anclajes desde fuera de la estación', () => {
      const estacion = altaCon(2);

      estacion.anclajes.pop();

      expect(estacion.anclajes).toHaveLength(2);
    });
  });

  describe('cambiarEstadoAnclaje', () => {
    function estacionCon(...anclajes: Anclaje[]): Estacion {
      return Estacion.create(propsEstacion({ anclajes })).value as Estacion;
    }

    it('marca como AVERIADO ese anclaje y no cambia los demás', () => {
      const estacion = estacionCon(
        Anclaje.nuevo(1),
        Anclaje.nuevo(2),
        Anclaje.nuevo(3),
      );

      const resultado = estacion.cambiarEstadoAnclaje(
        2,
        EstadoAnclaje.AVERIADO,
      );

      expect(resultado.isRight()).toBe(true);
      expect((resultado.value as Anclaje).numero).toBe(2);
      expect(estacion.anclajes.map((a) => a.estado)).toEqual([
        EstadoAnclaje.OPERATIVO,
        EstadoAnclaje.AVERIADO,
        EstadoAnclaje.OPERATIVO,
      ]);
    });

    it('un anclaje averiado baja la capacidad útil en uno', () => {
      const estacion = estacionCon(Anclaje.nuevo(1), Anclaje.nuevo(2));

      estacion.cambiarEstadoAnclaje(1, EstadoAnclaje.AVERIADO);

      expect(estacion.capacidadUtil).toBe(1);
      expect(estacion.capacidad.valor).toBe(10);
    });

    it.each([0, 4])(
      'devuelve AnclajeNoEncontradoError con el número %s',
      (numero) => {
        const estacion = estacionCon(
          Anclaje.nuevo(1),
          Anclaje.nuevo(2),
          Anclaje.nuevo(3),
        );

        const resultado = estacion.cambiarEstadoAnclaje(
          numero,
          EstadoAnclaje.AVERIADO,
        );

        expect(resultado.isLeft()).toBe(true);
        expect(resultado.value).toBeInstanceOf(AnclajeNoEncontradoError);
        expect((resultado.value as AnclajeNoEncontradoError).errorMessage).toBe(
          'No existe el anclaje en esa estación',
        );
        expect(estacion.capacidadUtil).toBe(3);
      },
    );

    it('no averia un anclaje con bici', () => {
      const ocupado = Anclaje.reconstruir(
        {
          numero: 1,
          estado: EstadoAnclaje.OPERATIVO,
          bicicletaId: 'c56a4180-65aa-42ec-a945-5fd21dec0538',
        },
        UniqueEntityID.create(),
      );
      const estacion = estacionCon(ocupado);

      const resultado = estacion.cambiarEstadoAnclaje(
        1,
        EstadoAnclaje.AVERIADO,
      );

      expect(resultado.value).toBeInstanceOf(AnclajeOcupadoError);
      expect(estacion.capacidadUtil).toBe(1);
    });
  });
});
