import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { configurarOpenApi, ESQUEMA_JWT } from '@app/contratos';
import { ClienteRedisPort } from '../src/cache/cliente-redis.port';
import { GatewayModule } from '../src/gateway.module';
import { ClienteRedisDePrueba } from './cliente-redis-de-prueba';

interface Operacion {
  responses: Record<string, unknown>;
  tags: string[];
}

interface EspecificacionOpenApi {
  info: { title: string };
  paths: Record<string, { get: Operacion }>;
  components: {
    schemas: Record<string, unknown>;
    securitySchemes: Record<string, { type: string; scheme: string }>;
  };
}

describe('Pasarela: documentación OpenAPI (pruebas backend)', () => {
  let app: INestApplication<App>;
  let especificacion: EspecificacionOpenApi;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'secreto-solo-para-las-pruebas-de-la-pasarela';
    const modulo = await Test.createTestingModule({
      imports: [GatewayModule],
    })
      .overrideProvider(ClienteRedisPort)
      .useValue(new ClienteRedisDePrueba())
      .compile();
    app = modulo.createNestApplication();
    // Igual que en main.ts: la documentación se publica antes de arrancar.
    configurarOpenApi(app, 'gateway');
    await app.init();

    const respuesta = await request(app.getHttpServer())
      .get('/api-json')
      .expect(200)
      .expect('Content-Type', /json/);
    especificacion = respuesta.body as EspecificacionOpenApi;
  });

  afterAll(async () => {
    delete process.env.JWT_SECRET;
    await app.close();
  });

  it('GET /api sirve Swagger UI', () =>
    request(app.getHttpServer())
      .get('/api')
      .expect(200)
      .expect('Content-Type', /html/));

  it('la especificación lleva el título de la pasarela', () => {
    expect(especificacion.info.title).toBe('CicloHub: Pasarela');
  });

  it('documenta GET /salud con su DTO de respuesta', () => {
    const operacion = especificacion.paths['/salud'].get;
    expect(operacion.tags).toEqual(['salud']);
    expect(operacion.responses).toHaveProperty('200');
    expect(especificacion.components.schemas).toHaveProperty(
      'SaludResponseDto',
    );
  });

  it('documenta GET /salud/servicios con sus respuestas 200 y 503', () => {
    const operacion = especificacion.paths['/salud/servicios'].get;
    expect(Object.keys(operacion.responses)).toEqual(
      expect.arrayContaining(['200', '503']),
    );
    expect(especificacion.components.schemas).toHaveProperty(
      'EstadoServicioResponseDto',
    );
  });

  it('declara el JWT como esquema de seguridad Bearer', () => {
    expect(especificacion.components.securitySchemes[ESQUEMA_JWT]).toEqual(
      expect.objectContaining({ type: 'http', scheme: 'bearer' }),
    );
  });
});
