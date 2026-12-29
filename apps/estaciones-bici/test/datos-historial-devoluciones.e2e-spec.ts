import { randomUUID } from 'node:crypto';
import { HttpStatus, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { ALGORITMO_TOKEN, AUDIENCIA_TOKEN, EMISOR_TOKEN } from '@app/contratos';
import { EventBusPort } from '@app/shared';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import { DataSource, QueryFailedError, QueryRunner } from 'typeorm';
import { BicicletaResponseDto } from '../src/bicicletas/api/dto/bici-response.dto';
import { configurarApp } from '../src/configurar-app';
import { EstacionesBiciModule } from '../src/estaciones-bici.module';
import { CrearHistorialBicicletas1797584755756 } from '../src/persistencia/migraciones/1797584755756-CrearHistorialBicicletas';
import { CrearDevolucionesEstacionesBici1798416000000 } from '../src/persistencia/migraciones/1798416000000-CrearDevolucionesEstacionesBici';
import { BusEventosEnMemoria } from './bus-eventos-en-memoria';

const SECRETO = 'secreto-solo-para-las-pruebas-de-datos';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const NO_EXISTE = '0b7e3a1c-2d4f-4e6a-8b9c-1d2e3f4a5b6c';
const TABLAS = [
  'devoluciones',
  'outbox',
  'eventos_procesados',
  'historial_bicicletas',
  'anclajes',
  'bicicletas',
  'estaciones',
];

/** Códigos de error de PostgreSQL que se comprueban. */
const VIOLA_CLAVE_AJENA = '23503';
const VIOLA_UNICIDAD = '23505';
const VIOLA_NO_NULO = '23502';
const TEXTO_DEMASIADO_LARGO = '22001';

interface PasoGuardado {
  bicicleta_id: string;
  estacion_id: string;
  llegada_en: Date;
}

/**
 * Pruebas de datos de las tablas de E3-132 (`historial_bicicletas`) y E3-72
 * (`devoluciones`): lo que la base de datos garantiza por sí sola, aunque el
 * código tuviera un fallo, y que sus migraciones se pueden deshacer y rehacer.
 * Las migraciones se prueban dentro de una transacción que se deshace al
 * final: en PostgreSQL el DDL también es transaccional.
 */
describe('Datos del histórico de bicis y de las devoluciones (E3-202, pruebas de datos)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let estacionId: string;
  let bicicletaId: string;

  async function tokenGestor(): Promise<string> {
    return app.get(JwtService).signAsync(
      { sub: 'gestor-1', rol: 'GESTOR', gestorId: GESTOR_ID },
      {
        secret: SECRETO,
        algorithm: ALGORITMO_TOKEN,
        issuer: EMISOR_TOKEN,
        audience: AUDIENCIA_TOKEN,
        expiresIn: 60,
      },
    );
  }

  /** Código de PostgreSQL del error con el que falla la consulta. */
  async function codigoDeError(consulta: Promise<unknown>): Promise<string> {
    const error: unknown = await consulta.then(
      () => undefined,
      (fallo: unknown) => fallo,
    );
    expect(error).toBeInstanceOf(QueryFailedError);
    return (error as QueryFailedError & { driverError: { code: string } })
      .driverError.code;
  }

  const insertarPaso = (paso: Partial<Record<string, string | null>>) =>
    dataSource.query(
      `INSERT INTO historial_bicicletas (id, gestor_id, bicicleta_id, estacion_id, llegada_en)
       VALUES ($1, $2, $3, $4, now())`,
      [
        randomUUID(),
        'gestor_id' in paso ? paso.gestor_id : GESTOR_ID,
        paso.bicicleta_id ?? bicicletaId,
        paso.estacion_id ?? estacionId,
      ],
    );

  const insertarDevolucion = (
    intentoId: string,
    cambios: Partial<Record<string, string | null>> = {},
  ) =>
    dataSource.query(
      `INSERT INTO devoluciones (intento_id, bicicleta_id, gestor_id, estacion_id, paso_id, estado)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        intentoId,
        bicicletaId,
        GESTOR_ID,
        estacionId,
        'paso_id' in cambios ? cambios.paso_id : randomUUID(),
        'estado' in cambios ? cambios.estado : 'APLICADA',
      ],
    );

  /** Ejecuta `cuerpo` en una transacción que siempre se deshace. */
  async function sinDejarRastro(
    cuerpo: (queryRunner: QueryRunner) => Promise<void>,
  ): Promise<void> {
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.startTransaction();
    try {
      await cuerpo(queryRunner);
    } finally {
      await queryRunner.rollbackTransaction();
      await queryRunner.release();
    }
  }

  const existeTabla = async (queryRunner: QueryRunner, tabla: string) =>
    queryRunner.hasTable(tabla);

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
    const estacion = await request(app.getHttpServer())
      .post('/estaciones')
      .set('Authorization', `Bearer ${await tokenGestor()}`)
      .send({
        nombre: 'Plaza de los Datos, 1',
        codigoPostal: '30001',
        latitud: 37.98,
        longitud: -1.13,
        capacidad: 2,
      })
      .expect(HttpStatus.CREATED);
    estacionId = (estacion.body as { id: string }).id;
    const bici = await request(app.getHttpServer())
      .post('/bicicletas')
      .set('Authorization', `Bearer ${await tokenGestor()}`)
      .send({ estacionId, modelo: 'Urbana 3' })
      .expect(HttpStatus.CREATED);
    bicicletaId = (bici.body as BicicletaResponseDto).id;
  });

  afterAll(async () => {
    await vaciarTablas(dataSource, TABLAS);
    await app.close();
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
  });

  describe('historial_bicicletas (E3-132)', () => {
    it('acepta un paso de una bici y una estación que existen', async () => {
      await insertarPaso({});

      const pasos = await dataSource.query<PasoGuardado[]>(
        'SELECT bicicleta_id FROM historial_bicicletas WHERE bicicleta_id = $1',
        [bicicletaId],
      );
      // El del alta y el que se acaba de insertar.
      expect(pasos).toHaveLength(2);
    });

    it('no acepta un paso de una bici que no existe (clave ajena)', async () => {
      expect(
        await codigoDeError(insertarPaso({ bicicleta_id: NO_EXISTE })),
      ).toBe(VIOLA_CLAVE_AJENA);
    });

    it('no acepta un paso en una estación que no existe (clave ajena)', async () => {
      expect(
        await codigoDeError(insertarPaso({ estacion_id: NO_EXISTE })),
      ).toBe(VIOLA_CLAVE_AJENA);
    });

    it('no acepta un paso sin gestor: sin él no se podría aislar', async () => {
      expect(await codigoDeError(insertarPaso({ gestor_id: null }))).toBe(
        VIOLA_NO_NULO,
      );
    });

    it('no deja borrar una bici con histórico (NO ACTION, sin borrado en cascada)', async () => {
      expect(
        await codigoDeError(
          dataSource.query('DELETE FROM bicicletas WHERE id = $1', [
            bicicletaId,
          ]),
        ),
      ).toBe(VIOLA_CLAVE_AJENA);
    });

    it('la migración se deshace y, al rehacerla, rellena el histórico de las bicis ya ancladas', async () => {
      const migracion = new CrearHistorialBicicletas1797584755756();

      await sinDejarRastro(async (queryRunner) => {
        await migracion.down(queryRunner);
        expect(await existeTabla(queryRunner, 'historial_bicicletas')).toBe(
          false,
        );

        await migracion.up(queryRunner);

        const pasos = (await queryRunner.query(
          `SELECT h.bicicleta_id, h.estacion_id, h.llegada_en
           FROM historial_bicicletas h WHERE h.bicicleta_id = $1`,
          [bicicletaId],
        )) as PasoGuardado[];
        const [{ fecha_alta: fechaAlta }] = (await queryRunner.query(
          'SELECT fecha_alta FROM bicicletas WHERE id = $1',
          [bicicletaId],
        )) as { fecha_alta: Date }[];
        expect(pasos).toEqual([
          {
            bicicleta_id: bicicletaId,
            estacion_id: estacionId,
            llegada_en: fechaAlta,
          },
        ]);
      });
    });
  });

  describe('devoluciones (E3-72)', () => {
    it('un mismo intento solo se guarda una vez (clave primaria)', async () => {
      const intentoId = randomUUID();
      await insertarDevolucion(intentoId);

      expect(await codigoDeError(insertarDevolucion(intentoId))).toBe(
        VIOLA_UNICIDAD,
      );
    });

    it('un intento anulado sin aplicar se guarda sin paso del histórico', async () => {
      await insertarDevolucion(randomUUID(), {
        paso_id: null,
        estado: 'ANULADA',
      });

      const [{ total }] = await dataSource.query<{ total: string }[]>(
        'SELECT count(*) AS total FROM devoluciones WHERE paso_id IS NULL',
      );
      expect(Number(total)).toBe(1);
    });

    it('no acepta un intento sin estado', async () => {
      expect(
        await codigoDeError(insertarDevolucion(randomUUID(), { estado: null })),
      ).toBe(VIOLA_NO_NULO);
    });

    it('no acepta un estado de más de 10 caracteres (valor límite)', async () => {
      await insertarDevolucion(randomUUID(), { estado: 'X'.repeat(10) });

      expect(
        await codigoDeError(
          insertarDevolucion(randomUUID(), { estado: 'X'.repeat(11) }),
        ),
      ).toBe(TEXTO_DEMASIADO_LARGO);
    });

    it('la migración se deshace y se rehace con su índice por gestor', async () => {
      const migracion = new CrearDevolucionesEstacionesBici1798416000000();

      await sinDejarRastro(async (queryRunner) => {
        await migracion.down(queryRunner);
        expect(await existeTabla(queryRunner, 'devoluciones')).toBe(false);

        await migracion.up(queryRunner);

        const indices = (await queryRunner.query(
          `SELECT indexname FROM pg_indexes WHERE tablename = 'devoluciones'`,
        )) as { indexname: string }[];
        expect(indices.map(({ indexname }) => indexname)).toEqual(
          expect.arrayContaining([
            'PK_devoluciones_intento_id',
            'IDX_devoluciones_gestor_id',
          ]),
        );
      });
    });
  });
});
