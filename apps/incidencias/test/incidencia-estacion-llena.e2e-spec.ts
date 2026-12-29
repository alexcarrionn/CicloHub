import { randomUUID } from 'node:crypto';
import { EVENTOS_INTEGRACION } from '@app/contratos';
import { idIncidenciaDeEstacionLlena } from '../src/incidencias/aplicacion/id-incidencia';
import {
  arrancarIncidencias,
  EntornoIncidencias,
  esperarHasta,
} from './soporte-incidencias';

/**
 * E3-112 contra el KurrentDB y el MongoDB de pruebas, una prueba por criterio
 * de aceptación. Cada una usa un gestor y una estación nuevos, porque los
 * eventos de KurrentDB no se pueden borrar.
 */

function estacionLlena(gestorId: string, estacionId: string) {
  return {
    idEvento: randomUUID(),
    tipo: EVENTOS_INTEGRACION.ESTACION_LLENA,
    ocurridoEn: '2026-12-28T10:00:00.000Z',
    version: 1,
    datos: {
      estacionId,
      gestorId,
      bicicletaId: randomUUID(),
      usuarioId: randomUUID(),
    },
  };
}

describe('Incidencia automática por estación llena (E3-112)', () => {
  let entorno: EntornoIncidencias;

  beforeAll(async () => {
    entorno = await arrancarIncidencias();
  });

  afterAll(async () => {
    await entorno?.app.close();
  });

  it('al consumir EstacionLlena se crea una incidencia ESTACION_LLENA, ABIERTA y del gestor de la estación', async () => {
    const gestorId = randomUUID();
    const estacionId = randomUUID();
    const aviso = estacionLlena(gestorId, estacionId);
    const incidenciaId = idIncidenciaDeEstacionLlena(estacionId).value;

    await entorno.entregar(EVENTOS_INTEGRACION.ESTACION_LLENA, aviso);

    expect(await entorno.eventosDelStream(incidenciaId)).toEqual([
      {
        type: 'IncidenciaCreada',
        data: {
          incidenciaId,
          tipo: 'ESTACION_LLENA',
          gestorId,
          bicicletaId: aviso.datos.bicicletaId,
          estacionId,
          usuarioId: aviso.datos.usuarioId,
          descripcion: 'La estación está llena',
          creadaEn: aviso.ocurridoEn,
        },
      },
    ]);
    await esperarHasta(
      async () => (await entorno.documentosDe(gestorId)).length === 1,
    );
    expect(await entorno.documentosDe(gestorId)).toEqual([
      {
        _id: incidenciaId,
        tipo: 'ESTACION_LLENA',
        gestorId,
        bicicletaId: aviso.datos.bicicletaId,
        estacionId,
        usuarioId: aviso.datos.usuarioId,
        descripcion: 'La estación está llena',
        estado: 'ABIERTA',
        creadaEn: new Date(aviso.ocurridoEn),
      },
    ]);
  });

  it('si la estación ya tiene una incidencia abierta, otro EstacionLlena no crea una nueva', async () => {
    const gestorId = randomUUID();
    const estacionId = randomUUID();
    const primero = estacionLlena(gestorId, estacionId);
    const segundo = estacionLlena(gestorId, estacionId);
    const otraEstacion = estacionLlena(gestorId, randomUUID());

    await entorno.entregar(EVENTOS_INTEGRACION.ESTACION_LLENA, primero);
    await entorno.entregar(EVENTOS_INTEGRACION.ESTACION_LLENA, segundo);
    // Se proyecta la última: cuando llega, ya se han proyectado las anteriores.
    await entorno.entregar(EVENTOS_INTEGRACION.ESTACION_LLENA, otraEstacion);

    const incidenciasDe = async (estacion: string) =>
      (await entorno.documentosDe(gestorId)).filter(
        (documento) => documento.estacionId === estacion,
      );
    await esperarHasta(
      async () =>
        (await incidenciasDe(otraEstacion.datos.estacionId)).length === 1,
    );
    const deLaEstacion = await incidenciasDe(estacionId);
    expect(deLaEstacion).toHaveLength(1);
    expect(deLaEstacion[0]).toMatchObject({
      bicicletaId: primero.datos.bicicletaId,
    });
  });
});
