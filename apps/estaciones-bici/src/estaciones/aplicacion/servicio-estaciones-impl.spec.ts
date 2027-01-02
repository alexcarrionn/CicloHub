import { Test } from '@nestjs/testing';
import { LimitesGestor } from '../../planes/aplicacion/limites-gestor';
import { Anclaje } from '../dominio/anclaje';
import { AnclajeNoEncontradoError } from '../dominio/errores/anclaje-no-encontrado.error';
import { CapacidadNoValidaError } from '../dominio/errores/capacidad-no-valida.error';
import { CoordenadasNoValidasError } from '../dominio/errores/coordenadas-no-validas.error';
import { DireccionNoValidaError } from '../dominio/errores/direccion-no-valida.error';
import { EstacionDadaDeBajaError } from '../dominio/errores/estacion-dada-de-baja.error';
import { EstacionDuplicadaError } from '../dominio/errores/estacion-duplicada.error';
import { EstacionNoEncontradaError } from '../dominio/errores/estacion-no-encontrada.error';
import { EstacionNoVaciaError } from '../dominio/errores/estacion-no-vacia.error';
import { GestorNecesarioError } from '../dominio/errores/gestor-necesario.error';
import { LimiteEstacionesError } from '../dominio/errores/limite-estaciones.error';
import { Estacion } from '../dominio/estacion';
import { EstadoAnclaje } from '../dominio/estado-anclaje';
import { EstadoEstacion } from '../dominio/estado-estacion';
import { RepositorioEstaciones } from '../dominio/repositorio-estaciones';
import { RepositorioEstacionesEnMemoria } from '../infraestructura/repositorio-estaciones-en-memoria';
import { TransaccionEstacionesEnMemoria } from '../infraestructura/transaccion-estaciones-en-memoria';
import {
  ServicioEstaciones,
  SolicitudAltaEstacion,
} from './servicio-estaciones';
import { ServicioEstacionesImpl } from './servicio-estaciones-impl';
import { TransaccionEstaciones } from './transaccion-estaciones';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';

function solicitud(
  cambios: Partial<SolicitudAltaEstacion> = {},
): SolicitudAltaEstacion {
  return {
    gestorId: GESTOR_ID,
    nombre: 'Calle Mayor',
    codigoPostal: '30001',
    latitud: 37.98,
    longitud: -1.13,
    capacidad: 10,
    ...cambios,
  };
}

