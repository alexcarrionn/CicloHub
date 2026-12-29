import { HttpService } from '@nestjs/axios';
import { HttpStatus, ServiceUnavailableException } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { COOKIE_SESION } from '../src/autenticacion/api/sesion';
import { configurarAplicacion } from '../src/configurar-aplicacion';
import { Reloj } from '../src/traslados/aplicacion/reloj';
import { ApiCicloHub } from '../src/traslados/dominio/api-ciclohub';
import { RepositorioTraslados } from '../src/traslados/dominio/repositorio-traslados';
import { ApiCicloHubEnMemoria } from './dobles/api-ciclohub-en-memoria';
import { RepositorioTrasladosEnMemoria } from './dobles/repositorio-traslados-en-memoria';
import {
  BICI,
  BICI_ALQUILADA,
  ESTACION_DESTINO,
  ESTACION_LLENA,
  ESTACION_NO_INSCRITA,
  ESTACION_ORIGEN,
  HORA_ENTREGA,
  HORA_RECOGIDA,
} from './datos/traslados';
import { crearJsonServerSimulado } from './json-server-simulado';

const CUENTA = {
  nombreCompleto: 'Lucía Pérez',
  email: 'lucia@ejemplo.es',
  contrasena: 'contrasena-de-ejemplo',
};

