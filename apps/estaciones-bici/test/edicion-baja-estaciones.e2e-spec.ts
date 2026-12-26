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
import { EstacionEntity } from '../src/estaciones/infraestructura/estacion.entity';
import { AnclajeEntity } from '../src/estaciones/infraestructura/anclaje.entity';
import { BusEventosEnMemoria } from './bus-eventos-en-memoria';

const SECRETO = 'secreto-solo-para-las-pruebas-de-api';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const NO_EXISTE = '0b7e3a1c-2d4f-4e6a-8b9c-1d2e3f4a5b6c';
/** Lo que se espera a ver si una petición se ha quedado bloqueada. */
const MS_DE_ESPERA = 500;
const TABLAS = [
  'outbox',
  'eventos_procesados',
  'historial_bicicletas',
  'anclajes',
  'bicicletas',
  'estaciones',
];

/** Redis en memoria: así se ve si la baja borra el catálogo de cercanas. */
const cacheRedis = new Map<string, string>();
const clienteRedisPruebas: ClienteRedisPort = {
  get: (clave) => Promise.resolve(cacheRedis.get(clave) ?? null),
  set: (clave, valor) => {
    cacheRedis.set(clave, valor);
    return Promise.resolve();
  },
  del: (clave) => {
    cacheRedis.delete(clave);
    return Promise.resolve();
  },
};

/**
 * Editar y dar de baja estaciones (E3-109), contra la base de datos de
 * pruebas. Un test por escenario Gherkin, más los errores y la concurrencia.
 */
