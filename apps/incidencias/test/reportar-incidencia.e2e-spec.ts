import { randomUUID } from 'node:crypto';
import { EVENTOS_INTEGRACION } from '@app/contratos';
import { idIncidenciaDeAveria } from '../src/incidencias/aplicacion/id-incidencia';
import { SuscripcionIncidenciasKurrentDb } from '../src/incidencias/infraestructura/suscripcion-incidencias-kurrentdb';
import {
  arrancarIncidencias,
  EntornoIncidencias,
  esperarHasta,
} from './soporte-incidencias';

/**
 * E3-18 contra el KurrentDB y el MongoDB de pruebas (perfil `pruebas` del
 * docker-compose.yml). Kafka se sustituye por un bus falso que guarda el
 * manejador suscrito: así la prueba entrega el evento como lo haría Kafka.
 *
 * Cada prueba usa un gestor nuevo, así no hace falta vaciar KurrentDB (sus
 * eventos no se pueden borrar) y las pruebas no se pisan.
 */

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

describe('Reportar incidencia (E3-18)', () => {
  let entorno: EntornoIncidencias;

  const entregar = (averia: unknown) =>
    entorno.entregar(EVENTOS_INTEGRACION.AVERIA_REPORTADA, averia);

  beforeAll(async () => {
    entorno = await arrancarIncidencias();
  });

  afterAll(async () => {
    await entorno?.app.close();
  });

  it('al consumir AveriaReportada guarda IncidenciaCreada en KurrentDB y la proyecta ABIERTA en MongoDB', async () => {
    const gestorId = randomUUID();
    const averia = averiaReportada(gestorId);
    const incidenciaId = idIncidenciaDeAveria(averia.idEvento).value;

    await entregar(averia);

    expect(await entorno.eventosDelStream(incidenciaId)).toEqual([
      {
        type: 'IncidenciaCreada',
        data: {
          incidenciaId,
          tipo: 'AVERIA',
          gestorId,
          bicicletaId: averia.datos.bicicletaId,
          estacionId: averia.datos.estacionId,
          usuarioId: averia.datos.usuarioId,
          descripcion: 'Freno roto',
          creadaEn: averia.ocurridoEn,
        },
      },
    ]);
    await esperarHasta(
      async () => (await entorno.documentosDe(gestorId)).length === 1,
    );
    const [documento] = await entorno.documentosDe(gestorId);
    expect(documento).toEqual({
      _id: incidenciaId,
      tipo: 'AVERIA',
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

    await entregar(averia);
    await expect(entregar(averia)).resolves.toBeUndefined();

    expect(await entorno.eventosDelStream(incidenciaId)).toHaveLength(1);
    await esperarHasta(
      async () => (await entorno.documentosDe(gestorId)).length === 1,
    );
    // Se da tiempo a que llegara una segunda proyección, si la hubiera.
    await new Promise((resolver) => {
      setTimeout(resolver, 500);
    });
    expect(await entorno.documentosDe(gestorId)).toHaveLength(1);
  });

  it('si se borra la colección de MongoDB y se reproducen los eventos, la proyección se reconstruye igual', async () => {
    const gestorId = randomUUID();
    await entregar(averiaReportada(gestorId, 'Cadena rota'));
    await entregar(averiaReportada(gestorId, 'Rueda pinchada'));
    await esperarHasta(
      async () => (await entorno.documentosDe(gestorId)).length === 2,
    );
    const antes = await entorno.documentosDe(gestorId);

    await entorno.mongo.dropCollection('incidencias');
    expect(await entorno.documentosDe(gestorId)).toEqual([]);
    await entorno.app.get(SuscripcionIncidenciasKurrentDb).reconstruir();

    await esperarHasta(
      async () => (await entorno.documentosDe(gestorId)).length === 2,
    );
    expect(await entorno.documentosDe(gestorId)).toEqual(antes);
  });

  it('una avería sin descripción no guarda nada y el error llega al bus (DLQ)', async () => {
    const averia = averiaReportada(randomUUID(), '  ');
    const incidenciaId = idIncidenciaDeAveria(averia.idEvento).value;

    await expect(entregar(averia)).rejects.toThrow('no válida');

    expect(await entorno.eventosDelStream(incidenciaId)).toEqual([]);
  });
});
