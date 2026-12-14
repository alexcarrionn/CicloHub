import { Controller, Get, INestApplication } from '@nestjs/common';
import { ApiOkResponse } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { configurarOpenApi, ESQUEMA_JWT } from './openapi';
import { SaludResponseDto } from './salud-response.dto';

@Controller('salud')
class SaludDePruebaController {
  @Get()
  @ApiOkResponse({ type: SaludResponseDto })
  comprobar(): SaludResponseDto {
    return { servicio: 'prestamos', estado: 'ok' };
  }
}

interface EspecificacionOpenApi {
  openapi: string;
  info: { title: string };
  paths: Record<string, unknown>;
  components: { securitySchemes: Record<string, { scheme: string }> };
}

describe('configurarOpenApi', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const modulo = await Test.createTestingModule({
      controllers: [SaludDePruebaController],
    }).compile();
    app = modulo.createNestApplication();
    configurarOpenApi(app, 'prestamos');
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('publica la especificación en /api-json con las rutas de la app', async () => {
    const respuesta = await request(app.getHttpServer())
      .get('/api-json')
      .expect(200);
    const especificacion = respuesta.body as EspecificacionOpenApi;

    expect(especificacion.openapi).toMatch(/^3\./);
    expect(especificacion.info.title).toBe('CicloHub: Préstamos');
    expect(especificacion.paths).toHaveProperty('/salud');
    expect(especificacion.components.securitySchemes[ESQUEMA_JWT].scheme).toBe(
      'bearer',
    );
  });

  it('sirve Swagger UI en /api', () =>
    request(app.getHttpServer())
      .get('/api')
      .expect(200)
      .expect('Content-Type', /html/));
});
