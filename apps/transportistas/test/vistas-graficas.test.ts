import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { HttpService } from '@nestjs/axios';
import { HttpStatus, ServiceUnavailableException } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { type DOMWindow, JSDOM } from 'jsdom';
import request from 'supertest';
import type { App } from 'supertest/types';
import { ServicioActividadTransportista } from '../src/actividad/aplicacion/servicio-actividad-transportista';
import type { ActividadTransportista } from '../src/actividad/dominio/actividad-transportista';
import { AppModule } from '../src/app.module';
import { configurarAplicacion } from '../src/configurar-aplicacion';
import type { AnclajesEstacion } from '../src/estaciones/dominio/anclajes-estacion';
import { CatalogoEstaciones } from '../src/estaciones/dominio/catalogo-estaciones';
import { traslado } from './datos/actividad';
import { CatalogoEnMemoria, MAYOR } from './datos/estaciones';
import { crearJsonServerSimulado } from './json-server-simulado';
import { registrarYEntrar } from './utilidades/entrar';

interface ContextoTooltip {
  readonly dataset?: { readonly label?: string };
  readonly label?: string;
  readonly parsed: number | { readonly y: number };
}

interface ConfiguracionGrafica {
  readonly type: string;
  readonly data: {
    labels: readonly string[];
    datasets: {
      label?: string;
      data: readonly number[];
      backgroundColor?: string | readonly string[];
    }[];
  };
  readonly options: {
    readonly interaction?: {
      readonly mode?: string;
      readonly intersect?: boolean;
    };
    readonly plugins: {
      readonly tooltip: {
        readonly callbacks: {
          readonly label: (contexto: ContextoTooltip) => string;
        };
      };
    };
  };
}

interface GraficaFalsa {
  readonly lienzo: Element;
  readonly tipo: string;
  readonly data: ConfiguracionGrafica['data'];
  readonly options: ConfiguracionGrafica['options'];
  readonly update: jest.Mock;
  readonly destroy: jest.Mock;
}

function crearClaseGrafica(instancias: GraficaFalsa[]) {
  return class implements GraficaFalsa {
    readonly tipo: string;

    readonly data: ConfiguracionGrafica['data'];

    readonly options: ConfiguracionGrafica['options'];

    readonly update = jest.fn();

    readonly destroy = jest.fn();

    constructor(
      readonly lienzo: Element,
      configuracion: ConfiguracionGrafica,
    ) {
      this.tipo = configuracion.type;
      this.data = configuracion.data;
      this.options = configuracion.options;
      instancias.push(this);
    }
  };
}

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

function actividadCon(fechas: readonly string[]): ActividadTransportista {
  return {
    estacionesInscritas: [MAYOR.id],
    bicisEnTransito: [],
    traslados: fechas.map((fecha, indice) =>
      traslado(fecha, `bici-${indice + 1}`),
    ),
  };
}

