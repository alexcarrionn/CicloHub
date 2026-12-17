import { HttpException, HttpStatus } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import type { Response } from 'express';
import { left, right } from '@app/shared';
import type { PeticionAutenticada } from '../../seguridad/peticion-autenticada';
import { ServicioEstaciones } from '../aplicacion/servicio-estaciones';
import { Capacidad } from '../dominio/capacidad';
import { CapacidadNoValidaError } from '../dominio/errores/capacidad-no-valida.error';
import { CoordenadasNoValidasError } from '../dominio/errores/coordenadas-no-validas.error';
import { DireccionNoValidaError } from '../dominio/errores/direccion-no-valida.error';
import { EstacionDuplicadaError } from '../dominio/errores/estacion-duplicada.error';
import { GestorNecesarioError } from '../dominio/errores/gestor-necesario.error';
import { Estacion } from '../dominio/estacion';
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

function peticionDe(gestorId?: string): PeticionAutenticada {
  return {
    usuario: { sub: 'id-de-prueba', rol: 'GESTOR', gestorId },
    protocol: 'http',
    path: '/estaciones',
    get: () => 'localhost:3002',
  } as unknown as PeticionAutenticada;
}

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
      peticionDe(gestorId),
      respuesta as unknown as Response,
    );

  beforeEach(async () => {
    respuesta.status.mockReturnValue(respuesta);
    respuesta.location.mockReturnValue(respuesta);
    const modulo = await Test.createTestingModule({
      controllers: [EstacionesController],
      providers: [
        { provide: ServicioEstaciones, useValue: { darDeAlta } },
        // Lo necesita JwtGuard, que aquí no se ejecuta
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
});
