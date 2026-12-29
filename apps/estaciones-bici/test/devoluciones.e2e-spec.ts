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
  DatosBicicletaAlquilada,
  DatosLiberarAnclaje,
  EMISOR_TOKEN,
  EVENTOS_INTEGRACION,
  RUTA_INTERNA_DEVOLUCIONES,
} from '@app/contratos';
import { EventBusPort } from '@app/shared';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import { DataSource } from 'typeorm';
import { BicicletaResponseDto } from '../src/bicicletas/api/dto/bici-response.dto';
import { PasoPorEstacionResponseDto } from '../src/bicicletas/api/dto/paso-por-estacion-response.dto';
import { EstadoBici } from '../src/bicicletas/dominio/estado-bici';
import { configurarApp } from '../src/configurar-app';
import { EstacionesBiciModule } from '../src/estaciones-bici.module';
import { AnclajesEstacionResponseDto } from '../src/estaciones/api/dto/anclajes-estacion-response.dto';
import { BusEventosEnMemoria } from './bus-eventos-en-memoria';

const SECRETO = 'secreto-solo-para-las-pruebas-de-devoluciones';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const USUARIO_ID = '3d5f7a91-2b4c-4d6e-8f01-23456789abcd';
const TABLAS = [
  'devoluciones',
  'outbox',
  'eventos_procesados',
  'historial_bicicletas',
  'anclajes',
  'bicicletas',
  'estaciones',
];

/**
 * La parte de estaciones-bici de devolver una bici (E3-72): la ruta interna que
 * llama prestamos y la compensación `LiberarAnclaje`, contra la base de pruebas.
 */
