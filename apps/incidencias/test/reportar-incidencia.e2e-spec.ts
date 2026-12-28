import { randomUUID } from 'node:crypto';
import { INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import {
  FORWARDS,
  KurrentDBClient,
  START,
  StreamNotFoundError,
} from '@kurrent/kurrentdb-client';
import { Connection } from 'mongoose';
import { EventBusPort, ManejadorEventoIntegracion } from '@app/shared';
import { IncidenciasModule } from '../src/incidencias.module';
import { idIncidenciaDeAveria } from '../src/incidencias/aplicacion/id-incidencia';
import { streamDeIncidencia } from '../src/incidencias/infraestructura/eventos-incidencia.mapper';
import { SuscripcionIncidenciasKurrentDb } from '../src/incidencias/infraestructura/suscripcion-incidencias-kurrentdb';

/**
 * E3-18 contra el KurrentDB y el MongoDB de pruebas (perfil `pruebas` del
 * docker-compose.yml). Kafka se sustituye por un bus falso que guarda el
 * manejador suscrito: así la prueba entrega el evento como lo haría Kafka.
 *
 * Cada prueba usa un gestor nuevo, así no hace falta vaciar KurrentDB (sus
 * eventos no se pueden borrar) y las pruebas no se pisan.
 */

/** Lee la URL de `.test.env` y comprueba que es de una base de pruebas. */
function urlDePruebas(variable: string): string {
  const url = process.env[variable];
  if (!url) {
    throw new Error(`Falta ${variable}: copia .test.env.example a .test.env`);
  }
  return url;
}

function averiaReportada(gestorId: string, descripcion = 'Freno roto') {
  return {
    idEvento: randomUUID(),
    tipo: 'AveriaReportada',
    ocurridoEn: '2026-12-21T10:00:00.000Z',
    version: 1,
    datos: {
      alquilerId: randomUUID(),
      bicicletaId: randomUUID(),
      estacionId: randomUUID(),
      usuarioId: randomUUID(),
      gestorId,
      descripcion,
    },
  };
}

/** Repite la comprobación hasta que se cumple: la proyección es asíncrona. */
async function esperarHasta(
  comprobar: () => Promise<boolean>,
  maximoMs = 10000,
): Promise<void> {
  const limite = Date.now() + maximoMs;
  // eslint-disable-next-line no-await-in-loop -- se consulta una y otra vez hasta que la proyección llega
  while (!(await comprobar())) {
    if (Date.now() > limite) {
      throw new Error('La proyección no ha llegado a MongoDB a tiempo');
    }
    // eslint-disable-next-line no-await-in-loop -- espera entre consultas
    await new Promise((resolver) => {
      setTimeout(resolver, 100);
    });
  }
}

describe('Reportar incidencia (E3-18)', () => {
  let app: INestApplication;
  let manejador: ManejadorEventoIntegracion;
  let kurrent: KurrentDBClient;
  let mongo: Connection;

  const documentosDe = (gestorId: string) =>
    mongo
      .collection('incidencias')
      .find({ gestorId })
      .sort({ creadaEn: -1, _id: 1 })
      .toArray();

  async function eventosDelStream(incidenciaId: string) {
    const eventos: { type: string; data: unknown }[] = [];
    try {
      // eslint-disable-next-line no-restricted-syntax -- el cliente de KurrentDB devuelve un iterable asíncrono
      for await (const { event } of kurrent.readStream(
        streamDeIncidencia(incidenciaId),
        { direction: FORWARDS, fromRevision: START },
      )) {
        if (event) eventos.push({ type: event.type, data: event.data });
      }
    } catch (error) {
      if (error instanceof StreamNotFoundError) return [];
      throw error;
    }
    return eventos;
  }

  beforeAll(async () => {
    process.env.JWT_SECRET = 'secreto-solo-para-las-pruebas-de-api';
    process.env.KURRENTDB_URL = urlDePruebas('KURRENTDB_URL_INCIDENCIAS');
    process.env.MONGODB_URI = urlDePruebas('MONGODB_URI_INCIDENCIAS');
    const busFalso = {
      publish: jest.fn(),
      subscribe: jest.fn(
        (_evento: string, alRecibir: ManejadorEventoIntegracion) => {
          manejador = alRecibir;
          return Promise.resolve();
        },
      ),
    };

    const modulo = await Test.createTestingModule({
      imports: [IncidenciasModule],
    })
      .overrideProvider(EventBusPort)
      .useValue(busFalso)
      .compile();
    app = modulo.createNestApplication();
    await app.init();
    kurrent = app.get(KurrentDBClient);
    mongo = app.get<Connection>(getConnectionToken());
    if (!mongo.name.endsWith('_test')) {
      throw new Error(`${mongo.name} no es una base de datos de pruebas`);
    }
  });

  afterAll(async () => {
    await app.close();
    delete process.env.JWT_SECRET;
  });

  it('al consumir AveriaReportada guarda IncidenciaCreada en KurrentDB y la proyecta ABIERTA en MongoDB', async () => {
    const gestorId = randomUUID();
    const averia = averiaReportada(gestorId);
    const incidenciaId = idIncidenciaDeAveria(averia.idEvento).value;

    await manejador(averia);

    expect(await eventosDelStream(incidenciaId)).toEqual([
      {
        type: 'IncidenciaCreada',
        data: {
          incidenciaId,
          gestorId,
          bicicletaId: averia.datos.bicicletaId,
          estacionId: averia.datos.estacionId,
          usuarioId: averia.datos.usuarioId,
          descripcion: 'Freno roto',
          creadaEn: averia.ocurridoEn,
        },
      },
    ]);
    await esperarHasta(async () => (await documentosDe(gestorId)).length === 1);
    const [documento] = await documentosDe(gestorId);
    expect(documento).toEqual({
      _id: incidenciaId,
      gestorId,
      bicicletaId: averia.datos.bicicletaId,
      estacionId: averia.datos.estacionId,
      usuarioId: averia.datos.usuarioId,
      descripcion: 'Freno roto',
      estado: 'ABIERTA',
      creadaEn: new Date(averia.ocurridoEn),
    });
  });

  it('si el mismo evento llega dos veces, solo se crea una incidencia', async () => {
    const gestorId = randomUUID();
    const averia = averiaReportada(gestorId);
    const incidenciaId = idIncidenciaDeAveria(averia.idEvento).value;

    await manejador(averia);
    await expect(manejador(averia)).resolves.toBeUndefined();

    expect(await eventosDelStream(incidenciaId)).toHaveLength(1);
    await esperarHasta(async () => (await documentosDe(gestorId)).length === 1);
    // Se da tiempo a que llegara una segunda proyección, si la hubiera.
    await new Promise((resolver) => {
      setTimeout(resolver, 500);
    });
    expect(await documentosDe(gestorId)).toHaveLength(1);
  });

  it('si se borra la colección de MongoDB y se reproducen los eventos, la proyección se reconstruye igual', async () => {
    const gestorId = randomUUID();
    await manejador(averiaReportada(gestorId, 'Cadena rota'));
    await manejador(averiaReportada(gestorId, 'Rueda pinchada'));
    await esperarHasta(async () => (await documentosDe(gestorId)).length === 2);
    const antes = await documentosDe(gestorId);

    await mongo.dropCollection('incidencias');
    expect(await documentosDe(gestorId)).toEqual([]);
    await app.get(SuscripcionIncidenciasKurrentDb).reconstruir();

    await esperarHasta(async () => (await documentosDe(gestorId)).length === 2);
    expect(await documentosDe(gestorId)).toEqual(antes);
  });

  it('una avería sin descripción no guarda nada y el error llega al bus (DLQ)', async () => {
    const averia = averiaReportada(randomUUID(), '  ');
    const incidenciaId = idIncidenciaDeAveria(averia.idEvento).value;

    await expect(manejador(averia)).rejects.toThrow('no válida');

    expect(await eventosDelStream(incidenciaId)).toEqual([]);
  });
});
