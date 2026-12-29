import { randomUUID } from 'node:crypto';
import { HttpStatus, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ALGORITMO_TOKEN,
  AUDIENCIA_TOKEN,
  ContenidoToken,
  EMISOR_TOKEN,
} from '@app/contratos';
import request from 'supertest';
import { App } from 'supertest/types';
import { VistaIncidencias } from '../src/incidencias/aplicacion/vista-incidencias';
import { EstadoIncidencia } from '../src/incidencias/dominio/estado-incidencia';
import { TipoIncidencia } from '../src/incidencias/dominio/tipo-incidencia';
import {
  arrancarIncidencias,
  EntornoIncidencias,
  SECRETO,
} from './soporte-incidencias';

/**
 * Contra el MongoDB de pruebas. Las incidencias se guardan directamente en el
 * modelo de lectura: cómo llegan hasta ahí lo prueba E3-18. Cada prueba usa un
 * gestor nuevo, así no se pisan.
 */
describe('GET /incidencias (E3-113, pruebas backend)', () => {
  let entorno: EntornoIncidencias;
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

  async function guardar(
    gestorId: string,
    descripcion: string,
    dia: number,
    tipo = TipoIncidencia.AVERIA,
  ) {
    const incidencia = {
      id: randomUUID(),
      tipo,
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
    entorno = await arrancarIncidencias();
    app = entorno.app;
    vista = app.get(VistaIncidencias);
  });

  afterAll(async () => {
    await entorno?.app.close();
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
      tipo: 'AVERIA',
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
    await entorno.mongo.collection<{ _id: string }>('incidencias').insertOne({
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
    ['AVERIA', '?tipo=AVERIA', ['Cadena rota', 'Freno roto']],
    ['ESTACION_LLENA', '?tipo=ESTACION_LLENA', ['La estación está llena']],
    ['AVERIA y ABIERTA', '?tipo=AVERIA&estado=ABIERTA', ['Cadena rota']],
  ])('filtra por %s', async (_caso, consulta, esperadas) => {
    const gestorId = randomUUID();
    const cerrada = await guardar(gestorId, 'Freno roto', 10);
    await guardar(
      gestorId,
      'La estación está llena',
      15,
      TipoIncidencia.ESTACION_LLENA,
    );
    await guardar(gestorId, 'Cadena rota', 20);
    // Todavía no se pueden cerrar incidencias: el estado se cambia a mano.
    await entorno.mongo
      .collection<{ _id: string }>('incidencias')
      .updateOne({ _id: cerrada.id }, { $set: { estado: 'OTRO' } });

    const respuesta = await listar(gestorId, consulta);

    expect(respuesta.status).toBe(HttpStatus.OK);
    const incidencias = respuesta.body as { descripcion: string }[];
    expect(incidencias.map(({ descripcion }) => descripcion)).toEqual(
      esperadas,
    );
  });

  it.each([
    ['un estado que no existe', '?estado=INVENTADO', 'estado'],
    ['un tipo que no existe', '?tipo=INVENTADO', 'tipo'],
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
