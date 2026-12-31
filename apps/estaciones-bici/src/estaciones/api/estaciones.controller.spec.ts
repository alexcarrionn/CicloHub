import { HttpException, HttpStatus } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { left, right } from '@app/shared';
import type { Request, Response } from 'express';
import type { UsuarioAutenticado } from '@app/contratos';
import { ServicioEstaciones } from '../aplicacion/servicio-estaciones';
import { ConsultaEstadosBicicletasAnclajes } from '../aplicacion/consulta-estados-bicicletas-anclajes';
import { ServicioEstacionesCercanas } from '../aplicacion/servicio-estaciones-cercanas';
import { ServicioResumenEstaciones } from '../aplicacion/servicio-resumen-estaciones';
import { Anclaje } from '../dominio/anclaje';
import { AnclajeNoEncontradoError } from '../dominio/errores/anclaje-no-encontrado.error';
import { AnclajeOcupadoError } from '../dominio/errores/anclaje-ocupado.error';
import { Capacidad } from '../dominio/capacidad';
import { CapacidadNoValidaError } from '../dominio/errores/capacidad-no-valida.error';
import { CoordenadasNoValidasError } from '../dominio/errores/coordenadas-no-validas.error';
import { DireccionNoValidaError } from '../dominio/errores/direccion-no-valida.error';
import { EstacionDadaDeBajaError } from '../dominio/errores/estacion-dada-de-baja.error';
import { EstacionDuplicadaError } from '../dominio/errores/estacion-duplicada.error';
import { EstacionNoEncontradaError } from '../dominio/errores/estacion-no-encontrada.error';
import { EstacionNoVaciaError } from '../dominio/errores/estacion-no-vacia.error';
import { GestorNecesarioError } from '../dominio/errores/gestor-necesario.error';
import { Estacion } from '../dominio/estacion';
import { EstadoAnclaje } from '../dominio/estado-anclaje';
import { Ubicacion } from '../dominio/ubicacion';
import { EstacionesController } from './estaciones.controller';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const DATOS = {
  nombre: 'Calle Mayor',
  codigoPostal: '03001',
  latitud: 38.34,
  longitud: -0.48,
  capacidad: 10,
};

function usuarioDe(gestorId?: string): UsuarioAutenticado {
  return {
    usuarioId: 'id-de-prueba',
    rol: 'GESTOR',
    gestorId: gestorId ?? null,
  };
}

/** Solo lo que usa el alta para montar el Location. */
const PETICION = {
  protocol: 'http',
  path: '/estaciones',
  get: () => 'localhost:3002',
} as unknown as Request;

function estacionDePrueba(): Estacion {
  const { nombre, codigoPostal, latitud, longitud, capacidad } = DATOS;
  return Estacion.darDeAlta(
    {
      gestorId: GESTOR_ID,
      ubicacion: Ubicacion.create({ nombre, codigoPostal, latitud, longitud })
        .value as Ubicacion,
      capacidad: Capacidad.create(capacidad).value as Capacidad,
    },
    [],
  ).value as Estacion;
}

