import { randomUUID } from 'node:crypto';
import { HttpStatus, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import {
  ALGORITMO_TOKEN,
  AUDIENCIA_TOKEN,
  ContenidoToken,
  crearEventoIntegracion,
  DatosGestorAutorizado,
  EMISOR_TOKEN,
  EVENTOS_INTEGRACION,
  PlanGestorIntegracion,
  SERVICIOS,
} from '@app/contratos';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import { EventBusPort } from '@app/shared';
import { DataSource } from 'typeorm';
import { EstadoBici } from '../src/bicicletas/dominio/estado-bici';
import { BicicletaEntity } from '../src/bicicletas/infraestructura/bicicleta.entity';
import { EventoProcesadoEntity } from '../src/bicicletas/infraestructura/evento-procesado.entity';
import { configurarApp } from '../src/configurar-app';
import { EstacionesBiciModule } from '../src/estaciones-bici.module';
import { EstadoEstacion } from '../src/estaciones/dominio/estado-estacion';
import { EstacionEntity } from '../src/estaciones/infraestructura/estacion.entity';
import {
  MAX_BICICLETAS_BASICO,
  MAX_ESTACIONES_BASICO,
} from '../src/planes/dominio/plan-gestor';
import { PlanGestorEntity } from '../src/planes/infraestructura/plan-gestor.entity';
import { BusEventosEnMemoria } from './bus-eventos-en-memoria';

const SECRETO = 'secreto-solo-para-las-pruebas-de-api';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
/** Lo que se espera a que las peticiones simultáneas lleguen a la base. */
const MS_DE_ESPERA = 500;
const TABLAS = [
  'outbox',
  'eventos_procesados',
  'historial_bicicletas',
  'anclajes',
  'bicicletas',
  'estaciones',
  'planes_gestores',
];

/** Máximos del plan de cada gestor (E3-208), contra la base de pruebas. */
describe('Límites del plan (E3-208, pruebas backend)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let bus: BusEventosEnMemoria;
  let token = '';

  function autorizacion(plan: PlanGestorIntegracion) {
    return crearEventoIntegracion<DatosGestorAutorizado>({
      tipo: EVENTOS_INTEGRACION.GESTOR_AUTORIZADO,
      datos: { gestorId: GESTOR_ID, plan },
    });
  }

  const autorizar = (plan: PlanGestorIntegracion) =>
    bus.entregar(EVENTOS_INTEGRACION.GESTOR_AUTORIZADO, autorizacion(plan));

  const darDeAltaEstacion = (latitud = 37.98) =>
    request(app.getHttpServer())
      .post('/estaciones')
      .set('Authorization', `Bearer ${token}`)
      .send({
        nombre: 'Calle Mayor, 1',
        codigoPostal: '30001',
        latitud,
        longitud: -1.13,
        capacidad: 2,
      });

  /**
   * Lanza las altas a la vez. Mientras dura la otra transacción se puede leer
   * la tabla, pero no guardar: así todas están en marcha antes de que se guarde
   * la primera.
   */
  async function aLaVez(
    tabla: 'estaciones' | 'bicicletas',
    altas: (() => request.Test)[],
  ) {
    const otraTransaccion = dataSource.createQueryRunner();
    await otraTransaccion.startTransaction();
    await otraTransaccion.query(`LOCK TABLE "${tabla}" IN EXCLUSIVE MODE`);
    const enCurso = Promise.all(altas.map((alta) => alta()));
    await new Promise((resolver) => {
      setTimeout(resolver, MS_DE_ESPERA);
    });
    await otraTransaccion.commitTransaction();
    await otraTransaccion.release();
    return enCurso;
  }

  const darDeAltaBici = (estacionId: string) =>
    request(app.getHttpServer())
      .post('/bicicletas')
      .set('Authorization', `Bearer ${token}`)
      .send({ estacionId, modelo: 'Urbana 3' });

  /** Se guardan directamente: por la API harían falta muchas peticiones. */
  async function guardarEstaciones(
    cantidad: number,
    estado = EstadoEstacion.ACTIVA,
  ): Promise<void> {
    await dataSource.getRepository(EstacionEntity).insert(
      Array.from({ length: cantidad }, (_, i) => ({
        id: randomUUID(),
        gestorId: GESTOR_ID,
        nombre: `Estación ${i}`,
        codigoPostal: '30001',
        latitud: 40 + i / 10,
        longitud: -3,
        capacidad: 1,
        estado,
      })),
    );
  }

  async function guardarBicis(
    cantidad: number,
    estado = EstadoBici.DISPONIBLE,
  ): Promise<void> {
    await dataSource.getRepository(BicicletaEntity).insert(
      Array.from({ length: cantidad }, () => {
        const id = randomUUID();
        return {
          id,
          gestorId: GESTOR_ID,
          codigoBicicleta: `BICI-${id}`,
          modelo: 'Urbana 3',
          estado,
          fechaAlta: new Date(),
          fechaBaja: null,
          motivoBaja: null,
        };
      }),
    );
  }

  async function estacionNueva(latitud?: number): Promise<string> {
    const respuesta = await darDeAltaEstacion(latitud).expect(
      HttpStatus.CREATED,
    );
    return (respuesta.body as { id: string }).id;
  }

  beforeAll(async () => {
    process.env.JWT_SECRET = SECRETO;
    process.env.DATABASE_URL = urlBaseDePruebas('DATABASE_URL_ESTACIONES_BICI');
    bus = new BusEventosEnMemoria();
    const modulo = await Test.createTestingModule({
      imports: [EstacionesBiciModule],
    })
      .overrideProvider(EventBusPort)
      .useValue(bus)
      .compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
    dataSource = app.get(DataSource);
    await comprobarBaseDePruebas(dataSource);
    const contenido: ContenidoToken = {
      sub: 'gestor-1',
      rol: 'GESTOR',
      gestorId: GESTOR_ID,
    };
    token = await app.get(JwtService).signAsync(contenido, {
      secret: SECRETO,
      algorithm: ALGORITMO_TOKEN,
      issuer: EMISOR_TOKEN,
      audience: AUDIENCIA_TOKEN,
      expiresIn: 600,
    });
  });

  beforeEach(async () => {
    await vaciarTablas(dataSource, TABLAS);
  });

  afterAll(async () => {
    if (app !== undefined) {
      await app.close();
    }
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
  });

  describe('GestorAutorizado', () => {
    it('se suscribe en el grupo de estaciones-bici', () => {
      expect(
        bus.gruposPorEvento.get(EVENTOS_INTEGRACION.GESTOR_AUTORIZADO),
      ).toBe(SERVICIOS.ESTACIONES_BICI);
    });

    it('guarda el plan una sola vez aunque el evento llegue repetido', async () => {
      const evento = autorizacion('PREMIUM');

      await bus.entregar(EVENTOS_INTEGRACION.GESTOR_AUTORIZADO, evento);
      await bus.entregar(EVENTOS_INTEGRACION.GESTOR_AUTORIZADO, evento);

      await expect(
        dataSource.getRepository(PlanGestorEntity).find(),
      ).resolves.toEqual([{ gestorId: GESTOR_ID, plan: 'PREMIUM' }]);
      await expect(
        dataSource.getRepository(EventoProcesadoEntity).count(),
      ).resolves.toBe(1);
    });
  });

  describe('Estaciones', () => {
    it('403: un gestor Básico con 10 estaciones no puede dar de alta otra', async () => {
      await autorizar('BASICO');
      await guardarEstaciones(MAX_ESTACIONES_BASICO);

      const respuesta = await darDeAltaEstacion();

      expect(respuesta.status).toBe(HttpStatus.FORBIDDEN);
      expect(respuesta.body).toEqual({
        codigo: 'LIMITE_ESTACIONES',
        mensaje: 'Has llegado al máximo de estaciones de tu plan',
      });
      await expect(
        dataSource.getRepository(EstacionEntity).count(),
      ).resolves.toBe(MAX_ESTACIONES_BASICO);
    });

    it('201: un gestor Básico con 9 puede dar de alta la décima', async () => {
      await autorizar('BASICO');
      await guardarEstaciones(MAX_ESTACIONES_BASICO - 1);

      await darDeAltaEstacion().expect(HttpStatus.CREATED);
    });

    it('si llegan varias altas a la vez, solo entran las que caben', async () => {
      await autorizar('BASICO');
      await guardarEstaciones(MAX_ESTACIONES_BASICO - 1);

      const respuestas = await aLaVez(
        'estaciones',
        [37, 37.1, 37.2, 37.3, 37.4].map(
          (latitud) => () => darDeAltaEstacion(latitud),
        ),
      );

      const estados = respuestas.map(({ status }) => status).sort();
      expect(estados).toEqual([201, 403, 403, 403, 403]);
      await expect(
        dataSource.getRepository(EstacionEntity).count(),
      ).resolves.toBe(MAX_ESTACIONES_BASICO);
    });

    it('si llegan varias altas a la vez en el mismo sitio, solo se crea una', async () => {
      await autorizar('PREMIUM');

      const respuestas = await aLaVez(
        'estaciones',
        [37, 37, 37, 37, 37].map((latitud) => () => darDeAltaEstacion(latitud)),
      );

      const estados = respuestas.map(({ status }) => status).sort();
      expect(estados).toEqual([201, 409, 409, 409, 409]);
      await expect(
        dataSource.getRepository(EstacionEntity).count(),
      ).resolves.toBe(1);
    });

    it('201: las estaciones dadas de baja no cuentan', async () => {
      await autorizar('BASICO');
      await guardarEstaciones(MAX_ESTACIONES_BASICO, EstadoEstacion.BAJA);

      await darDeAltaEstacion().expect(HttpStatus.CREATED);
    });

    it('201: un gestor Premium puede pasar de 10', async () => {
      await autorizar('PREMIUM');
      await guardarEstaciones(MAX_ESTACIONES_BASICO);

      await darDeAltaEstacion().expect(HttpStatus.CREATED);
    });

    it('403: si el plan no ha llegado se aplica el Básico', async () => {
      await guardarEstaciones(MAX_ESTACIONES_BASICO);

      await darDeAltaEstacion().expect(HttpStatus.FORBIDDEN);
    });
  });

  describe('Bicicletas', () => {
    it('403: un gestor Básico con 100 bicis no puede dar de alta otra', async () => {
      await autorizar('BASICO');
      const estacionId = await estacionNueva();
      await guardarBicis(MAX_BICICLETAS_BASICO);

      const respuesta = await darDeAltaBici(estacionId);

      expect(respuesta.status).toBe(HttpStatus.FORBIDDEN);
      expect(respuesta.body).toMatchObject({ codigo: 'LIMITE_BICICLETAS' });
    });

    it('si llegan varias altas a la vez en estaciones distintas, solo entra la que cabe', async () => {
      await autorizar('BASICO');
      const estaciones = [
        await estacionNueva(37),
        await estacionNueva(38),
        await estacionNueva(39),
      ];
      await guardarBicis(MAX_BICICLETAS_BASICO - 1);

      const respuestas = await aLaVez(
        'bicicletas',
        estaciones.map((estacionId) => () => darDeAltaBici(estacionId)),
      );

      const estados = respuestas.map(({ status }) => status).sort();
      expect(estados).toEqual([201, 403, 403]);
      await expect(
        dataSource.getRepository(BicicletaEntity).count(),
      ).resolves.toBe(MAX_BICICLETAS_BASICO);
    });

    it('201: las bicis dadas de baja no cuentan', async () => {
      await autorizar('BASICO');
      const estacionId = await estacionNueva();
      await guardarBicis(MAX_BICICLETAS_BASICO, EstadoBici.BAJA);

      await darDeAltaBici(estacionId).expect(HttpStatus.CREATED);
    });

    it('201: un gestor Premium puede pasar de 100', async () => {
      await autorizar('PREMIUM');
      const estacionId = await estacionNueva();
      await guardarBicis(MAX_BICICLETAS_BASICO);

      await darDeAltaBici(estacionId).expect(HttpStatus.CREATED);
    });
  });
});
