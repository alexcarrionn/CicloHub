import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { HttpStatus, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { configurarOpenApi } from '@app/contratos';
import { ClienteRedisPort } from '../src/cache/cliente-redis.port';
import { GatewayModule } from '../src/gateway.module';
import { configurarSeguridadHttp } from '../src/seguridad/seguridad-http';
import { ClienteRedisDePrueba } from './cliente-redis-de-prueba';

const FRONT = 'https://front.ciclohub.test';
const OTRA_WEB = 'https://atacante.test';

describe('Pasarela: cabeceras de seguridad y CORS (pruebas backend)', () => {
  let app: INestApplication<App>;
  let servicio: Server;
  let peticionesAlServicio: number;

  /** Arranca la pasarela como en main.ts, con los orígenes indicados. */
  async function arrancar(origenes: string[]): Promise<void> {
    const modulo = await Test.createTestingModule({
      imports: [GatewayModule],
    })
      .overrideProvider(ClienteRedisPort)
      .useValue(new ClienteRedisDePrueba())
      .compile();
    app = modulo.createNestApplication({ bodyParser: false });
    configurarSeguridadHttp(app, origenes);
    configurarOpenApi(app, 'gateway');
    await app.init();
  }

  beforeEach(async () => {
    process.env.JWT_SECRET = 'secreto-solo-para-las-pruebas-de-la-pasarela';
    peticionesAlServicio = 0;
    // Hace de usuarios: responde como Express, con su X-Powered-By.
    servicio = createServer((_req, res) => {
      peticionesAlServicio += 1;
      res.writeHead(HttpStatus.UNAUTHORIZED, {
        'Content-Type': 'application/json',
        'X-Powered-By': 'Express',
      });
      res.end('{"codigo":"CREDENCIALES_NO_VALIDAS"}');
    });
    await new Promise<void>((resolve) => {
      servicio.listen(0, resolve);
    });
    const { port } = servicio.address() as AddressInfo;
    process.env.USUARIOS_URL = `http://localhost:${port}`;
  });

  afterEach(async () => {
    delete process.env.USUARIOS_URL;
    delete process.env.JWT_SECRET;
    await app.close();
    await new Promise((resolve) => {
      servicio.close(resolve);
    });
  });

  describe('cabeceras de seguridad', () => {
    beforeEach(() => arrancar([FRONT]));

    it('las respuestas de la pasarela llevan las cabeceras de helmet y no dicen que es Express', async () => {
      const respuesta = await request(app.getHttpServer())
        .get('/salud')
        .expect(200);

      expect(respuesta.headers['x-content-type-options']).toBe('nosniff');
      expect(respuesta.headers['x-frame-options']).toBe('SAMEORIGIN');
      expect(respuesta.headers['strict-transport-security']).toContain(
        'max-age=',
      );
      expect(respuesta.headers['content-security-policy']).toContain(
        "default-src 'self'",
      );
      expect(respuesta.headers['x-powered-by']).toBeUndefined();
    });

    it('no obliga a pedir por HTTPS, porque el despliegue va por HTTP', async () => {
      const respuesta = await request(app.getHttpServer())
        .get('/salud')
        .expect(200);

      expect(respuesta.headers['content-security-policy']).not.toContain(
        'upgrade-insecure-requests',
      );
    });

    it('las respuestas que vienen de un microservicio también las llevan, sin su X-Powered-By', async () => {
      const respuesta = await request(app.getHttpServer())
        .post('/api/v1/sesiones')
        .send({ email: 'ana@ejemplo.es', contrasena: 'de-prueba' })
        .expect(401);

      expect(peticionesAlServicio).toBe(1);
      expect(respuesta.headers['x-content-type-options']).toBe('nosniff');
      expect(respuesta.headers['x-powered-by']).toBeUndefined();
    });

    it('la documentación de la API se sigue sirviendo', async () => {
      const respuesta = await request(app.getHttpServer())
        .get('/api')
        .expect(200);

      expect(respuesta.headers['content-security-policy']).toBeDefined();
    });
  });

  describe('CORS con un origen permitido', () => {
    beforeEach(() => arrancar([FRONT]));

    it('deja leer la respuesta al front permitido', async () => {
      const respuesta = await request(app.getHttpServer())
        .get('/salud')
        .set('Origin', FRONT)
        .expect(200);

      expect(respuesta.headers['access-control-allow-origin']).toBe(FRONT);
      expect(respuesta.headers['access-control-expose-headers']).toBe(
        'Location,X-Cache',
      );
    });

    it('no deja leerla a otra web', async () => {
      const respuesta = await request(app.getHttpServer())
        .get('/salud')
        .set('Origin', OTRA_WEB)
        .expect(200);

      expect(respuesta.headers['access-control-allow-origin']).toBeUndefined();
    });

    it('responde la consulta previa sin pedir token ni llegar al microservicio', async () => {
      const respuesta = await request(app.getHttpServer())
        .options('/api/v1/sesiones')
        .set('Origin', FRONT)
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'Authorization, Content-Type')
        .expect(204);

      expect(peticionesAlServicio).toBe(0);
      expect(respuesta.headers['access-control-allow-origin']).toBe(FRONT);
      expect(respuesta.headers['access-control-allow-methods']).toBe(
        'GET,POST,PATCH,DELETE',
      );
      expect(respuesta.headers['access-control-allow-headers']).toBe(
        'Authorization,Content-Type',
      );
      expect(respuesta.headers['access-control-max-age']).toBe('600');
    });

    it('a la consulta previa de otra web no le da permiso', async () => {
      const respuesta = await request(app.getHttpServer())
        .options('/api/v1/sesiones')
        .set('Origin', OTRA_WEB)
        .set('Access-Control-Request-Method', 'POST')
        .expect(204);

      expect(peticionesAlServicio).toBe(0);
      expect(respuesta.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  describe('CORS sin orígenes configurados', () => {
    beforeEach(() => arrancar([]));

    it('ninguna web puede leer la respuesta', async () => {
      const respuesta = await request(app.getHttpServer())
        .get('/salud')
        .set('Origin', FRONT)
        .expect(200);

      expect(respuesta.headers['access-control-allow-origin']).toBeUndefined();
    });
  });
});
