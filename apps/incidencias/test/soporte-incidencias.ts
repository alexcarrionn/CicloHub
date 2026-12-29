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
import { App } from 'supertest/types';
import { EventBusPort, ManejadorEventoIntegracion } from '@app/shared';
import { configurarApp } from '../src/configurar-app';
import { IncidenciasModule } from '../src/incidencias.module';
import { streamDeIncidencia } from '../src/incidencias/infraestructura/eventos-incidencia.mapper';
import { IncidenciaEntity } from '../src/incidencias/infraestructura/incidencia.entity';

/**
 * Lo común de las pruebas backend de incidencias, contra el KurrentDB y el
 * MongoDB de pruebas (perfil `pruebas` del docker-compose.yml).
 */

/** Con el que se firman los tokens de las pruebas. */
export const SECRETO = 'secreto-solo-para-las-pruebas-de-api';

/** Lee la URL de `.test.env` y comprueba que es de una base de pruebas. */
function urlDePruebas(variable: string): string {
  const url = process.env[variable];
  if (!url) {
    throw new Error(`Falta ${variable}: copia .test.env.example a .test.env`);
  }
  return url;
}

/**
 * Bus falso que sustituye a Kafka. Guarda cada manejador por el nombre de su
 * evento, porque incidencias escucha más de uno.
 */
function crearBusFalso() {
  const manejadores = new Map<string, ManejadorEventoIntegracion>();
  return {
    publish: jest.fn(),
    subscribe: jest.fn(
      (evento: string, alRecibir: ManejadorEventoIntegracion) => {
        manejadores.set(evento, alRecibir);
        return Promise.resolve();
      },
    ),
    /** Entrega el evento a su manejador, como lo haría Kafka. */
    async entregar(evento: string, payload: unknown): Promise<void> {
      const manejador = manejadores.get(evento);
      if (!manejador) {
        throw new Error(`Nadie se ha suscrito a ${evento}`);
      }
      await manejador(payload);
    },
  };
}

export interface EntornoIncidencias {
  app: INestApplication<App>;
  mongo: Connection;
  /** Entrega un evento de integración al servicio, como lo haría Kafka. */
  entregar(evento: string, payload: unknown): Promise<void>;
  /** Documentos de MongoDB de un gestor, del más reciente al más antiguo. */
  documentosDe(gestorId: string): Promise<IncidenciaEntity[]>;
  /** Eventos guardados en KurrentDB; vacío si el stream no existe. */
  eventosDelStream(
    incidenciaId: string,
  ): Promise<{ type: string; data: unknown }[]>;
}

/** Arranca el servicio entero; lo único falso es Kafka. */
export async function arrancarIncidencias(): Promise<EntornoIncidencias> {
  process.env.JWT_SECRET = SECRETO;
  process.env.KURRENTDB_URL = urlDePruebas('KURRENTDB_URL_INCIDENCIAS');
  process.env.MONGODB_URI = urlDePruebas('MONGODB_URI_INCIDENCIAS');
  const bus = crearBusFalso();
  const modulo = await Test.createTestingModule({
    imports: [IncidenciasModule],
  })
    .overrideProvider(EventBusPort)
    .useValue(bus)
    .compile();
  const app = modulo.createNestApplication<INestApplication<App>>();
  configurarApp(app);
  await app.init();
  const kurrent = app.get(KurrentDBClient);
  const mongo = app.get<Connection>(getConnectionToken());
  if (!mongo.name.endsWith('_test')) {
    await app.close();
    throw new Error(`${mongo.name} no es una base de datos de pruebas`);
  }

  return {
    app,
    mongo,
    entregar: (evento, payload) => bus.entregar(evento, payload),
    documentosDe: (gestorId) =>
      mongo
        .collection<IncidenciaEntity>('incidencias')
        .find({ gestorId })
        .sort({ creadaEn: -1, _id: 1 })
        .toArray(),
    async eventosDelStream(incidenciaId) {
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
    },
  };
}

/** Repite la comprobación hasta que se cumple: la proyección es asíncrona. */
export async function esperarHasta(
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
