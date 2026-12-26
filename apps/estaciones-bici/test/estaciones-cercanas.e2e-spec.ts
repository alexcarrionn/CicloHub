import { HttpStatus, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import {
  ALGORITMO_TOKEN,
  AUDIENCIA_TOKEN,
  ContenidoToken,
  EMISOR_TOKEN,
} from '@app/contratos';
import { DataSource } from 'typeorm';
import { EventBusPort } from '@app/shared';
import request from 'supertest';
import { App } from 'supertest/types';
import { Capacidad } from '../src/estaciones/dominio/capacidad';
import { Estacion } from '../src/estaciones/dominio/estacion';
import { Ubicacion } from '../src/estaciones/dominio/ubicacion';
import { EstadoBici } from '../src/bicicletas/dominio/estado-bici';
import { AnclajeEntity } from '../src/estaciones/infraestructura/anclaje.entity';
import { BicicletaEntity } from '../src/bicicletas/infraestructura/bicicleta.entity';
import { ClienteRedisPort } from '../src/estaciones/infraestructura/cliente-redis.port';
import { RepositorioEstaciones } from '../src/estaciones/dominio/repositorio-estaciones';
import { ConsultaEstacionesCercanas } from '../src/estaciones/aplicacion/consulta-estaciones-cercanas';
import { configurarApp } from '../src/configurar-app';
import { EstacionesBiciModule } from '../src/estaciones-bici.module';
import { BusEventosEnMemoria } from './bus-eventos-en-memoria';

const SECRETO = 'secreto-solo-para-las-pruebas-de-api';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const TABLAS_ESTACIONES = [
  'eventos_procesados',
  'anclajes',
  'bicicletas',
  'estaciones',
];
const cacheRedis = new Map<string, string>();
let redisNoDisponible = false;

const clienteRedisPruebas = {
  get: (clave: string) =>
    redisNoDisponible
      ? Promise.reject(new Error('Redis no disponible'))
      : Promise.resolve(cacheRedis.get(clave) ?? null),
  set: (clave: string, valor: string) => {
    if (redisNoDisponible) {
      return Promise.reject(new Error('Redis no disponible'));
    }
    cacheRedis.set(clave, valor);
    return Promise.resolve();
  },
  del: (clave: string) => {
    if (redisNoDisponible) {
      return Promise.reject(new Error('Redis no disponible'));
    }
    cacheRedis.delete(clave);
    return Promise.resolve();
  },
};

describe('GET /estaciones/cercanas (pruebas backend)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let secuenciaBici = 0;

  async function token(rol: ContenidoToken['rol'], gestorId = GESTOR_ID) {
    return app.get(JwtService).signAsync(
      { sub: `${rol.toLowerCase()}-prueba`, rol, gestorId },
      {
        secret: SECRETO,
        algorithm: ALGORITMO_TOKEN,
        issuer: EMISOR_TOKEN,
        audience: AUDIENCIA_TOKEN,
        expiresIn: 60,
      },
    );
  }

  async function crearEstacion(
    nombre: string,
    latitud: number,
    gestorId = GESTOR_ID,
    capacidad = 2,
  ): Promise<{ id: string; anclajeIds: string[] }> {
    const ubicacion = Ubicacion.create({
      nombre,
      codigoPostal: '30001',
      latitud,
      longitud: 0,
    }).value as Ubicacion;
    const capacidadValidada = Capacidad.create(capacidad).value as Capacidad;
    const resultado = Estacion.darDeAlta(
      { gestorId, ubicacion, capacidad: capacidadValidada },
      [],
    );
    const estacion = resultado.value as Estacion;
    await app.get(RepositorioEstaciones).save(estacion);

    return {
      id: estacion.id.value,
      anclajeIds: estacion.anclajes.map((anclaje) => anclaje.id.value),
    };
  }

  async function anclarBici(
    anclajeId: string,
    gestorId: string,
    estado: EstadoBici,
  ): Promise<string> {
    secuenciaBici += 1;
    const bicicleta = new BicicletaEntity();
    bicicleta.id = `00000000-0000-4000-8000-${secuenciaBici.toString().padStart(12, '0')}`;
    bicicleta.gestorId = gestorId;
    bicicleta.codigoBicicleta = `E2E-BICI-${secuenciaBici}`;
    bicicleta.fechaBaja = null;
    bicicleta.modelo = 'Bicicleta de prueba';
    bicicleta.estado = estado;
    bicicleta.fechaAlta = new Date('2026-12-19T12:00:00.000Z');
    bicicleta.motivoBaja = null;
    await dataSource.getRepository(BicicletaEntity).save(bicicleta);
    await dataSource
      .getRepository(AnclajeEntity)
      .update({ id: anclajeId }, { bicicletaId: bicicleta.id });
    return bicicleta.id;
  }

  beforeAll(async () => {
    process.env.JWT_SECRET = SECRETO;
    process.env.DATABASE_URL = urlBaseDePruebas('DATABASE_URL_ESTACIONES_BICI');
    const modulo = await Test.createTestingModule({
      imports: [EstacionesBiciModule],
    })
      .overrideProvider(ClienteRedisPort)
      .useValue(clienteRedisPruebas)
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
    secuenciaBici = 0;
    redisNoDisponible = false;
    cacheRedis.clear();
    await vaciarTablas(dataSource, TABLAS_ESTACIONES);
  });

  afterAll(async () => {
    if (app !== undefined) {
      await app.close();
    }
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
  });

  it('devuelve estaciones del gestor dentro de 1 km, ordenadas y con bicis disponibles', async () => {
    const cercana = await crearEstacion('Cercana', 0.002);
    const media = await crearEstacion('Media', 0.005);
    await crearEstacion('Fuera del radio', 0.01);
    const ajena = await crearEstacion('De otro gestor', 0.001, OTRO_GESTOR_ID);
    await anclarBici(cercana.anclajeIds[0], GESTOR_ID, EstadoBici.DISPONIBLE);
    await anclarBici(cercana.anclajeIds[1], GESTOR_ID, EstadoBici.ALQUILADA);
    await anclarBici(
      ajena.anclajeIds[0],
      OTRO_GESTOR_ID,
      EstadoBici.DISPONIBLE,
    );

    const respuesta = await request(app.getHttpServer())
      .get('/estaciones/cercanas')
      .query({ latitud: 0, longitud: 0 })
      .set('Authorization', `Bearer ${await token('USUARIO')}`)
      .expect(HttpStatus.OK)
      .expect('Content-Type', /json/);

    const estaciones = respuesta.body as {
      id: string;
      distanciaMetros: number;
      bicicletasDisponibles: number;
    }[];
    expect(estaciones).toMatchObject([
      { id: cercana.id, bicicletasDisponibles: 1 },
      { id: media.id, bicicletasDisponibles: 0 },
    ]);
    expect(estaciones[0].distanciaMetros).toBeLessThan(
      estaciones[1].distanciaMetros,
    );
    expect(estaciones.map((estacion) => estacion.id)).not.toContain(ajena.id);
  });

  it('aplica el radio personalizado de 3 km', async () => {
    const incluida = await crearEstacion('Incluida', 0.02);
    await crearEstacion('Excluida', 0.04);

    const respuesta = await request(app.getHttpServer())
      .get('/estaciones/cercanas')
      .query({ latitud: 0, longitud: 0, radioKm: 3 })
      .set('Authorization', `Bearer ${await token('USUARIO')}`)
      .expect(HttpStatus.OK);

    expect(respuesta.body).toMatchObject([{ id: incluida.id }]);
  });

  it('invalida el catálogo tras un alta que cambia los anclajes en una transacción', async () => {
    const estacion = await crearEstacion('Cercana', 0.002);
    const claveCatalogo = `estaciones-bici:gestor:${GESTOR_ID}:estaciones`;
    await request(app.getHttpServer())
      .get('/estaciones/cercanas')
      .query({ latitud: 0, longitud: 0 })
      .set('Authorization', `Bearer ${await token('USUARIO')}`)
      .expect(HttpStatus.OK);
    expect(cacheRedis.has(claveCatalogo)).toBe(true);

    await request(app.getHttpServer())
      .post('/bicicletas')
      .set('Authorization', `Bearer ${await token('GESTOR')}`)
      .send({ estacionId: estacion.id, modelo: 'Bici de prueba' })
      .expect(HttpStatus.CREATED);

    expect(cacheRedis.has(claveCatalogo)).toBe(false);
  });

  it('devuelve un mapa vacío si no hay estaciones para contar', async () => {
    await expect(
      app
        .get(ConsultaEstacionesCercanas)
        .contarBicicletasDisponibles(GESTOR_ID, []),
    ).resolves.toEqual(new Map());
  });

  it('invalida el catálogo al borrar una estación', async () => {
    const estacion = await crearEstacion('Cercana', 0.002);
    const claveCatalogo = `estaciones-bici:gestor:${GESTOR_ID}:estaciones`;
    await request(app.getHttpServer())
      .get('/estaciones/cercanas')
      .query({ latitud: 0, longitud: 0 })
      .set('Authorization', `Bearer ${await token('USUARIO')}`)
      .expect(HttpStatus.OK);
    expect(cacheRedis.has(claveCatalogo)).toBe(true);

    await expect(
      app.get(RepositorioEstaciones).remove(estacion.id),
    ).resolves.toBe(true);

    expect(cacheRedis.has(claveCatalogo)).toBe(false);
  });

  it('responde una lista vacía si no hay estaciones dentro del radio', async () => {
    await crearEstacion('Lejana', 0.02);

    const respuesta = await request(app.getHttpServer())
      .get('/estaciones/cercanas')
      .query({ latitud: 0, longitud: 0 })
      .set('Authorization', `Bearer ${await token('USUARIO')}`)
      .expect(HttpStatus.OK);

    expect(respuesta.body).toEqual([]);
  });

  it('responde 200 consultando PostgreSQL si Redis no está disponible', async () => {
    const estacion = await crearEstacion('Cercana', 0.002);
    redisNoDisponible = true;

    const respuesta = await request(app.getHttpServer())
      .get('/estaciones/cercanas')
      .query({ latitud: 0, longitud: 0 })
      .set('Authorization', `Bearer ${await token('USUARIO')}`)
      .expect(HttpStatus.OK);

    expect(respuesta.body).toMatchObject([{ id: estacion.id }]);
  });

  it('recalcula el recuento desde PostgreSQL y no cachea bicis disponibles', async () => {
    const estacion = await crearEstacion('Cercana', 0.002);
    const bicicletaId = await anclarBici(
      estacion.anclajeIds[0],
      GESTOR_ID,
      EstadoBici.DISPONIBLE,
    );
    const autorizacion = `Bearer ${await token('USUARIO')}`;

    const inicial = await request(app.getHttpServer())
      .get('/estaciones/cercanas')
      .query({ latitud: 0, longitud: 0 })
      .set('Authorization', autorizacion)
      .expect(HttpStatus.OK);
    await dataSource
      .getRepository(BicicletaEntity)
      .update({ id: bicicletaId }, { estado: EstadoBici.ALQUILADA });
    const posterior = await request(app.getHttpServer())
      .get('/estaciones/cercanas')
      .query({ latitud: 0, longitud: 0 })
      .set('Authorization', autorizacion)
      .expect(HttpStatus.OK);

    const estacionesIniciales = inicial.body as {
      bicicletasDisponibles: number;
    }[];
    const estacionesPosteriores = posterior.body as {
      bicicletasDisponibles: number;
    }[];
    expect(estacionesIniciales[0].bicicletasDisponibles).toBe(1);
    expect(estacionesPosteriores[0].bicicletasDisponibles).toBe(0);
  });

  it('devuelve 400 con el código y mensaje de coordenadas inválidas', async () => {
    const respuesta = await request(app.getHttpServer())
      .get('/estaciones/cercanas')
      .query({ latitud: 90.1, longitud: 0 })
      .set('Authorization', `Bearer ${await token('USUARIO')}`)
      .expect(HttpStatus.BAD_REQUEST);

    expect(respuesta.body).toMatchObject({
      codigo: 'COORDENADAS_NO_VALIDAS',
      mensaje: 'Coordenadas no válidas',
    });
  });

  it('valida parámetros sintácticos de la consulta', async () => {
    const autorizacion = `Bearer ${await token('USUARIO')}`;
    const sinLatitud = await request(app.getHttpServer())
      .get('/estaciones/cercanas')
      .query({ longitud: 0 })
      .set('Authorization', autorizacion);
    const radioCero = await request(app.getHttpServer())
      .get('/estaciones/cercanas')
      .query({ latitud: 0, longitud: 0, radioKm: 0 })
      .set('Authorization', autorizacion);

    expect(sinLatitud.status).toBe(HttpStatus.BAD_REQUEST);
    expect(radioCero.status).toBe(HttpStatus.BAD_REQUEST);
  });

  it('responde 401 sin token y 403 con rol GESTOR', async () => {
    const sinToken = await request(app.getHttpServer()).get(
      '/estaciones/cercanas?latitud=0&longitud=0',
    );
    const gestor = await request(app.getHttpServer())
      .get('/estaciones/cercanas?latitud=0&longitud=0')
      .set('Authorization', `Bearer ${await token('GESTOR')}`);

    expect(sinToken.status).toBe(HttpStatus.UNAUTHORIZED);
    expect(gestor.status).toBe(HttpStatus.FORBIDDEN);
  });
});
