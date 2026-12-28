import { RUTA_INTERNA_DEVOLUCIONES } from '@app/contratos';
import { EstacionesNoDisponiblesError } from '../aplicacion/errores/estaciones-no-disponibles.error';
import { BicicletaNoDevolvibleError } from '../dominio/errores/bicicleta-no-devolvible.error';
import { EstacionDadaDeBajaError } from '../dominio/errores/estacion-dada-de-baja.error';
import { EstacionLlenaError } from '../dominio/errores/estacion-llena.error';
import { EstacionNoEncontradaError } from '../dominio/errores/estacion-no-encontrada.error';
import { OcupacionAnclajesHttp } from './ocupacion-anclajes-http';

const SOLICITUD = {
  intentoId: '5b0c3f1e-8a2d-4c6e-9f10-2a3b4c5d6e7f',
  alquilerId: '738d85c8-e1bc-4b6c-9d97-a1599858d04a',
  bicicletaId: 'c56a4180-65aa-42ec-a945-5fd21dec0538',
  estacionId: '2a7c1e44-9b0d-4f3e-8c21-5d6e7f8a9b0c',
  averiada: false,
};

const respuestaJson = (estado: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { 'Content-Type': 'application/json' },
  });

describe('OcupacionAnclajesHttp (E3-72)', () => {
  let fetchFalso: jest.SpyInstance;
  const adaptador = new OcupacionAnclajesHttp();

  beforeEach(() => {
    process.env.ESTACIONES_BICI_URL = 'http://estaciones-bici:3000/';
    fetchFalso = jest.spyOn(global, 'fetch');
  });

  afterEach(() => {
    fetchFalso.mockRestore();
    delete process.env.ESTACIONES_BICI_URL;
  });

  it('llama a la ruta interna con el token del usuario y devuelve right si va bien', async () => {
    fetchFalso.mockResolvedValue(
      respuestaJson(200, { id: SOLICITUD.bicicletaId }),
    );

    const resultado = await adaptador.ocupar(SOLICITUD, 'token-usuario');

    expect(resultado.isRight()).toBe(true);
    const [url, opciones] = fetchFalso.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`http://estaciones-bici:3000${RUTA_INTERNA_DEVOLUCIONES}`);
    expect(opciones.method).toBe('POST');
    expect(opciones.headers).toMatchObject({
      Authorization: 'Bearer token-usuario',
    });
    expect(JSON.parse(opciones.body as string)).toEqual(SOLICITUD);
    expect(opciones.signal).toBeInstanceOf(AbortSignal);
  });

  it.each([
    [409, 'ESTACION_LLENA', EstacionLlenaError],
    [404, 'ESTACION_NO_ENCONTRADA', EstacionNoEncontradaError],
    [409, 'ESTACION_DADA_DE_BAJA', EstacionDadaDeBajaError],
    [404, 'BICICLETA_NO_ENCONTRADA', BicicletaNoDevolvibleError],
    [409, 'BICICLETA_NO_ALQUILADA', BicicletaNoDevolvibleError],
  ])('traduce %s %s', async (estado, codigo, tipo) => {
    fetchFalso.mockResolvedValue(respuestaJson(estado, { codigo }));

    const resultado = await adaptador.ocupar(SOLICITUD, 'token');

    expect(resultado.value).toBeInstanceOf(tipo);
  });

  it.each([
    ['un código desconocido', respuestaJson(500, { codigo: 'OTRO' })],
    ['un cuerpo sin código', respuestaJson(401, { mensaje: 'x' })],
    ['un código que no es texto', respuestaJson(400, { codigo: 3 })],
    ['un cuerpo nulo', respuestaJson(502, null)],
    ['un cuerpo que no es JSON', new Response('caído', { status: 503 })],
  ])('con %s responde EstacionesNoDisponibles', async (_, respuesta) => {
    fetchFalso.mockResolvedValue(respuesta);

    const resultado = await adaptador.ocupar(SOLICITUD, 'token');

    expect(resultado.value).toBeInstanceOf(EstacionesNoDisponiblesError);
  });

  it('sin conexión o con el tiempo agotado responde EstacionesNoDisponibles', async () => {
    fetchFalso.mockRejectedValue(new DOMException('timeout', 'TimeoutError'));

    const resultado = await adaptador.ocupar(SOLICITUD, 'token');

    expect(resultado.value).toBeInstanceOf(EstacionesNoDisponiblesError);
  });
});
