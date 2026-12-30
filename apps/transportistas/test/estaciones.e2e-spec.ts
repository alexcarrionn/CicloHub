import { HttpService } from '@nestjs/axios';
import {
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  ServiceUnavailableException,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { JSDOM } from 'jsdom';
import { throwError } from 'rxjs';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { SesionGuard } from '../src/autenticacion/api/sesion.guard';
import { ServicioActividadTransportista } from '../src/actividad/aplicacion/servicio-actividad-transportista';
import { ActividadNoDisponibleError } from '../src/actividad/dominio/actividad-no-disponible.error';
import { configurarAplicacion } from '../src/configurar-aplicacion';
import { ErroresEstacionesFilter } from '../src/estaciones/api/errores-estaciones.filter';
import { EstacionInscritaGuard } from '../src/estaciones/api/estacion-inscrita.guard';
import { CatalogoEstaciones } from '../src/estaciones/dominio/catalogo-estaciones';
import { EstacionesModule } from '../src/estaciones/estaciones.module';
import { CAMION, CAMPUS, CatalogoEnMemoria, MAYOR } from './datos/estaciones';
import { ACTIVIDAD_CON_DATOS } from './datos/actividad';
import { crearJsonServerSimulado } from './json-server-simulado';
import { registrarYEntrar } from './utilidades/entrar';

// Ruta que solo existe en esta prueba: las de recoger y dejar bicis llegan con
// los traslados.
@Controller('estaciones/:estacionId/operacion')
@UseGuards(SesionGuard, EstacionInscritaGuard)
@UseFilters(ErroresEstacionesFilter)
class ControladorOperacion {
  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  operar(): void {
    /* basta con que el guard deje llegar aquí */
  }
}

describe('Estaciones del transportista (E3-89)', () => {
  let aplicacion: NestExpressApplication;
  let catalogo: CatalogoEnMemoria;
  let jsonServer: ReturnType<typeof crearJsonServerSimulado>;
  const consultarActividad = jest.fn();
  let cookie: string;

  const servidor = (): App => aplicacion.getHttpServer();

  const ver = (ruta: string, sesion = cookie) =>
    request(servidor()).get(ruta).set('Cookie', sesion);

  const inscripcion = (
    metodo: 'post' | 'delete',
    estacionId: string,
    sesion = cookie,
  ) =>
    request(servidor())
      [metodo](`/estaciones/${estacionId}/inscripcion?lang=es`)
      .set('Cookie', sesion);

  /** Nombres de una de las dos listas de la vista. */
  function nombresDe(html: string, lista: string): string[] {
    const { document } = new JSDOM(html).window;
    return [...document.querySelectorAll(`#${lista} h3`)].map(
      ({ textContent }) => textContent ?? '',
    );
  }

  async function misEstaciones(sesion = cookie): Promise<string[]> {
    const { text } = await ver('/estaciones', sesion).expect(HttpStatus.OK);
    return nombresDe(text, 'mis-estaciones');
  }

  beforeEach(async () => {
    catalogo = new CatalogoEnMemoria();
    jsonServer = crearJsonServerSimulado();
    consultarActividad.mockReset().mockResolvedValue(ACTIVIDAD_CON_DATOS);
    const modulo = await Test.createTestingModule({
      imports: [AppModule, EstacionesModule],
      controllers: [ControladorOperacion],
    })
      .overrideProvider(HttpService)
      .useValue(jsonServer)
      .overrideProvider(CatalogoEstaciones)
      .useValue(catalogo)
      .overrideProvider(ServicioActividadTransportista)
      .useValue({ consultar: consultarActividad })
      .compile();
    aplicacion = modulo.createNestApplication<NestExpressApplication>();
    configurarAplicacion(aplicacion);
    await aplicacion.init();
    cookie = await registrarYEntrar(servidor(), 'lucia@ejemplo.es');
  });

  afterEach(async () => {
    await aplicacion.close();
  });

  it('lista las estaciones de CicloHub y separa las mías', async () => {
    await inscripcion('post', MAYOR.id).expect(HttpStatus.NO_CONTENT);

    const { text } = await ver('/estaciones').expect(HttpStatus.OK);

    expect(nombresDe(text, 'mis-estaciones')).toEqual([MAYOR.nombre]);
    expect(nombresDe(text, 'otras-estaciones')).toEqual([
      CAMPUS.nombre,
      CAMION.nombre,
    ]);
  });

  it('muestra el estado, los anclajes y mis bicis en tránsito en el detalle', async () => {
    await inscripcion('post', MAYOR.id);
    catalogo.anclajes.set(MAYOR.id, {
      estacionId: MAYOR.id,
      capacidad: MAYOR.capacidad,
      capacidadUtil: MAYOR.capacidad,
      anclajes: [
        {
          numero: 1,
          estado: 'OPERATIVO',
          bicicletaId: 'bici-anclada-1',
          bicicletaEstado: 'DISPONIBLE',
        },
        {
          numero: 2,
          estado: 'AVERIADO',
          bicicletaId: 'bici-anclada-2',
          bicicletaEstado: 'NO_DISPONIBLE',
        },
        {
          numero: 3,
          estado: 'OPERATIVO',
          bicicletaId: null,
          bicicletaEstado: null,
        },
      ],
    });

    const respuesta = await ver(`/estaciones/${MAYOR.id}`).expect(
      HttpStatus.OK,
    );

    expect(respuesta.text).toContain(MAYOR.nombre);
    expect(respuesta.text).toContain('Activa');
    expect(respuesta.text).toContain('bici-anclada-1');
    expect(respuesta.text).toContain('data-estado-bicicleta="DISPONIBLE"');
    expect(respuesta.text).toContain('data-cy="tooltip-bicicleta"');
    expect(respuesta.text).toContain('aria-label="Bicicleta bici-anclada-1"');
    expect(respuesta.text).toContain('data-tip="bici-anclada-1"');
    expect(respuesta.text).toContain('tabindex="0"');
    expect(respuesta.text).toContain('data-cy="texto-estado-bicicleta"');
    expect(respuesta.text).toContain('>Disponible</span>');
    expect(respuesta.text).toContain('data-cy="status-estado-bicicleta"');
    expect(respuesta.text).toContain('class="status status-success"');
    expect(respuesta.text).toContain('aria-hidden="true"');
    expect(respuesta.text).toContain('data-estado-bicicleta="NO_DISPONIBLE"');
    expect(respuesta.text).toContain('status-warning');
    expect(respuesta.text).toContain('>No disponible</span>');
    expect(respuesta.text).toContain('data-cy="anclaje-vacio"');
    expect(respuesta.text).toContain('bici-9');
    expect(respuesta.text).toContain('data-cy="recoger-bicicleta"');
    expect(respuesta.text).toContain('data-bicicleta-id="bici-anclada-1"');
    expect(respuesta.text).not.toContain('data-bicicleta-id="bici-anclada-2"');
    expect(respuesta.text).not.toContain('data-cy="dejar-bicicleta"');
    expect(consultarActividad).toHaveBeenCalledWith(
      jsonServer.transportistas[0].id,
    );
  });

  it('permite dejar las bicis en tránsito cuando la estación tiene huecos libres', async () => {
    await inscripcion('post', CAMPUS.id);
    consultarActividad.mockResolvedValue({
      ...ACTIVIDAD_CON_DATOS,
      bicisEnTransito: [
        {
          ...ACTIVIDAD_CON_DATOS.bicisEnTransito[0],
          estacionOrigenId: MAYOR.id,
        },
      ],
    });
    catalogo.anclajes.set(CAMPUS.id, {
      estacionId: CAMPUS.id,
      capacidad: CAMPUS.capacidad,
      capacidadUtil: CAMPUS.capacidad,
      anclajes: [],
    });

    const respuesta = await ver(`/estaciones/${CAMPUS.id}`).expect(
      HttpStatus.OK,
    );

    expect(respuesta.text).toContain('data-cy="dejar-bicicleta"');
    expect(respuesta.text).toContain('data-bicicleta-id="bici-9"');
    expect(respuesta.text).toContain('data-accion-traslado="entrega"');
    expect(respuesta.text).toContain(MAYOR.nombre);
    const { document } = new JSDOM(respuesta.text).window;
    expect(
      document.querySelector('[data-cy="bicis-en-transito-estacion"]'),
    ).toHaveClass('lista-bicis-en-transito');
    expect(document.querySelector('[data-cy="bici-en-transito"]')).toHaveClass(
      'tarjeta-actividad',
      'grid',
    );
  });

  it('no ofrece dejar la bici en la estación de origen y enseña su nombre', async () => {
    await inscripcion('post', CAMPUS.id);
    consultarActividad.mockResolvedValue({
      ...ACTIVIDAD_CON_DATOS,
      bicisEnTransito: [
        {
          ...ACTIVIDAD_CON_DATOS.bicisEnTransito[0],
          estacionOrigenId: CAMPUS.id,
        },
      ],
    });
    catalogo.anclajes.set(CAMPUS.id, {
      estacionId: CAMPUS.id,
      capacidad: CAMPUS.capacidad,
      capacidadUtil: CAMPUS.capacidad,
      anclajes: [],
    });

    const respuesta = await ver(`/estaciones/${CAMPUS.id}`).expect(
      HttpStatus.OK,
    );
    const { document } = new JSDOM(respuesta.text).window;
    const biciEnTransito = document.querySelector(
      '[data-cy="bici-en-transito"]',
    );

    expect(biciEnTransito?.textContent).toContain(CAMPUS.nombre);
    expect(biciEnTransito?.textContent).not.toContain(CAMPUS.id);
    expect(
      biciEnTransito?.querySelector('[data-cy="dejar-bicicleta"]'),
    ).toBeNull();
  });

  it('oculta Dejar aquí si la bici sigue en su estación de origen', async () => {
    await inscripcion('post', CAMPUS.id);
    consultarActividad.mockResolvedValue({
      ...ACTIVIDAD_CON_DATOS,
      bicisEnTransito: [
        {
          ...ACTIVIDAD_CON_DATOS.bicisEnTransito[0],
          estacionOrigenId: CAMPUS.id,
        },
      ],
    });
    catalogo.anclajes.set(CAMPUS.id, {
      estacionId: CAMPUS.id,
      capacidad: CAMPUS.capacidad,
      capacidadUtil: CAMPUS.capacidad,
      anclajes: [],
    });

    const respuesta = await ver(`/estaciones/${CAMPUS.id}`).expect(
      HttpStatus.OK,
    );
    const { document } = new JSDOM(respuesta.text).window;
    const biciEnTransito = document.querySelector(
      '[data-cy="bici-en-transito"]',
    );

    expect(biciEnTransito?.textContent).toContain(CAMPUS.nombre);
    expect(biciEnTransito?.textContent).not.toContain(CAMPUS.id);
    expect(
      biciEnTransito?.querySelector('[data-cy="dejar-bicicleta"]'),
    ).toBeNull();
    expect(biciEnTransito?.getAttribute('data-estacion-origen-id')).toBe(
      CAMPUS.id,
    );
  });

  it('no muestra el detalle de una estación en la que no estoy inscrito', async () => {
    const respuesta = await ver(`/estaciones/${MAYOR.id}`).expect(
      HttpStatus.FORBIDDEN,
    );

    expect(respuesta.type).toBe('text/html');
    expect(respuesta.text).toContain('data-cy="error-detalle-estacion"');
    expect(respuesta.text).toContain('data-cy="volver-estaciones"');
    expect(respuesta.text).toContain(
      'No estás en esta estación. Inscríbete para recoger o dejar bicis.',
    );
    expect(consultarActividad).not.toHaveBeenCalled();
  });

  it('renderiza en HTML si json-server falla al comprobar la inscripción', async () => {
    jest
      .spyOn(jsonServer, 'get')
      .mockImplementation(() =>
        throwError(() => new Error('json-server no disponible')),
      );

    const respuesta = await ver(`/estaciones/${MAYOR.id}`).expect(
      HttpStatus.SERVICE_UNAVAILABLE,
    );

    expect(respuesta.type).toBe('text/html');
    expect(respuesta.text).toContain('data-cy="error-detalle-estacion"');
    expect(respuesta.text).toContain('data-cy="volver-estaciones"');
    expect(respuesta.text).toContain('No hemos podido conectar');
  });

  it('responde 404 cuando CicloHub ya no encuentra la estación', async () => {
    await inscripcion('post', MAYOR.id);

    const respuesta = await ver(`/estaciones/${MAYOR.id}`).expect(
      HttpStatus.NOT_FOUND,
    );

    expect(respuesta.text).toContain('No se ha encontrado esta estación.');
    expect(respuesta.text).toContain('data-cy="volver-estaciones"');
  });

  it('responde 503 si la actividad del transportista no está disponible', async () => {
    await inscripcion('post', MAYOR.id);
    consultarActividad.mockRejectedValue(new ActividadNoDisponibleError());

    const respuesta = await ver(`/estaciones/${MAYOR.id}`).expect(
      HttpStatus.SERVICE_UNAVAILABLE,
    );

    expect(respuesta.text).toContain('No hemos podido conectar');
    expect(respuesta.text).toContain('data-cy="volver-estaciones"');
  });

  it('responde 503 si CicloHub no puede devolver el catálogo de estaciones', async () => {
    await inscripcion('post', MAYOR.id);
    catalogo.fallo = new ServiceUnavailableException();

    const respuesta = await ver(`/estaciones/${MAYOR.id}`).expect(
      HttpStatus.SERVICE_UNAVAILABLE,
    );

    expect(respuesta.text).toContain('data-cy="volver-estaciones"');
  });

  it('no expone errores inesperados al consultar el detalle', async () => {
    await inscripcion('post', MAYOR.id);
    catalogo.fallo = new Error('secreto interno');

    const respuesta = await ver(`/estaciones/${MAYOR.id}`).expect(
      HttpStatus.INTERNAL_SERVER_ERROR,
    );

    expect(respuesta.text).not.toContain('secreto interno');
  });

  it.each([
    ['nombre', 'camion', CAMION.nombre],
    ['código postal', '30100', CAMPUS.nombre],
  ])('busca por %s y conserva lo escrito', async (_caso, texto, nombre) => {
    const { text } = await ver(`/estaciones?buscar=${texto}`).expect(
      HttpStatus.OK,
    );

    expect(nombresDe(text, 'otras-estaciones')).toEqual([nombre]);
    expect(
      new JSDOM(text).window.document.getElementById('buscar'),
    ).toHaveValue(texto);
  });

  it('avisa si nada coincide, sin interpretar como HTML lo que se busca', async () => {
    const { text } = await ver(
      `/estaciones?lang=es&buscar=${encodeURIComponent('"><img src=x>')}`,
    ).expect(HttpStatus.OK);

    expect(text).toContain('Ninguna estación coincide con la búsqueda.');
    expect(text).not.toContain('<img');
  });

  it('una búsqueda repetida en la URL cuenta como vacía', async () => {
    const { text } = await ver('/estaciones?buscar=a&buscar=b').expect(
      HttpStatus.OK,
    );

    expect(nombresDe(text, 'otras-estaciones')).toHaveLength(3);
  });

  it('me inscribo y me desinscribo, y se guarda', async () => {
    await inscripcion('post', CAMPUS.id).expect(HttpStatus.NO_CONTENT);
    await expect(misEstaciones()).resolves.toEqual([CAMPUS.nombre]);

    await inscripcion('delete', CAMPUS.id).expect(HttpStatus.NO_CONTENT);
    await expect(misEstaciones()).resolves.toEqual([]);
    expect(jsonServer.inscripciones).toEqual([]);
  });

  it('si dan de baja una de mis estaciones, sale como no disponible y puedo desinscribirme', async () => {
    await inscripcion('post', MAYOR.id).expect(HttpStatus.NO_CONTENT);
    catalogo.estaciones = [CAMPUS, CAMION];

    const { text } = await ver('/estaciones?lang=es').expect(HttpStatus.OK);
    expect(nombresDe(text, 'mis-estaciones')).toEqual([
      'Estación no disponible',
    ]);
    expect(text).toContain(`data-estacion="${MAYOR.id}"`);

    await inscripcion('delete', MAYOR.id).expect(HttpStatus.NO_CONTENT);
    await expect(misEstaciones()).resolves.toEqual([]);
    expect(jsonServer.inscripciones).toEqual([]);
  });

  it('varias inscripciones iguales a la vez dan todas 204 y se guarda una', async () => {
    const respuestas = await Promise.all(
      Array.from({ length: 5 }, () => inscripcion('post', CAMPUS.id)),
    );

    expect(respuestas.map(({ status }) => status)).toEqual(
      Array.from({ length: 5 }, () => HttpStatus.NO_CONTENT),
    );
    expect(jsonServer.inscripciones).toHaveLength(1);
  });

  it('las inscripciones de cada transportista son suyas', async () => {
    const otra = await registrarYEntrar(servidor(), 'marcos@ejemplo.es');
    await inscripcion('post', MAYOR.id).expect(HttpStatus.NO_CONTENT);

    await inscripcion('delete', MAYOR.id, otra).expect(HttpStatus.NO_CONTENT);

    await expect(misEstaciones(otra)).resolves.toEqual([]);
    await expect(misEstaciones()).resolves.toEqual([MAYOR.nombre]);
  });

  it('404 al inscribirse en una estación que no existe', async () => {
    const respuesta = await inscripcion('post', 'no-existe').expect(
      HttpStatus.NOT_FOUND,
    );

    expect(respuesta.body).toHaveProperty(
      'message',
      'Esta estación ya no está disponible. Recarga la página.',
    );
    expect(jsonServer.inscripciones).toEqual([]);
  });

  it('solo deja operar en las estaciones en las que estoy inscrito', async () => {
    await inscripcion('post', MAYOR.id).expect(HttpStatus.NO_CONTENT);
    const operar = (estacionId: string) =>
      request(servidor())
        .post(`/estaciones/${estacionId}/operacion?lang=es`)
        .set('Cookie', cookie);

    await operar(MAYOR.id).expect(HttpStatus.NO_CONTENT);
    const rechazada = await operar(CAMPUS.id).expect(HttpStatus.FORBIDDEN);

    expect(rechazada.body).toHaveProperty(
      'message',
      'No estás en esta estación. Inscríbete para recoger o dejar bicis.',
    );
  });

  it('sin sesión, la vista lleva al login y las acciones dan 401', async () => {
    await ver('/estaciones', '')
      .expect(HttpStatus.SEE_OTHER)
      .expect('Location', '/login');
    await inscripcion('post', MAYOR.id, '').expect(HttpStatus.UNAUTHORIZED);
    await inscripcion('delete', MAYOR.id, '').expect(HttpStatus.UNAUTHORIZED);
  });

  it('si CicloHub no responde, da 503 con un aviso', async () => {
    catalogo.fallo = new ServiceUnavailableException();

    const vista = await ver('/estaciones?lang=es').expect(
      HttpStatus.SERVICE_UNAVAILABLE,
    );
    const accion = await inscripcion('post', MAYOR.id).expect(
      HttpStatus.SERVICE_UNAVAILABLE,
    );

    const aviso =
      'No hemos podido conectar. Espera un momento y vuelve a intentarlo.';
    expect(
      new JSDOM(vista.text).window.document.querySelector('[role="alert"]'),
    ).toHaveTextContent(aviso);
    expect(accion.body).toHaveProperty('message', aviso);
  });

  it('un fallo inesperado da 500 y no se disfraza de 503', async () => {
    catalogo.fallo = new Error('inesperado');

    await ver('/estaciones').expect(HttpStatus.INTERNAL_SERVER_ERROR);
  });

  it('sale en inglés', async () => {
    const { text } = await ver('/estaciones?lang=en').expect(HttpStatus.OK);

    expect(text).toContain('My stations');
    expect(text).not.toContain('Mis estaciones');
  });
});
