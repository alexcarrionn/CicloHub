import { HttpStatus, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import {
  ALGORITMO_TOKEN,
  AUDIENCIA_TOKEN,
  ContenidoToken,
  EMISOR_TOKEN,
  EVENTOS_INTEGRACION,
  TOPICS,
} from '@app/contratos';
import { MensajeOutboxEntity, PublicadorOutbox } from '@app/persistencia';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import { EventBusPort } from '@app/shared';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { configurarApp } from '../src/configurar-app';
import { EstacionesBiciModule } from '../src/estaciones-bici.module';
import { BicicletaEntity } from '../src/bicicletas/infraestructura/bicicleta.entity';
import { EstadoBici } from '../src/bicicletas/dominio/estado-bici';
import { BusEventosEnMemoria } from './bus-eventos-en-memoria';

const SECRETO = 'secreto-solo-para-las-pruebas-de-api';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const TABLAS = [
  'outbox',
  'eventos_procesados',
  'historial_bicicletas',
  'anclajes',
  'bicicletas',
  'estaciones',
];
const RESTRICCION_OUTBOX_PRUEBA = 'CK_prueba_rechaza_outbox';
const RESTRICCION_NEGOCIO_PRUEBA = 'CK_prueba_rechaza_historial';
const RESTRICCION_ENTREGA_PRUEBA = 'CK_prueba_rechaza_evento_entrega';
const RESTRICCION_ACK_PRUEBA = 'CK_prueba_rechaza_marcar_publicado';

interface SobreEventoBicicleta {
  idEvento: string;
  tipo: string;
  ocurridoEn: string;
  version: number;
  datos: Record<string, unknown>;
}

function mensajePendientePrueba(
  idEvento: string,
  clave: string,
  secuencia: string,
): MensajeOutboxEntity {
  const tipo = EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA;
  const mensaje = new MensajeOutboxEntity();
  mensaje.idEvento = idEvento;
  mensaje.tipo = tipo;
  mensaje.topic = TOPICS.ESTACIONES_BICI;
  mensaje.clave = clave;
  mensaje.secuencia = secuencia;
  mensaje.payload = {
    idEvento,
    tipo,
    ocurridoEn: '2026-12-20T12:00:00.000Z',
    version: 1,
    datos: { bicicletaId: clave, gestorId: GESTOR_ID },
  };
  mensaje.creadoEn = new Date('2026-12-20T12:00:00.000Z');
  mensaje.publicadoEn = null;
  mensaje.intentos = 0;
  mensaje.ultimoError = null;
  return mensaje;
}

describe('Transactional Outbox de estaciones-bici (pruebas backend)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let estacionesCreadas: number;
  const secretoAnterior = process.env.JWT_SECRET;
  const baseAnterior = process.env.DATABASE_URL;

  function token(contenido: ContenidoToken): Promise<string> {
    return app.get(JwtService).signAsync(contenido, {
      secret: SECRETO,
      algorithm: ALGORITMO_TOKEN,
      issuer: EMISOR_TOKEN,
      audience: AUDIENCIA_TOKEN,
      expiresIn: 60,
    });
  }

  const tokenGestor = () =>
    token({ sub: 'gestor-1', rol: 'GESTOR', gestorId: GESTOR_ID });

  async function darDeAltaEstacion(capacidad = 1): Promise<string> {
    estacionesCreadas += 1;
    const respuesta = await request(app.getHttpServer())
      .post('/estaciones')
      .set('Authorization', `Bearer ${await tokenGestor()}`)
      .send({
        nombre: `Calle Mayor, ${estacionesCreadas}`,
        codigoPostal: '30001',
        latitud: 37.9 + estacionesCreadas * 0.01,
        longitud: -1.13,
        capacidad,
      })
      .expect(HttpStatus.CREATED);
    return (respuesta.body as { id: string }).id;
  }

  async function darDeAltaBicicleta(estacionId: string) {
    return request(app.getHttpServer())
      .post('/bicicletas')
      .set('Authorization', `Bearer ${await tokenGestor()}`)
      .send({ estacionId, modelo: 'Urbana 3' })
      .expect(HttpStatus.CREATED);
  }

  async function recoger(bicicletaId: string, estacionId: string) {
    return request(app.getHttpServer())
      .post(`/bicicletas/${bicicletaId}/recogida`)
      .set('Authorization', `Bearer ${await tokenGestor()}`)
      .send({ estacionId })
      .expect(HttpStatus.OK);
  }

  async function entregar(bicicletaId: string, estacionId: string) {
    return request(app.getHttpServer())
      .post(`/bicicletas/${bicicletaId}/entrega`)
      .set('Authorization', `Bearer ${await tokenGestor()}`)
      .send({ estacionId })
      .expect(HttpStatus.OK);
  }

  async function mensajesDe(tipo: string, bicicletaId: string) {
    return dataSource.getRepository(MensajeOutboxEntity).findBy({
      tipo,
      clave: bicicletaId,
    });
  }

  async function anclajesDe(estacionId: string) {
    return dataSource.query<{ bicicletaId: string | null }[]>(
      'SELECT "bicicleta_id" AS "bicicletaId" FROM "anclajes" WHERE "estacion_id" = $1 ORDER BY "numero"',
      [estacionId],
    );
  }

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
    estacionesCreadas = 0;
    await vaciarTablas(dataSource, TABLAS);
  });

  afterAll(async () => {
    if (app !== undefined) {
      await app.close();
    }
    if (secretoAnterior === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = secretoAnterior;
    }
    if (baseAnterior === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = baseAnterior;
    }
  });

  it('CA1: confirma en PostgreSQL el alta de bici y su sobre Outbox', async () => {
    const estacionId = await darDeAltaEstacion();

    const respuesta = await darDeAltaBicicleta(estacionId);
    const bicicletaId = (respuesta.body as { id: string }).id;
    const bicicleta = await dataSource
      .getRepository(BicicletaEntity)
      .findOneByOrFail({ id: bicicletaId });
    const mensajes = await mensajesDe(
      EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA,
      bicicletaId,
    );

    expect(bicicleta.estado).toBe(EstadoBici.DISPONIBLE);
    expect(await anclajesDe(estacionId)).toEqual([{ bicicletaId }]);
    expect(mensajes).toHaveLength(1);
    expect(mensajes[0].topic).toBe(TOPICS.ESTACIONES_BICI);
    expect(mensajes[0].payload).toMatchObject({
      idEvento: mensajes[0].idEvento,
      tipo: EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA,
      version: 1,
      datos: { bicicletaId, gestorId: GESTOR_ID },
    } satisfies Partial<SobreEventoBicicleta>);
  });

  it('CA1: guarda el cambio de estado y su evento Outbox en la misma base', async () => {
    const estacionId = await darDeAltaEstacion();
    const alta = await darDeAltaBicicleta(estacionId);
    const bicicletaId = (alta.body as { id: string }).id;

    await recoger(bicicletaId, estacionId);

    const bicicleta = await dataSource
      .getRepository(BicicletaEntity)
      .findOneByOrFail({ id: bicicletaId });
    const mensajes = await mensajesDe(
      EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO,
      bicicletaId,
    );

    expect(bicicleta.estado).toBe(EstadoBici.EN_TRANSITO);
    expect(await anclajesDe(estacionId)).toEqual([{ bicicletaId: null }]);
    expect(mensajes).toHaveLength(1);
    expect(mensajes[0].payload).toMatchObject({
      tipo: EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO,
      datos: {
        bicicletaId,
        gestorId: GESTOR_ID,
        estadoAnterior: EstadoBici.DISPONIBLE,
        estadoNuevo: EstadoBici.EN_TRANSITO,
      },
    });
  });

  it('CA1 y CA5: el relay recupera tras reiniciarse sin repetir la operación de entrega', async () => {
    const origen = await darDeAltaEstacion();
    const destino = await darDeAltaEstacion(2);
    const alta = await darDeAltaBicicleta(origen);
    const bicicletaId = (alta.body as { id: string }).id;
    await recoger(bicicletaId, origen);
    await entregar(bicicletaId, destino);

    const mensajesAntes = await mensajesDe(
      EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO,
      bicicletaId,
    );
    const eventoEntrega = mensajesAntes.find(({ payload }) => {
      const { datos } = payload as SobreEventoBicicleta;
      return (
        datos.estadoAnterior === EstadoBici.EN_TRANSITO &&
        datos.estadoNuevo === EstadoBici.DISPONIBLE
      );
    });
    if (eventoEntrega === undefined) {
      throw new Error('No se guardó el evento de entrega en el Outbox');
    }
    expect(eventoEntrega.secuencia).toBe('3');
    const idEventoEntrega = eventoEntrega.idEvento;
    const mensajeAlta = await dataSource
      .getRepository(MensajeOutboxEntity)
      .findOneByOrFail({
        tipo: EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA,
        clave: bicicletaId,
      });
    const publicar = jest.fn().mockResolvedValue(undefined);
    const eventBus = { publish: publicar } as unknown as EventBusPort;
    const nuevoPublicador = new PublicadorOutbox(
      dataSource.getRepository(MensajeOutboxEntity),
      eventBus,
    );

    await nuevoPublicador.publicarPendientes();

    expect(publicar).toHaveBeenCalledWith(
      mensajeAlta.tipo,
      mensajeAlta.payload,
      bicicletaId,
    );
    expect(publicar).toHaveBeenCalledWith(
      eventoEntrega.tipo,
      eventoEntrega.payload,
      bicicletaId,
    );
    expect(publicar).toHaveBeenCalledTimes(3);
    const reanudado = await dataSource
      .getRepository(MensajeOutboxEntity)
      .findOneByOrFail({ idEvento: idEventoEntrega });
    expect(reanudado.publicadoEn).toBeInstanceOf(Date);
    expect(
      await dataSource.getRepository(BicicletaEntity).countBy({
        id: bicicletaId,
      }),
    ).toBe(1);
    const [{ cantidadHistorial }] = await dataSource.query<
      { cantidadHistorial: string }[]
    >(
      'SELECT COUNT(*) AS "cantidadHistorial" FROM "historial_bicicletas" WHERE "bicicleta_id" = $1',
      [bicicletaId],
    );
    expect(cantidadHistorial).toBe('2');
  });

  it('CA3: publica en orden numérico por clave y secuencia y marca tras el ACK', async () => {
    const mensajes = [
      mensajePendientePrueba(
        '00000000-0000-4000-8000-000000000010',
        'bici-a',
        '10',
      ),
      mensajePendientePrueba(
        '00000000-0000-4000-8000-000000000020',
        'bici-b',
        '10',
      ),
      mensajePendientePrueba(
        '00000000-0000-4000-8000-000000000002',
        'bici-a',
        '2',
      ),
      mensajePendientePrueba(
        '00000000-0000-4000-8000-000000000001',
        'bici-b',
        '2',
      ),
    ];
    await dataSource.getRepository(MensajeOutboxEntity).save(mensajes);
    const publicar = jest.fn().mockResolvedValue(undefined);
    const publicador = new PublicadorOutbox(
      dataSource.getRepository(MensajeOutboxEntity),
      { publish: publicar } as unknown as EventBusPort,
    );

    await publicador.publicarPendientes();

    expect(
      publicar.mock.calls.map(
        ([, sobre]) => (sobre as SobreEventoBicicleta).idEvento,
      ),
    ).toEqual([
      '00000000-0000-4000-8000-000000000002',
      '00000000-0000-4000-8000-000000000010',
      '00000000-0000-4000-8000-000000000001',
      '00000000-0000-4000-8000-000000000020',
    ]);
    expect(
      (await dataSource.getRepository(MensajeOutboxEntity).find()).every(
        ({ publicadoEn }) => publicadoEn instanceof Date,
      ),
    ).toBe(true);
  });

  it('CA3 y CA4: si falla el marcado tras el ACK, conserva y luego recupera el pendiente', async () => {
    const idEvento = '00000000-0000-4000-8000-000000000099';
    await dataSource
      .getRepository(MensajeOutboxEntity)
      .save(mensajePendientePrueba(idEvento, 'bici-ack', '1'));
    const publicar = jest.fn().mockResolvedValue(undefined);
    const publicador = new PublicadorOutbox(
      dataSource.getRepository(MensajeOutboxEntity),
      { publish: publicar } as unknown as EventBusPort,
    );

    await dataSource.query(
      `ALTER TABLE "outbox" ADD CONSTRAINT "${RESTRICCION_ACK_PRUEBA}" CHECK ("publicado_en" IS NULL)`,
    );
    try {
      const retraso = await publicador.publicarPendientes();
      const pendiente = await dataSource
        .getRepository(MensajeOutboxEntity)
        .findOneByOrFail({ idEvento });

      expect(retraso).toBeGreaterThan(0);
      expect(publicar).toHaveBeenCalledTimes(1);
      expect(pendiente.publicadoEn).toBeNull();
      expect(pendiente.intentos).toBe(1);
      expect(pendiente.ultimoError).toContain(RESTRICCION_ACK_PRUEBA);
    } finally {
      await dataSource.query(
        `ALTER TABLE "outbox" DROP CONSTRAINT IF EXISTS "${RESTRICCION_ACK_PRUEBA}"`,
      );
    }

    await publicador.publicarPendientes();
    const recuperado = await dataSource
      .getRepository(MensajeOutboxEntity)
      .findOneByOrFail({ idEvento });

    expect(publicar).toHaveBeenCalledTimes(2);
    expect(recuperado.publicadoEn).toBeInstanceOf(Date);
    expect(recuperado.intentos).toBe(1);
    expect(recuperado.ultimoError).toBeNull();
  });

  it('CA2: si falla el Outbox al entregar, revierte estado, anclaje e histórico', async () => {
    const origen = await darDeAltaEstacion();
    const destino = await darDeAltaEstacion(2);
    const alta = await darDeAltaBicicleta(origen);
    const bicicletaId = (alta.body as { id: string }).id;
    await recoger(bicicletaId, origen);
    const historialAntes = await dataSource.query<{ cantidad: string }[]>(
      'SELECT COUNT(*) AS cantidad FROM "historial_bicicletas" WHERE "bicicleta_id" = $1',
      [bicicletaId],
    );
    const mensajesAntes = await dataSource
      .getRepository(MensajeOutboxEntity)
      .countBy({ clave: bicicletaId });

    await dataSource.query(
      `ALTER TABLE "outbox" ADD CONSTRAINT "${RESTRICCION_ENTREGA_PRUEBA}" CHECK (NOT ("tipo" = '${EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO}' AND "payload" -> 'datos' ->> 'estadoNuevo' = '${EstadoBici.DISPONIBLE}'))`,
    );
    try {
      const respuesta = await request(app.getHttpServer())
        .post(`/bicicletas/${bicicletaId}/entrega`)
        .set('Authorization', `Bearer ${await tokenGestor()}`)
        .send({ estacionId: destino });

      expect(respuesta.status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
      const bicicleta = await dataSource
        .getRepository(BicicletaEntity)
        .findOneByOrFail({ id: bicicletaId });
      const historialDespues = await dataSource.query<{ cantidad: string }[]>(
        'SELECT COUNT(*) AS cantidad FROM "historial_bicicletas" WHERE "bicicleta_id" = $1',
        [bicicletaId],
      );

      expect(bicicleta.estado).toBe(EstadoBici.EN_TRANSITO);
      expect(await anclajesDe(origen)).toEqual([{ bicicletaId: null }]);
      expect(await anclajesDe(destino)).toEqual([
        { bicicletaId: null },
        { bicicletaId: null },
      ]);
      expect(historialDespues).toEqual(historialAntes);
      expect(
        await dataSource
          .getRepository(MensajeOutboxEntity)
          .countBy({ clave: bicicletaId }),
      ).toBe(mensajesAntes);
    } finally {
      await dataSource.query(
        `ALTER TABLE "outbox" DROP CONSTRAINT IF EXISTS "${RESTRICCION_ENTREGA_PRUEBA}"`,
      );
    }
  });

  it('CA2: si falla el insert Outbox, revierte bicicleta, estación, anclaje e histórico', async () => {
    const estacionId = await darDeAltaEstacion();
    await dataSource.query(
      `ALTER TABLE "outbox" ADD CONSTRAINT "${RESTRICCION_OUTBOX_PRUEBA}" CHECK ("tipo" <> '${EVENTOS_INTEGRACION.BICICLETA_DADA_DE_ALTA}')`,
    );

    try {
      const respuesta = await request(app.getHttpServer())
        .post('/bicicletas')
        .set('Authorization', `Bearer ${await tokenGestor()}`)
        .send({ estacionId, modelo: 'Urbana 3' });

      expect(respuesta.status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
      expect(await dataSource.getRepository(BicicletaEntity).count()).toBe(0);
      expect(await dataSource.getRepository(MensajeOutboxEntity).count()).toBe(
        0,
      );
      const [{ count: cantidadHistorial }] = await dataSource.query<
        { count: string }[]
      >('SELECT COUNT(*) AS count FROM "historial_bicicletas"');
      expect(cantidadHistorial).toBe('0');
      expect(await anclajesDe(estacionId)).toEqual([{ bicicletaId: null }]);
    } finally {
      await dataSource.query(
        `ALTER TABLE "outbox" DROP CONSTRAINT IF EXISTS "${RESTRICCION_OUTBOX_PRUEBA}"`,
      );
    }
  });

  it('CA2: si falla una escritura de negocio, no persiste el evento Outbox', async () => {
    const estacionId = await darDeAltaEstacion();
    await dataSource.query(
      `ALTER TABLE "historial_bicicletas" ADD CONSTRAINT "${RESTRICCION_NEGOCIO_PRUEBA}" CHECK (1 = 0)`,
    );

    try {
      const respuesta = await request(app.getHttpServer())
        .post('/bicicletas')
        .set('Authorization', `Bearer ${await tokenGestor()}`)
        .send({ estacionId, modelo: 'Urbana 3' });

      expect(respuesta.status).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
      expect(await dataSource.getRepository(BicicletaEntity).count()).toBe(0);
      expect(await dataSource.getRepository(MensajeOutboxEntity).count()).toBe(
        0,
      );
      const [{ count: cantidadHistorial }] = await dataSource.query<
        { count: string }[]
      >('SELECT COUNT(*) AS count FROM "historial_bicicletas"');
      expect(cantidadHistorial).toBe('0');
      expect(await anclajesDe(estacionId)).toEqual([{ bicicletaId: null }]);
    } finally {
      await dataSource.query(
        `ALTER TABLE "historial_bicicletas" DROP CONSTRAINT IF EXISTS "${RESTRICCION_NEGOCIO_PRUEBA}"`,
      );
    }
  });
});
