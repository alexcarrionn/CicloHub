import { HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { left, right } from '@app/shared';
import { ServicioAutenticacion } from '../aplicacion/servicio-autenticacion';
import { CredencialesNoValidasError } from '../dominio/errores/credenciales-no-validas.error';
import { CuentaNoActivadaError } from '../dominio/errores/cuenta-no-activada.error';
import { EmailNoValidoError } from '../dominio/errores/email-no-valido.error';
import { AutenticacionController } from './autenticacion.controller';

const CREDENCIALES = { email: 'ana@um.es', contrasena: 'contrasena-de-prueba' };

describe('AutenticacionController', () => {
  const iniciarSesion = jest.fn();
  let controlador: AutenticacionController;

  beforeEach(async () => {
    const modulo = await Test.createTestingModule({
      controllers: [AutenticacionController],
      providers: [
        { provide: ServicioAutenticacion, useValue: { iniciarSesion } },
      ],
    }).compile();
    controlador = modulo.get(AutenticacionController);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('delega en el servicio y devuelve el token', async () => {
    iniciarSesion.mockResolvedValue(right('token-de-prueba'));

    const sesion = await controlador.iniciarSesion(CREDENCIALES);

    expect(sesion).toEqual({ token: 'token-de-prueba' });
    expect(iniciarSesion).toHaveBeenCalledTimes(1);
    expect(iniciarSesion).toHaveBeenCalledWith(CREDENCIALES);
  });

  it.each([
    [EmailNoValidoError.create(), 'VALIDACION'],
    [CredencialesNoValidasError.create(), 'CREDENCIALES_NO_VALIDAS'],
    [CuentaNoActivadaError.create(), 'CUENTA_NO_ACTIVADA'],
  ])('traduce %o al código %s', async (error, codigo) => {
    iniciarSesion.mockResolvedValue(left(error));

    const excepcion = await controlador
      .iniciarSesion(CREDENCIALES)
      .catch((lanzada: unknown) => lanzada);

    expect(excepcion).toBeInstanceOf(HttpException);
    expect((excepcion as HttpException).getResponse()).toMatchObject({
      codigo,
    });
  });
});
