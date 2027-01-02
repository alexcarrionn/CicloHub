import { UniqueEntityID } from '@app/shared';
import { Anclaje, AnclajeProps } from './anclaje';
import { Capacidad } from './capacidad';
import { AnclajeNoDisponibleError } from './errores/anclaje-no-disponible.error';
import { AnclajeNoEncontradoError } from './errores/anclaje-no-encontrado.error';
import { AnclajeOcupadoError } from './errores/anclaje-ocupado.error';
import { BicicletaNoAncladaError } from './errores/bicicleta-no-anclada.error';
import { EstacionDadaDeBajaError } from './errores/estacion-dada-de-baja.error';
import { EstacionDuplicadaError } from './errores/estacion-duplicada.error';
import { LimiteEstacionesError } from './errores/limite-estaciones.error';
import { EstacionNoVaciaError } from './errores/estacion-no-vacia.error';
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

    // Valores límite del máximo del plan: n-1, n y n+1 estaciones
    it.each([
      { activas: 1, aceptada: true },
      { activas: 2, aceptada: false },
      { activas: 3, aceptada: false },
    ])(
      'con un máximo de 2 y $activas activas, aceptada: $aceptada',
      ({ activas, aceptada }) => {
        const { gestorId, capacidad } = propsEstacion();

        const resultado = Estacion.darDeAlta(
          { gestorId, capacidad, ubicacion: ubicacionEn(0, 0) },
          Array.from({ length: activas }, (_, i) => estacionA(500 * (i + 1))),
          2,
        );

        expect(resultado.isRight()).toBe(aceptada);
        if (!aceptada) {
          expect(resultado.value).toBeInstanceOf(LimiteEstacionesError);
        }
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

  // Caja blanca: bucle que busca el primer anclaje operativo y libre
  describe('estaLlena (E3-112)', () => {
    const BICICLETA_ID = '0d5f6a1e-8c3b-4f27-9a64-7b1e2c3d4f50';

    /** Estación de 2 anclajes, con una bici en el primero. */
    function estacionConUnHueco(): Estacion {
      const estacion = Estacion.create(
        propsEstacion({ anclajes: [Anclaje.nuevo(1), Anclaje.nuevo(2)] }),
      ).value as Estacion;
      estacion.anclarBicicleta(BICICLETA_ID);
      return estacion;
    }

    it('no está llena si queda un anclaje operativo y libre', () => {
      expect(estacionConUnHueco().estaLlena()).toBe(false);
    });

    it('está llena si todos los anclajes tienen bici', () => {
      const estacion = estacionConUnHueco();
      estacion.anclarBicicleta('c56a4180-65aa-42ec-a945-5fd21dec0538');

      expect(estacion.estaLlena()).toBe(true);
    });

    it('está llena si el único anclaje libre está averiado', () => {
      const estacion = estacionConUnHueco();
      estacion.cambiarEstadoAnclaje(2, EstadoAnclaje.AVERIADO);

      expect(estacion.estaLlena()).toBe(true);
    });
  });

  describe('anclarBicicleta (E3-21)', () => {
    const BICICLETA_ID = '0d5f6a1e-8c3b-4f27-9a64-7b1e2c3d4f50';
    const OTRA_BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';

    const libre = { estado: EstadoAnclaje.OPERATIVO, bicicletaId: null };
    const ocupado = {
      estado: EstadoAnclaje.OPERATIVO,
      bicicletaId: OTRA_BICICLETA_ID,
    };
    const averiado = { estado: EstadoAnclaje.AVERIADO, bicicletaId: null };

    /** Estación con esos anclajes, numerados desde 1. */
    function estacionCon(
      ...anclajes: Pick<AnclajeProps, 'estado' | 'bicicletaId'>[]
    ): Estacion {
      return Estacion.create(
        propsEstacion({
          anclajes: anclajes.map((anclaje, i) =>
            Anclaje.reconstruir(
              { ...anclaje, numero: i + 1 },
              UniqueEntityID.create(),
            ),
          ),
        }),
      ).value as Estacion;
    }

    const bicisAncladas = (estacion: Estacion) =>
      estacion.anclajes.map((anclaje) => anclaje.bicicletaId);

    it('ocupa el primer anclaje si está libre, aunque haya más libres', () => {
      const estacion = estacionCon(libre, libre, libre);

      const resultado = estacion.anclarBicicleta(BICICLETA_ID);

      expect(resultado.isRight()).toBe(true);
      expect((resultado.value as Anclaje).numero).toBe(1);
      expect(bicisAncladas(estacion)).toEqual([BICICLETA_ID, null, null]);
    });

    it('ocupa el último anclaje si es el único operativo y libre', () => {
      const estacion = estacionCon(ocupado, averiado, libre);

      const resultado = estacion.anclarBicicleta(BICICLETA_ID);

      expect(resultado.isRight()).toBe(true);
      expect((resultado.value as Anclaje).numero).toBe(3);
      expect(bicisAncladas(estacion)).toEqual([
        OTRA_BICICLETA_ID,
        null,
        BICICLETA_ID,
      ]);
    });

    it.each([
      ['ninguno está libre', ocupado],
      ['todos están averiados', averiado],
    ])('no ancla la bicicleta si %s', (_caso, anclaje) => {
      const estacion = estacionCon(anclaje, anclaje);

      const resultado = estacion.anclarBicicleta(BICICLETA_ID);

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(AnclajeNoDisponibleError);
      expect((resultado.value as AnclajeNoDisponibleError).errorMessage).toBe(
        'La estación no tiene huecos disponibles',
      );
      expect(bicisAncladas(estacion)).toEqual([
        anclaje.bicicletaId,
        anclaje.bicicletaId,
      ]);
    });
  });

  describe('liberarBicicleta (E3-132)', () => {
    const BICICLETA_ID = '0d5f6a1e-8c3b-4f27-9a64-7b1e2c3d4f50';
    const OTRA_BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';

    /** Estación con esas bicis ancladas (o null), numeradas desde 1. */
    function estacionCon(...bicis: (string | null)[]): Estacion {
      return Estacion.create(
        propsEstacion({
          anclajes: bicis.map((bicicletaId, i) =>
            Anclaje.reconstruir(
              { numero: i + 1, estado: EstadoAnclaje.OPERATIVO, bicicletaId },
              UniqueEntityID.create(),
            ),
          ),
        }),
      ).value as Estacion;
    }

    const bicisAncladas = (estacion: Estacion) =>
      estacion.anclajes.map((anclaje) => anclaje.bicicletaId);

    it('libera solo el anclaje de esa bici y lo devuelve', () => {
      const estacion = estacionCon(OTRA_BICICLETA_ID, null, BICICLETA_ID);

      const resultado = estacion.liberarBicicleta(BICICLETA_ID);

      expect(resultado.isRight()).toBe(true);
      expect((resultado.value as Anclaje).numero).toBe(3);
      expect(bicisAncladas(estacion)).toEqual([OTRA_BICICLETA_ID, null, null]);
    });

    it('al liberarla sube en uno los huecos para anclar otra bici', () => {
      const estacion = estacionCon(BICICLETA_ID);
      estacion.liberarBicicleta(BICICLETA_ID);

      const resultado = estacion.anclarBicicleta(OTRA_BICICLETA_ID);

      expect(resultado.isRight()).toBe(true);
    });

    it('no libera nada si la bici no está en la estación', () => {
      const estacion = estacionCon(OTRA_BICICLETA_ID, null);

      const resultado = estacion.liberarBicicleta(BICICLETA_ID);

      expect(resultado.value).toBeInstanceOf(BicicletaNoAncladaError);
      expect((resultado.value as BicicletaNoAncladaError).errorMessage).toBe(
        'La bicicleta no está anclada en ninguna estación',
      );
      expect(bicisAncladas(estacion)).toEqual([OTRA_BICICLETA_ID, null]);
    });
  });

  describe('edición y baja (E3-109)', () => {
    const METROS_POR_GRADO = (6_371_000 * Math.PI) / 180;
    const BICICLETA_ID = '0d5f6a1e-8c3b-4f27-9a64-7b1e2c3d4f50';

    /** Ubicación a esos metros al norte del punto 0, 0. */
    const aMetros = (metros: number) =>
      ubicacionEn(metros / METROS_POR_GRADO, 0);

    function dadaDeBajaA(metros: number): Estacion {
      return Estacion.create(
        propsEstacion({
          estado: EstadoEstacion.BAJA,
          ubicacion: aMetros(metros),
        }),
      ).value as Estacion;
    }

    /** Estación ACTIVA con un anclaje por cada bici (o `null` si está libre). */
    function estacionConBicis(...bicis: (string | null)[]): Estacion {
      return Estacion.create(
        propsEstacion({
          anclajes: bicis.map((bicicletaId, i) =>
            Anclaje.reconstruir(
              { numero: i + 1, estado: EstadoAnclaje.OPERATIVO, bicicletaId },
              UniqueEntityID.create(),
            ),
          ),
        }),
      ).value as Estacion;
    }

    describe('editarUbicacion', () => {
      it('cambia la ubicación si no queda cerca de otra estación del gestor', () => {
        const estacion = estacionA(0);
        const nueva = aMetros(1000);

        const resultado = estacion.editarUbicacion(nueva, [
          estacion,
          estacionA(2000),
        ]);

        expect(resultado.isRight()).toBe(true);
        expect(estacion.ubicacion).toBe(nueva);
      });

      it('no se compara consigo misma: puede moverse unos metros', () => {
        const estacion = estacionA(0);

        const resultado = estacion.editarUbicacion(aMetros(10), [estacion]);

        expect(resultado.isRight()).toBe(true);
      });

      // Valores límite de la distancia mínima de 50 metros.
      it.each([
        { metros: 49, permitido: false },
        { metros: 51, permitido: true },
      ])(
        'con otra estación a $metros m del destino, permitido: $permitido',
        ({ metros, permitido }) => {
          const estacion = estacionA(5000);
          const anterior = estacion.ubicacion;

          const resultado = estacion.editarUbicacion(aMetros(0), [
            estacion,
            estacionA(metros),
          ]);

          expect(resultado.isRight()).toBe(permitido);
          if (!permitido) {
            expect(resultado.value).toBeInstanceOf(EstacionDuplicadaError);
            expect(estacion.ubicacion).toBe(anterior);
          }
        },
      );

      it('una estación dada de baja cerca no impide moverla', () => {
        const estacion = estacionA(5000);

        const resultado = estacion.editarUbicacion(aMetros(0), [
          estacion,
          dadaDeBajaA(10),
        ]);

        expect(resultado.isRight()).toBe(true);
      });

      it('no edita una estación dada de baja', () => {
        const estacion = dadaDeBajaA(0);
        const anterior = estacion.ubicacion;

        const resultado = estacion.editarUbicacion(aMetros(1000), [estacion]);

        expect(resultado.value).toBeInstanceOf(EstacionDadaDeBajaError);
        expect(estacion.ubicacion).toBe(anterior);
      });
    });

    describe('darDeAlta con estaciones dadas de baja', () => {
      it('una estación dada de baja en el mismo sitio no cuenta como duplicada', () => {
        const resultado = Estacion.darDeAlta(
          {
            gestorId: GESTOR_ID,
            ubicacion: aMetros(0),
            capacidad: Capacidad.create(10).value as Capacidad,
          },
          [dadaDeBajaA(0)],
        );

        expect(resultado.isRight()).toBe(true);
      });
    });

    // Tabla de decisión: estado de la estación x bicis ancladas.
    describe('darDeBaja', () => {
      it('ACTIVA y vacía: pasa a BAJA', () => {
        const estacion = estacionConBicis(null, null);

        const resultado = estacion.darDeBaja();

        expect(resultado.isRight()).toBe(true);
        expect(estacion.estado).toBe(EstadoEstacion.BAJA);
      });

      it('ACTIVA sin anclajes: también está vacía y pasa a BAJA', () => {
        const estacion = estacionConBicis();

        expect(estacion.darDeBaja().isRight()).toBe(true);
        expect(estacion.estado).toBe(EstadoEstacion.BAJA);
      });

      it('ACTIVA con una bici, aunque sea en el último anclaje: sigue ACTIVA', () => {
        const estacion = estacionConBicis(null, null, BICICLETA_ID);

        const resultado = estacion.darDeBaja();

        expect(resultado.value).toBeInstanceOf(EstacionNoVaciaError);
        expect(resultado.value).toMatchObject({
          errorMessage: 'Solo se puede dar de baja una estación vacía',
        });
        expect(estacion.estado).toBe(EstadoEstacion.ACTIVA);
      });

      it('ya dada de baja: devuelve EstacionDadaDeBajaError', () => {
        const estacion = dadaDeBajaA(0);

        expect(estacion.darDeBaja().value).toBeInstanceOf(
          EstacionDadaDeBajaError,
        );
      });

      it('estaVacia solo mira las bicis, no si los anclajes están averiados', () => {
        const estacion = estacionConBicis(null);
        estacion.cambiarEstadoAnclaje(1, EstadoAnclaje.AVERIADO);

        expect(estacion.estaVacia()).toBe(true);
      });
    });

    it('no ancla bicis en una estación dada de baja', () => {
      const estacion = Estacion.create(
        propsEstacion({
          estado: EstadoEstacion.BAJA,
          anclajes: [Anclaje.nuevo(1)],
        }),
      ).value as Estacion;

      const resultado = estacion.anclarBicicleta(BICICLETA_ID);

      expect(resultado.value).toBeInstanceOf(EstacionDadaDeBajaError);
      expect(estacion.anclajes[0].bicicletaId).toBeNull();
    });
  });
});
