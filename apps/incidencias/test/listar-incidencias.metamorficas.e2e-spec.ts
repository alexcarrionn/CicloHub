import { randomUUID } from 'node:crypto';
import {
  ResumenIncidencia,
  VistaIncidencias,
} from '../src/incidencias/aplicacion/vista-incidencias';
import { EstadoIncidencia } from '../src/incidencias/dominio/estado-incidencia';
import { TipoIncidencia } from '../src/incidencias/dominio/tipo-incidencia';
import { arrancarIncidencias, EntornoIncidencias } from './soporte-incidencias';

const CASOS = 15;
const SEMILLA = 2026;
const TIPOS = Object.values(TipoIncidencia);

/** Números de 0 a 1 que se repiten siempre igual, para reproducir un fallo. */
function generadorConSemilla(semilla: number): () => number {
  let estado = semilla;
  return () => {
    estado = (estado * 48_271) % 2_147_483_647;
    return estado / 2_147_483_647;
  };
}

const aleatorio = generadorConSemilla(SEMILLA);
const entero = (maximo: number) => Math.floor(aleatorio() * maximo);

/** De 2 a 13 incidencias en cualquier orden, cada una de un minuto distinto. */
function incidenciasAlAzar(gestorId: string): ResumenIncidencia[] {
  const minutos = new Set(
    Array.from({ length: 2 + entero(12) }, () => entero(40_000)),
  );
  return [...minutos].map((minuto) => ({
    id: randomUUID(),
    tipo: TIPOS[entero(TIPOS.length)],
    gestorId,
    bicicletaId: randomUUID(),
    estacionId: randomUUID(),
    usuarioId: randomUUID(),
    descripcion: `Incidencia del minuto ${minuto}`,
    estado: EstadoIncidencia.ABIERTA,
    creadaEn: new Date(Date.UTC(2026, 11, 1, 0, minuto)),
  }));
}

// Pruebas metamórficas contra el MongoDB de pruebas: no se escribe a mano qué
// lista corresponde a cada caso, se relacionan los resultados de dos consultas.
describe('Lista de incidencias (E3-113, pruebas metamórficas)', () => {
  let entorno: EntornoIncidencias;
  let vista: VistaIncidencias;

  // Cada caso tiene su gestor, así no se pisan
  const casos = Array.from({ length: CASOS }, (_valor, numero) => {
    const gestorId = randomUUID();
    return {
      caso: `caso ${numero + 1}`,
      gestorId,
      incidencias: incidenciasAlAzar(gestorId),
      deOtroGestor: incidenciasAlAzar(randomUUID()),
    };
  });

  /** De una en una, como las guarda el proyector. */
  const guardar = (incidencias: readonly ResumenIncidencia[]) =>
    incidencias.reduce(
      (anteriores, incidencia) =>
        anteriores.then(() => vista.guardar(incidencia)),
      Promise.resolve(),
    );

  beforeAll(async () => {
    entorno = await arrancarIncidencias();
    vista = entorno.app.get(VistaIncidencias);
    await guardar(casos.flatMap(({ incidencias }) => incidencias));
  });

  afterAll(async () => {
    await entorno?.mongo.collection('incidencias').deleteMany({
      gestorId: {
        $in: casos.flatMap(({ gestorId, deOtroGestor }) => [
          gestorId,
          deOtroGestor[0].gestorId,
        ]),
      },
    });
    await entorno?.app.close();
  });

  describe('RM1, partición: las listas de cada tipo juntas forman la completa', () => {
    it.each(casos)('$caso', async ({ gestorId, incidencias }) => {
      const completa = await vista.listarDeGestor(gestorId);

      const porTipo = await Promise.all(
        TIPOS.map((tipo) => vista.listarDeGestor(gestorId, { tipo })),
      );

      expect(completa).toHaveLength(incidencias.length);
      // Cada una trae solo las suyas y en el mismo orden que la completa
      expect(porTipo).toEqual(
        TIPOS.map((tipo) =>
          completa.filter((incidencia) => incidencia.tipo === tipo),
        ),
      );
    });
  });

  describe('RM2, independencia: las incidencias de otro gestor no la cambian', () => {
    it.each(casos)('$caso', async ({ gestorId, deOtroGestor }) => {
      const origen = await vista.listarDeGestor(gestorId);

      await guardar(deOtroGestor);

      expect(await vista.listarDeGestor(gestorId)).toEqual(origen);
    });
  });
});
