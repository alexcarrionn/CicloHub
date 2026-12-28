import { randomUUID } from 'node:crypto';
import { HttpStatus, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import {
  ALGORITMO_TOKEN,
  AUDIENCIA_TOKEN,
  ContenidoToken,
  EMISOR_TOKEN,
} from '@app/contratos';
import { EventBusPort } from '@app/shared';
import { Connection } from 'mongoose';
import request from 'supertest';
import { App } from 'supertest/types';
import { configurarApp } from '../src/configurar-app';
import { IncidenciasModule } from '../src/incidencias.module';
import { VistaIncidencias } from '../src/incidencias/aplicacion/vista-incidencias';
import { EstadoIncidencia } from '../src/incidencias/dominio/estado-incidencia';

const SECRETO = 'secreto-solo-para-las-pruebas-de-api';

/** Lee la URL de `.test.env`. */
function urlDePruebas(variable: string): string {
  const url = process.env[variable];
  if (!url) {
    throw new Error(`Falta ${variable}: copia .test.env.example a .test.env`);
  }
  return url;
}

/**
 * Contra el MongoDB de pruebas. Las incidencias se guardan directamente en el
 * modelo de lectura: cómo llegan hasta ahí lo prueba E3-18. Cada prueba usa un
 * gestor nuevo, así no se pisan.
 */
describe('GET /incidencias (E3-113, pruebas backend)', () => {
  let app: INestApplication<App>;
  let vista: VistaIncidencias;

  async function autorizacion(
    contenido: Omit<ContenidoToken, 'sub'>,
  ): Promise<string> {
    const token = await app.get(JwtService).signAsync(
      { sub: randomUUID(), ...contenido },
      {
        secret: SECRETO,
        algorithm: ALGORITMO_TOKEN,
        issuer: EMISOR_TOKEN,
        audience: AUDIENCIA_TOKEN,
        expiresIn: 60,
      },
    );
    return `Bearer ${token}`;
  }

  const listar = async (gestorId: string, consulta = '') =>
    request(app.getHttpServer())
      .get(`/incidencias${consulta}`)
      .set('Authorization', await autorizacion({ rol: 'GESTOR', gestorId }));

  async function guardar(gestorId: string, descripcion: string, dia: number) {
    const incidencia = {
      id: randomUUID(),
      gestorId,
      bicicletaId: randomUUID(),
      estacionId: randomUUID(),
      usuarioId: randomUUID(),
      descripcion,
      estado: EstadoIncidencia.ABIERTA,
      creadaEn: new Date(Date.UTC(2026, 11, dia)),
    };
    await vista.guardar(incidencia);
    return incidencia;
  }

  beforeAll(async () => {
    process.env.JWT_SECRET = SECRETO;
    process.env.KURRENTDB_URL = urlDePruebas('KURRENTDB_URL_INCIDENCIAS');
    process.env.MONGODB_URI = urlDePruebas('MONGODB_URI_INCIDENCIAS');
    const modulo = await Test.createTestingModule({
      imports: [IncidenciasModule],
    })
      .overrideProvider(EventBusPort)
      .useValue({ publish: jest.fn(), subscribe: jest.fn() })
      .compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
    const { name } = app.get<Connection>(getConnectionToken());
    if (!name.endsWith('_test')) {
      throw new Error(`${name} no es una base de datos de pruebas`);
    }
    vista = app.get(VistaIncidencias);
  });

  afterAll(async () => {
    await app.close();
    delete process.env.JWT_SECRET;
    delete process.env.KURRENTDB_URL;
    delete process.env.MONGODB_URI;
  });

  it('devuelve solo las incidencias de su gestor, de la más reciente a la más antigua', async () => {
    const gestorId = randomUUID();
    await guardar(gestorId, 'Freno roto', 10);
    const reciente = await guardar(gestorId, 'Cadena rota', 20);
    await guardar(gestorId, 'Rueda pinchada', 15);
    await guardar(randomUUID(), 'De otro gestor', 21);

    const respuesta = await listar(gestorId);

    expect(respuesta.status).toBe(HttpStatus.OK);
    const incidencias = respuesta.body as { descripcion: string }[];
    expect(incidencias.map(({ descripcion }) => descripcion)).toEqual([
      'Cadena rota',
      'Rueda pinchada',
      'Freno roto',
    ]);
    // Sin gestorId ni usuarioId
    expect(incidencias[0]).toEqual({
      id: reciente.id,
      bicicletaId: reciente.bicicletaId,
      estacionId: reciente.estacionId,
      descripcion: 'Cadena rota',
      estado: 'ABIERTA',
      creadaEn: '2026-12-20T00:00:00.000Z',
    });
  });

  it('sin incidencias devuelve una lista vacía', async () => {
    const respuesta = await listar(randomUUID());

    expect(respuesta.status).toBe(HttpStatus.OK);
    expect(respuesta.body).toEqual([]);
  });

  it('filtra por estado', async () => {
    const gestorId = randomUUID();
    const abierta = await guardar(gestorId, 'Freno roto', 10);
    // Aún no hay más estados: se guarda uno inventado para ver que lo descarta.
    await app
      .get<Connection>(getConnectionToken())
      .collection<{ _id: string }>('incidencias')
      .insertOne({
        _id: randomUUID(),
        gestorId,
        estado: 'OTRO',
        creadaEn: new Date(),
      } as { _id: string });

    const respuesta = await listar(gestorId, '?estado=ABIERTA');

    expect(respuesta.status).toBe(HttpStatus.OK);
    expect(respuesta.body).toHaveLength(1);
    expect(respuesta.body).toMatchObject([{ id: abierta.id }]);
  });

  it.each([
    ['un estado que no existe', '?estado=INVENTADO', 'estado'],
    ['un operador de MongoDB', '?estado[$ne]=ABIERTA', 'estado[$ne]'],
    ['el gestorId de otro', `?gestorId=${randomUUID()}`, 'gestorId'],
  ])('responde 400 con %s', async (_caso, consulta, campo) => {
    const respuesta = await listar(randomUUID(), consulta);

    expect(respuesta.status).toBe(HttpStatus.BAD_REQUEST);
    expect(respuesta.body).toMatchObject({
      codigo: 'VALIDACION',
      errores: [{ campo }],
    });
  });

  it.each(['USUARIO', 'ADMIN'] as const)(
    'responde 403 al rol %s',
    async (rol) => {
      const respuesta = await request(app.getHttpServer())
        .get('/incidencias')
        .set(
          'Authorization',
          await autorizacion({
            rol,
            gestorId: randomUUID(),
          }),
        );

      expect(respuesta.status).toBe(HttpStatus.FORBIDDEN);
    },
  );

  it('responde 401 sin token', () =>
    request(app.getHttpServer())
      .get('/incidencias')
      .expect(HttpStatus.UNAUTHORIZED));
});
