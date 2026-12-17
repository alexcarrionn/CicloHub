import { HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request, Response } from 'express';
import { left, right } from '@app/shared';
import { Email } from '../../autenticacion/dominio/email';
import { ServicioSolicitudesAlta } from '../aplicacion/servicio-solicitudes-alta';
import { SolicitudDuplicadaError } from '../dominio/errores/solicitud-duplicada.error';
import { Plan } from '../dominio/plan';
import { SolicitudAlta } from '../dominio/solicitud-alta';
import { SolicitudesAltaController } from './solicitudes-alta.controller';

const DATOS = {
  nombre: 'Lucía',
  apellidos: 'Martínez Pérez',
  organizacion: 'Ayuntamiento de Murcia',
  telefono: '+34968000000',
  email: 'lucia@ayto-ejemplo.es',
  contrasena: 'contrasena-de-prueba',
  plan: 'BASICO',
};

describe('SolicitudesAltaController', () => {
  const solicitar = jest.fn();
  let controlador: SolicitudesAltaController;

  const peticion = {
    protocol: 'http',
    path: '/solicitudes-alta',
    get: () => 'localhost:3001',
  } as unknown as Request;

  /** Respuesta de Express con los métodos encadenables que usa el controlador. */
  function crearRespuesta() {
    const respuesta = {
      status: jest.fn().mockReturnThis(),
      location: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
    return respuesta;
  }

  beforeEach(async () => {
    const modulo = await Test.createTestingModule({
      controllers: [SolicitudesAltaController],
      providers: [
        { provide: ServicioSolicitudesAlta, useValue: { solicitar } },
      ],
    }).compile();
    controlador = modulo.get(SolicitudesAltaController);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('delega en el servicio con los datos del cuerpo y devuelve la solicitud', async () => {
    const solicitud = SolicitudAlta.solicitar({
      ...DATOS,
      email: Email.create(DATOS.email).value as Email,
      hashContrasena: 'hash-de-prueba',
      plan: Plan.create(DATOS.plan).value as Plan,
    }).value as SolicitudAlta;
    solicitar.mockResolvedValue(right(solicitud));
    const respuesta = crearRespuesta();

    await controlador.solicitar(
      DATOS,
      peticion,
      respuesta as unknown as Response,
    );

    expect(solicitar).toHaveBeenCalledTimes(1);
    expect(solicitar).toHaveBeenCalledWith(DATOS);
    expect(respuesta.location).toHaveBeenCalledWith(
      `http://localhost:3001/solicitudes-alta/${solicitud.id.value}`,
    );
    expect(respuesta.json).toHaveBeenCalledWith(
      expect.objectContaining({ id: solicitud.id.value, estado: 'PENDIENTE' }),
    );
  });

  it('lanza la excepción HTTP del error que devuelve el servicio', async () => {
    solicitar.mockResolvedValue(left(SolicitudDuplicadaError.create()));
    const respuesta = crearRespuesta();

    await expect(
      controlador.solicitar(DATOS, peticion, respuesta as unknown as Response),
    ).rejects.toBeInstanceOf(HttpException);
    expect(respuesta.status).not.toHaveBeenCalled();
  });
});
