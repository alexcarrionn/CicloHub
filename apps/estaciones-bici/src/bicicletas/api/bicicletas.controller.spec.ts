import { HttpException, HttpStatus } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import type { Request, Response } from 'express';
import type { UsuarioAutenticado } from '@app/contratos';
import { left, right, UniqueEntityID } from '@app/shared';
import { ServicioBicicletas } from '../aplicacion/servicio-bicicletas';
import { Bicicleta } from '../dominio/bicicleta';
import { LimiteBicicletasError } from '../dominio/errores/limite-bicicletas.error';
import { EstadoBici } from '../dominio/estado-bici';
import { BicicletasController } from './bicicletas.controller';

const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const BICICLETA_ID = '0d5f6a1e-8c3b-4f27-9a64-7b1e2c3d4f50';
const DATOS = {
  estacionId: 'c56a4180-65aa-42ec-a945-5fd21dec0538',
  modelo: 'Urbana 3',
};

/** Solo lo que usa el alta para montar el Location. */
const PETICION = {
  protocol: 'http',
  path: '/bicicletas',
  get: () => 'localhost:3002',
} as unknown as Request;

function usuarioDe(gestorId?: string): UsuarioAutenticado {
  return {
    usuarioId: 'id-de-prueba',
    rol: 'GESTOR',
    gestorId: gestorId ?? null,
  };
}

function biciDePrueba(): Bicicleta {
  return Bicicleta.create(
    {
      codigoBicicleta: 'BICI-3B241101E2BB',
      modelo: DATOS.modelo,
      estado: EstadoBici.DISPONIBLE,
      fechaAlta: new Date('2026-12-17T10:00:00Z'),
      gestorId: GESTOR_ID,
      fechaBaja: null,
      motivoBaja: null,
    },
    UniqueEntityID.create(BICICLETA_ID),
  ).value as Bicicleta;
}

describe('BicicletasController', () => {
  const darDeAlta = jest.fn();
  // Respuesta de Express: cada método devuelve la propia respuesta
  const respuesta = {
    status: jest.fn(),
    location: jest.fn(),
    json: jest.fn(),
  };
  let controlador: BicicletasController;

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
      controllers: [BicicletasController],
      providers: [
        { provide: ServicioBicicletas, useValue: { darDeAlta } },
        // Lo necesita AutenticacionGuard, que aquí no se ejecuta
        { provide: JwtService, useValue: {} },
      ],
    }).compile();
    controlador = modulo.get(BicicletasController);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('delega en el servicio con el gestor del token y devuelve la bici con su Location', async () => {
    darDeAlta.mockResolvedValue(right(biciDePrueba()));

    await crear(GESTOR_ID);

    expect(darDeAlta).toHaveBeenCalledTimes(1);
    expect(darDeAlta).toHaveBeenCalledWith({ ...DATOS, gestorId: GESTOR_ID });
    expect(respuesta.status).toHaveBeenCalledWith(HttpStatus.CREATED);
    expect(respuesta.location).toHaveBeenCalledWith(
      `http://localhost:3002/bicicletas/${BICICLETA_ID}`,
    );
    expect(respuesta.json).toHaveBeenCalledWith(
      expect.objectContaining({ id: BICICLETA_ID, modelo: DATOS.modelo }),
    );
  });

  it('envía el gestor vacío si el usuario no lo tiene, para que se rechace', async () => {
    darDeAlta.mockResolvedValue(left(LimiteBicicletasError.create()));

    await expect(crear()).rejects.toBeInstanceOf(HttpException);

    expect(darDeAlta).toHaveBeenCalledWith({ ...DATOS, gestorId: '' });
  });

  it('traduce el error del servicio a HTTP y no responde nada', async () => {
    darDeAlta.mockResolvedValue(left(LimiteBicicletasError.create()));

    const excepcion = await crear(GESTOR_ID).catch(
      (lanzada: unknown) => lanzada,
    );

    expect((excepcion as HttpException).getResponse()).toMatchObject({
      codigo: 'LIMITE_BICICLETAS',
    });
    expect(respuesta.status).not.toHaveBeenCalled();
  });
});