describe('Vista de gráficas de actividad', () => {
  let aplicacion: NestExpressApplication;
  let guion: string;
  let ventana: DOMWindow;
  let documento: Document;
  let instancias: GraficaFalsa[];
  let cookie: string;
  let transportistaId: string;
  const consultar = jest.fn();
  const catalogo = new CatalogoEnMemoria();
  const jsonServer = crearJsonServerSimulado();
  const axios = { get: jest.fn() };

  const servidor = (): App => aplicacion.getHttpServer();

  async function abrirVista(): Promise<void> {
    const respuesta = await request(servidor())
      .get('/mis-datos?lang=es')
      .set('Cookie', cookie)
      .expect(HttpStatus.OK);
    const dom = new JSDOM(respuesta.text, {
      runScripts: 'outside-only',
      url: 'http://localhost/mis-datos?lang=es',
    });
    ventana = dom.window;
    documento = ventana.document;
    instancias = [];
    ventana.Chart = crearClaseGrafica(instancias);
    ventana.axios = axios;
    ventana.eval(guion);
  }

  async function volverALaVista(): Promise<void> {
    const evento = new ventana.Event('pageshow');
    Object.defineProperty(evento, 'persisted', { value: true });
    ventana.dispatchEvent(evento);
    await new Promise<void>((resolver) => {
      setImmediate(resolver);
    });
  }

  beforeAll(async () => {
    guion = await readFile(
      join(__dirname, '..', 'public', 'js', 'mis-datos.js'),
      'utf8',
    );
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
    cookie = await registrarYEntrar(
      servidor(),
      'lucia-vista-graficas@ejemplo.es',
    );
    transportistaId = jsonServer.transportistas[0].id;
  });

  beforeEach(() => {
    consultar
      .mockReset()
      .mockResolvedValue(
        actividadCon(['2026-10-31T23:30:00.000Z', '2026-12-01T10:00:00.000Z']),
      );
    catalogo.anclajes.clear();
    catalogo.anclajes.set(MAYOR.id, ANCLAJES_MAYOR);
    catalogo.fallo = null;
    jsonServer.inscripciones.length = 0;
    jsonServer.inscripciones.push({
      id: `inscripcion-${transportistaId}`,
      transportistaId,
      estacionId: MAYOR.id,
    });
    axios.get.mockReset();
  });

  afterEach(() => {
    ventana.close();
  });

  afterAll(async () => {
    await aplicacion.close();
  });

  it('dibuja las gráficas con datos, títulos, unidades y resumen accesible', async () => {
    await abrirVista();

    expect(
      documento.querySelector('[data-cy="ir-a-mis-datos"]'),
    ).toHaveAttribute('href', '/mis-datos');
    expect(
      documento.querySelector(
        'script[src="/vendor/chart.js/chart.umd.min.js"]',
      ),
    ).not.toBeNull();
    const lienzoTraslados = documento.querySelector(
      '[data-cy="grafica-traslados"]',
    );
    expect(lienzoTraslados).toHaveAttribute('role', 'img');
    expect(lienzoTraslados).toHaveAttribute(
      'aria-describedby',
      'resumen-traslados',
    );
    expect(instancias).toHaveLength(2);

    const [barras, donut] = instancias;
    expect(barras.tipo).toBe('bar');
    expect(barras.data.labels).toHaveLength(2);
    expect(barras.data.datasets[0].label).toBe('Traslados');
    expect(barras.data.datasets[0].data).toEqual([1, 1]);
    expect(barras.data.datasets[0].backgroundColor).toBe('#163300');
    expect(barras.options.interaction).toEqual({
      mode: 'nearest',
      intersect: true,
    });
    expect(
      barras.options.plugins.tooltip.callbacks.label({
        dataset: { label: 'Traslados' },
        parsed: { y: 2 },
      }),
    ).toBe('Traslados: 2');
    expect(documento.getElementById('resumen-traslados')).toHaveTextContent(
      '1',
    );
    expect(documento.getElementById('resumen-traslados')).toHaveAttribute(
      'aria-live',
      'polite',
    );
    expect(documento.getElementById('resumen-ocupacion')).toHaveAttribute(
      'aria-live',
      'polite',
    );

    expect(donut.tipo).toBe('doughnut');
    expect(donut.data.labels).toEqual(['Bicicletas', 'Huecos libres']);
    expect(donut.data.datasets[0].data).toEqual([2, 1]);
    expect(donut.data.datasets[0].backgroundColor).toEqual([
      '#163300',
      '#0b4c72',
    ]);
    expect(
      donut.options.plugins.tooltip.callbacks.label({
        label: 'Bicicletas',
        parsed: 2,
      }),
    ).toBe('Bicicletas: 2');
    expect(documento.getElementById('resumen-ocupacion')).toHaveTextContent(
      'Bicicletas: 2. Huecos libres: 1.',
    );
  });

  it('si CicloHub no está disponible solo dibuja traslados y muestra el aviso', async () => {
    catalogo.fallo = new ServiceUnavailableException();

    await abrirVista();

    expect(instancias).toHaveLength(1);
    expect(instancias[0].tipo).toBe('bar');
    expect(
      documento.querySelector('[data-cy="contenedor-grafica-ocupacion"]'),
    ).toHaveProperty('hidden', true);
    expect(
      documento.querySelector('[data-cy="aviso-ocupacion"]'),
    ).toHaveProperty('hidden', false);
    expect(
      documento.querySelector('[data-cy="aviso-ocupacion"]'),
    ).toHaveTextContent(
      'No se ha podido consultar la ocupación de tus estaciones.',
    );
  });

  it('al volver a la vista actualiza las gráficas sin recrearlas', async () => {
    await abrirVista();
    const [barras, donut] = instancias;
    axios.get.mockResolvedValue({
      data: {
        trasladosPorMes: [
          { mes: '2026-11', total: 1 },
          { mes: '2026-12', total: 2 },
        ],
        ocupacion: { bicicletas: 3, huecosLibres: 2 },
      },
    });

    await volverALaVista();

    expect(axios.get).toHaveBeenCalledWith('/mis-datos/datos', {
      headers: { Accept: 'application/json' },
    });
    expect(instancias).toHaveLength(2);
    expect(barras.data.datasets[0].data).toEqual([1, 2]);
    expect(barras.update).toHaveBeenCalledTimes(1);
    expect(donut.data.datasets[0].data).toEqual([3, 2]);
    expect(donut.update).toHaveBeenCalledTimes(1);
    expect(documento.getElementById('resumen-traslados')).toHaveTextContent(
      '2',
    );
    expect(documento.getElementById('resumen-ocupacion')).toHaveTextContent(
      'Bicicletas: 3. Huecos libres: 2.',
    );
  });

  it('si la ocupación llega después crea el donut y oculta el aviso', async () => {
    catalogo.fallo = new ServiceUnavailableException();
    await abrirVista();
    expect(instancias).toHaveLength(1);
    axios.get.mockResolvedValue({
      data: {
        trasladosPorMes: [{ mes: '2026-12', total: 1 }],
        ocupacion: { bicicletas: 1, huecosLibres: 0 },
      },
    });

    await volverALaVista();

    expect(instancias).toHaveLength(2);
    expect(instancias[1].tipo).toBe('doughnut');
    expect(
      documento.querySelector('[data-cy="contenedor-grafica-ocupacion"]'),
    ).toHaveProperty('hidden', false);
    expect(
      documento.querySelector('[data-cy="aviso-ocupacion"]'),
    ).toHaveProperty('hidden', true);
    expect(documento.getElementById('resumen-ocupacion')).toHaveTextContent(
      'Bicicletas: 1. Huecos libres: 0.',
    );
  });

  it('si falla la actualización por conexión muestra el error y conserva las gráficas', async () => {
    await abrirVista();
    axios.get.mockRejectedValue(new Error('conexión interrumpida'));

    await volverALaVista();

    const error = documento.querySelector('[data-cy="error-graficas"]');
    expect(error).toHaveProperty('hidden', false);
    expect(error).toHaveTextContent(
      'No hemos podido conectar. Espera un momento y vuelve a intentarlo.',
    );
    expect(instancias).toHaveLength(2);
    expect(instancias[0].data.datasets[0].data).toEqual([1, 1]);
  });

  it('si la actualización devuelve una forma inesperada muestra el error y conserva las gráficas', async () => {
    await abrirVista();
    axios.get.mockResolvedValue({
      data: { trasladosPorMes: 'no es una lista' },
    });

    await volverALaVista();

    const error = documento.querySelector('[data-cy="error-graficas"]');
    expect(error).toHaveProperty('hidden', false);
    expect(error).toHaveTextContent(
      'No hemos podido conectar. Espera un momento y vuelve a intentarlo.',
    );
    expect(instancias).toHaveLength(2);
    expect(instancias[0].data.datasets[0].data).toEqual([1, 1]);
  });
});
