import { randomUUID } from 'node:crypto';
import { HttpStatus, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import {
  ALGORITMO_TOKEN,
  AUDIENCIA_TOKEN,
  crearEventoIntegracion,
  ContenidoToken,
  DatosBicicletaAlquilada,
  EMISOR_TOKEN,
  EVENTOS_INTEGRACION,
  SERVICIOS,
} from '@app/contratos';
import { EventBusPort } from '@app/shared';
import { MensajeOutboxEntity } from '@app/persistencia';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import { DataSource } from 'typeorm';
import { EstadoBici } from '../src/bicicletas/dominio/estado-bici';
import { BicicletaEntity } from '../src/bicicletas/infraestructura/bicicleta.entity';
import { EventoProcesadoEntity } from '../src/bicicletas/infraestructura/evento-procesado.entity';
import { configurarApp } from '../src/configurar-app';
import { EstacionesBiciModule } from '../src/estaciones-bici.module';
import { AnclajesEstacionResponseDto } from '../src/estaciones/api/dto/anclajes-estacion-response.dto';
import { BusEventosEnMemoria } from './bus-eventos-en-memoria';
import { ClienteRedisDePrueba } from './cliente-redis-de-prueba';
import { ClienteRedisPort } from '../src/estaciones/infraestructura/cliente-redis.port';

const SECRETO = 'secreto-pruebas-alquiler-bici-32-bytes-minimo';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const AHORA = new Date('2026-12-22T11:05:00.000Z');
const TABLAS = [
  'outbox',
  'eventos_procesados',
  'historial_bicicletas',
  'anclajes',
  'bicicletas',
  'estaciones',
];
const RESTRICCION_OUTBOX_PRUEBA = 'CK_prueba_rechaza_estado_alquilada';

/** Proyección del evento en el microservicio dueño de las bicis. */
describe('Consumir BicicletaAlquilada (pruebas backend)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let bus: BusEventosEnMemoria;
  const baseAnterior = process.env.DATABASE_URL;
  const secretoAnterior = process.env.JWT_SECRET;

  async function token(contenido: ContenidoToken): Promise<string> {
    return app.get(JwtService).signAsync(contenido, {
      secret: SECRETO,
      algorithm: ALGORITMO_TOKEN,
      issuer: EMISOR_TOKEN,
      audience: AUDIENCIA_TOKEN,
      expiresIn: 60,
    });
  }

  const tokenGestor = () =>
    token({ sub: randomUUID(), rol: 'GESTOR', gestorId: GESTOR_ID });

  async function darDeAltaEstacion(): Promise<string> {
    const respuesta = await request(app.getHttpServer())
      .post('/estaciones')
      .set('Authorization', `Bearer ${await tokenGestor()}`)
      .send({
        nombre: 'Calle Mayor, 1',
        codigoPostal: '30001',
        latitud: 37.98,
        longitud: -1.13,
        capacidad: 1,
      })
      .expect(HttpStatus.CREATED);
    return (respuesta.body as { id: string }).id;
  }

  async function darDeAltaBicicleta(estacionId: string): Promise<string> {
    const respuesta = await request(app.getHttpServer())
      .post('/bicicletas')
      .set('Authorization', `Bearer ${await tokenGestor()}`)
      .send({ estacionId, modelo: 'Urbana 3' })
      .expect(HttpStatus.CREATED);
    return (respuesta.body as { id: string }).id;
  }

  function eventoAlquiler({
    bicicletaId,
    gestorId = GESTOR_ID,
  }: {
    bicicletaId: string;
    gestorId?: string;
  }) {
    return crearEventoIntegracion<DatosBicicletaAlquilada>({
      tipo: EVENTOS_INTEGRACION.BICICLETA_ALQUILADA,
      ocurridoEn: AHORA,
      datos: {
        alquilerId: randomUUID(),
        bicicletaId,
        usuarioId: randomUUID(),
        gestorId,
      },
    });
  }

  async function bicicletasAncladas(estacionId: string) {
    const respuesta = await request(app.getHttpServer())
      .get(`/estaciones/${estacionId}/anclajes`)
      .set('Authorization', `Bearer ${await tokenGestor()}`)
      .expect(HttpStatus.OK);
    return (respuesta.body as AnclajesEstacionResponseDto).anclajes.map(
      (anclaje) => anclaje.bicicletaId,
    );
  }

  beforeAll(async () => {
    process.env.DATABASE_URL = urlBaseDePruebas('DATABASE_URL_ESTACIONES_BICI');
    process.env.JWT_SECRET = SECRETO;
    bus = new BusEventosEnMemoria();
    const modulo = await Test.createTestingModule({
      imports: [EstacionesBiciModule],
    })
      .overrideProvider(EventBusPort)
      .useValue(bus)
      .overrideProvider(ClienteRedisPort)
      .useValue(new ClienteRedisDePrueba())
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
    if (app !== undefined) {
      await app.close();
    }
    if (baseAnterior === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = baseAnterior;
    }
    if (secretoAnterior === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = secretoAnterior;
    }
  });

  it('se suscribe a BicicletaAlquilada en el grupo de estaciones-bici', () => {
    expect(
      bus.gruposPorEvento.get(EVENTOS_INTEGRACION.BICICLETA_ALQUILADA),
    ).toBe(SERVICIOS.ESTACIONES_BICI);
  });

  it('marca ALQUILADA, libera el anclaje y guarda EstadoBicicletaCambiado', async () => {
    const estacionId = await darDeAltaEstacion();
    const bicicletaId = await darDeAltaBicicleta(estacionId);
    const evento = eventoAlquiler({ bicicletaId });

    await bus.entregar(EVENTOS_INTEGRACION.BICICLETA_ALQUILADA, evento);
    await bus.entregar(EVENTOS_INTEGRACION.BICICLETA_ALQUILADA, evento);

    const bicicleta = await dataSource
      .getRepository(BicicletaEntity)
      .findOneByOrFail({ id: bicicletaId, gestorId: GESTOR_ID });
    expect(bicicleta.estado).toBe(EstadoBici.ALQUILADA);
    expect(await bicicletasAncladas(estacionId)).toEqual([null]);
    const cambios = await dataSource.getRepository(MensajeOutboxEntity).findBy({
      tipo: EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO,
      clave: bicicletaId,
    });
    expect(cambios).toHaveLength(1);
    expect(cambios[0].payload).toMatchObject({
      datos: {
        bicicletaId,
        gestorId: GESTOR_ID,
        estadoAnterior: EstadoBici.DISPONIBLE,
        estadoNuevo: EstadoBici.ALQUILADA,
      },
    });
    expect(
      await dataSource.getRepository(EventoProcesadoEntity).countBy({
        idEvento: evento.idEvento,
      }),
    ).toBe(1);
  });

  it('no aplica el evento si el gestor del payload no es dueño de la bici', async () => {
    const estacionId = await darDeAltaEstacion();
    const bicicletaId = await darDeAltaBicicleta(estacionId);
    const evento = eventoAlquiler({ bicicletaId, gestorId: OTRO_GESTOR_ID });

    await expect(
      bus.entregar(EVENTOS_INTEGRACION.BICICLETA_ALQUILADA, evento),
    ).rejects.toThrow('No existe la bicicleta');

    const bicicleta = await dataSource
      .getRepository(BicicletaEntity)
      .findOneByOrFail({ id: bicicletaId, gestorId: GESTOR_ID });
    expect(bicicleta.estado).toBe(EstadoBici.DISPONIBLE);
    expect(await bicicletasAncladas(estacionId)).toEqual([bicicletaId]);
    expect(await dataSource.getRepository(EventoProcesadoEntity).count()).toBe(
      0,
    );
  });

  it('revierte estado, anclaje y marcador si falla el Outbox', async () => {
    const estacionId = await darDeAltaEstacion();
    const bicicletaId = await darDeAltaBicicleta(estacionId);
    const evento = eventoAlquiler({ bicicletaId });
    await dataSource.query(
      `ALTER TABLE "outbox" ADD CONSTRAINT "${RESTRICCION_OUTBOX_PRUEBA}" CHECK ("tipo" <> '${EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO}')`,
    );

    try {
      await expect(
        bus.entregar(EVENTOS_INTEGRACION.BICICLETA_ALQUILADA, evento),
      ).rejects.toThrow();
      const bicicleta = await dataSource
        .getRepository(BicicletaEntity)
        .findOneByOrFail({ id: bicicletaId, gestorId: GESTOR_ID });
      expect(bicicleta.estado).toBe(EstadoBici.DISPONIBLE);
      expect(await bicicletasAncladas(estacionId)).toEqual([bicicletaId]);
      expect(
        await dataSource.getRepository(EventoProcesadoEntity).count(),
      ).toBe(0);
      expect(
        await dataSource
          .getRepository(MensajeOutboxEntity)
          .countBy({ tipo: EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO }),
      ).toBe(0);
    } finally {
      await dataSource.query(
        `ALTER TABLE "outbox" DROP CONSTRAINT IF EXISTS "${RESTRICCION_OUTBOX_PRUEBA}"`,
      );
    }
  });
});
