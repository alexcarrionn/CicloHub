import type { HttpService } from '@nestjs/axios';
import { ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { AxiosError, type AxiosRequestConfig, type AxiosResponse } from 'axios';
import { defer, type Observable } from 'rxjs';
import { ClienteCiclohub } from './cliente-ciclohub';
import { ErrorCiclohub } from './error-ciclohub';

const CREDENCIALES = {
  CICLOHUB_EMAIL: 'app@ejemplo.es',
  CICLOHUB_CONTRASENA: 'contrasena-de-ejemplo',
};
const PETICION = { url: '/estaciones' };

/** Error de Axios con la respuesta de la API, o sin ella si no responde. */
function errorAxios(estado?: number, datos: unknown = {}): AxiosError {
  const respuesta =
    estado === undefined
      ? undefined
      : ({ status: estado, data: datos } as AxiosResponse);
  return new AxiosError('fallo', undefined, undefined, undefined, respuesta);
}

describe('ClienteCiclohub', () => {
  /** Respuesta de la API: recibe la cabecera Authorization de la petición. */
  const api = jest.fn<unknown, [string]>();
  const iniciarSesion = jest.fn<{ token: string }, [unknown]>();

  function crearCliente(entorno: Record<string, string> = CREDENCIALES) {
    const request = ({ url, headers, data }: AxiosRequestConfig) =>
      defer(() =>
        Promise.resolve({
          data:
            url === '/sesiones'
              ? iniciarSesion(data)
              : api(String(headers?.Authorization)),
        }),
      ) as Observable<AxiosResponse>;
    return new ClienteCiclohub(
      { request } as unknown as HttpService,
      { get: (clave: string) => entorno[clave] } as unknown as ConfigService,
    );
  }

  /** La API solo acepta este token; con cualquier otro responde 401. */
  const aceptarSolo = (token: string) =>
    api.mockImplementation((autorizacion) => {
      if (autorizacion !== `Bearer ${token}`) {
        throw errorAxios(401);
      }
      return ['estacion'];
    });

  beforeEach(() => {
    jest.resetAllMocks();
    let entradas = 0;
    iniciarSesion.mockImplementation(() => {
      entradas += 1;
      return { token: `token-${entradas}` };
    });
  });

  it('entra con la cuenta de la app y manda el token', async () => {
    aceptarSolo('token-1');

    await expect(crearCliente().pedir(PETICION)).resolves.toEqual(['estacion']);
    expect(iniciarSesion).toHaveBeenCalledWith({
      email: CREDENCIALES.CICLOHUB_EMAIL,
      contrasena: CREDENCIALES.CICLOHUB_CONTRASENA,
    });
  });

  it('varias peticiones a la vez y las siguientes comparten el token', async () => {
    aceptarSolo('token-1');
    const cliente = crearCliente();

    await Promise.all([cliente.pedir(PETICION), cliente.pedir(PETICION)]);
    await cliente.pedir(PETICION);

    expect(iniciarSesion).toHaveBeenCalledTimes(1);
  });

  it('con el token caducado entra una vez más y repite las peticiones', async () => {
    aceptarSolo('token-1');
    const cliente = crearCliente();
    await cliente.pedir(PETICION);
    aceptarSolo('token-2');

    await expect(
      Promise.all([cliente.pedir(PETICION), cliente.pedir(PETICION)]),
    ).resolves.toEqual([['estacion'], ['estacion']]);
    expect(iniciarSesion).toHaveBeenCalledTimes(2);
  });

  it('si tampoco acepta el token nuevo, da 503 y no lo intenta más', async () => {
    aceptarSolo('ninguno');

    await expect(crearCliente().pedir(PETICION)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(api).toHaveBeenCalledTimes(2);
  });

  it.each([
    [409, { codigo: 'BICICLETA_NO_DISPONIBLE' }, 'BICICLETA_NO_DISPONIBLE'],
    [404, undefined, null],
  ])(
    'un %i de la API llega como ErrorCiclohub',
    async (estado, datos, codigo) => {
      api.mockImplementation(() => {
        throw errorAxios(estado, datos);
      });

      const promesa = crearCliente().pedir(PETICION);

      await expect(promesa).rejects.toBeInstanceOf(ErrorCiclohub);
      await expect(promesa).rejects.toMatchObject({ estado, codigo });
    },
  );

  it.each([
    ['responde 500', errorAxios(500)],
    ['no responde', errorAxios()],
    ['falla de otra forma', new Error('inesperado')],
  ])('si la API %s, da 503', async (_caso, error) => {
    api.mockImplementation(() => {
      throw error;
    });

    await expect(crearCliente().pedir(PETICION)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it.each([
    ['rechaza la cuenta', errorAxios(401)],
    ['no responde', errorAxios()],
  ])(
    'si al entrar CicloHub %s, da 503 y la siguiente petición lo reintenta',
    async (_caso, error) => {
      aceptarSolo('token-1');
      iniciarSesion.mockImplementationOnce(() => {
        throw error;
      });
      const cliente = crearCliente();

      await expect(cliente.pedir(PETICION)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
      await expect(cliente.pedir(PETICION)).resolves.toEqual(['estacion']);
    },
  );

  it('sin credenciales da 503 y no llama a la API', async () => {
    await expect(crearCliente({}).pedir(PETICION)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(iniciarSesion).not.toHaveBeenCalled();
    expect(api).not.toHaveBeenCalled();
  });
});
