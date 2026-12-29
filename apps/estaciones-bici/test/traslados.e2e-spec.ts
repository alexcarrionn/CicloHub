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

const SECRETO = 'secreto-solo-para-las-pruebas-de-api';
const GESTOR_ID = '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10';
const OTRO_GESTOR_ID = '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10';
const NO_EXISTE = '0b7e3a1c-2d4f-4e6a-8b9c-1d2e3f4a5b6c';
const TABLAS = [
  'outbox',
  'eventos_procesados',
  'historial_bicicletas',
  'anclajes',
  'bicicletas',
  'estaciones',
];

/**
 * Recoger una bici de una estación y dejarla en otra (E3-132), contra la base
 * de datos de pruebas. Por ahora lo hace el gestor; el transportista llegará
 * con E3-88.
 */
describe('Llevar bicis entre estaciones (E3-132, pruebas backend)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  /** Para que cada estación del caso esté en un sitio distinto. */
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
  const tokenTransportista = (gestorId = GESTOR_ID) =>
    token({ sub: 'app-transportistas', rol: 'TRANSPORTISTA', gestorId });

  async function darDeAltaEstacion(
    capacidad: number,
    gestorId = GESTOR_ID,
  ): Promise<string> {
    estacionesCreadas += 1;
    const respuesta = await request(app.getHttpServer())
      .post('/estaciones')
      .set('Authorization', `Bearer ${await tokenGestor(gestorId)}`)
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

  // Estación de alta de cada bici, para recogerla de donde está
  const estacionDeAlta = new Map<string, string>();

  async function darDeAltaBici(estacionId: string): Promise<string> {
    const respuesta = await request(app.getHttpServer())
      .post('/bicicletas')
      .set('Authorization', `Bearer ${await tokenGestor()}`)
      .send({ estacionId, modelo: 'Urbana 3' })
      .expect(HttpStatus.CREATED);
    const { id } = respuesta.body as BicicletaResponseDto;
    estacionDeAlta.set(id, estacionId);
    return id;
  }

  async function recoger(
    bicicletaId: string,
    gestorId = GESTOR_ID,
    estacionId = estacionDeAlta.get(bicicletaId) ?? NO_EXISTE,
  ) {
    return request(app.getHttpServer())
      .post(`/bicicletas/${bicicletaId}/recogida`)
      .set('Authorization', `Bearer ${await tokenGestor(gestorId)}`)
      .send({ estacionId });
  }

  async function entregar(
    bicicletaId: string,
    cuerpo: object,
    gestorId = GESTOR_ID,
  ) {
    return request(app.getHttpServer())
      .post(`/bicicletas/${bicicletaId}/entrega`)
      .set('Authorization', `Bearer ${await tokenGestor(gestorId)}`)
      .send(cuerpo);
  }

  async function historial(bicicletaId: string, gestorId = GESTOR_ID) {
    return request(app.getHttpServer())
      .get(`/bicicletas/${bicicletaId}/historial`)
      .set('Authorization', `Bearer ${await tokenGestor(gestorId)}`);
  }

  /** Id de la bici que hay en cada anclaje, o `null` si está libre. */
  async function bicisAncladas(estacionId: string) {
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
    await app.close();
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
  });

  describe('recoger', () => {
    it('200: la bici pasa a EN_TRANSITO y su anclaje queda libre', async () => {
      const origen = await darDeAltaEstacion(2);
      const bici = await darDeAltaBici(origen);

      const respuesta = await recoger(bici);

      expect(respuesta.status).toBe(HttpStatus.OK);
      const cuerpo = respuesta.body as BicicletaResponseDto;
      expect(cuerpo.id).toBe(bici);
      expect(cuerpo.estado).toBe(EstadoBici.EN_TRANSITO);
      expect(await bicisAncladas(origen)).toEqual([null, null]);
    });

    it('409: no recoge dos veces la misma bici', async () => {
      const bici = await darDeAltaBici(await darDeAltaEstacion(1));
      await recoger(bici);

      const respuesta = await recoger(bici);

      expect(respuesta.status).toBe(HttpStatus.CONFLICT);
      expect(respuesta.body).toMatchObject({
        codigo: 'BICICLETA_NO_DISPONIBLE',
      });
    });

    it.each([
      ['no existe', NO_EXISTE, GESTOR_ID],
      ['es de otro gestor', null, OTRO_GESTOR_ID],
    ])('404: no recoge una bici que %s', async (_, id, gestorId) => {
      const bici = await darDeAltaBici(await darDeAltaEstacion(1));

      const respuesta = await recoger(id ?? bici, gestorId);

      expect(respuesta.status).toBe(HttpStatus.NOT_FOUND);
      expect(respuesta.body).toMatchObject({
        codigo: 'BICICLETA_NO_ENCONTRADA',
      });
    });

    it('404: no recoge una bici de otro gestor y no la toca', async () => {
      const origen = await darDeAltaEstacion(1);
      const bici = await darDeAltaBici(origen);

      const respuesta = await recoger(bici, OTRO_GESTOR_ID);

      expect(respuesta.status).toBe(HttpStatus.NOT_FOUND);
      expect(respuesta.body).toMatchObject({
        codigo: 'BICICLETA_NO_ENCONTRADA',
      });
      expect(await bicisAncladas(origen)).toEqual([bici]);
    });

    it('400: el id de la bici tiene que ser un UUID', async () => {
      const respuesta = await recoger('no-es-un-uuid');

      expect(respuesta.status).toBe(HttpStatus.BAD_REQUEST);
    });

    it.each([
      ['sin estación', {}],
      ['con una estación que no es un UUID', { estacionId: 'no-es-un-uuid' }],
    ])(
      '400: hay que indicar la estación de la recogida (%s)',
      async (_, cuerpo) => {
        const bici = await darDeAltaBici(await darDeAltaEstacion(1));

        await request(app.getHttpServer())
          .post(`/bicicletas/${bici}/recogida`)
          .set('Authorization', `Bearer ${await tokenGestor()}`)
          .send(cuerpo)
          .expect(HttpStatus.BAD_REQUEST);
      },
    );

    it('409: no recoge una bici que está anclada en otra estación, y la bici no cambia', async () => {
      const origen = await darDeAltaEstacion(1);
      const otra = await darDeAltaEstacion(1);
      const bici = await darDeAltaBici(origen);

      const respuesta = await recoger(bici, GESTOR_ID, otra);

      expect(respuesta.status).toBe(HttpStatus.CONFLICT);
      expect(respuesta.body).toEqual({
        codigo: 'BICICLETA_EN_OTRA_ESTACION',
        mensaje: 'La bicicleta no está en esa estación',
      });
      expect(await bicisAncladas(origen)).toEqual([bici]);
    });

    it('401: sin token no deja recoger', async () => {
      await request(app.getHttpServer())
        .post(`/bicicletas/${NO_EXISTE}/recogida`)
        .expect(HttpStatus.UNAUTHORIZED);
    });

    it('200: la app de transportistas (rol TRANSPORTISTA) recoge y entrega bicis de su gestor', async () => {
      const origen = await darDeAltaEstacion(1);
      const destino = await darDeAltaEstacion(1);
      const bici = await darDeAltaBici(origen);
      const autorizacion = `Bearer ${await tokenTransportista()}`;

      await request(app.getHttpServer())
        .post(`/bicicletas/${bici}/recogida`)
        .set('Authorization', autorizacion)
        .send({ estacionId: origen })
        .expect(HttpStatus.OK);
      await request(app.getHttpServer())
        .post(`/bicicletas/${bici}/entrega`)
        .set('Authorization', autorizacion)
        .send({ estacionId: destino })
        .expect(HttpStatus.OK);

      expect(await bicisAncladas(destino)).toEqual([bici]);
    });

    it('404: la app de transportistas no toca las bicis de otro gestor', async () => {
      const bici = await darDeAltaBici(await darDeAltaEstacion(1));

      await request(app.getHttpServer())
        .post(`/bicicletas/${bici}/recogida`)
        .set(
          'Authorization',
          `Bearer ${await tokenTransportista(OTRO_GESTOR_ID)}`,
        )
        .send({ estacionId: NO_EXISTE })
        .expect(HttpStatus.NOT_FOUND);
    });

    it('403: un usuario que no es gestor no puede recoger bicis', async () => {
      const tokenUsuario = await token({
        sub: 'usuario-1',
        rol: 'USUARIO',
        gestorId: GESTOR_ID,
      });

      await request(app.getHttpServer())
        .post(`/bicicletas/${NO_EXISTE}/recogida`)
        .set('Authorization', `Bearer ${tokenUsuario}`)
        .send({ estacionId: NO_EXISTE })
        .expect(HttpStatus.FORBIDDEN);
    });
  });

  describe('entregar', () => {
    it('200: la bici vuelve a DISPONIBLE, ocupa un anclaje libre y queda en su histórico', async () => {
      const origen = await darDeAltaEstacion(1);
      const destino = await darDeAltaEstacion(2);
      const bici = await darDeAltaBici(origen);
      await recoger(bici);
      const antes = Date.now();

      const respuesta = await entregar(bici, { estacionId: destino });

      expect(respuesta.status).toBe(HttpStatus.OK);
      expect((respuesta.body as BicicletaResponseDto).estado).toBe(
        EstadoBici.DISPONIBLE,
      );
      expect(await bicisAncladas(origen)).toEqual([null]);
      expect(await bicisAncladas(destino)).toEqual([bici, null]);
      const pasos = (await historial(bici))
        .body as PasoPorEstacionResponseDto[];
      expect(pasos.map((paso) => paso.estacionId)).toEqual([origen, destino]);
      const llegada = new Date(pasos[1].llegadaEn).getTime();
      expect(llegada).toBeGreaterThanOrEqual(antes - 1000);
      expect(llegada).toBeLessThanOrEqual(Date.now());
    });

    it('409: con la estación llena da «La estación está llena» y la bici sigue EN_TRANSITO', async () => {
      const origen = await darDeAltaEstacion(1);
      const llena = await darDeAltaEstacion(1);
      const bici = await darDeAltaBici(origen);
      const otra = await darDeAltaBici(llena);
      await recoger(bici);

      const respuesta = await entregar(bici, { estacionId: llena });

      expect(respuesta.status).toBe(HttpStatus.CONFLICT);
      expect(respuesta.body).toMatchObject({
        codigo: 'ESTACION_LLENA',
        mensaje: 'La estación está llena',
      });
      expect(await bicisAncladas(llena)).toEqual([otra]);
      // Sigue EN_TRANSITO: se puede dejar en otra estación con hueco
      const segunda = await entregar(bici, { estacionId: origen });
      expect(segunda.status).toBe(HttpStatus.OK);
      // La del alta y la de la segunda entrega: la estación llena no cuenta
      expect((await historial(bici)).body).toHaveLength(2);
    });

    it('409: no entrega una bici que no está EN_TRANSITO', async () => {
      const origen = await darDeAltaEstacion(2);
      const bici = await darDeAltaBici(origen);

      const respuesta = await entregar(bici, { estacionId: origen });

      expect(respuesta.status).toBe(HttpStatus.CONFLICT);
      expect(respuesta.body).toMatchObject({
        codigo: 'BICICLETA_NO_EN_TRANSITO',
      });
    });

    it('404: no la deja en una estación de otro gestor', async () => {
      const origen = await darDeAltaEstacion(1);
      const ajena = await darDeAltaEstacion(1, OTRO_GESTOR_ID);
      const bici = await darDeAltaBici(origen);
      await recoger(bici);

      const respuesta = await entregar(bici, { estacionId: ajena });

      expect(respuesta.status).toBe(HttpStatus.NOT_FOUND);
      expect(respuesta.body).toMatchObject({
        codigo: 'ESTACION_NO_ENCONTRADA',
      });
    });

    it.each([{}, { estacionId: 'no-es-un-uuid' }])(
      '400: necesita el id de la estación de destino (%j)',
      async (cuerpo) => {
        const respuesta = await entregar(NO_EXISTE, cuerpo);

        expect(respuesta.status).toBe(HttpStatus.BAD_REQUEST);
      },
    );
  });

  // Los bloqueos de fila (SELECT ... FOR UPDATE) hacen que las dos peticiones
  // vayan una detrás de otra: la segunda ve lo que ha guardado la primera.
  describe('a la vez', () => {
    it('dos recogidas de la misma bici: una pasa y la otra recibe 409', async () => {
      const bici = await darDeAltaBici(await darDeAltaEstacion(1));

      const respuestas = await Promise.all([recoger(bici), recoger(bici)]);

      expect(respuestas.map((r) => r.status).sort()).toEqual([
        HttpStatus.OK,
        HttpStatus.CONFLICT,
      ]);
    });

    it('dos bicis al último hueco: una se ancla y la otra sigue EN_TRANSITO', async () => {
      const origen = await darDeAltaEstacion(2);
      const destino = await darDeAltaEstacion(1);
      const una = await darDeAltaBici(origen);
      const otra = await darDeAltaBici(origen);
      await recoger(una);
      await recoger(otra);

      const respuestas = await Promise.all([
        entregar(una, { estacionId: destino }),
        entregar(otra, { estacionId: destino }),
      ]);

      expect(respuestas.map((r) => r.status).sort()).toEqual([
        HttpStatus.OK,
        HttpStatus.CONFLICT,
      ]);
      const [anclada] = await bicisAncladas(destino);
      expect([una, otra]).toContain(anclada);
      expect(await bicisAncladas(origen)).toEqual([null, null]);
    });
  });

  describe('historial', () => {
    it('200: una bici recién dada de alta ya tiene su estación inicial', async () => {
      const origen = await darDeAltaEstacion(1);
      const bici = await darDeAltaBici(origen);

      const respuesta = await historial(bici);

      expect(respuesta.status).toBe(HttpStatus.OK);
      const pasos = respuesta.body as PasoPorEstacionResponseDto[];
      expect(pasos.map((paso) => paso.estacionId)).toEqual([origen]);
    });

    it('200: guarda cada estación por la que pasa la bici, en orden', async () => {
      const a = await darDeAltaEstacion(1);
      const b = await darDeAltaEstacion(1);
      const bici = await darDeAltaBici(a);
      await recoger(bici);
      await entregar(bici, { estacionId: b });
      await recoger(bici, GESTOR_ID, b);
      await entregar(bici, { estacionId: a });

      const respuesta = await historial(bici);

      expect(respuesta.status).toBe(HttpStatus.OK);
      const pasos = respuesta.body as PasoPorEstacionResponseDto[];
      expect(pasos.map((paso) => paso.estacionId)).toEqual([a, b, a]);
    });

    it('404: no enseña el histórico de una bici de otro gestor', async () => {
      const bici = await darDeAltaBici(await darDeAltaEstacion(1));

      const respuesta = await historial(bici, OTRO_GESTOR_ID);

      expect(respuesta.status).toBe(HttpStatus.NOT_FOUND);
    });
  });
});