describe('Edición y baja de estaciones (E3-109, pruebas backend)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  /** Tokens firmados una vez, para que las peticiones se encadenen sin await. */
  const tokens = { gestor: '', otroGestor: '', usuario: '' };

  function firmar(rol: RolToken, gestorId: string) {
    const contenido: ContenidoToken = { sub: `${rol}-1`, rol, gestorId };
    return app.get(JwtService).signAsync(contenido, {
      secret: SECRETO,
      algorithm: ALGORITMO_TOKEN,
      issuer: EMISOR_TOKEN,
      audience: AUDIENCIA_TOKEN,
      expiresIn: 600,
    });
  }

  const bearer = (token: string) => `Bearer ${token}`;

  async function darDeAltaEstacion(
    cambios: Partial<{ latitud: number; longitud: number }> = {},
  ): Promise<EstacionResponseDto> {
    const respuesta = await request(app.getHttpServer())
      .post('/estaciones')
      .set('Authorization', bearer(tokens.gestor))
      .send({
        nombre: 'Calle Mayor, 1',
        codigoPostal: '30001',
        latitud: 37.98,
        longitud: -1.13,
        capacidad: 2,
        ...cambios,
      })
      .expect(HttpStatus.CREATED);
    return respuesta.body as EstacionResponseDto;
  }

  const darDeAltaBici = (estacionId: string) =>
    request(app.getHttpServer())
      .post('/bicicletas')
      .set('Authorization', bearer(tokens.gestor))
      .send({ estacionId, modelo: 'Urbana 3' });

  const editar = (estacionId: string, cuerpo: object, token = tokens.gestor) =>
    request(app.getHttpServer())
      .patch(`/estaciones/${estacionId}`)
      .set('Authorization', bearer(token))
      .send(cuerpo);

  const darDeBaja = (estacionId: string, token = tokens.gestor) =>
    request(app.getHttpServer())
      .delete(`/estaciones/${estacionId}`)
      .set('Authorization', bearer(token));

  async function cercanas(): Promise<string[]> {
    const respuesta = await request(app.getHttpServer())
      .get('/estaciones/cercanas')
      .query({ latitud: 37.98, longitud: -1.13 })
      .set('Authorization', bearer(tokens.usuario))
      .expect(HttpStatus.OK);
    return (respuesta.body as { id: string }[]).map((estacion) => estacion.id);
  }

  const filaEstacion = (id: string) =>
    dataSource.getRepository(EstacionEntity).findOneByOrFail({ id });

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
    tokens.gestor = await firmar('GESTOR', GESTOR_ID);
    tokens.otroGestor = await firmar('GESTOR', OTRO_GESTOR_ID);
    tokens.usuario = await firmar('USUARIO', GESTOR_ID);
  });

  beforeEach(async () => {
    cacheRedis.clear();
    await vaciarTablas(dataSource, TABLAS);
  });

  afterAll(async () => {
    if (app !== undefined) {
      await app.close();
    }
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
  });

  describe('Escenario: Editar una estación', () => {
    it('PATCH con una nueva dirección responde 200 con la estación actualizada y la guarda', async () => {
      const estacion = await darDeAltaEstacion();

      const respuesta = await editar(estacion.id, {
        nombre: 'Plaza de la Cruz, 2',
        codigoPostal: '30002',
      }).expect(HttpStatus.OK);

      expect(respuesta.body).toEqual({
        ...estacion,
        nombre: 'Plaza de la Cruz, 2',
        codigoPostal: '30002',
      });
      expect(await filaEstacion(estacion.id)).toMatchObject({
        nombre: 'Plaza de la Cruz, 2',
        codigoPostal: '30002',
      });
    });

    it('cambia las coordenadas y conserva los anclajes', async () => {
      const estacion = await darDeAltaEstacion();

      await editar(estacion.id, { latitud: 37.99, longitud: -1.12 }).expect(
        HttpStatus.OK,
      );

      expect(await filaEstacion(estacion.id)).toMatchObject({
        latitud: 37.99,
        longitud: -1.12,
      });
      expect(
        await dataSource
          .getRepository(AnclajeEntity)
          .countBy({ estacion: { id: estacion.id } }),
      ).toBe(2);
    });

    it('responde 409 ESTACION_DUPLICADA si queda a menos de 50 m de otra suya', async () => {
      const estacion = await darDeAltaEstacion();
      await darDeAltaEstacion({ latitud: 38.1 });

      const respuesta = await editar(estacion.id, { latitud: 38.1 }).expect(
        HttpStatus.CONFLICT,
      );

      expect(respuesta.body).toMatchObject({ codigo: 'ESTACION_DUPLICADA' });
    });

    it.each([
      [{ capacidad: 20 }, 'VALIDACION'],
      [{ nombre: '' }, 'VALIDACION'],
      [{ latitud: 'norte' }, 'VALIDACION'],
      [{ latitud: 91 }, 'COORDENADAS_NO_VALIDAS'],
    ])('con %o responde 400 %s y no cambia nada', async (cuerpo, codigo) => {
      const estacion = await darDeAltaEstacion();

      const respuesta = await editar(estacion.id, cuerpo).expect(
        HttpStatus.BAD_REQUEST,
      );

      expect(respuesta.body).toMatchObject({ codigo });
      expect(await filaEstacion(estacion.id)).toMatchObject({
        nombre: 'Calle Mayor, 1',
        latitud: 37.98,
        capacidad: 2,
      });
    });
  });

  describe('Escenario: Baja de una estación vacía', () => {
    it('DELETE deja la estación en BAJA y responde 200 con ella', async () => {
      const estacion = await darDeAltaEstacion();

      const respuesta = await darDeBaja(estacion.id).expect(HttpStatus.OK);

      expect(respuesta.body).toEqual({ ...estacion, estado: 'BAJA' });
      expect((await filaEstacion(estacion.id)).estado).toBe('BAJA');
    });

    it('deja de aparecer en las estaciones cercanas, aunque estuvieran en la caché', async () => {
      const estacion = await darDeAltaEstacion();
      // La primera consulta guarda el catálogo del gestor en Redis
      expect(await cercanas()).toEqual([estacion.id]);

      await darDeBaja(estacion.id).expect(HttpStatus.OK);

      expect(await cercanas()).toEqual([]);
    });

    it('ya no admite bicis: el alta responde 409 ESTACION_DADA_DE_BAJA', async () => {
      const estacion = await darDeAltaEstacion();
      await darDeBaja(estacion.id).expect(HttpStatus.OK);

      const respuesta = await darDeAltaBici(estacion.id);

      expect(respuesta.status).toBe(HttpStatus.CONFLICT);
      expect(respuesta.body).toMatchObject({ codigo: 'ESTACION_DADA_DE_BAJA' });
    });

    it('no se puede editar ni dar de baja otra vez: 409 ESTACION_DADA_DE_BAJA', async () => {
      const estacion = await darDeAltaEstacion();
      await darDeBaja(estacion.id).expect(HttpStatus.OK);

      const edicion = await editar(estacion.id, { nombre: 'Otra calle' });
      const otraBaja = await darDeBaja(estacion.id);

      expect(edicion.status).toBe(HttpStatus.CONFLICT);
      expect(edicion.body).toMatchObject({ codigo: 'ESTACION_DADA_DE_BAJA' });
      expect(otraBaja.status).toBe(HttpStatus.CONFLICT);
      expect(otraBaja.body).toMatchObject({ codigo: 'ESTACION_DADA_DE_BAJA' });
    });

    it('se puede dar de alta otra estación en el mismo sitio', async () => {
      const estacion = await darDeAltaEstacion();
      await darDeBaja(estacion.id).expect(HttpStatus.OK);

      await darDeAltaEstacion();
    });
  });

  describe('Escenario: Baja de una estación con bicis', () => {
    it('DELETE responde 409 con el mensaje «Solo se puede dar de baja una estación vacía»', async () => {
      const estacion = await darDeAltaEstacion();
      await darDeAltaBici(estacion.id).expect(HttpStatus.CREATED);

      const respuesta = await darDeBaja(estacion.id).expect(
        HttpStatus.CONFLICT,
      );

      expect(respuesta.body).toEqual({
        codigo: 'ESTACION_NO_VACIA',
        mensaje: 'Solo se puede dar de baja una estación vacía',
      });
      expect((await filaEstacion(estacion.id)).estado).toBe('ACTIVA');
    });
  });

  describe('aislamiento y acceso', () => {
    it('la estación de otro gestor responde 404 y no cambia', async () => {
      const estacion = await darDeAltaEstacion();

      const edicion = await editar(
        estacion.id,
        { nombre: 'Otra calle' },
        tokens.otroGestor,
      );
      const baja = await darDeBaja(estacion.id, tokens.otroGestor);

      expect(edicion.status).toBe(HttpStatus.NOT_FOUND);
      expect(baja.status).toBe(HttpStatus.NOT_FOUND);
      expect(baja.body).toMatchObject({ codigo: 'ESTACION_NO_ENCONTRADA' });
      expect(await filaEstacion(estacion.id)).toMatchObject({
        nombre: 'Calle Mayor, 1',
        estado: 'ACTIVA',
      });
    });

    it('una estación que no existe responde 404', async () => {
      const respuesta = await darDeBaja(NO_EXISTE).expect(HttpStatus.NOT_FOUND);

      expect(respuesta.body).toMatchObject({
        codigo: 'ESTACION_NO_ENCONTRADA',
      });
    });

    it('un id que no es un UUID responde 400', async () => {
      await darDeBaja('no-es-un-uuid').expect(HttpStatus.BAD_REQUEST);
      await editar('no-es-un-uuid', {}).expect(HttpStatus.BAD_REQUEST);
    });

    it('sin token responde 401', async () => {
      await request(app.getHttpServer())
        .delete(`/estaciones/${NO_EXISTE}`)
        .expect(HttpStatus.UNAUTHORIZED);
      await request(app.getHttpServer())
        .patch(`/estaciones/${NO_EXISTE}`)
        .send({ nombre: 'Otra calle' })
        .expect(HttpStatus.UNAUTHORIZED);
    });

    it('un usuario que no es gestor responde 403', async () => {
      const estacion = await darDeAltaEstacion();

      await request(app.getHttpServer())
        .delete(`/estaciones/${estacion.id}`)
        .set('Authorization', bearer(tokens.usuario))
        .expect(HttpStatus.FORBIDDEN);
      await request(app.getHttpServer())
        .patch(`/estaciones/${estacion.id}`)
        .set('Authorization', bearer(tokens.usuario))
        .send({ nombre: 'Otra calle' })
        .expect(HttpStatus.FORBIDDEN);
    });
  });

  /**
   * Bloquea la estación con una transacción de la prueba, lanza la petición y
   * mira si se queda esperando. Una petición que lee la estación con
   * `SELECT ... FOR UPDATE` no puede seguir hasta que la prueba la suelta; una
   * que la lee sin bloquear terminaría enseguida y podría pisar a otra.
   */
  async function esperaAlBloqueo(estacionId: string, peticion: request.Test) {
    const otraTransaccion = dataSource.createQueryRunner();
    await otraTransaccion.connect();
    await otraTransaccion.startTransaction();
    await otraTransaccion.query(
      'SELECT id FROM estaciones WHERE id = $1 FOR UPDATE',
      [estacionId],
    );
    let terminada = false;
    const enCurso = peticion.then((respuesta) => {
      terminada = true;
      return respuesta;
    });

    await new Promise((resolver) => {
      setTimeout(resolver, MS_DE_ESPERA);
    });
    const esperaba = !terminada;
    await otraTransaccion.commitTransaction();
    await otraTransaccion.release();

    return { esperaba, respuesta: await enCurso };
  }

  // Si dos operaciones leen la estación a la vez y las dos la guardan entera,
  // la segunda borra lo que hizo la primera (por ejemplo, la bici de un
  // anclaje). Por eso todas las que la cambian esperan a tenerla bloqueada.
  describe('las operaciones que cambian la estación la bloquean hasta terminar', () => {
    it.each([
      [
        'editarla',
        (id: string) => editar(id, { nombre: 'Plaza de la Cruz, 2' }),
      ],
      ['darla de baja', (id: string) => darDeBaja(id)],
      [
        'cambiar el estado de un anclaje (E3-110)',
        (id: string) =>
          request(app.getHttpServer())
            .patch(`/estaciones/${id}/anclajes/1`)
            .set('Authorization', bearer(tokens.gestor))
            .send({ estado: 'AVERIADO' }),
      ],
    ])(
      '%s espera a que otra transacción suelte la estación',
      async (_, peticion) => {
        const estacion = await darDeAltaEstacion();

        const { esperaba, respuesta } = await esperaAlBloqueo(
          estacion.id,
          peticion(estacion.id),
        );

        expect(esperaba).toBe(true);
        expect(respuesta.status).toBe(HttpStatus.OK);
      },
    );
  });
});