describe('EstacionesController', () => {
  const darDeAlta = jest.fn();
  const listar = jest.fn();
  const consultarAnclajes = jest.fn();
  const cambiarEstadoAnclaje = jest.fn();
  const editar = jest.fn();
  const darDeBaja = jest.fn();
  const buscarCercanas = jest.fn();
  const listarResumen = jest.fn();
  const buscarEstadosBicicletas = jest.fn();
  // Respuesta de Express: cada método devuelve la propia respuesta
  const respuesta = {
    status: jest.fn(),
    location: jest.fn(),
    json: jest.fn(),
  };
  let controlador: EstacionesController;

  const crear = (gestorId?: string) =>
    controlador.crear(
      DATOS,
      PETICION,
      usuarioDe(gestorId),
      respuesta as unknown as Response,
    );

  beforeEach(async () => {
    respuesta.status.mockReturnValue(respuesta);
    respuesta.location.mockReturnValue(respuesta);
    const modulo = await Test.createTestingModule({
      controllers: [EstacionesController],
      providers: [
        {
          provide: ServicioEstaciones,
          useValue: {
            darDeAlta,
            listar,
            consultarAnclajes,
            cambiarEstadoAnclaje,
            editar,
            darDeBaja,
          },
        },
        {
          provide: ServicioEstacionesCercanas,
          useValue: { buscar: buscarCercanas },
        },
        {
          provide: ServicioResumenEstaciones,
          useValue: { listar: listarResumen },
        },
        {
          provide: ConsultaEstadosBicicletasAnclajes,
          useValue: { buscarPorGestor: buscarEstadosBicicletas },
        },
        // Lo necesita AutenticacionGuard, que aquí no se ejecuta
        { provide: JwtService, useValue: {} },
      ],
    }).compile();
    controlador = modulo.get(EstacionesController);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('delega en el servicio con el gestor del token y devuelve la estación', async () => {
    const estacion = estacionDePrueba();
    darDeAlta.mockResolvedValue(right(estacion));

    await crear(GESTOR_ID);

    expect(darDeAlta).toHaveBeenCalledTimes(1);
    expect(darDeAlta).toHaveBeenCalledWith({ ...DATOS, gestorId: GESTOR_ID });
    expect(respuesta.status).toHaveBeenCalledWith(HttpStatus.CREATED);
    expect(respuesta.json).toHaveBeenCalledWith({
      ...DATOS,
      id: estacion.id.value,
      estado: 'ACTIVA',
    });
    expect(respuesta.location).toHaveBeenCalledWith(
      `http://localhost:3002/estaciones/${estacion.id.value}`,
    );
  });

  it('envía el gestor vacío si el token no lo lleva, para que se rechace', async () => {
    darDeAlta.mockResolvedValue(left(GestorNecesarioError.create()));

    await expect(crear()).rejects.toBeInstanceOf(HttpException);

    expect(darDeAlta).toHaveBeenCalledWith({ ...DATOS, gestorId: '' });
  });

  it('lista las estaciones del gestor del token, sin la disponibilidad', async () => {
    const estacion = estacionDePrueba();
    listar.mockResolvedValue([estacion]);

    const resultado = await controlador.listar(usuarioDe(GESTOR_ID));

    expect(listar).toHaveBeenCalledWith(GESTOR_ID);
    expect(resultado).toEqual([
      { ...DATOS, id: estacion.id.value, estado: 'ACTIVA' },
    ]);
  });

  it('lista estaciones con disponibilidad usando el gestor del token', async () => {
    const estacion = estacionDePrueba();
    listarResumen.mockResolvedValue([
      {
        estacion,
        tieneHuecosLibres: true,
        tieneBicisDisponibles: false,
      },
    ]);

    const resultado = await controlador.listarDisponibilidad(
      usuarioDe(GESTOR_ID),
    );

    expect(listarResumen).toHaveBeenCalledWith(GESTOR_ID);
    expect(resultado).toEqual([
      {
        id: estacion.id.value,
        nombre: DATOS.nombre,
        codigoPostal: DATOS.codigoPostal,
        latitud: DATOS.latitud,
        longitud: DATOS.longitud,
        capacidad: DATOS.capacidad,
        estado: 'ACTIVA',
        tieneHuecosLibres: true,
        tieneBicisDisponibles: false,
      },
    ]);
  });

  it.each([
    [DireccionNoValidaError.create(), 'DIRECCION_NO_VALIDA'],
    [CoordenadasNoValidasError.create(), 'COORDENADAS_NO_VALIDAS'],
    [CapacidadNoValidaError.create(), 'CAPACIDAD_NO_VALIDA'],
    [EstacionDuplicadaError.create(), 'ESTACION_DUPLICADA'],
    [GestorNecesarioError.create(), 'GESTOR_NECESARIO'],
  ])('traduce %o al código %s', async (error, codigo) => {
    darDeAlta.mockResolvedValue(left(error));

    const excepcion = await crear(GESTOR_ID).catch(
      (lanzada: unknown) => lanzada,
    );

    expect(excepcion).toBeInstanceOf(HttpException);
    expect((excepcion as HttpException).getResponse()).toMatchObject({
      codigo,
      mensaje: error.errorMessage,
    });
    expect(respuesta.json).not.toHaveBeenCalled();
  });

  describe('GET :id/anclajes', () => {
    it('devuelve los anclajes de la estación del gestor del token', async () => {
      const estacion = estacionDePrueba();
      estacion.cambiarEstadoAnclaje(2, EstadoAnclaje.AVERIADO);
      const bicicletaId = 'c0a80101-0000-4000-8000-000000000001';
      estacion.anclajes[0].ocupar(bicicletaId);
      consultarAnclajes.mockResolvedValue(right(estacion));
      buscarEstadosBicicletas.mockResolvedValue(
        new Map([[bicicletaId, 'DISPONIBLE']]),
      );

      const respuestaDto = await controlador.consultarAnclajes(
        estacion.id.value,
        usuarioDe(GESTOR_ID),
      );

      expect(consultarAnclajes).toHaveBeenCalledWith(
        estacion.id.value,
        GESTOR_ID,
      );
      expect(buscarEstadosBicicletas).toHaveBeenCalledWith(GESTOR_ID, [
        bicicletaId,
      ]);
      expect(respuestaDto.estacionId).toBe(estacion.id.value);
      expect(respuestaDto.capacidad).toBe(10);
      expect(respuestaDto.capacidadUtil).toBe(9);
      expect(respuestaDto.anclajes).toHaveLength(10);
      expect(respuestaDto.anclajes[1]).toEqual({
        id: estacion.anclajes[1].id.value,
        numero: 2,
        estado: 'AVERIADO',
        bicicletaId: null,
        bicicletaEstado: null,
      });
      expect(respuestaDto.anclajes[0]).toMatchObject({
        bicicletaId,
        bicicletaEstado: 'DISPONIBLE',
      });
    });

    it('responde 404 ESTACION_NO_ENCONTRADA', async () => {
      consultarAnclajes.mockResolvedValue(
        left(EstacionNoEncontradaError.create()),
      );

      const excepcion = await controlador
        .consultarAnclajes('id', usuarioDe())
        .catch((lanzada: unknown) => lanzada);

      expect(consultarAnclajes).toHaveBeenCalledWith('id', '');
      expect((excepcion as HttpException).getStatus()).toBe(
        HttpStatus.NOT_FOUND,
      );
      expect((excepcion as HttpException).getResponse()).toMatchObject({
        codigo: 'ESTACION_NO_ENCONTRADA',
      });
    });
  });

  describe('GET cercanas', () => {
    it('delega con el gestor del token y devuelve distancia y disponibilidad', async () => {
      const datos = {
        gestorId: GESTOR_ID,
        latitud: 38.34,
        longitud: -0.48,
        radioKm: 3,
      };
      buscarCercanas.mockResolvedValue(
        right([
          {
            id: 'estacion-1',
            nombre: 'Calle Mayor',
            codigoPostal: '03001',
            latitud: 38.34,
            longitud: -0.48,
            capacidad: 10,
            estado: 'ACTIVA',
            distanciaMetros: 125.5,
            bicicletasDisponibles: 2,
          },
        ]),
      );

      const resultado = await controlador.buscarCercanas(
        { latitud: datos.latitud, longitud: datos.longitud, radioKm: 3 },
        usuarioDe(GESTOR_ID),
      );

      expect(buscarCercanas).toHaveBeenCalledWith(datos);
      expect(resultado).toMatchObject([
        {
          id: 'estacion-1',
          distanciaMetros: 125.5,
          bicicletasDisponibles: 2,
        },
      ]);
    });

    it('traduce coordenadas inválidas a HTTP 400', async () => {
      buscarCercanas.mockResolvedValue(
        left(CoordenadasNoValidasError.create()),
      );

      const excepcion = await controlador
        .buscarCercanas({ latitud: 90.1, longitud: 0 }, usuarioDe(GESTOR_ID))
        .catch((lanzada: unknown) => lanzada);

      expect(excepcion).toBeInstanceOf(HttpException);
      expect((excepcion as HttpException).getStatus()).toBe(
        HttpStatus.BAD_REQUEST,
      );
      expect((excepcion as HttpException).getResponse()).toMatchObject({
        codigo: 'COORDENADAS_NO_VALIDAS',
        mensaje: 'Coordenadas no válidas',
      });
    });
  });

  describe('PATCH :id/anclajes/:numero', () => {
    const cambiar = (gestorId?: string) =>
      controlador.cambiarEstadoAnclaje(
        'estacion-1',
        3,
        { estado: EstadoAnclaje.AVERIADO },
        usuarioDe(gestorId),
      );

    it('cambia el estado con el gestor del token y devuelve el anclaje', async () => {
      const anclaje = Anclaje.nuevo(3);
      anclaje.cambiarEstado(EstadoAnclaje.AVERIADO);
      cambiarEstadoAnclaje.mockResolvedValue(right(anclaje));

      const respuestaDto = await cambiar(GESTOR_ID);

      expect(cambiarEstadoAnclaje).toHaveBeenCalledWith({
        estacionId: 'estacion-1',
        numero: 3,
        estado: EstadoAnclaje.AVERIADO,
        gestorId: GESTOR_ID,
      });
      expect(respuestaDto).toEqual({
        id: anclaje.id.value,
        numero: 3,
        estado: 'AVERIADO',
        bicicletaId: null,
      });
    });

    it('envía el gestor vacío si el token no lo lleva', async () => {
      cambiarEstadoAnclaje.mockResolvedValue(
        left(EstacionNoEncontradaError.create()),
      );

      await expect(cambiar()).rejects.toBeInstanceOf(HttpException);

      expect(cambiarEstadoAnclaje).toHaveBeenCalledWith(
        expect.objectContaining({ gestorId: '' }),
      );
    });

    it.each([
      [
        EstacionNoEncontradaError.create(),
        HttpStatus.NOT_FOUND,
        'ESTACION_NO_ENCONTRADA',
      ],
      [
        AnclajeNoEncontradoError.create(),
        HttpStatus.NOT_FOUND,
        'ANCLAJE_NO_ENCONTRADO',
      ],
      [AnclajeOcupadoError.create(), HttpStatus.CONFLICT, 'ANCLAJE_OCUPADO'],
    ])('traduce %o a %s %s', async (error, estado, codigo) => {
      cambiarEstadoAnclaje.mockResolvedValue(left(error));

      const excepcion = await cambiar(GESTOR_ID).catch(
        (lanzada: unknown) => lanzada,
      );

      expect((excepcion as HttpException).getStatus()).toBe(estado);
      expect((excepcion as HttpException).getResponse()).toEqual({
        codigo,
        mensaje: error.errorMessage,
      });
    });
  });

  describe('PATCH :id (E3-109)', () => {
    it('edita con el gestor del token y devuelve la estación', async () => {
      const estacion = estacionDePrueba();
      editar.mockResolvedValue(right(estacion));

      const dto = await controlador.editar(
        estacion.id.value,
        { nombre: 'Plaza de la Cruz' },
        usuarioDe(GESTOR_ID),
      );

      expect(editar).toHaveBeenCalledWith({
        estacionId: estacion.id.value,
        nombre: 'Plaza de la Cruz',
        codigoPostal: undefined,
        latitud: undefined,
        longitud: undefined,
        gestorId: GESTOR_ID,
      });
      expect(dto).toMatchObject({ id: estacion.id.value, estado: 'ACTIVA' });
    });

    it('envía el gestor vacío si el token no lo lleva', async () => {
      editar.mockResolvedValue(left(EstacionNoEncontradaError.create()));

      await expect(
        controlador.editar('id', {}, usuarioDe()),
      ).rejects.toBeInstanceOf(HttpException);
      expect(editar).toHaveBeenCalledWith(
        expect.objectContaining({ gestorId: '' }),
      );
    });

    it.each([
      [
        EstacionNoEncontradaError.create(),
        HttpStatus.NOT_FOUND,
        'ESTACION_NO_ENCONTRADA',
      ],
      [
        DireccionNoValidaError.create(),
        HttpStatus.BAD_REQUEST,
        'DIRECCION_NO_VALIDA',
      ],
      [
        EstacionDuplicadaError.create(),
        HttpStatus.CONFLICT,
        'ESTACION_DUPLICADA',
      ],
      [
        EstacionDadaDeBajaError.create(),
        HttpStatus.CONFLICT,
        'ESTACION_DADA_DE_BAJA',
      ],
    ])('traduce %o a %s %s', async (error, estado, codigo) => {
      editar.mockResolvedValue(left(error));

      const excepcion = await controlador
        .editar('id', {}, usuarioDe(GESTOR_ID))
        .catch((lanzada: unknown) => lanzada);

      expect((excepcion as HttpException).getStatus()).toBe(estado);
      expect((excepcion as HttpException).getResponse()).toEqual({
        codigo,
        mensaje: error.errorMessage,
      });
    });
  });

  describe('DELETE :id (E3-109)', () => {
    it('da de baja con el gestor del token y devuelve la estación', async () => {
      const estacion = estacionDePrueba();
      estacion.darDeBaja();
      darDeBaja.mockResolvedValue(right(estacion));

      const dto = await controlador.darDeBaja(
        estacion.id.value,
        usuarioDe(GESTOR_ID),
      );

      expect(darDeBaja).toHaveBeenCalledWith(estacion.id.value, GESTOR_ID);
      expect(dto.estado).toBe('BAJA');
    });

    it('envía el gestor vacío si el token no lo lleva', async () => {
      darDeBaja.mockResolvedValue(left(EstacionNoEncontradaError.create()));

      await expect(
        controlador.darDeBaja('id', usuarioDe()),
      ).rejects.toBeInstanceOf(HttpException);
      expect(darDeBaja).toHaveBeenCalledWith('id', '');
    });

    it.each([
      [
        EstacionNoEncontradaError.create(),
        HttpStatus.NOT_FOUND,
        'ESTACION_NO_ENCONTRADA',
      ],
      [EstacionNoVaciaError.create(), HttpStatus.CONFLICT, 'ESTACION_NO_VACIA'],
      [
        EstacionDadaDeBajaError.create(),
        HttpStatus.CONFLICT,
        'ESTACION_DADA_DE_BAJA',
      ],
    ])('traduce %o a %s %s', async (error, estado, codigo) => {
      darDeBaja.mockResolvedValue(left(error));

      const excepcion = await controlador
        .darDeBaja('id', usuarioDe(GESTOR_ID))
        .catch((lanzada: unknown) => lanzada);

      expect((excepcion as HttpException).getStatus()).toBe(estado);
      expect((excepcion as HttpException).getResponse()).toEqual({
        codigo,
        mensaje: error.errorMessage,
      });
    });
  });
});
