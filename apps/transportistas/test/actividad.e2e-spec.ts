import { HttpService } from '@nestjs/axios';
import { HttpStatus, ServiceUnavailableException } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { ServicioActividadTransportista } from '../src/actividad/aplicacion/servicio-actividad-transportista';
import { ActividadNoDisponibleError } from '../src/actividad/dominio/actividad-no-disponible.error';
import { AppModule } from '../src/app.module';
import { COOKIE_SESION } from '../src/autenticacion/api/sesion';
import { configurarAplicacion } from '../src/configurar-aplicacion';
import { CatalogoEstaciones } from '../src/estaciones/dominio/catalogo-estaciones';
import { ACTIVIDAD_CON_DATOS, traslado } from './datos/actividad';
import { crearJsonServerSimulado } from './json-server-simulado';

describe('Consultas de actividad del transportista (E3-90)', () => {
  let aplicacion: NestExpressApplication;
  let cookie: string;
  let transportistaId: string;
  const consultar = jest.fn();
  const listarEstaciones = jest.fn();
  const jsonServer = crearJsonServerSimulado();

  const servidor = (): App => aplicacion.getHttpServer();

  beforeAll(async () => {
    consultar.mockResolvedValue(ACTIVIDAD_CON_DATOS);
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(HttpService)
      .useValue(jsonServer)
      .overrideProvider(ServicioActividadTransportista)
      .useValue({ consultar })
      .overrideProvider(CatalogoEstaciones)
      .useValue({ listar: listarEstaciones, consultarAnclajes: jest.fn() })
      .compile();
    aplicacion = modulo.createNestApplication<NestExpressApplication>();
    configurarAplicacion(aplicacion);
    await aplicacion.init();

    const cuenta = {
      nombreCompleto: 'Lucía Pruebas',
      email: 'lucia-actividad@ejemplo.es',
      contrasena: 'contrasena-de-ejemplo',
    };
    await request(servidor())
      .post('/registro?lang=es')
      .send(cuenta)
      .expect(HttpStatus.CREATED);
    const login = await request(servidor())
      .post('/login?lang=es')
      .send({ email: cuenta.email, contrasena: cuenta.contrasena })
      .expect(HttpStatus.OK);
    const cookieLogin = login
      .get('Set-Cookie')
      ?.find((valor) => valor.startsWith(`${COOKIE_SESION}=`));
    if (cookieLogin === undefined) {
      throw new Error('El login no ha devuelto la cookie');
    }
    cookie = cookieLogin;
    transportistaId = jsonServer.transportistas[0].id;
  });

  afterAll(async () => {
    await aplicacion.close();
  });

  beforeEach(() => {
    consultar.mockReset().mockResolvedValue(ACTIVIDAD_CON_DATOS);
    listarEstaciones.mockReset().mockResolvedValue([
      { id: 'estacion-origen', nombre: 'Estación Norte' },
      { id: 'estacion-destino', nombre: 'Estación Sur' },
    ]);
  });

  it('muestra solo las bicis en tránsito de la sesión', async () => {
    const respuesta = await request(servidor())
      .get('/bicis-en-transito?lang=es')
      .set('Cookie', cookie)
      .expect(HttpStatus.OK);

    expect(respuesta.text).toContain('bici-9');
    expect(respuesta.text).not.toContain('bici-1');
    expect(consultar).toHaveBeenCalledWith(transportistaId);
    expect(respuesta.headers['cache-control']).toContain('no-store');
  });

  it('muestra todos los traslados del transportista desde su registro', async () => {
    const respuesta = await request(servidor())
      .get('/traslados?lang=es')
      .set('Cookie', cookie)
      .expect(HttpStatus.OK);

    ACTIVIDAD_CON_DATOS.traslados.forEach((registro) => {
      expect(respuesta.text).toContain(registro.bicicletaId);
    });
    expect(respuesta.text).toContain('Estación Norte');
    expect(respuesta.text).toContain('Estación Sur');
    expect(respuesta.text).not.toContain('estacion-origen');
    expect(consultar).toHaveBeenCalledWith(transportistaId);
  });

  it('muestra un fallback traducido si la estación ya no está en el catálogo', async () => {
    listarEstaciones.mockResolvedValue([
      { id: 'estacion-destino', nombre: 'Estación Sur' },
    ]);

    const respuesta = await request(servidor())
      .get('/traslados?lang=en')
      .set('Cookie', cookie)
      .expect(HttpStatus.OK);

    expect(respuesta.text).toContain('Station unavailable');
    expect(respuesta.text).toContain('Estación Sur');
    expect(respuesta.text).not.toContain('estacion-origen');
  });

  it('muestra el fallback traducido si falta la estación de destino', async () => {
    listarEstaciones.mockResolvedValue([
      { id: 'estacion-origen', nombre: 'Estación Norte' },
    ]);

    const respuesta = await request(servidor())
      .get('/traslados?lang=en')
      .set('Cookie', cookie)
      .expect(HttpStatus.OK);

    expect(respuesta.text).toContain('Estación Norte');
    expect(respuesta.text).toContain('Station unavailable');
    expect(respuesta.text).not.toContain('estacion-destino');
  });

  it('muestra los traslados sin nombres si CicloHub no está disponible', async () => {
    listarEstaciones.mockRejectedValue(new ServiceUnavailableException());

    const respuesta = await request(servidor())
      .get('/traslados?lang=es')
      .set('Cookie', cookie)
      .expect(HttpStatus.OK);

    expect(respuesta.text).toContain('bici-1');
    expect(respuesta.text).toContain('Estación no disponible');
    expect(respuesta.text).not.toContain('estacion-origen');
    expect(respuesta.text).not.toContain('estacion-destino');
    expect(consultar).toHaveBeenCalledWith(transportistaId);
  });

  it('traduce la página del historial y formatea la fecha al idioma elegido', async () => {
    const respuesta = await request(servidor())
      .get('/traslados?lang=en')
      .set('Cookie', cookie)
      .expect(HttpStatus.OK);

    expect(respuesta.text).toContain('My transfers');
    expect(respuesta.text).toContain('Origin station');
    expect(respuesta.text).toContain('1 Dec 2026');
  });

  it('formatea la fecha en hora de Madrid y conserva el instante ISO', async () => {
    const trasladoEnBorde = traslado('2026-11-30T23:30:00Z');
    consultar.mockResolvedValue({
      ...ACTIVIDAD_CON_DATOS,
      traslados: [trasladoEnBorde],
    });

    const respuesta = await request(servidor())
      .get('/traslados?lang=en')
      .set('Cookie', cookie)
      .expect(HttpStatus.OK);

    expect(respuesta.text).toContain('1 Dec 2026');
    expect(respuesta.text).toContain('datetime="2026-11-30T23:30:00.000Z"');
  });

  it('si json-server no responde, no presenta el error como actividad vacía', async () => {
    consultar.mockRejectedValue(new ActividadNoDisponibleError());

    const respuesta = await request(servidor())
      .get('/bicis-en-transito?lang=es')
      .set('Cookie', cookie)
      .expect(HttpStatus.SERVICE_UNAVAILABLE);

    expect(respuesta.text).toContain('No hemos podido conectar');
    expect(respuesta.text).not.toContain('No tienes bicis en tránsito.');
  });

  it('si un proveedor de actividad no está disponible, responde 503', async () => {
    consultar.mockRejectedValue(new ServiceUnavailableException());

    await request(servidor())
      .get('/traslados?lang=es')
      .set('Cookie', cookie)
      .expect(HttpStatus.SERVICE_UNAVAILABLE);
  });

  it('no expone errores internos del proveedor de actividad', async () => {
    consultar.mockRejectedValue(new Error('secreto interno'));

    const respuesta = await request(servidor())
      .get('/traslados?lang=es')
      .set('Cookie', cookie)
      .expect(HttpStatus.INTERNAL_SERVER_ERROR);

    expect(respuesta.text).not.toContain('secreto interno');
  });

  it('sin sesión redirige al inicio de sesión', async () => {
    await request(servidor())
      .get('/traslados?lang=es')
      .expect(HttpStatus.SEE_OTHER)
      .expect('Location', '/login');
  });
});