describe('Ocupar un anclaje al devolver una bici (E3-72, pruebas backend)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let bus: BusEventosEnMemoria;
  let estacionesCreadas: number;

  function token(contenido: ContenidoToken): Promise<string> {
    return app.get(JwtService).signAsync(contenido, {
      secret: SECRETO,
      algorithm: ALGORITMO_TOKEN,
      issuer: EMISOR_TOKEN,
      audience: AUDIENCIA_TOKEN,
      expiresIn: 60,
    });
  }

  const tokenGestor = (gestorId = GESTOR_ID) =>
    token({ sub: 'gestor-1', rol: 'GESTOR', gestorId });
  const tokenUsuario = (gestorId = GESTOR_ID) =>
    token({ sub: USUARIO_ID, rol: 'USUARIO', gestorId });

  async function darDeAltaEstacion(capacidad: number): Promise<string> {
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

  async function darDeAltaBici(estacionId: string): Promise<string> {
    const respuesta = await request(app.getHttpServer())
      .post('/bicicletas')
      .set('Authorization', `Bearer ${await tokenGestor()}`)
      .send({ estacionId, modelo: 'Urbana 3' })
      .expect(HttpStatus.CREATED);
    return (respuesta.body as BicicletaResponseDto).id;
  }

  /** Lo que hace prestamos al alquilar: la bici pasa a ALQUILADA. */
  async function alquilar(bicicletaId: string): Promise<void> {
    await bus.entregar(
      EVENTOS_INTEGRACION.BICICLETA_ALQUILADA,
      crearEventoIntegracion<DatosBicicletaAlquilada>({
        tipo: EVENTOS_INTEGRACION.BICICLETA_ALQUILADA,
        datos: {
          alquilerId: randomUUID(),
          bicicletaId,
          usuarioId: USUARIO_ID,
          gestorId: GESTOR_ID,
        },
      }),
    );
  }

  /** Una bici alquilada de una estación de 1 anclaje, que queda libre. */
  async function biciAlquilada(): Promise<string> {
    const bici = await darDeAltaBici(await darDeAltaEstacion(1));
    await alquilar(bici);
    return bici;
  }

  async function ocupar(cuerpo: object, autorizacion?: string) {
    return request(app.getHttpServer())
      .post(RUTA_INTERNA_DEVOLUCIONES)
      .set('Authorization', autorizacion ?? `Bearer ${await tokenUsuario()}`)
      .send(cuerpo);
  }

  const cuerpoDe = (
    bicicletaId: string,
    estacionId: string,
    averiada = false,
    intentoId: string = randomUUID(),
  ) => ({
    intentoId,
    alquilerId: randomUUID(),
    bicicletaId,
    estacionId,
    averiada,
  });

  async function bicisAncladas(estacionId: string) {
    const respuesta = await request(app.getHttpServer())
      .get(`/estaciones/${estacionId}/anclajes`)
      .set('Authorization', `Bearer ${await tokenGestor()}`)
      .expect(HttpStatus.OK);
    const { anclajes } = respuesta.body as AnclajesEstacionResponseDto;
    return anclajes.map((anclaje) => anclaje.bicicletaId);
  }

  async function historial(bicicletaId: string) {
    const respuesta = await request(app.getHttpServer())
      .get(`/bicicletas/${bicicletaId}/historial`)
      .set('Authorization', `Bearer ${await tokenGestor()}`)
      .expect(HttpStatus.OK);
    return respuesta.body as PasoPorEstacionResponseDto[];
  }

  /** La compensación que guarda prestamos para un intento. */
  function liberarAnclaje(
    intentoId: string,
    bicicletaId: string,
    estacionId: string,
  ) {
    return crearEventoIntegracion<DatosLiberarAnclaje>({
      tipo: EVENTOS_INTEGRACION.LIBERAR_ANCLAJE,
      datos: {
        intentoId,
        alquilerId: randomUUID(),
        bicicletaId,
        estacionId,
        gestorId: GESTOR_ID,
      },
    });
  }

  async function estadoDe(bicicletaId: string): Promise<string> {
    const [{ estado }]: { estado: string }[] = await dataSource.query(
      'SELECT estado FROM bicicletas WHERE id = $1',
      [bicicletaId],
    );
    return estado;
  }

  async function tiposEnOutbox(): Promise<string[]> {
    const filas: { tipo: string }[] = await dataSource.query(
      'SELECT tipo FROM outbox ORDER BY secuencia',
    );
    return filas.map((fila) => fila.tipo);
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
  });

  beforeEach(async () => {
    estacionesCreadas = 0;
    await vaciarTablas(dataSource, TABLAS);
  });

  afterAll(async () => {
    await app.close();
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
  });

  it('200: devuelve en otra estación, la bici queda DISPONIBLE y anclada en B', async () => {
    const bici = await biciAlquilada();
    const estacionB = await darDeAltaEstacion(2);

    const respuesta = await ocupar(cuerpoDe(bici, estacionB));

    expect(respuesta.status).toBe(HttpStatus.OK);
    expect(respuesta.body).toMatchObject({
      id: bici,
      estado: EstadoBici.DISPONIBLE,
    });
    expect(await bicisAncladas(estacionB)).toContain(bici);
    const pasos = await historial(bici);
    expect(pasos.at(-1)?.estacionId).toBe(estacionB);
  });

  it('200: una bici averiada queda NO_DISPONIBLE', async () => {
    const bici = await biciAlquilada();

    const respuesta = await ocupar(
      cuerpoDe(bici, await darDeAltaEstacion(1), true),
    );

    expect(respuesta.status).toBe(HttpStatus.OK);
    expect(respuesta.body).toMatchObject({ estado: EstadoBici.NO_DISPONIBLE });
  });

  it('200: si ocupa el último hueco guarda también EstacionLlena (E3-112)', async () => {
    const bici = await biciAlquilada();
    const estacion = await darDeAltaEstacion(1);
    await vaciarTablas(dataSource, ['outbox']);

    const respuesta = await ocupar(cuerpoDe(bici, estacion));

    expect(respuesta.status).toBe(HttpStatus.OK);
    expect(await bicisAncladas(estacion)).toEqual([bici]);
    expect(await tiposEnOutbox()).toEqual([
      EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO,
      EVENTOS_INTEGRACION.ESTACION_LLENA,
    ]);
  });

  it('409: con la estación llena responde ESTACION_LLENA y guarda EstacionLlena', async () => {
    const bici = await biciAlquilada();
    const llena = await darDeAltaEstacion(1);
    await darDeAltaBici(llena);
    await vaciarTablas(dataSource, ['outbox']);

    const respuesta = await ocupar(cuerpoDe(bici, llena));

    expect(respuesta.status).toBe(HttpStatus.CONFLICT);
    expect(respuesta.body).toEqual({
      codigo: 'ESTACION_LLENA',
      mensaje: 'La estación está llena',
    });
    expect(await tiposEnOutbox()).toEqual([EVENTOS_INTEGRACION.ESTACION_LLENA]);
    expect(await bicisAncladas(llena)).not.toContain(bici);
  });

  it('409: no devuelve una bici que no está alquilada', async () => {
    const estacion = await darDeAltaEstacion(2);
    const bici = await darDeAltaBici(estacion);

    const respuesta = await ocupar(cuerpoDe(bici, estacion));

    expect(respuesta.status).toBe(HttpStatus.CONFLICT);
    expect(respuesta.body).toMatchObject({ codigo: 'BICICLETA_NO_ALQUILADA' });
  });

  it('404: un usuario de otro gestor no puede devolver la bici', async () => {
    const bici = await biciAlquilada();
    const estacion = await darDeAltaEstacion(1);

    const respuesta = await ocupar(
      cuerpoDe(bici, estacion),
      `Bearer ${await tokenUsuario(OTRO_GESTOR_ID)}`,
    );

    expect(respuesta.status).toBe(HttpStatus.NOT_FOUND);
    expect(respuesta.body).toMatchObject({ codigo: 'BICICLETA_NO_ENCONTRADA' });
  });

  it('403: un gestor no puede usar la ruta interna', async () => {
    const respuesta = await ocupar(
      cuerpoDe(randomUUID(), randomUUID()),
      `Bearer ${await tokenGestor()}`,
    );

    expect(respuesta.status).toBe(HttpStatus.FORBIDDEN);
  });

  it('400: valida el cuerpo', async () => {
    const respuesta = await ocupar({ bicicletaId: 'no-es-uuid' });

    expect(respuesta.status).toBe(HttpStatus.BAD_REQUEST);
  });

  it('400: sin id de intento', async () => {
    const bici = await biciAlquilada();

    const respuesta = await ocupar({
      alquilerId: randomUUID(),
      bicicletaId: bici,
      estacionId: await darDeAltaEstacion(1),
      averiada: false,
    });

    expect(respuesta.status).toBe(HttpStatus.BAD_REQUEST);
  });

  it('LiberarAnclaje deshace la devolución una sola vez y borra su paso del histórico', async () => {
    const bici = await biciAlquilada();
    const estacion = await darDeAltaEstacion(1);
    const pasosAntes = (await historial(bici)).length;
    const intentoId = randomUUID();
    await ocupar(cuerpoDe(bici, estacion, false, intentoId)).then((r) =>
      expect(r.status).toBe(HttpStatus.OK),
    );
    const evento = liberarAnclaje(intentoId, bici, estacion);

    await bus.entregar(EVENTOS_INTEGRACION.LIBERAR_ANCLAJE, evento);
    await bus.entregar(EVENTOS_INTEGRACION.LIBERAR_ANCLAJE, evento);

    expect(await bicisAncladas(estacion)).toEqual([null]);
    expect(await estadoDe(bici)).toBe(EstadoBici.ALQUILADA);
    expect(await historial(bici)).toHaveLength(pasosAntes);
    const procesados: unknown[] = await dataSource.query(
      'SELECT 1 FROM eventos_procesados WHERE id_evento = $1',
      [evento.idEvento],
    );
    expect(procesados).toHaveLength(1);
  });

  it('el LiberarAnclaje de un intento fallido no suelta la bici que ancló el reintento', async () => {
    // Intento 1 da 503 en prestamos (su respuesta se pierde, por ejemplo) y
    // guarda LiberarAnclaje; el usuario reintenta en la misma estación y le
    // va bien; después llega la compensación del intento 1.
    const bici = await biciAlquilada();
    const estacion = await darDeAltaEstacion(1);
    const intento1 = randomUUID();
    const intento2 = randomUUID();
    await ocupar(cuerpoDe(bici, estacion, false, intento2)).then((r) =>
      expect(r.status).toBe(HttpStatus.OK),
    );

    await bus.entregar(
      EVENTOS_INTEGRACION.LIBERAR_ANCLAJE,
      liberarAnclaje(intento1, bici, estacion),
    );

    expect(await bicisAncladas(estacion)).toEqual([bici]);
    expect(await estadoDe(bici)).toBe(EstadoBici.DISPONIBLE);
    expect((await historial(bici)).at(-1)?.estacionId).toBe(estacion);
  });

  it('409: si la compensación llegó antes, la petición tardía de ese intento se rechaza', async () => {
    const bici = await biciAlquilada();
    const estacion = await darDeAltaEstacion(1);
    const intentoId = randomUUID();
    await bus.entregar(
      EVENTOS_INTEGRACION.LIBERAR_ANCLAJE,
      liberarAnclaje(intentoId, bici, estacion),
    );

    const respuesta = await ocupar(cuerpoDe(bici, estacion, false, intentoId));

    expect(respuesta.status).toBe(HttpStatus.CONFLICT);
    expect(respuesta.body).toMatchObject({ codigo: 'DEVOLUCION_ANULADA' });
    expect(await bicisAncladas(estacion)).toEqual([null]);
    expect(await estadoDe(bici)).toBe(EstadoBici.ALQUILADA);
  });
});
