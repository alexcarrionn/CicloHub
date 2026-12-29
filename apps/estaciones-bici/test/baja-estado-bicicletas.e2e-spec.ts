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
  EMISOR_TOKEN,
  EVENTOS_INTEGRACION,
} from '@app/contratos';
import { MensajeOutboxEntity } from '@app/persistencia';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import { EventBusPort } from '@app/shared';
import { DataSource } from 'typeorm';
import { BicicletaResponseDto } from '../src/bicicletas/api/dto/bici-response.dto';
import { EstadoBici } from '../src/bicicletas/dominio/estado-bici';
import { BicicletaEntity } from '../src/bicicletas/infraestructura/bicicleta.entity';
import { configurarApp } from '../src/configurar-app';
import { EstacionesBiciModule } from '../src/estaciones-bici.module';
import { AnclajesEstacionResponseDto } from '../src/estaciones/api/dto/anclajes-estacion-response.dto';
import { ClienteRedisPort } from '../src/estaciones/infraestructura/cliente-redis.port';
import { BusEventosEnMemoria } from './bus-eventos-en-memoria';
import { ClienteRedisDePrueba } from './cliente-redis-de-prueba';

const SECRETO = 'secreto-solo-para-las-pruebas-de-api';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const MOTIVO = 'Cuadro partido';
const TABLAS = [
  'outbox',
  'eventos_procesados',
  'historial_bicicletas',
  'anclajes',
  'bicicletas',
  'estaciones',
];

/**
 * Baja de bicis y cambio de estado por el gestor (E3-111), contra la base de
 * datos de pruebas. Un test por escenario Gherkin y uno de aislamiento entre
 * gestores.
 */
