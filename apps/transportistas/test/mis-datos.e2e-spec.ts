import { HttpService } from '@nestjs/axios';
import { HttpStatus, ServiceUnavailableException } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { JSDOM } from 'jsdom';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { ServicioActividadTransportista } from '../src/actividad/aplicacion/servicio-actividad-transportista';
import { ActividadNoDisponibleError } from '../src/actividad/dominio/actividad-no-disponible.error';
import type { ActividadTransportista } from '../src/actividad/dominio/actividad-transportista';
import { configurarAplicacion } from '../src/configurar-aplicacion';
import type { AnclajesEstacion } from '../src/estaciones/dominio/anclajes-estacion';
import { CatalogoEstaciones } from '../src/estaciones/dominio/catalogo-estaciones';
import type { DatosGraficas } from '../src/graficas/dominio/datos-graficas';
import { traslado } from './datos/actividad';
import { CatalogoEnMemoria, MAYOR } from './datos/estaciones';
import { crearJsonServerSimulado } from './json-server-simulado';
import { registrarYEntrar } from './utilidades/entrar';

const ANCLAJES_MAYOR: AnclajesEstacion = {
  estacionId: MAYOR.id,
  capacidad: MAYOR.capacidad,
  capacidadUtil: MAYOR.capacidad - 1,
  anclajes: [
    {
      numero: 1,
      estado: 'OPERATIVO',
      bicicletaId: 'bici-mayor-1',
      bicicletaEstado: 'DISPONIBLE',
    },
    {
      numero: 2,
      estado: 'OPERATIVO',
      bicicletaId: 'bici-mayor-2',
      bicicletaEstado: 'ALQUILADA',
    },
    {
      numero: 3,
      estado: 'OPERATIVO',
      bicicletaId: null,
      bicicletaEstado: null,
    },
    {
      numero: 4,
      estado: 'AVERIADO',
      bicicletaId: null,
      bicicletaEstado: null,
    },
  ],
};

function actividadCon(
  transportistaId: string,
  fechas: readonly string[],
): ActividadTransportista {
  return {
    estacionesInscritas: [MAYOR.id],
    bicisEnTransito: [],
    traslados: fechas.map((fecha, indice) =>
      traslado(fecha, `bici-${transportistaId}-${indice + 1}`),
    ),
  };
}

function datosEmbebidos(html: string): DatosGraficas {
  const { document } = new JSDOM(html).window;
  const contenido = document.getElementById('datos-graficas')?.textContent;
  if (!contenido) throw new Error('No hay datos de gráficas en la vista');
  return JSON.parse(contenido) as DatosGraficas;
}