describe('Trasladar una bici (E3-91)', () => {
  let aplicacion: NestExpressApplication;
  const repositorio = new RepositorioTrasladosEnMemoria();
  const cicloHub = new ApiCicloHubEnMemoria();
  let ahora: Date;
  let cookie: string;
  let transportistaId: string;
  const jsonServer = crearJsonServerSimulado();

  function servidor(): App {
    return aplicacion.getHttpServer();
  }

  const recoger = (estacionId: string, bicicletaId = BICI) =>
    request(servidor())
      .post(`/estaciones/${estacionId}/bicis/${bicicletaId}/recogida`)
      .set('Cookie', cookie);

  const dejar = (estacionId: string, bicicletaId = BICI) =>
    request(servidor())
      .post(`/estaciones/${estacionId}/bicis/${bicicletaId}/entrega`)
      .set('Cookie', cookie);

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(HttpService)
      .useValue(jsonServer)
      .overrideProvider(RepositorioTraslados)
      .useValue(repositorio)
      .overrideProvider(ApiCicloHub)
      .useValue(cicloHub)
      .overrideProvider(Reloj)
      .useValue({ ahora: () => ahora })
      .compile();
    aplicacion = modulo.createNestApplication<NestExpressApplication>();
    configurarAplicacion(aplicacion);
    await aplicacion.init();

    await request(servidor())
      .post('/registro?lang=es')
      .send(CUENTA)
      .expect(HttpStatus.CREATED);
    const login = await request(servidor())
      .post('/login?lang=es')
      .send({ email: CUENTA.email, contrasena: CUENTA.contrasena })
      .expect(HttpStatus.OK);
    const cookieLogin = login
      .get('Set-Cookie')
      ?.find((valor) => valor.startsWith(`${COOKIE_SESION}=`));
    if (!cookieLogin) throw new Error('El login no ha devuelto la cookie');
    cookie = cookieLogin;
    [{ id: transportistaId }] = jsonServer.transportistas;
  });

  beforeEach(() => {
    // Los mismos objetos que usa la app: se vacían en lugar de sustituirlos.
    repositorio.bicisEnTransito = [];
    repositorio.traslados.length = 0;
    // Inscripciones de E3-89, en la colección de json-server que lee su guard.
    jsonServer.inscripciones.length = 0;
    [ESTACION_ORIGEN, ESTACION_DESTINO, ESTACION_LLENA].forEach(
      (estacionId, posicion) =>
        jsonServer.inscripciones.push({
          id: `inscripcion-${posicion}`,
          transportistaId,
          estacionId,
        }),
    );
    cicloHub.bicis.clear();
    cicloHub.bicis.set(BICI, {
      estado: 'DISPONIBLE',
      estacionId: ESTACION_ORIGEN,
    });
    cicloHub.bicis.set(BICI_ALQUILADA, { estado: 'ALQUILADA' });
    cicloHub.huecosLibres.clear();
    cicloHub.huecosLibres.set(ESTACION_DESTINO, 2);
    cicloHub.caida = false;
    ahora = HORA_RECOGIDA;
  });

  afterAll(async () => {
    await aplicacion.close();
  });

  describe('Escenario: Recoger una bici', () => {
    it('la bici pasa a EN_TRANSITO en CicloHub y aparece en mi lista de bicis en tránsito', async () => {
      const respuesta = await recoger(ESTACION_ORIGEN).expect(HttpStatus.OK);

      expect(cicloHub.bicis.get(BICI)?.estado).toBe('EN_TRANSITO');
      expect(respuesta.body).toEqual({
        bicisEnTransito: [
          {
            bicicletaId: BICI,
            estacionOrigenId: ESTACION_ORIGEN,
            recogidaEn: HORA_RECOGIDA.toISOString(),
          },
        ],
      });
    });
  });

  describe('Escenario: Dejar una bici', () => {
    it('queda en la otra estación, deja de estar EN_TRANSITO, sale de mi lista y se guarda el traslado', async () => {
      await recoger(ESTACION_ORIGEN).expect(HttpStatus.OK);
      ahora = HORA_ENTREGA;

      const respuesta = await dejar(ESTACION_DESTINO).expect(HttpStatus.OK);

      expect(cicloHub.bicis.get(BICI)).toEqual({
        estado: 'DISPONIBLE',
        estacionId: ESTACION_DESTINO,
      });
      expect(respuesta.body).toEqual({ bicisEnTransito: [] });
      expect(repositorio.traslados).toEqual([
        {
          transportistaId,
          bicicletaId: BICI,
          estacionOrigenId: ESTACION_ORIGEN,
          estacionDestinoId: ESTACION_DESTINO,
          recogidaEn: HORA_RECOGIDA,
          fecha: HORA_ENTREGA,
        },
      ]);
    });
  });

  describe('Escenario: Dejar la bici donde la recogí', () => {
    it('no me deja: tiene que ser otra estación, y la bici sigue en tránsito', async () => {
      await recoger(ESTACION_ORIGEN).expect(HttpStatus.OK);

      const respuesta = await dejar(ESTACION_ORIGEN).expect(
        HttpStatus.CONFLICT,
      );

      expect(respuesta.body).toEqual({
        codigo: 'MISMA_ESTACION',
        mensaje: 'Tienes que dejar la bici en otra estación.',
      });
      expect(cicloHub.bicis.get(BICI)?.estado).toBe('EN_TRANSITO');
      expect(repositorio.bicisEnTransito).toHaveLength(1);
      expect(repositorio.traslados).toHaveLength(0);
    });
  });

  describe('Escenario: Estación sin huecos', () => {
    it('muestra el error de estación llena y la bici sigue en tránsito', async () => {
      await recoger(ESTACION_ORIGEN).expect(HttpStatus.OK);

      const respuesta = await dejar(ESTACION_LLENA).expect(HttpStatus.CONFLICT);

      expect(respuesta.body).toEqual({
        codigo: 'ESTACION_LLENA',
        mensaje: 'La estación está llena.',
      });
      expect(cicloHub.bicis.get(BICI)?.estado).toBe('EN_TRANSITO');
      expect(repositorio.bicisEnTransito).toHaveLength(1);
      expect(repositorio.traslados).toHaveLength(0);
    });

    it('con ?lang=en el mensaje sale en inglés', async () => {
      await recoger(ESTACION_ORIGEN).expect(HttpStatus.OK);

      const respuesta = await request(servidor())
        .post(`/estaciones/${ESTACION_LLENA}/bicis/${BICI}/entrega?lang=en`)
        .set('Cookie', cookie)
        .expect(HttpStatus.CONFLICT);

      expect(respuesta.body).toHaveProperty('mensaje', 'The station is full.');
    });
  });

  describe('Escenario: Estación sin bicis disponibles', () => {
    it('no me deja recoger una bici que no está disponible', async () => {
      const respuesta = await recoger(ESTACION_ORIGEN, BICI_ALQUILADA).expect(
        HttpStatus.CONFLICT,
      );

      expect(respuesta.body).toHaveProperty('codigo', 'BICI_NO_DISPONIBLE');
      expect(repositorio.bicisEnTransito).toHaveLength(0);
    });
  });

  describe('Solo se opera en estaciones inscritas', () => {
    it('no deja recoger, desde una estación en la que estoy inscrito, una bici de otra', async () => {
      const respuesta = await recoger(ESTACION_DESTINO).expect(
        HttpStatus.CONFLICT,
      );

      expect(respuesta.body).toHaveProperty('codigo', 'BICI_NO_DISPONIBLE');
      expect(cicloHub.bicis.get(BICI)).toEqual({
        estado: 'DISPONIBLE',
        estacionId: ESTACION_ORIGEN,
      });
      expect(repositorio.bicisEnTransito).toHaveLength(0);
    });

    it('no deja recoger en una estación en la que no estoy inscrito', async () => {
      const respuesta = await recoger(ESTACION_NO_INSCRITA).expect(
        HttpStatus.FORBIDDEN,
      );

      expect(respuesta.body).toEqual({
        codigo: 'NO_INSCRITO',
        mensaje: expect.any(String) as string,
      });
      expect(cicloHub.bicis.get(BICI)?.estado).toBe('DISPONIBLE');
    });

    it('al desinscribirme deja de poder recoger en esa estación', async () => {
      jsonServer.inscripciones.splice(0, 1);

      await recoger(ESTACION_ORIGEN).expect(HttpStatus.FORBIDDEN);
      expect(cicloHub.bicis.get(BICI)?.estado).toBe('DISPONIBLE');
    });

    it('no deja dejar una bici en una estación en la que no estoy inscrito', async () => {
      await recoger(ESTACION_ORIGEN).expect(HttpStatus.OK);

      await dejar(ESTACION_NO_INSCRITA).expect(HttpStatus.FORBIDDEN);
      expect(repositorio.bicisEnTransito).toHaveLength(1);
    });
  });

  it('no deja dejar una bici que no está entre mis bicis en tránsito', async () => {
    const respuesta = await dejar(ESTACION_DESTINO).expect(HttpStatus.CONFLICT);

    expect(respuesta.body).toHaveProperty('codigo', 'BICI_NO_EN_TRANSITO');
  });

  it('sin sesión responde 401 y no mueve la bici', async () => {
    await request(servidor())
      .post(`/estaciones/${ESTACION_ORIGEN}/bicis/${BICI}/recogida`)
      .expect(HttpStatus.UNAUTHORIZED);

    expect(cicloHub.bicis.get(BICI)?.estado).toBe('DISPONIBLE');
  });

  it('rechaza una bici cuyo id no es UUID', async () => {
    await recoger(ESTACION_ORIGEN, 'no-es-un-uuid').expect(
      HttpStatus.BAD_REQUEST,
    );
  });

  it('una estación cuyo id no es UUID no es de las mías: 403', async () => {
    await recoger('no-es-un-uuid').expect(HttpStatus.FORBIDDEN);
  });

  it('si CicloHub no responde, devuelve 503 y no apunta nada', async () => {
    cicloHub.caida = true;

    await recoger(ESTACION_ORIGEN).expect(HttpStatus.SERVICE_UNAVAILABLE);
    expect(repositorio.bicisEnTransito).toHaveLength(0);
  });

  it('si json-server falla al dejarla, devuelve 503 y se puede reintentar', async () => {
    await recoger(ESTACION_ORIGEN).expect(HttpStatus.OK);
    const guardarEntrega = jest
      .spyOn(repositorio, 'guardarEntrega')
      .mockRejectedValueOnce(new ServiceUnavailableException());

    await dejar(ESTACION_DESTINO).expect(HttpStatus.SERVICE_UNAVAILABLE);
    expect(cicloHub.bicis.get(BICI)?.estado).toBe('EN_TRANSITO');

    await dejar(ESTACION_DESTINO).expect(HttpStatus.OK);
    expect(cicloHub.bicis.get(BICI)).toEqual({
      estado: 'DISPONIBLE',
      estacionId: ESTACION_DESTINO,
    });
    expect(repositorio.traslados).toHaveLength(1);
    guardarEntrega.mockRestore();
  });

  it('si json-server guarda el traslado pero falla al quitar la bici, el reintento no lo duplica', async () => {
    await recoger(ESTACION_ORIGEN).expect(HttpStatus.OK);
    repositorio.fallarAlQuitarDeTransito = true;

    await dejar(ESTACION_DESTINO).expect(HttpStatus.SERVICE_UNAVAILABLE);
    expect(cicloHub.bicis.get(BICI)?.estado).toBe('EN_TRANSITO');

    const respuesta = await dejar(ESTACION_DESTINO).expect(HttpStatus.OK);

    expect(respuesta.body).toEqual({ bicisEnTransito: [] });
    expect(repositorio.traslados).toHaveLength(1);
  });
});
