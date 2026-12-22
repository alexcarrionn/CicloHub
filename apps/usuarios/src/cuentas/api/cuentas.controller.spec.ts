import { HttpException, HttpStatus } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Request, Response } from 'express';
import { left, right } from '@app/shared';
import { datosPersonalesDePrueba } from '../../../test/datos-personales-de-prueba';
import { Email } from '../../autenticacion/dominio/email';
import { Usuario } from '../../autenticacion/dominio/usuario';
import { CodigoActivacionYaUsadoError } from '../../codigos-activacion/dominio/errores/codigo-activacion-ya-usado.error';
import { ServicioActivacionCuentas } from '../aplicacion/servicio-activacion-cuentas';
import { CuentasController } from './cuentas.controller';

const GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const DATOS = {
  codigo: 'K7MX2QPA',
  email: 'ana@ejemplo.es',
  contrasena: 'contrasena-de-prueba',
  nombre: 'Ana',
  apellidos: 'García López',
  telefono: '+34600000000',
  fechaNacimiento: '2000-02-29',
  aceptaPrivacidad: true,
};

describe('CuentasController', () => {
  const activar = jest.fn();
  let controlador: CuentasController;

  const peticion = {
    protocol: 'http',
    path: '/cuentas',
    get: () => 'localhost:3001',
  } as unknown as Request;

  /** Respuesta de Express con los métodos encadenables que usa el controlador. */
  function crearRespuesta() {
    return {
      status: jest.fn().mockReturnThis(),
      location: jest.fn().mockReturnThis(),
      json: jest.fn().mockReturnThis(),
    };
  }

  beforeEach(async () => {
    const modulo = await Test.createTestingModule({
      controllers: [CuentasController],
      providers: [
        { provide: ServicioActivacionCuentas, useValue: { activar } },
      ],
    }).compile();
    controlador = modulo.get(CuentasController);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('delega en el servicio con los datos del cuerpo y devuelve la cuenta sin datos personales', async () => {
    const usuario = Usuario.activarConCodigo({
      email: Email.create(DATOS.email).value as Email,
      hashContrasena: 'hash-de-prueba',
      gestorId: GESTOR_ID,
      datosPersonales: datosPersonalesDePrueba(),
      aceptaPrivacidad: true,
      ahora: new Date('2026-12-21T10:00:00Z'),
      hoy: '2026-12-21',
    }).value as Usuario;
    activar.mockResolvedValue(right(usuario));
    const respuesta = crearRespuesta();

    await controlador.activar(
      DATOS,
      peticion,
      respuesta as unknown as Response,
    );

    expect(activar).toHaveBeenCalledTimes(1);
    expect(activar).toHaveBeenCalledWith(DATOS);
    expect(respuesta.status).toHaveBeenCalledWith(HttpStatus.CREATED);
    expect(respuesta.location).toHaveBeenCalledWith(
      `http://localhost:3001/cuentas/${usuario.id.value}`,
    );
    expect(respuesta.json).toHaveBeenCalledWith({
      id: usuario.id.value,
      email: DATOS.email,
      rol: 'USUARIO',
      estado: 'ACTIVO',
      gestorId: GESTOR_ID,
    });
  });

  it('lanza la excepción HTTP del error que devuelve el servicio', async () => {
    activar.mockResolvedValue(left(CodigoActivacionYaUsadoError.create()));
    const respuesta = crearRespuesta();

    await expect(
      controlador.activar(DATOS, peticion, respuesta as unknown as Response),
    ).rejects.toBeInstanceOf(HttpException);
    expect(respuesta.status).not.toHaveBeenCalled();
  });
});
