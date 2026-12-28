import { HttpStatus, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import {
  ALGORITMO_TOKEN,
  AUDIENCIA_TOKEN,
  ContenidoToken,
  EMISOR_TOKEN,
  RolToken,
} from '@app/contratos';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import { DataSource } from 'typeorm';
import { EventBusPort } from '@app/shared';
import { configurarApp } from '../src/configurar-app';
import { EstacionesBiciModule } from '../src/estaciones-bici.module';
import { EstacionResponseDto } from '../src/estaciones/api/dto/estacion-response.dto';
import { ClienteRedisPort } from '../src/estaciones/infraestructura/cliente-redis.port';
import { BusEventosEnMemoria } from './bus-eventos-en-memoria';

const SECRETO = 'secreto-solo-para-las-pruebas-de-api';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const TABLAS = [
  'outbox',
  'eventos_procesados',
  'historial_bicicletas',
  'anclajes',
  'bicicletas',
  'estaciones',
];

/** El listado no usa la caché: basta con un Redis siempre vacío. */
const redisVacio: ClienteRedisPort = {
  get: () => Promise.resolve(null),
  set: () => Promise.resolve(),
  del: () => Promise.resolve(),
};

describe('Listar estaciones (E3-89, pruebas backend)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  function firmar(rol: RolToken, gestorId: string): Promise<string> {
    const contenido: ContenidoToken = { sub: `${rol}-1`, rol, gestorId };
    return app.get(JwtService).signAsync(contenido, {
      secret: SECRETO,
      algorithm: ALGORITMO_TOKEN,
      issuer: EMISOR_TOKEN,
      audience: AUDIENCIA_TOKEN,
      expiresIn: 600,
    });
  }

  async function darDeAlta(
    nombre: string,
    latitud: number,
    gestorId = GESTOR_ID,
  ): Promise<string> {
    const respuesta = await request(app.getHttpServer())
      .post('/estaciones')
      .set('Authorization', `Bearer ${await firmar('GESTOR', gestorId)}`)
      .send({
        nombre,
        codigoPostal: '30001',
        latitud,
        longitud: -1.13,
        capacidad: 2,
      })
      .expect(HttpStatus.CREATED);
    return (respuesta.body as EstacionResponseDto).id;
  }

  const listar = async (rol: RolToken, gestorId = GESTOR_ID) =>
    request(app.getHttpServer())
      .get('/estaciones')
      .set('Authorization', `Bearer ${await firmar(rol, gestorId)}`);

  beforeAll(async () => {
    process.env.JWT_SECRET = SECRETO;
    process.env.DATABASE_URL = urlBaseDePruebas('DATABASE_URL_ESTACIONES_BICI');
    const modulo = await Test.createTestingModule({
      imports: [EstacionesBiciModule],
    })
      .overrideProvider(ClienteRedisPort)
      .useValue(redisVacio)
      .overrideProvider(EventBusPort)
      .useValue(new BusEventosEnMemoria())
      .compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
    dataSource = app.get(DataSource);
    await comprobarBaseDePruebas(dataSource);
  });

  beforeEach(async () => {
    await vaciarTablas(dataSource, TABLAS);
  });

  afterAll(async () => {
    await app.close();
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
  });

  it.each<RolToken>(['TRANSPORTISTA', 'GESTOR'])(
    'un %s ve las estaciones activas de su gestor, por nombre',
    async (rol) => {
      await darDeAlta('Plaza Nueva', 37.98);
      const calleMayor = await darDeAlta('Calle Mayor, 1', 38);
      const cerrada = await darDeAlta('Calle Cerrada, 3', 38.1);
      await darDeAlta('De otro gestor', 37.98, OTRO_GESTOR_ID);
      await request(app.getHttpServer())
        .delete(`/estaciones/${cerrada}`)
        .set('Authorization', `Bearer ${await firmar('GESTOR', GESTOR_ID)}`)
        .expect(HttpStatus.OK);

      const respuesta = await listar(rol);

      expect(respuesta.status).toBe(HttpStatus.OK);
      const estaciones = respuesta.body as EstacionResponseDto[];
      expect(estaciones.map((e) => e.nombre)).toEqual([
        'Calle Mayor, 1',
        'Plaza Nueva',
      ]);
      expect(estaciones[0]).toEqual({
        id: calleMayor,
        nombre: 'Calle Mayor, 1',
        codigoPostal: '30001',
        latitud: 38,
        longitud: -1.13,
        capacidad: 2,
        estado: 'ACTIVA',
      });
    },
  );

  it('sin estaciones devuelve una lista vacía', async () => {
    const respuesta = await listar('TRANSPORTISTA');

    expect(respuesta.status).toBe(HttpStatus.OK);
    expect(respuesta.body).toEqual([]);
  });

  it('un USUARIO recibe 403', async () => {
    const respuesta = await listar('USUARIO');

    expect(respuesta.status).toBe(HttpStatus.FORBIDDEN);
    expect(respuesta.body).toMatchObject({ codigo: 'ROL_NO_PERMITIDO' });
  });

  it('sin token responde 401', async () => {
    const respuesta = await request(app.getHttpServer()).get('/estaciones');

    expect(respuesta.status).toBe(HttpStatus.UNAUTHORIZED);
  });

  // Dar de alta sigue siendo solo del gestor.
  it('un TRANSPORTISTA no puede dar de alta estaciones', async () => {
    await request(app.getHttpServer())
      .post('/estaciones')
      .set(
        'Authorization',
        `Bearer ${await firmar('TRANSPORTISTA', GESTOR_ID)}`,
      )
      .send({})
      .expect(HttpStatus.FORBIDDEN);
  });
});
