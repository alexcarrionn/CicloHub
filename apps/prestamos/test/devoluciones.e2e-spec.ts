import { randomUUID } from 'node:crypto';
import { createServer, IncomingMessage, Server } from 'node:http';
import { AddressInfo } from 'node:net';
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
  EVENTOS_INTEGRACION,
  RUTA_INTERNA_DEVOLUCIONES,
  SolicitudOcuparAnclaje,
} from '@app/contratos';
import { EventBusPort } from '@app/shared';
import { MensajeOutboxEntity } from '@app/persistencia';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import { DataSource, IsNull } from 'typeorm';
import { DevolucionResponseDto } from '../src/alquileres/api/dto/devolucion-response.dto';
import { Reloj } from '../src/alquileres/aplicacion/reloj';
import { MINUTOS_EXTRA_ESTACION_LLENA } from '../src/alquileres/dominio/alquiler';
import { EstadoBicicletaAlquilable } from '../src/alquileres/dominio/estado-bicicleta-alquilable';
import { AlquilerEntity } from '../src/alquileres/infraestructura/alquiler.entity';
import { BicicletaAlquilableEntity } from '../src/alquileres/infraestructura/bicicleta-alquilable.entity';
import { configurarApp } from '../src/configurar-app';
import { PrestamosModule } from '../src/prestamos.module';

const SECRETO = 'secreto-pruebas-devoluciones-api-con-32-bytes';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const USUARIO_ID = '3b241101-e2bb-4255-8caf-4136c566a962';
const OTRO_USUARIO_ID = '7f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const BICICLETA_ID = 'c56a4180-65aa-42ec-a945-5fd21dec0538';
const OTRA_BICICLETA_ID = 'd67b5291-76bb-43fd-8a56-6fe32efd1649';
const ESTACION_B = '2a7c1e44-9b0d-4f3e-8c21-5d6e7f8a9b0c';
const INICIO = new Date('2026-12-28T10:00:00.000Z');
const AHORA = new Date('2026-12-28T10:25:00.000Z');
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const TABLAS = [
  'outbox',
  'eventos_procesados',
  'limites_uso',
  'bicicletas_alquilables',
  'alquileres',
];

/** Lo que responde el estaciones-bici falso: estado HTTP y cuerpo. */
interface RespuestaEstaciones {
  estado: number;
  cuerpo: unknown;
}

interface PeticionRecibida {
  ruta: string | undefined;
  autorizacion: string | undefined;
  cuerpo: SolicitudOcuparAnclaje;
}

function leerCuerpo(peticion: IncomingMessage): Promise<string> {
  return new Promise((resolver) => {
    let texto = '';
    peticion.on('data', (trozo: Buffer) => {
      texto += trozo.toString();
    });
    peticion.on('end', () => resolver(texto));
  });
}

/**
 * Devolver una bici (E3-72) contra PostgreSQL de pruebas. estaciones-bici se
 * sustituye por un servidor HTTP falso, así se prueba también el adaptador
 * `fetch` de verdad. La parte de estaciones-bici tiene sus propias pruebas.
 */