describe('ServicioEstacionesImpl', () => {
  let repositorio: RepositorioEstacionesEnMemoria;
  let transaccion: TransaccionEstacionesEnMemoria;
  let servicio: ServicioEstaciones;
  let maxEstaciones: number | null;

  beforeEach(async () => {
    maxEstaciones = null;
    repositorio = new RepositorioEstacionesEnMemoria();
    transaccion = new TransaccionEstacionesEnMemoria(repositorio);
    const modulo = await Test.createTestingModule({
      providers: [
        { provide: ServicioEstaciones, useClass: ServicioEstacionesImpl },
        { provide: RepositorioEstaciones, useValue: repositorio },
        {
          provide: TransaccionEstaciones,
          useValue: transaccion,
        },
        {
          provide: LimitesGestor,
          useValue: { maxEstaciones: () => Promise.resolve(maxEstaciones) },
        },
      ],
    }).compile();
    servicio = modulo.get(ServicioEstaciones);
  });

  describe('listar (E3-89)', () => {
    const ALTAS = [
      solicitud({ nombre: 'Plaza Nueva' }),
      solicitud({ nombre: 'Ávila, 2', latitud: 38 }),
      solicitud({ nombre: 'Calle Mayor', latitud: 38.1 }),
      solicitud({ nombre: 'De otro gestor', gestorId: OTRO_GESTOR_ID }),
    ];

    beforeEach(async () => {
      await ALTAS.reduce<Promise<unknown>>(
        (anterior, alta) => anterior.then(() => servicio.darDeAlta(alta)),
        Promise.resolve(),
      );
    });

    const nombres = async (gestorId: string) =>
      (await servicio.listar(gestorId)).map((e) => e.ubicacion.nombre);

    it('devuelve solo las del gestor, ordenadas por nombre', async () => {
      await expect(nombres(GESTOR_ID)).resolves.toEqual([
        'Ávila, 2',
        'Calle Mayor',
        'Plaza Nueva',
      ]);
    });

    it('no incluye las dadas de baja', async () => {
      const [primera] = await servicio.listar(GESTOR_ID);
      await servicio.darDeBaja(primera.id.value, GESTOR_ID);

      await expect(nombres(GESTOR_ID)).resolves.toEqual([
        'Calle Mayor',
        'Plaza Nueva',
      ]);
    });

    it('devuelve una lista vacía si el gestor no tiene estaciones', async () => {
      await expect(nombres('')).resolves.toEqual([]);
    });
  });

  it('da de alta la estación con los datos de la solicitud y la guarda', async () => {
    const resultado = await servicio.darDeAlta(solicitud());

    expect(resultado.isRight()).toBe(true);
    const estacion = resultado.value as Estacion;
    expect(estacion.gestorId).toBe(GESTOR_ID);
    expect(estacion.estado).toBe(EstadoEstacion.ACTIVA);
    expect(estacion.capacidad.valor).toBe(10);
    expect(estacion.ubicacion).toMatchObject({
      nombre: 'Calle Mayor',
      codigoPostal: '30001',
      latitud: 37.98,
      longitud: -1.13,
    });
    expect(repositorio.todas()).toEqual([estacion]);
  });

  it.each([
    { cambios: { nombre: '' }, error: DireccionNoValidaError },
    { cambios: { latitud: 90.1 }, error: CoordenadasNoValidasError },
    { cambios: { capacidad: 41 }, error: CapacidadNoValidaError },
    { cambios: { gestorId: '' }, error: GestorNecesarioError },
  ])(
    'devuelve $error.name y no guarda nada con $cambios',
    async ({ cambios, error }) => {
      const resultado = await servicio.darDeAlta(solicitud(cambios));

      expect(resultado.isLeft()).toBe(true);
      expect(resultado.value).toBeInstanceOf(error);
      expect(repositorio.todas()).toHaveLength(0);
    },
  );

  it('rechaza una segunda estación del mismo gestor en el mismo sitio', async () => {
    await servicio.darDeAlta(solicitud());

    const resultado = await servicio.darDeAlta(solicitud());

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(EstacionDuplicadaError);
    expect(repositorio.todas()).toHaveLength(1);
  });

  it('rechaza el alta cuando el gestor llega al máximo de su plan', async () => {
    maxEstaciones = 1;
    await servicio.darDeAlta(solicitud());

    const resultado = await servicio.darDeAlta(solicitud({ latitud: 38 }));

    expect(resultado.value).toBeInstanceOf(LimiteEstacionesError);
    expect(repositorio.todas()).toHaveLength(1);
  });

  it('no tiene en cuenta las estaciones de otro gestor', async () => {
    await servicio.darDeAlta(solicitud({ gestorId: OTRO_GESTOR_ID }));

    const resultado = await servicio.darDeAlta(solicitud());

    expect(resultado.isRight()).toBe(true);
    expect(repositorio.todas()).toHaveLength(2);
  });

  describe('anclajes (E3-110)', () => {
    async function estacionGuardada(): Promise<Estacion> {
      return (await servicio.darDeAlta(solicitud({ capacidad: 3 })))
        .value as Estacion;
    }

    it('el alta guarda la estación con sus anclajes', async () => {
      const estacion = await estacionGuardada();

      const guardada = await repositorio.findById(estacion.id.value);
      expect(guardada?.anclajes).toHaveLength(3);
    });

    describe('consultarAnclajes', () => {
      it('devuelve la estación del gestor con sus anclajes', async () => {
        const estacion = await estacionGuardada();

        const resultado = await servicio.consultarAnclajes(
          estacion.id.value,
          GESTOR_ID,
        );

        expect(resultado.isRight()).toBe(true);
        expect((resultado.value as Estacion).anclajes).toHaveLength(3);
      });

      it('responde que no existe si la estación es de otro gestor', async () => {
        const estacion = await estacionGuardada();

        const resultado = await servicio.consultarAnclajes(
          estacion.id.value,
          OTRO_GESTOR_ID,
        );

        expect(resultado.value).toBeInstanceOf(EstacionNoEncontradaError);
        expect(
          (resultado.value as EstacionNoEncontradaError).errorMessage,
        ).toBe('No existe la estación');
      });
    });

    describe('cambiarEstadoAnclaje', () => {
      it('marca el anclaje como AVERIADO y guarda la estación', async () => {
        const estacion = await estacionGuardada();

        const resultado = await servicio.cambiarEstadoAnclaje({
          gestorId: GESTOR_ID,
          estacionId: estacion.id.value,
          numero: 2,
          estado: EstadoAnclaje.AVERIADO,
        });

        expect(resultado.isRight()).toBe(true);
        expect((resultado.value as Anclaje).estado).toBe(
          EstadoAnclaje.AVERIADO,
        );
        const guardada = (await repositorio.findById(
          estacion.id.value,
        )) as Estacion;
        expect(guardada.capacidadUtil).toBe(2);
      });

      it('responde que no existe si la estación es de otro gestor y no cambia nada', async () => {
        const estacion = await estacionGuardada();

        const resultado = await servicio.cambiarEstadoAnclaje({
          gestorId: OTRO_GESTOR_ID,
          estacionId: estacion.id.value,
          numero: 1,
          estado: EstadoAnclaje.AVERIADO,
        });

        expect(resultado.value).toBeInstanceOf(EstacionNoEncontradaError);
        expect(estacion.capacidadUtil).toBe(3);
      });

      it('lee la estación bloqueada dentro de una transacción', async () => {
        const estacion = await estacionGuardada();
        const ejecutar = jest.spyOn(transaccion, 'ejecutar');
        const leerBloqueada = jest.spyOn(
          repositorio,
          'findByIdDeGestorParaModificar',
        );

        await servicio.cambiarEstadoAnclaje({
          gestorId: GESTOR_ID,
          estacionId: estacion.id.value,
          numero: 1,
          estado: EstadoAnclaje.AVERIADO,
        });

        expect(ejecutar).toHaveBeenCalledTimes(1);
        expect(leerBloqueada).toHaveBeenCalledWith(
          estacion.id.value,
          GESTOR_ID,
        );
      });

      it('devuelve el error del dominio si el anclaje no existe', async () => {
        const estacion = await estacionGuardada();
        const guardar = jest.spyOn(repositorio, 'save');

        const resultado = await servicio.cambiarEstadoAnclaje({
          gestorId: GESTOR_ID,
          estacionId: estacion.id.value,
          numero: 4,
          estado: EstadoAnclaje.AVERIADO,
        });

        expect(resultado.value).toBeInstanceOf(AnclajeNoEncontradoError);
        expect(guardar).not.toHaveBeenCalled();
      });
    });
  });

  describe('editar (E3-109)', () => {
    async function guardada(
      cambios: Partial<SolicitudAltaEstacion> = {},
    ): Promise<Estacion> {
      return (await servicio.darDeAlta(solicitud(cambios))).value as Estacion;
    }

    it('cambia solo la dirección que llega y guarda la estación', async () => {
      const estacion = await guardada();
      const guardar = jest.spyOn(repositorio, 'save');

      const resultado = await servicio.editar({
        gestorId: GESTOR_ID,
        estacionId: estacion.id.value,
        nombre: 'Plaza de la Cruz',
      });

      expect(resultado.isRight()).toBe(true);
      expect((resultado.value as Estacion).ubicacion).toMatchObject({
        nombre: 'Plaza de la Cruz',
        codigoPostal: '30001',
        latitud: 37.98,
        longitud: -1.13,
      });
      expect(guardar).toHaveBeenCalledWith(estacion);
    });

    it('mueve la estación con las coordenadas nuevas', async () => {
      const estacion = await guardada();

      const resultado = await servicio.editar({
        gestorId: GESTOR_ID,
        estacionId: estacion.id.value,
        latitud: 38.0,
        longitud: -1.2,
      });

      expect((resultado.value as Estacion).ubicacion).toMatchObject({
        latitud: 38.0,
        longitud: -1.2,
      });
    });

    it.each([
      { cambios: { nombre: '   ' }, error: DireccionNoValidaError },
      { cambios: { longitud: 180.5 }, error: CoordenadasNoValidasError },
    ])(
      'devuelve $error.name y no guarda con $cambios',
      async ({ cambios, error }) => {
        const estacion = await guardada();
        const guardar = jest.spyOn(repositorio, 'save');

        const resultado = await servicio.editar({
          gestorId: GESTOR_ID,
          estacionId: estacion.id.value,
          ...cambios,
        });

        expect(resultado.value).toBeInstanceOf(error);
        expect(guardar).not.toHaveBeenCalled();
      },
    );

    it('no la mueve encima de otra estación del gestor', async () => {
      const estacion = await guardada();
      await guardada({ latitud: 38.1, longitud: -1.1 });

      const resultado = await servicio.editar({
        gestorId: GESTOR_ID,
        estacionId: estacion.id.value,
        latitud: 38.1,
        longitud: -1.1,
      });

      expect(resultado.value).toBeInstanceOf(EstacionDuplicadaError);
      expect(estacion.ubicacion.latitud).toBe(37.98);
    });

    it('responde que no existe si la estación es de otro gestor y no cambia nada', async () => {
      const estacion = await guardada();

      const resultado = await servicio.editar({
        gestorId: OTRO_GESTOR_ID,
        estacionId: estacion.id.value,
        nombre: 'Otra calle',
      });

      expect(resultado.value).toBeInstanceOf(EstacionNoEncontradaError);
      expect(estacion.ubicacion.nombre).toBe('Calle Mayor');
    });

    it('no edita una estación dada de baja', async () => {
      const estacion = await guardada();
      await servicio.darDeBaja(estacion.id.value, GESTOR_ID);

      const resultado = await servicio.editar({
        gestorId: GESTOR_ID,
        estacionId: estacion.id.value,
        nombre: 'Otra calle',
      });

      expect(resultado.value).toBeInstanceOf(EstacionDadaDeBajaError);
    });
  });

  describe('darDeBaja (E3-109)', () => {
    const BICICLETA_ID = '0d5f6a1e-8c3b-4f27-9a64-7b1e2c3d4f50';

    async function guardada(): Promise<Estacion> {
      return (await servicio.darDeAlta(solicitud({ capacidad: 2 })))
        .value as Estacion;
    }

    it('deja la estación vacía en BAJA y la guarda', async () => {
      const estacion = await guardada();
      const guardar = jest.spyOn(repositorio, 'save');

      const resultado = await servicio.darDeBaja(estacion.id.value, GESTOR_ID);

      expect(resultado.isRight()).toBe(true);
      expect((resultado.value as Estacion).estado).toBe(EstadoEstacion.BAJA);
      expect(guardar).toHaveBeenCalledWith(estacion);
    });

    it('con una bici anclada devuelve EstacionNoVaciaError y no guarda', async () => {
      const estacion = await guardada();
      estacion.anclarBicicleta(BICICLETA_ID);
      const guardar = jest.spyOn(repositorio, 'save');

      const resultado = await servicio.darDeBaja(estacion.id.value, GESTOR_ID);

      expect(resultado.value).toBeInstanceOf(EstacionNoVaciaError);
      expect(estacion.estado).toBe(EstadoEstacion.ACTIVA);
      expect(guardar).not.toHaveBeenCalled();
    });

    it('responde que no existe si la estación es de otro gestor y no la da de baja', async () => {
      const estacion = await guardada();

      const resultado = await servicio.darDeBaja(
        estacion.id.value,
        OTRO_GESTOR_ID,
      );

      expect(resultado.value).toBeInstanceOf(EstacionNoEncontradaError);
      expect(estacion.estado).toBe(EstadoEstacion.ACTIVA);
    });

    it('una segunda baja devuelve EstacionDadaDeBajaError', async () => {
      const estacion = await guardada();
      await servicio.darDeBaja(estacion.id.value, GESTOR_ID);

      const resultado = await servicio.darDeBaja(estacion.id.value, GESTOR_ID);

      expect(resultado.value).toBeInstanceOf(EstacionDadaDeBajaError);
    });

    it('después de la baja se puede dar de alta otra estación en el mismo sitio', async () => {
      const estacion = await guardada();
      await servicio.darDeBaja(estacion.id.value, GESTOR_ID);

      const resultado = await servicio.darDeAlta(solicitud());

      expect(resultado.isRight()).toBe(true);
    });
  });
});
