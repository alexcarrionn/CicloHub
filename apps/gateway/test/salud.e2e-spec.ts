import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { SERVICIOS } from '@app/contratos';
import { ClienteRedisPort } from '../src/cache/cliente-redis.port';
import { GatewayModule } from '../src/gateway.module';
import { ClienteRedisDePrueba } from './cliente-redis-de-prueba';

describe('Pasarela: salud (pruebas backend)', () => {
  let app: INestApplication<App>;
  let fetchSimulado: jest.SpiedFunction<typeof fetch>;

  beforeEach(async () => {
    process.env.JWT_SECRET = 'secreto-solo-para-las-pruebas-de-la-pasarela';
    // Los microservicios se sustituyen por un doble de fetch: estas pruebas
    // solo arrancan la pasarela. Supertest no usa fetch, así que no le afecta.
    fetchSimulado = jest
      .spyOn(global, 'fetch')
      .mockImplementation(() =>
        Promise.resolve(new Response('{}', { status: 200 })),
      );
    const modulo = await Test.createTestingModule({
      imports: [GatewayModule],
    })
      .overrideProvider(ClienteRedisPort)
      .useValue(new ClienteRedisDePrueba())
      .compile();

    app = modulo.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    delete process.env.JWT_SECRET;
    fetchSimulado.mockRestore();
    await app.close();
  });

  it('GET /salud responde 200', () =>
    request(app.getHttpServer())
      .get('/salud')
      .expect(200)
      .expect({ servicio: 'gateway', estado: 'ok' }));

  it('GET /salud/servicios responde 200 cuando todos los servicios contestan', () =>
    request(app.getHttpServer())
      .get('/salud/servicios')
      .expect(200)
      .expect(({ body }: { body: { estado: string }[] }) => {
        expect(body).toHaveLength(Object.values(SERVICIOS).length);
        expect(body.every(({ estado }) => estado === 'ok')).toBe(true);
      }));

  it('GET /salud/servicios responde 503 si un servicio no contesta', async () => {
    fetchSimulado.mockImplementation(() =>
      Promise.reject(new Error('connect ECONNREFUSED')),
    );
    await request(app.getHttpServer()).get('/salud/servicios').expect(503);
  });

  it('una ruta desconocida devuelve 404', () =>
    request(app.getHttpServer()).get('/no-existe').expect(404));
});
