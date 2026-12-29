import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { HttpService } from '@nestjs/axios';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { type DOMWindow, JSDOM } from 'jsdom';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configurarAplicacion } from '../src/configurar-aplicacion';
import { CatalogoEstaciones } from '../src/estaciones/dominio/catalogo-estaciones';
import { CAMION, CAMPUS, CatalogoEnMemoria, MAYOR } from './datos/estaciones';
import { crearJsonServerSimulado } from './json-server-simulado';
import { registrarYEntrar } from './utilidades/entrar';

const DE_BAJA = 'e-dada-de-baja';

describe('Vista de estaciones', () => {
  let aplicacion: NestExpressApplication;
  let guion: string;
  let html: string;
  let ventana: DOMWindow;
  let documento: Document;
  /** Doble de axios: las rutas de verdad las prueba estaciones.e2e-spec. */
  const axios = { post: jest.fn(), delete: jest.fn() };

  function elemento(selector: string): HTMLElement {
    const encontrado = documento.querySelector<HTMLElement>(selector);
    if (!encontrado) throw new Error(`No existe ${selector}`);
    return encontrado;
  }

  const boton = (estacionId: string, accion: string) =>
    elemento(`[data-estacion="${estacionId}"] [data-accion="${accion}"]`);

  const idsDe = (lista: string) =>
    [...elemento(`#${lista}`).children].map((tarjeta) =>
      tarjeta.getAttribute('data-estacion'),
    );

  /** Pulsa y espera a que terminen la petición y el cambio de la vista. */
  async function pulsar(origen: HTMLElement): Promise<void> {
    origen.click();
    await new Promise((resolver) => {
      setImmediate(resolver);
    });
  }

  beforeAll(async () => {
    guion = await readFile(
      join(__dirname, '..', 'public', 'js', 'estaciones.js'),
      'utf8',
    );
    const jsonServer = crearJsonServerSimulado();
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(HttpService)
      .useValue(jsonServer)
      .overrideProvider(CatalogoEstaciones)
      .useValue(new CatalogoEnMemoria())
      .compile();
    aplicacion = modulo.createNestApplication<NestExpressApplication>();
    configurarAplicacion(aplicacion);
    await aplicacion.init();

    // La vista de alguien que ya está inscrito en la Plaza Mayor y
    // en otra estación que después se ha dado de baja.
    const servidor = aplicacion.getHttpServer();
    const cookie = await registrarYEntrar(servidor, 'lucia@ejemplo.es');
    await request(servidor)
      .post(`/estaciones/${MAYOR.id}/inscripcion`)
      .set('Cookie', cookie)
      .expect(204);
    jsonServer.inscripciones.push({
      ...jsonServer.inscripciones[0],
      id: 'baja',
      estacionId: DE_BAJA,
    });
    const respuesta = await request(servidor)
      .get('/estaciones?lang=es')
      .set('Cookie', cookie)
      .expect(200);
    html = respuesta.text;
  });

  beforeEach(() => {
    axios.post.mockResolvedValue({});
    axios.delete.mockResolvedValue({});
    ventana = new JSDOM(html, {
      runScripts: 'outside-only',
      url: 'http://localhost/estaciones',
    }).window;
    documento = ventana.document;
    ventana.axios = axios;
    ventana.eval(guion);
  });

  afterEach(() => {
    ventana.close();
    jest.resetAllMocks();
  });

  afterAll(async () => {
    await aplicacion.close();
  });

  it('cada estación tiene solo el botón que le toca, con su nombre', () => {
    expect(boton(MAYOR.id, 'desinscribir')).toBeVisible();
    expect(boton(MAYOR.id, 'inscribir')).not.toBeVisible();
    expect(boton(CAMPUS.id, 'inscribir')).toBeVisible();
    expect(boton(CAMPUS.id, 'desinscribir')).not.toBeVisible();
    expect(boton(CAMPUS.id, 'inscribir')).toHaveAccessibleName(
      `Inscribirme ${CAMPUS.nombre}`,
    );
  });

  it('muestra en la tarjeta de mis estaciones sus indicadores y el detalle', () => {
    const tarjeta = elemento(`[data-estacion="${MAYOR.id}"]`);

    expect(
      tarjeta.querySelector('[data-cy="estado-estacion"]'),
    ).toHaveTextContent('Activa');
    expect(
      tarjeta.querySelector('[data-cy="badge-estado-estacion"]'),
    ).toHaveClass('badge', 'badge-success');
    expect(
      tarjeta.querySelector('[data-cy="tiene-huecos-libres"]'),
    ).toHaveTextContent('No');
    expect(
      tarjeta.querySelector('[data-cy="tiene-bicis-disponibles"]'),
    ).toHaveTextContent('Sí');
    expect(
      tarjeta.querySelector('[data-cy="ver-detalle-estacion"]'),
    ).toHaveAttribute('href', `/estaciones/${MAYOR.id}`);
    expect(
      elemento(`[data-estacion="${CAMPUS.id}"]`).querySelector(
        '[data-cy="ver-detalle-estacion"]',
      ),
    ).toBeNull();
  });

  it('alterna las dos listas con un control accesible y anuncia la vista actual', () => {
    const alternar = elemento('[data-cy="alternar-vista-estaciones"]');
    const misEstaciones = elemento('#mis-estaciones');
    const otrasEstaciones = elemento('#otras-estaciones');
    const aviso = elemento('#aviso-vista-estaciones');

    expect(alternar).toHaveAccessibleName('Ver como lista');
    expect(alternar).not.toHaveAttribute('aria-label');
    expect(alternar).not.toHaveAttribute('aria-pressed');
    expect(alternar).toHaveTextContent('Ver como lista');
    expect(aviso).toHaveTextContent('Vista de cuadrícula');
    expect(misEstaciones).not.toHaveClass('vista-lista');
    expect(otrasEstaciones).not.toHaveClass('vista-lista');

    alternar.click();

    expect(alternar).toHaveAccessibleName('Ver como cuadrícula');
    expect(alternar).not.toHaveAttribute('aria-pressed');
    expect(alternar).toHaveTextContent('Ver como cuadrícula');
    expect(aviso).toHaveTextContent('Vista de lista');
    expect(misEstaciones).toHaveClass('vista-lista');
    expect(otrasEstaciones).toHaveClass('vista-lista');

    alternar.click();

    expect(alternar).toHaveAccessibleName('Ver como lista');
    expect(alternar).not.toHaveAttribute('aria-pressed');
    expect(aviso).toHaveTextContent('Vista de cuadrícula');
    expect(misEstaciones).not.toHaveClass('vista-lista');
    expect(otrasEstaciones).not.toHaveClass('vista-lista');
  });

  it('al inscribirse pasa solo esa estación a la lista de las mías, en orden', async () => {
    await pulsar(boton(CAMION.id, 'inscribir'));

    expect(axios.post).toHaveBeenCalledWith(
      `/estaciones/${CAMION.id}/inscripcion`,
    );
    expect(idsDe('mis-estaciones')).toEqual([CAMION.id, MAYOR.id, DE_BAJA]);
    expect(idsDe('otras-estaciones')).toEqual([CAMPUS.id]);
    expect(boton(CAMPUS.id, 'inscribir')).toBeVisible();
    expect(elemento('#aviso-estaciones')).toHaveTextContent(
      `Inscripción hecha: ${CAMION.nombre}`,
    );
    expect(boton(CAMION.id, 'desinscribir')).toHaveFocus();
  });

  // Delegación de eventos: el listener está en el contenedor, no en el botón.
  it('el botón sigue funcionando después de cambiar de lista', async () => {
    elemento('[data-cy="alternar-vista-estaciones"]').click();
    await pulsar(boton(CAMION.id, 'inscribir'));
    await pulsar(boton(CAMION.id, 'desinscribir'));

    expect(axios.delete).toHaveBeenCalledTimes(1);
    expect(idsDe('mis-estaciones')).toEqual([MAYOR.id, DE_BAJA]);
    expect(idsDe('otras-estaciones')).toEqual([CAMPUS.id, CAMION.id]);
    expect(elemento('#mis-estaciones')).toHaveClass('vista-lista');
    expect(elemento('#otras-estaciones')).toHaveClass('vista-lista');
  });

  it('al desinscribirse de una no disponible, la quita sin pasarla a las demás', async () => {
    await pulsar(boton(DE_BAJA, 'desinscribir'));

    expect(axios.delete).toHaveBeenCalledWith(
      `/estaciones/${DE_BAJA}/inscripcion`,
    );
    expect(idsDe('mis-estaciones')).toEqual([MAYOR.id]);
    expect(idsDe('otras-estaciones')).toEqual([CAMPUS.id, CAMION.id]);
    expect(elemento('#titulo-mis-estaciones')).toHaveFocus();
  });

  it('funciona al pulsar dentro del botón y no al pulsar la tarjeta', async () => {
    await pulsar(elemento(`[data-estacion="${CAMPUS.id}"] h3`));
    expect(axios.post).not.toHaveBeenCalled();

    const nombreOculto = boton(CAMPUS.id, 'inscribir').querySelector('span');
    await pulsar(nombreOculto as HTMLElement);
    expect(axios.post).toHaveBeenCalledTimes(1);
  });

  it('enseña el aviso de lista vacía al salir de la última estación', async () => {
    expect(elemento('[data-vacia="mis-estaciones"]')).not.toBeVisible();

    await pulsar(boton(DE_BAJA, 'desinscribir'));
    expect(elemento('[data-vacia="mis-estaciones"]')).not.toBeVisible();
    await pulsar(boton(MAYOR.id, 'desinscribir'));

    expect(elemento('[data-vacia="mis-estaciones"]')).toBeVisible();
  });

  it.each([
    [
      'el mensaje del servidor',
      { data: { message: 'Ya no está' } },
      'Ya no está',
    ],
    [
      'el aviso de conexión si no responde',
      undefined,
      'No hemos podido conectar.',
    ],
  ])(
    'si falla, enseña %s y no mueve la estación',
    async (_caso, response, mensaje) => {
      axios.post.mockRejectedValue(
        Object.assign(new Error('Petición rechazada'), { response }),
      );

      await pulsar(boton(CAMPUS.id, 'inscribir'));

      expect(elemento('#error-estaciones')).toBeVisible();
      expect(elemento('#error-estaciones')).toHaveTextContent(mensaje);
      expect(idsDe('otras-estaciones')).toContain(CAMPUS.id);
      expect(boton(CAMPUS.id, 'inscribir')).toBeEnabled();
    },
  );

  it('bloquea el botón mientras espera, para no enviar dos veces', async () => {
    const campus = boton(CAMPUS.id, 'inscribir');

    campus.click();
    expect(campus).toBeDisabled();
    await pulsar(campus);

    expect(axios.post).toHaveBeenCalledTimes(1);
  });
});