describe('POST /alquileres/:id/devolucion (E3-72, pruebas backend)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let jwt: JwtService;
  let estacionesFalso: Server;
  let respuestaEstaciones: RespuestaEstaciones;
  let recibidas: PeticionRecibida[];
  const entornoAnterior = { ...process.env };

  const busFalso: Pick<EventBusPort, 'publish' | 'subscribe'> = {
    publish: () => Promise.resolve(),
    subscribe: () => Promise.resolve(),
  };

  function tokenUsuario(
    usuarioId = USUARIO_ID,
    gestorId = GESTOR_ID,
    rol: ContenidoToken['rol'] = 'USUARIO',
  ): Promise<string> {
    return jwt.signAsync(
      { sub: usuarioId, rol, gestorId },
      {
        secret: SECRETO,
        algorithm: ALGORITMO_TOKEN,
        issuer: EMISOR_TOKEN,
        audience: AUDIENCIA_TOKEN,
        expiresIn: 60,
      },
    );
  }

  /** Un alquiler en curso del usuario. */
  async function alquilerActivo(): Promise<string> {
    const id = randomUUID();
    await dataSource.getRepository(AlquilerEntity).save({
      id,
      bicicletaId: BICICLETA_ID,
      usuarioId: USUARIO_ID,
      gestorId: GESTOR_ID,
      inicio: INICIO,
      fin: null,
    });
    return id;
  }

  async function devolver(
    alquilerId: string,
    cuerpo: object = { estacionId: ESTACION_B },
    acceso?: string,
  ) {
    return request(app.getHttpServer())
      .post(`/alquileres/${alquilerId}/devolucion`)
      .set('Authorization', `Bearer ${acceso ?? (await tokenUsuario())}`)
      .send(cuerpo);
  }

  const leerAlquiler = (id: string) =>
    dataSource.getRepository(AlquilerEntity).findOneByOrFail({ id });

  async function tiposEnOutbox(): Promise<string[]> {
    const mensajes = await dataSource
      .getRepository(MensajeOutboxEntity)
      .find({ order: { secuencia: 'ASC' } });
    return mensajes.map((mensaje) => mensaje.tipo);
  }

  beforeAll(async () => {
    estacionesFalso = createServer((peticion, respuesta) => {
      leerCuerpo(peticion)
        .then((texto) => {
          recibidas.push({
            ruta: peticion.url,
            autorizacion: peticion.headers.authorization,
            cuerpo: JSON.parse(texto) as SolicitudOcuparAnclaje,
          });
          respuesta.writeHead(respuestaEstaciones.estado, {
            'Content-Type': 'application/json',
          });
          respuesta.end(JSON.stringify(respuestaEstaciones.cuerpo));
        })
        .catch(() => respuesta.destroy());
    });
    await new Promise<void>((resolver) => {
      estacionesFalso.listen(0, '127.0.0.1', resolver);
    });
    const { port } = estacionesFalso.address() as AddressInfo;

    process.env.ESTACIONES_BICI_URL = `http://127.0.0.1:${port}`;
    process.env.DATABASE_URL = urlBaseDePruebas('DATABASE_URL_PRESTAMOS');
    process.env.JWT_SECRET = SECRETO;
    const modulo = await Test.createTestingModule({
      imports: [PrestamosModule],
    })
      .overrideProvider(EventBusPort)
      .useValue(busFalso)
      .overrideProvider(Reloj)
      .useValue({ ahora: () => new Date(AHORA.getTime()) })
      .compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
    dataSource = app.get(DataSource);
    jwt = app.get(JwtService);
    await comprobarBaseDePruebas(dataSource);
  });

  beforeEach(async () => {
    await vaciarTablas(dataSource, TABLAS);
    respuestaEstaciones = { estado: HttpStatus.OK, cuerpo: {} };
    recibidas = [];
  });

  afterAll(async () => {
    await app?.close();
    await new Promise((resolver) => {
      estacionesFalso.close(resolver);
    });
    process.env = entornoAnterior;
  });

  describe('Escenario: devolución correcta', () => {
    it('200 con la hora de fin y la duración, y guarda BicicletaDevuelta', async () => {
      const alquilerId = await alquilerActivo();

      const respuesta = await devolver(alquilerId);

      expect(respuesta.status).toBe(HttpStatus.OK);
      expect(respuesta.body as DevolucionResponseDto).toEqual({
        id: alquilerId,
        bicicletaId: BICICLETA_ID,
        usuarioId: USUARIO_ID,
        inicio: INICIO.toISOString(),
        fin: AHORA.toISOString(),
        estacionId: ESTACION_B,
        duracionSegundos: 25 * 60,
      });
      const fila = await leerAlquiler(alquilerId);
      expect(fila.fin).toEqual(AHORA);
      expect(fila.estacionFinId).toBe(ESTACION_B);
      expect(await tiposEnOutbox()).toEqual([
        EVENTOS_INTEGRACION.BICICLETA_DEVUELTA,
      ]);
    });

    it('pide el anclaje a la ruta interna de estaciones-bici con el token del usuario', async () => {
      const alquilerId = await alquilerActivo();
      const acceso = await tokenUsuario();

      await devolver(alquilerId, { estacionId: ESTACION_B }, acceso);

      expect(recibidas).toEqual([
        {
          ruta: RUTA_INTERNA_DEVOLUCIONES,
          autorizacion: `Bearer ${acceso}`,
          cuerpo: {
            intentoId: expect.stringMatching(UUID) as string,
            alquilerId,
            bicicletaId: BICICLETA_ID,
            estacionId: ESTACION_B,
            averiada: false,
          },
        },
      ]);
    });
  });

  describe('Escenario: alquilar tras devolver (E3-69)', () => {
    it('201: después de devolver la bici puede alquilar otra', async () => {
      await dataSource.getRepository(BicicletaAlquilableEntity).save({
        id: OTRA_BICICLETA_ID,
        gestorId: GESTOR_ID,
        estado: EstadoBicicletaAlquilable.DISPONIBLE,
      });
      const devolucion = await devolver(await alquilerActivo());
      expect(devolucion.status).toBe(HttpStatus.OK);

      const respuesta = await request(app.getHttpServer())
        .post('/alquileres')
        .set('Authorization', `Bearer ${await tokenUsuario()}`)
        .send({ bicicletaId: OTRA_BICICLETA_ID });

      expect(respuesta.status).toBe(HttpStatus.CREATED);
      const abiertos = await dataSource
        .getRepository(AlquilerEntity)
        .findBy({ usuarioId: USUARIO_ID, fin: IsNull() });
      expect(abiertos.map(({ bicicletaId }) => bicicletaId)).toEqual([
        OTRA_BICICLETA_ID,
      ]);
    });
  });

  describe('Escenario: estación llena', () => {
    it('409 «La estación está llena» y el alquiler sigue abierto con 2 horas extra', async () => {
      const alquilerId = await alquilerActivo();
      respuestaEstaciones = {
        estado: HttpStatus.CONFLICT,
        cuerpo: { codigo: 'ESTACION_LLENA', mensaje: 'La estación está llena' },
      };

      const respuesta = await devolver(alquilerId);

      expect(respuesta.status).toBe(HttpStatus.CONFLICT);
      expect(respuesta.body).toEqual({
        codigo: 'ESTACION_LLENA',
        mensaje: 'La estación está llena',
      });
      const fila = await leerAlquiler(alquilerId);
      expect(fila.fin).toBeNull();
      expect(fila.minutosExtra).toBe(MINUTOS_EXTRA_ESTACION_LLENA);
      // EstacionLlena lo publica estaciones-bici, que es quien sabe que está llena
      expect(await tiposEnOutbox()).toEqual([]);
    });
  });

  describe('Escenario: bici averiada', () => {
    it('cierra el alquiler y guarda BicicletaDevuelta y AveriaReportada', async () => {
      const alquilerId = await alquilerActivo();

      const respuesta = await devolver(alquilerId, {
        estacionId: ESTACION_B,
        averiada: true,
        descripcion: 'La cadena se sale',
      });

      expect(respuesta.status).toBe(HttpStatus.OK);
      expect(recibidas[0].cuerpo.averiada).toBe(true);
      expect(await tiposEnOutbox()).toEqual([
        EVENTOS_INTEGRACION.BICICLETA_DEVUELTA,
        EVENTOS_INTEGRACION.AVERIA_REPORTADA,
      ]);
      const [averia] = await dataSource
        .getRepository(MensajeOutboxEntity)
        .findBy({ tipo: EVENTOS_INTEGRACION.AVERIA_REPORTADA });
      expect(averia.payload).toMatchObject({
        datos: {
          alquilerId,
          bicicletaId: BICICLETA_ID,
          estacionId: ESTACION_B,
          usuarioId: USUARIO_ID,
          gestorId: GESTOR_ID,
          descripcion: 'La cadena se sale',
        },
      });
    });

    it('400 si dice que está averiada pero no la describe', async () => {
      const alquilerId = await alquilerActivo();

      const respuesta = await devolver(alquilerId, {
        estacionId: ESTACION_B,
        averiada: true,
      });

      expect(respuesta.status).toBe(HttpStatus.BAD_REQUEST);
      expect(recibidas).toEqual([]);
    });
  });

  describe('Escenario: sin alquiler activo', () => {
    it('404 «No tienes ningún alquiler activo» si el alquiler no existe', async () => {
      const respuesta = await devolver(randomUUID());

      expect(respuesta.status).toBe(HttpStatus.NOT_FOUND);
      expect(respuesta.body).toEqual({
        codigo: 'ALQUILER_ACTIVO_NO_ENCONTRADO',
        mensaje: 'No tienes ningún alquiler activo',
      });
      expect(recibidas).toEqual([]);
    });

    it('404 si ya se había devuelto', async () => {
      const alquilerId = await alquilerActivo();
      await devolver(alquilerId);

      const respuesta = await devolver(alquilerId);

      expect(respuesta.status).toBe(HttpStatus.NOT_FOUND);
      expect(recibidas).toHaveLength(1);
    });
  });

  describe('Aislamiento entre usuarios y gestores', () => {
    it.each([
      ['otro usuario del mismo gestor', OTRO_USUARIO_ID, GESTOR_ID],
      ['un usuario de otro gestor', USUARIO_ID, OTRO_GESTOR_ID],
    ])('404: %s no puede devolver el alquiler', async (_, usuario, gestor) => {
      const alquilerId = await alquilerActivo();

      const respuesta = await devolver(
        alquilerId,
        { estacionId: ESTACION_B },
        await tokenUsuario(usuario, gestor),
      );

      expect(respuesta.status).toBe(HttpStatus.NOT_FOUND);
      expect((await leerAlquiler(alquilerId)).fin).toBeNull();
    });

    it('403: un gestor no puede devolver alquileres', async () => {
      const respuesta = await devolver(
        await alquilerActivo(),
        { estacionId: ESTACION_B },
        await tokenUsuario(USUARIO_ID, GESTOR_ID, 'GESTOR'),
      );

      expect(respuesta.status).toBe(HttpStatus.FORBIDDEN);
    });

    it('401 sin token', async () => {
      const respuesta = await request(app.getHttpServer())
        .post(`/alquileres/${randomUUID()}/devolucion`)
        .send({ estacionId: ESTACION_B });

      expect(respuesta.status).toBe(HttpStatus.UNAUTHORIZED);
    });
  });

  describe('Errores de estaciones-bici', () => {
    it.each([
      [HttpStatus.NOT_FOUND, 'ESTACION_NO_ENCONTRADA', HttpStatus.NOT_FOUND],
      [HttpStatus.CONFLICT, 'ESTACION_DADA_DE_BAJA', HttpStatus.CONFLICT],
      [HttpStatus.CONFLICT, 'BICICLETA_NO_ALQUILADA', HttpStatus.CONFLICT],
    ])(
      'estaciones-bici %s %s → %s y el alquiler sigue abierto',
      async (estado, codigo, esperado) => {
        const alquilerId = await alquilerActivo();
        respuestaEstaciones = { estado, cuerpo: { codigo } };

        const respuesta = await devolver(alquilerId);

        expect(respuesta.status).toBe(esperado);
        expect((await leerAlquiler(alquilerId)).fin).toBeNull();
        expect(await tiposEnOutbox()).toEqual([]);
      },
    );

    it('503 si estaciones-bici falla, y guarda LiberarAnclaje por si llegó a anclarla', async () => {
      const alquilerId = await alquilerActivo();
      respuestaEstaciones = {
        estado: HttpStatus.INTERNAL_SERVER_ERROR,
        cuerpo: {},
      };

      const respuesta = await devolver(alquilerId);

      expect(respuesta.status).toBe(HttpStatus.SERVICE_UNAVAILABLE);
      expect(respuesta.body).toMatchObject({
        codigo: 'ESTACIONES_NO_DISPONIBLES',
      });
      expect((await leerAlquiler(alquilerId)).fin).toBeNull();
      expect(await tiposEnOutbox()).toEqual([
        EVENTOS_INTEGRACION.LIBERAR_ANCLAJE,
      ]);
      // Solo deshace este intento: un reintento llevará otro id.
      const [liberar] = await dataSource
        .getRepository(MensajeOutboxEntity)
        .findBy({ tipo: EVENTOS_INTEGRACION.LIBERAR_ANCLAJE });
      expect(liberar.payload).toMatchObject({
        datos: { intentoId: recibidas[0].cuerpo.intentoId, alquilerId },
      });
    });
  });

  describe('Validación', () => {
    it.each([
      ['sin estación', {}],
      ['con una estación que no es UUID', { estacionId: 'b' }],
      [
        'con una descripción de 501 caracteres',
        {
          estacionId: ESTACION_B,
          averiada: true,
          descripcion: 'x'.repeat(501),
        },
      ],
      [
        'con campos de más',
        { estacionId: ESTACION_B, gestorId: OTRO_GESTOR_ID },
      ],
    ])('400 %s', async (_, cuerpo) => {
      const respuesta = await devolver(await alquilerActivo(), cuerpo);

      expect(respuesta.status).toBe(HttpStatus.BAD_REQUEST);
    });

    it('400 si el id del alquiler no es un UUID', async () => {
      const respuesta = await devolver('no-es-uuid');

      expect(respuesta.status).toBe(HttpStatus.BAD_REQUEST);
    });
  });
});