describe('Gráficas de actividad del transportista (E3-93)', () => {
  let aplicacion: NestExpressApplication;
  let catalogo: CatalogoEnMemoria;
  let cookiePrimera: string;
  let cookieSegunda: string;
  let idPrimera: string;
  let idSegunda: string;
  const consultar = jest.fn();
  const jsonServer = crearJsonServerSimulado();

  const servidor = (): App => aplicacion.getHttpServer();

  const ver = (ruta: string, cookie = cookiePrimera) =>
    request(servidor()).get(ruta).set('Cookie', cookie);

  function prepararDatos(): void {
    jsonServer.inscripciones.push({
      id: `inscripcion-${idPrimera}`,
      transportistaId: idPrimera,
      estacionId: MAYOR.id,
    });
    catalogo.anclajes.set(MAYOR.id, ANCLAJES_MAYOR);
    consultar.mockImplementation((transportistaId: string) =>
      Promise.resolve(
        transportistaId === idPrimera
          ? actividadCon(idPrimera, [
              '2026-10-31T23:30:00.000Z',
              '2026-12-01T10:00:00.000Z',
            ])
          : actividadCon(idSegunda, ['2026-12-15T10:00:00.000Z']),
      ),
    );
  }

  beforeAll(async () => {
    catalogo = new CatalogoEnMemoria();
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(HttpService)
      .useValue(jsonServer)
      .overrideProvider(CatalogoEstaciones)
      .useValue(catalogo)
      .overrideProvider(ServicioActividadTransportista)
      .useValue({ consultar })
      .compile();
    aplicacion = modulo.createNestApplication<NestExpressApplication>();
    configurarAplicacion(aplicacion);
    await aplicacion.init();

    cookiePrimera = await registrarYEntrar(
      servidor(),
      'lucia-graficas@ejemplo.es',
    );
    cookieSegunda = await registrarYEntrar(
      servidor(),
      'marcos-graficas@ejemplo.es',
    );
    idPrimera = jsonServer.transportistas[0].id;
    idSegunda = jsonServer.transportistas[1].id;
  });

  beforeEach(() => {
    consultar.mockReset();
    catalogo.anclajes.clear();
    catalogo.fallo = null;
    jsonServer.inscripciones.length = 0;
  });

  afterAll(async () => {
    await aplicacion.close();
  });

  it('sin sesión redirige al login al pedir la vista', async () => {
    await request(servidor())
      .get('/mis-datos?lang=es')
      .expect(HttpStatus.SEE_OTHER)
      .expect('Location', '/login');
  });

  it('sin sesión responde 401 en JSON al pedir los datos', async () => {
    const respuesta = await request(servidor())
      .get('/mis-datos/datos?lang=es')
      .set('Accept', 'application/json')
      .expect(HttpStatus.UNAUTHORIZED);

    expect(respuesta.body).toEqual({
      statusCode: HttpStatus.UNAUTHORIZED,
      message: 'Inicia sesión para continuar.',
    });
  });

  it('con sesión muestra las gráficas y solo los datos del transportista autenticado', async () => {
    prepararDatos();

    const respuesta = await ver(
      `/mis-datos?lang=es&transportistaId=${idSegunda}`,
    ).expect(HttpStatus.OK);

    expect(respuesta.headers['cache-control']).toBe('no-store');
    const { document } = new JSDOM(respuesta.text).window;
    expect(
      document.querySelector('[data-cy="grafica-traslados"]'),
    ).not.toBeNull();
    expect(
      document.querySelector('[data-cy="grafica-ocupacion"]'),
    ).not.toBeNull();
    expect(
      document.querySelector(
        'script[src="/vendor/chart.js/chart.umd.min.js"]',
      ),
    ).not.toBeNull();
    expect(
      document.querySelector('script[src="/js/mis-datos.js"]'),
    ).not.toBeNull();
    expect(document.getElementById('resumen-ocupacion')).toHaveTextContent(
      'Bicicletas: 2. Huecos libres: 1.',
    );
    expect(datosEmbebidos(respuesta.text)).toEqual({
      trasladosPorMes: [
        { mes: '2026-11', total: 1 },
        { mes: '2026-12', total: 1 },
      ],
      ocupacion: { bicicletas: 2, huecosLibres: 1 },
    });
    expect(consultar).toHaveBeenCalledWith(idPrimera);
    expect(consultar).not.toHaveBeenCalledWith(idSegunda);
  });

  it('la ruta de datos usa la sesión aunque se envíe otro transportista', async () => {
    prepararDatos();

    const respuesta = await ver(
      `/mis-datos/datos?transportistaId=${idSegunda}`,
    ).expect(HttpStatus.OK);

    expect(respuesta.headers['cache-control']).toBe('no-store');
    expect(respuesta.body).toEqual({
      trasladosPorMes: [
        { mes: '2026-11', total: 1 },
        { mes: '2026-12', total: 1 },
      ],
      ocupacion: { bicicletas: 2, huecosLibres: 1 },
    });
    expect(consultar).toHaveBeenCalledWith(idPrimera);
    expect(consultar).not.toHaveBeenCalledWith(idSegunda);
  });

  it('si CicloHub no está disponible mantiene la gráfica de traslados y omite la ocupación', async () => {
    prepararDatos();
    catalogo.fallo = new ServiceUnavailableException();

    const respuesta = await ver('/mis-datos?lang=es').expect(HttpStatus.OK);

    expect(datosEmbebidos(respuesta.text)).toEqual({
      trasladosPorMes: [
        { mes: '2026-11', total: 1 },
        { mes: '2026-12', total: 1 },
      ],
      ocupacion: null,
    });
    const { document } = new JSDOM(respuesta.text).window;
    expect(
      document.querySelector<HTMLElement>(
        '[data-cy="contenedor-grafica-ocupacion"]',
      ),
    ).toHaveProperty('hidden', true);
    expect(
      document.querySelector<HTMLElement>('[data-cy="aviso-ocupacion"]'),
    ).toHaveProperty('hidden', false);
    expect(
      document.querySelector<HTMLElement>('[data-cy="aviso-ocupacion"]'),
    ).toHaveTextContent(
      'No se ha podido consultar la ocupación de tus estaciones.',
    );
  });

  it('si json-server no responde responde 503 y no muestra gráficas', async () => {
    prepararDatos();
    consultar.mockRejectedValue(new ActividadNoDisponibleError());

    const vista = await ver('/mis-datos?lang=es').expect(
      HttpStatus.SERVICE_UNAVAILABLE,
    );

    expect(vista.text).toContain('data-cy="mis-datos-no-disponible"');
    expect(vista.text).toContain('No hemos podido conectar');
    expect(vista.text).not.toContain('id="graficas-transportista"');
    await ver('/mis-datos/datos').expect(HttpStatus.SERVICE_UNAVAILABLE);
  });

  it('al volver a consultar los datos incluye el traslado nuevo', async () => {
    prepararDatos();

    const primera = await ver('/mis-datos/datos').expect(HttpStatus.OK);
    expect(primera.body).toEqual({
      trasladosPorMes: [
        { mes: '2026-11', total: 1 },
        { mes: '2026-12', total: 1 },
      ],
      ocupacion: { bicicletas: 2, huecosLibres: 1 },
    });

    consultar.mockResolvedValue(
      actividadCon(idPrimera, [
        '2026-10-31T23:30:00.000Z',
        '2026-12-01T10:00:00.000Z',
        '2026-12-02T10:00:00.000Z',
      ]),
    );
    const segunda = await ver('/mis-datos/datos').expect(HttpStatus.OK);

    expect(segunda.body.trasladosPorMes).toEqual([
      { mes: '2026-11', total: 1 },
      { mes: '2026-12', total: 2 },
    ]);
  });

  it('sin traslados ni estaciones inscritas muestra los estados vacíos', async () => {
    consultar.mockResolvedValue({
      estacionesInscritas: [],
      bicisEnTransito: [],
      traslados: [],
    });

    const respuesta = await ver('/mis-datos?lang=es').expect(HttpStatus.OK);

    expect(datosEmbebidos(respuesta.text)).toEqual({
      trasladosPorMes: [],
      ocupacion: { bicicletas: 0, huecosLibres: 0 },
    });
    const { document } = new JSDOM(respuesta.text).window;
    expect(document.getElementById('resumen-traslados')).toHaveTextContent(
      'Todavía no has hecho ningún traslado.',
    );
  });

  it('traduce la página al inglés', async () => {
    prepararDatos();

    const respuesta = await ver('/mis-datos?lang=en').expect(HttpStatus.OK);

    expect(respuesta.text).toContain('My data');
    expect(respuesta.text).toContain('Transfers per month');
    expect(respuesta.text).toContain('Bikes and free docks');
  });

  it('no expone errores internos al consultar los datos', async () => {
    consultar.mockRejectedValue(new Error('secreto interno'));

    const respuesta = await ver('/mis-datos/datos').expect(
      HttpStatus.INTERNAL_SERVER_ERROR,
    );

    expect(respuesta.text).not.toContain('secreto interno');
  });
});
