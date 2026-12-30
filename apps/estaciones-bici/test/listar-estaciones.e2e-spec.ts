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
import { AnclajesEstacionResponseDto } from '../src/estaciones/api/dto/anclajes-estacion-response.dto';
import { BicicletaEntity } from '../src/bicicletas/infraestructura/bicicleta.entity';
import { AnclajeEntity } from '../src/estaciones/infraestructura/anclaje.entity';
import { EstadoBici } from '../src/bicicletas/dominio/estado-bici';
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

const DISPONIBILIDAD = '/estaciones/disponibilidad';
const RUTAS = ['/estaciones', DISPONIBILIDAD];
/** Indicadores de una estación recién creada, todavía sin bicis. */
const SIN_BICIS = { tieneHuecosLibres: true, tieneBicisDisponibles: false };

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
    capacidad = 2,
  ): Promise<string> {
    const respuesta = await request(app.getHttpServer())
      .post('/estaciones')
      .set('Authorization', `Bearer ${await firmar('GESTOR', gestorId)}`)
      .send({
        nombre,
        codigoPostal: '30001',
        latitud,
        longitud: -1.13,
        capacidad,
      })
      .expect(HttpStatus.CREATED);
    return (respuesta.body as EstacionResponseDto).id;
  }

  async function darDeAltaBicicleta(
    estacionId: string,
    gestorId = GESTOR_ID,
  ): Promise<string> {
    const respuesta = await request(app.getHttpServer())
      .post('/bicicletas')
      .set('Authorization', `Bearer ${await firmar('GESTOR', gestorId)}`)
      .send({ estacionId, modelo: 'Urbana 3' })
      .expect(HttpStatus.CREATED);
    return (respuesta.body as { id: string }).id;
  }

  const listar = async (rol: RolToken, ruta = '/estaciones') =>
    request(app.getHttpServer())
      .get(ruta)
      .set('Authorization', `Bearer ${await firmar(rol, GESTOR_ID)}`);

  beforeAll(async () => {
    process.env.JWT_SECRET = SECRETO;
    process.env.DATABASE_URL = urlBaseDePruebas('DATABASE_URL_ESTACIONES_BICI');
    const modulo = await Test.createTestingModule({
      imports: [EstacionesBiciModule],
    })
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

  it.each<[RolToken, string, object]>([
    ['TRANSPORTISTA', '/estaciones', {}],
    ['GESTOR', '/estaciones', {}],
    ['TRANSPORTISTA', DISPONIBILIDAD, SIN_BICIS],
    ['GESTOR', DISPONIBILIDAD, SIN_BICIS],
  ])(
    'un %s ve en %s las estaciones activas de su gestor, por nombre',
    async (rol, ruta, indicadores) => {
      await darDeAlta('Plaza Nueva', 37.98);
      const calleMayor = await darDeAlta('Calle Mayor, 1', 38);
      const cerrada = await darDeAlta('Calle Cerrada, 3', 38.1);
      await darDeAlta('De otro gestor', 37.98, OTRO_GESTOR_ID);
      await request(app.getHttpServer())
        .delete(`/estaciones/${cerrada}`)
        .set('Authorization', `Bearer ${await firmar('GESTOR', GESTOR_ID)}`)
        .expect(HttpStatus.OK);

      const respuesta = await listar(rol, ruta);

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
        ...indicadores,
      });
    },
  );

  it('devuelve los indicadores de huecos y bicis DISPONIBLES', async () => {
    const estacionConHueco = await darDeAlta('Con hueco', 37.97);
    const estacionLlena = await darDeAlta('Llena', 38.1, GESTOR_ID, 1);
    const bicicletaId = await darDeAltaBicicleta(estacionLlena);

    const conBiciDisponible = await listar('TRANSPORTISTA', DISPONIBILIDAD);

    expect(conBiciDisponible.status).toBe(HttpStatus.OK);
    expect(conBiciDisponible.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: estacionConHueco,
          tieneHuecosLibres: true,
          tieneBicisDisponibles: false,
        }),
        expect.objectContaining({
          id: estacionLlena,
          tieneHuecosLibres: false,
          tieneBicisDisponibles: true,
        }),
      ]),
    );

    await dataSource
      .getRepository(BicicletaEntity)
      .update({ id: bicicletaId }, { estado: EstadoBici.NO_DISPONIBLE });

    const sinBiciDisponible = await listar('TRANSPORTISTA', DISPONIBILIDAD);

    expect(sinBiciDisponible.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: estacionLlena,
          tieneHuecosLibres: false,
          tieneBicisDisponibles: false,
        }),
      ]),
    );
  });

  it('un TRANSPORTISTA consulta anclajes de su gestor, pero no de otro gestor', async () => {
    const estacionId = await darDeAlta('Estación del gestor', 37.97);
    const otraEstacionId = await darDeAlta(
      'Estación de otro gestor',
      38.1,
      OTRO_GESTOR_ID,
    );

    const propia = await request(app.getHttpServer())
      .get(`/estaciones/${estacionId}/anclajes`)
      .set(
        'Authorization',
        `Bearer ${await firmar('TRANSPORTISTA', GESTOR_ID)}`,
      )
      .expect(HttpStatus.OK);
    const ajena = await request(app.getHttpServer())
      .get(`/estaciones/${otraEstacionId}/anclajes`)
      .set(
        'Authorization',
        `Bearer ${await firmar('TRANSPORTISTA', GESTOR_ID)}`,
      )
      .expect(HttpStatus.NOT_FOUND);

    const anclajesPropios = propia.body as AnclajesEstacionResponseDto;
    expect(anclajesPropios).toMatchObject({ estacionId, capacidad: 2 });
    expect(anclajesPropios.anclajes).toHaveLength(2);
    expect(anclajesPropios.anclajes[0]).toMatchObject({
      estado: 'OPERATIVO',
      bicicletaId: null,
      bicicletaEstado: null,
    });
    expect(ajena.body).toMatchObject({ codigo: 'ESTACION_NO_ENCONTRADA' });
  });

  it('devuelve el estado individual de las bicis ancladas sin filtrar estados', async () => {
    const estacionId = await darDeAlta(
      'Estación con bicicletas',
      37.97,
      GESTOR_ID,
      5,
    );
    const bicicletaIds = await Promise.all(
      Array.from({ length: 5 }, () => darDeAltaBicicleta(estacionId)),
    );
    const estados = Object.values(EstadoBici);
    const repositorioBicicletas = dataSource.getRepository(BicicletaEntity);
    await Promise.all(
      bicicletaIds.map((id, indice) =>
        repositorioBicicletas.update({ id }, { estado: estados[indice] }),
      ),
    );
    const transportista = await firmar('TRANSPORTISTA', GESTOR_ID);

    const respuesta = await request(app.getHttpServer())
      .get(`/estaciones/${estacionId}/anclajes`)
      .set('Authorization', `Bearer ${transportista}`)
      .expect(HttpStatus.OK);

    const { anclajes } = respuesta.body as AnclajesEstacionResponseDto;
    expect(
      new Map(
        anclajes.map(({ bicicletaId, bicicletaEstado }) => [
          bicicletaId,
          bicicletaEstado,
        ]),
      ),
    ).toEqual(new Map(bicicletaIds.map((id, indice) => [id, estados[indice]])));
  });

  it('no expone el estado de una bicicleta perteneciente a otro gestor', async () => {
    const estacionId = await darDeAlta('Estación', 37.97, GESTOR_ID, 1);
    const otraEstacionId = await darDeAlta(
      'Estación ajena',
      38.1,
      OTRO_GESTOR_ID,
      1,
    );
    const bicicletaAjena = await darDeAltaBicicleta(
      otraEstacionId,
      OTRO_GESTOR_ID,
    );
    const anclaje = await dataSource
      .getRepository(AnclajeEntity)
      .findOneByOrFail({ estacion: { id: estacionId }, numero: 1 });
    await dataSource
      .getRepository(AnclajeEntity)
      .update({ bicicletaId: bicicletaAjena }, { bicicletaId: null });
    await dataSource
      .getRepository(AnclajeEntity)
      .update({ id: anclaje.id }, { bicicletaId: bicicletaAjena });

    const respuesta = await request(app.getHttpServer())
      .get(`/estaciones/${estacionId}/anclajes`)
      .set(
        'Authorization',
        `Bearer ${await firmar('TRANSPORTISTA', GESTOR_ID)}`,
      )
      .expect(HttpStatus.OK);

    const cuerpo = respuesta.body as AnclajesEstacionResponseDto;
    expect(cuerpo.anclajes[0]).toMatchObject({
      bicicletaId: bicicletaAjena,
      bicicletaEstado: null,
    });
  });

  it('un TRANSPORTISTA puede leer anclajes, pero no modificarlos', async () => {
    const estacionId = await darDeAlta('Estación de prueba', 37.97);

    await request(app.getHttpServer())
      .patch(`/estaciones/${estacionId}/anclajes/1`)
      .set(
        'Authorization',
        `Bearer ${await firmar('TRANSPORTISTA', GESTOR_ID)}`,
      )
      .send({ estado: 'AVERIADO' })
      .expect(HttpStatus.FORBIDDEN);
  });

  it.each(RUTAS)('sin estaciones %s devuelve una lista vacía', async (ruta) => {
    const respuesta = await listar('TRANSPORTISTA', ruta);

    expect(respuesta.status).toBe(HttpStatus.OK);
    expect(respuesta.body).toEqual([]);
  });

  it.each(RUTAS)('un USUARIO recibe 403 en %s', async (ruta) => {
    const respuesta = await listar('USUARIO', ruta);

    expect(respuesta.status).toBe(HttpStatus.FORBIDDEN);
    expect(respuesta.body).toMatchObject({ codigo: 'ROL_NO_PERMITIDO' });
  });

  it.each(RUTAS)('sin token %s responde 401', async (ruta) => {
    const respuesta = await request(app.getHttpServer()).get(ruta);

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