describe('Baja y cambio de estado de bicis (E3-111, pruebas backend)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let bus: BusEventosEnMemoria;
  let estacionId: string;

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

  async function darDeAltaBici(): Promise<string> {
    const respuesta = await request(app.getHttpServer())
      .post('/bicicletas')
      .set('Authorization', `Bearer ${await tokenGestor()}`)
      .send({ estacionId, modelo: 'Urbana 3' })
      .expect(HttpStatus.CREATED);
    return (respuesta.body as BicicletaResponseDto).id;
  }

  /** Llega de prestamos que un usuario ha alquilado la bici. */
  function alquilar(bicicletaId: string): Promise<void> {
    return bus.entregar(
      EVENTOS_INTEGRACION.BICICLETA_ALQUILADA,
      crearEventoIntegracion<DatosBicicletaAlquilada>({
        tipo: EVENTOS_INTEGRACION.BICICLETA_ALQUILADA,
        ocurridoEn: new Date(),
        datos: {
          alquilerId: randomUUID(),
          bicicletaId,
          usuarioId: randomUUID(),
          gestorId: GESTOR_ID,
        },
      }),
    );
  }

  /** Un transportista se la lleva: deja libre su anclaje. */
  async function recoger(bicicletaId: string): Promise<void> {
    await request(app.getHttpServer())
      .post(`/bicicletas/${bicicletaId}/recogida`)
      .set('Authorization', `Bearer ${await tokenGestor()}`)
      .send({ estacionId })
      .expect(HttpStatus.OK);
  }

  /** Se cambia en la tabla, para no depender de una devolución averiada (E3-72). */
  async function averiar(bicicletaId: string): Promise<void> {
    await dataSource
      .getRepository(BicicletaEntity)
      .update({ id: bicicletaId }, { estado: EstadoBici.NO_DISPONIBLE });
  }

  async function darDeBaja(bicicletaId: string, gestorId = GESTOR_ID) {
    return request(app.getHttpServer())
      .delete(`/bicicletas/${bicicletaId}`)
      .set('Authorization', `Bearer ${await tokenGestor(gestorId)}`)
      .send({ motivo: MOTIVO });
  }

  async function cambiarEstado(bicicletaId: string, gestorId = GESTOR_ID) {
    return request(app.getHttpServer())
      .patch(`/bicicletas/${bicicletaId}/estado`)
      .set('Authorization', `Bearer ${await tokenGestor(gestorId)}`)
      .send({ estado: EstadoBici.DISPONIBLE });
  }

  const guardada = (bicicletaId: string) =>
    dataSource
      .getRepository(BicicletaEntity)
      .findOneByOrFail({ id: bicicletaId });

  /** Mensajes del Outbox de la bici, en el orden en que se publicarán. */
  const mensajesDe = (bicicletaId: string) =>
    dataSource
      .getRepository(MensajeOutboxEntity)
      .find({ where: { clave: bicicletaId }, order: { secuencia: 'ASC' } });

  /** Id de la bici que hay en cada anclaje, o `null` si está libre. */
  async function bicisAncladas() {
    const respuesta = await request(app.getHttpServer())
      .get(`/estaciones/${estacionId}/anclajes`)
      .set('Authorization', `Bearer ${await tokenGestor()}`)
      .expect(HttpStatus.OK);
    const { anclajes } = respuesta.body as AnclajesEstacionResponseDto;
    return anclajes.map((anclaje) => anclaje.bicicletaId);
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
    estacionId = (respuesta.body as { id: string }).id;
  });

  afterAll(async () => {
    await app?.close();
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
  });

  it('Escenario: Bici reparada. PATCH con DISPONIBLE la deja lista para alquilar y publica EstadoBicicletaCambiado', async () => {
    const bici = await darDeAltaBici();
    await averiar(bici);

    const respuesta = await cambiarEstado(bici);

    expect(respuesta.status).toBe(HttpStatus.OK);
    expect(respuesta.body).toMatchObject({
      id: bici,
      estado: EstadoBici.DISPONIBLE,
    });
    expect((await guardada(bici)).estado).toBe(EstadoBici.DISPONIBLE);
    // El primer mensaje es el del alta
    const [, cambio] = await mensajesDe(bici);
    expect(cambio.payload).toMatchObject({
      tipo: EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO,
      datos: {
        bicicletaId: bici,
        gestorId: GESTOR_ID,
        estadoAnterior: EstadoBici.NO_DISPONIBLE,
        estadoNuevo: EstadoBici.DISPONIBLE,
      },
    });
    await alquilar(bici);
    expect((await guardada(bici)).estado).toBe(EstadoBici.ALQUILADA);
  });

  it('Escenario: Baja de una bicicleta. DELETE la deja en BAJA con la fecha y el motivo, libera su anclaje y publica BicicletaDadaDeBaja', async () => {
    const bici = await darDeAltaBici();
    const antes = Date.now();

    const respuesta = await darDeBaja(bici);

    expect(respuesta.status).toBe(HttpStatus.OK);
    expect(respuesta.body).toMatchObject({
      id: bici,
      estado: EstadoBici.BAJA,
      motivoBaja: MOTIVO,
    });
    const fila = await guardada(bici);
    expect(fila.estado).toBe(EstadoBici.BAJA);
    expect(fila.motivoBaja).toBe(MOTIVO);
    expect(fila.fechaBaja?.getTime()).toBeGreaterThanOrEqual(antes);
    expect(fila.fechaBaja?.getTime()).toBeLessThanOrEqual(Date.now());
    expect(await bicisAncladas()).toEqual([null]);
    // El primer mensaje es el del alta
    const [, cambio, baja] = await mensajesDe(bici);
    expect(cambio.payload).toMatchObject({
      tipo: EVENTOS_INTEGRACION.ESTADO_BICICLETA_CAMBIADO,
      datos: { estadoNuevo: EstadoBici.BAJA },
    });
    expect(baja.tipo).toBe(EVENTOS_INTEGRACION.BICICLETA_DADA_DE_BAJA);
    // toEqual falla si sobra algún campo: el motivo no se publica
    expect((baja.payload as { datos: unknown }).datos).toEqual({
      bicicletaId: bici,
      gestorId: GESTOR_ID,
    });
  });

  it('Escenario: Bici alquilada. Darla de baja o cambiar su estado responde 409 «La bicicleta está en uso»', async () => {
    const bici = await darDeAltaBici();
    await alquilar(bici);

    const respuestas = [await darDeBaja(bici), await cambiarEstado(bici)];

    respuestas.forEach((respuesta) => {
      expect(respuesta.status).toBe(HttpStatus.CONFLICT);
      expect(respuesta.body).toEqual({
        codigo: 'BICICLETA_EN_USO',
        mensaje: 'La bicicleta está en uso',
      });
    });
    expect((await guardada(bici)).estado).toBe(EstadoBici.ALQUILADA);
  });

  it('Baja repetida: responde 409 y no cambia ni la bici ni el Outbox', async () => {
    const bici = await darDeAltaBici();
    await darDeBaja(bici);
    const biciAntes = await guardada(bici);
    const mensajesAntes = await mensajesDe(bici);

    const respuesta = await darDeBaja(bici);

    expect(respuesta.status).toBe(HttpStatus.CONFLICT);
    expect(respuesta.body).toMatchObject({ codigo: 'BICICLETA_DADA_DE_BAJA' });
    // Conserva la fecha y el motivo de la primera baja
    expect(await guardada(bici)).toEqual(biciAntes);
    expect(await mensajesDe(bici)).toEqual(mensajesAntes);
  });

  it('Reparar una bici NO_DISPONIBLE sin anclaje: responde 409 y no cambia ni la bici ni el Outbox', async () => {
    const bici = await darDeAltaBici();
    await recoger(bici);
    await averiar(bici);
    const biciAntes = await guardada(bici);
    const mensajesAntes = await mensajesDe(bici);

    const respuesta = await cambiarEstado(bici);

    expect(respuesta.status).toBe(HttpStatus.CONFLICT);
    expect(respuesta.body).toMatchObject({ codigo: 'BICICLETA_NO_ANCLADA' });
    expect(biciAntes.estado).toBe(EstadoBici.NO_DISPONIBLE);
    expect(await guardada(bici)).toEqual(biciAntes);
    expect(await mensajesDe(bici)).toEqual(mensajesAntes);
  });

  it('Aislamiento: la bici de otro gestor responde 404 y no cambia', async () => {
    const bici = await darDeAltaBici();
    await averiar(bici);
    const antes = await guardada(bici);

    const respuestas = [
      await darDeBaja(bici, OTRO_GESTOR_ID),
      await cambiarEstado(bici, OTRO_GESTOR_ID),
    ];

    respuestas.forEach((respuesta) => {
      expect(respuesta.status).toBe(HttpStatus.NOT_FOUND);
      expect(respuesta.body).toMatchObject({
        codigo: 'BICICLETA_NO_ENCONTRADA',
      });
    });
    expect(await guardada(bici)).toEqual(antes);
    expect(await bicisAncladas()).toEqual([bici]);
  });
});
