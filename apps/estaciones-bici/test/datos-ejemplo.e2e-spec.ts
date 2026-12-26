import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MensajeOutboxEntity } from '@app/persistencia';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import { EventBusPort } from '@app/shared';
import { DataSource } from 'typeorm';
import { EstadoBici } from '../src/bicicletas/dominio/estado-bici';
import { BicicletaEntity } from '../src/bicicletas/infraestructura/bicicleta.entity';
import { BicicletaPersistenciaMapper } from '../src/bicicletas/infraestructura/bicicleta-persistencia.mapper';
import { PasoPorEstacionEntity } from '../src/bicicletas/infraestructura/paso-por-estacion.entity';
import { EstacionesBiciModule } from '../src/estaciones-bici.module';
import { EstadoAnclaje } from '../src/estaciones/dominio/estado-anclaje';
import { EstadoEstacion } from '../src/estaciones/dominio/estado-estacion';
import { AnclajeEntity } from '../src/estaciones/infraestructura/anclaje.entity';
import { EstacionEntity } from '../src/estaciones/infraestructura/estacion.entity';
import { EstacionPersistenciaMapper } from '../src/estaciones/infraestructura/estacion-persistencia.mapper';
import { BusEventosEnMemoria } from './bus-eventos-en-memoria';

const FICHERO = join(
  __dirname,
  '../../../db/estaciones-bici/datos-ejemplo.sql',
);
const TABLAS = [
  'outbox',
  'eventos_procesados',
  'historial_bicicletas',
  'anclajes',
  'bicicletas',
  'estaciones',
];

/**
 * Los datos de ejemplo se escriben en SQL, sin pasar por el dominio. Estas
 * pruebas avisan si una migración o una regla nueva los deja sin validez.
 */
describe('Datos de ejemplo de estaciones-bici (E3-195, pruebas backend)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  /** Como el psql de Docker Compose: todo en una transacción. */
  async function cargar(): Promise<void> {
    const sql = await readFile(FICHERO, 'utf8');
    await dataSource.transaction((manager) => manager.query(sql));
  }

  const contar = () =>
    Promise.all(
      [
        EstacionEntity,
        AnclajeEntity,
        BicicletaEntity,
        PasoPorEstacionEntity,
        MensajeOutboxEntity,
      ].map((entidad) => dataSource.getRepository(entidad).count()),
    );

  async function leerEstaciones() {
    const filas = await dataSource
      .getRepository(EstacionEntity)
      .find({ relations: { anclajes: true } });
    return filas.map((fila) => EstacionPersistenciaMapper.aDominio(fila));
  }

  async function leerBicicletas() {
    const filas = await dataSource.getRepository(BicicletaEntity).find();
    return filas.map((fila) => BicicletaPersistenciaMapper.aDominio(fila));
  }

  beforeAll(async () => {
    process.env.JWT_SECRET = 'secreto-solo-para-las-pruebas-de-api';
    process.env.DATABASE_URL = urlBaseDePruebas('DATABASE_URL_ESTACIONES_BICI');
    const modulo = await Test.createTestingModule({
      imports: [EstacionesBiciModule],
    })
      .overrideProvider(EventBusPort)
      .useValue(new BusEventosEnMemoria())
      .compile();
    app = modulo.createNestApplication();
    await app.init();
    dataSource = app.get(DataSource);
    await comprobarBaseDePruebas(dataSource);
  });

  beforeEach(async () => {
    await vaciarTablas(dataSource, TABLAS);
    await cargar();
  });

  afterAll(async () => {
    await vaciarTablas(dataSource, TABLAS);
    await app.close();
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
  });

  it('se pueden cargar dos veces sin duplicar nada', async () => {
    const antes = await contar();

    await cargar();

    // 16 altas de bici y el cambio de estado de la que está en tránsito
    expect(antes).toEqual([6, 56, 16, 18, 17]);
    expect(await contar()).toEqual(antes);
  });

  it('cada estación tiene tantos anclajes como su capacidad, y la de baja está vacía', async () => {
    const estaciones = await leerEstaciones();

    estaciones.forEach((estacion) => {
      expect(estacion.anclajes).toHaveLength(estacion.capacidad.valor);
    });
    const deBaja = estaciones.filter(
      ({ estado }) => estado === EstadoEstacion.BAJA,
    );
    expect(deBaja.map((estacion) => estacion.estaVacia())).toEqual([true]);
  });

  it('las bicis disponibles están ancladas en una estación de su gestor y la que está en tránsito, en ninguna', async () => {
    const gestorDeCadaAnclada = new Map(
      (await leerEstaciones()).flatMap(({ anclajes, gestorId }) =>
        anclajes
          .filter((anclaje) => !anclaje.estaLibre())
          .map(({ bicicletaId }) => [bicicletaId, gestorId] as const),
      ),
    );

    (await leerBicicletas()).forEach((bici) => {
      expect(gestorDeCadaAnclada.get(bici.id.value)).toBe(
        bici.estado === EstadoBici.EN_TRANSITO ? undefined : bici.gestorId,
      );
    });
  });

  it('ningún anclaje averiado tiene bici', async () => {
    const averiados = (await leerEstaciones()).flatMap(({ anclajes }) =>
      anclajes.filter(({ estado }) => estado === EstadoAnclaje.AVERIADO),
    );

    expect(averiados.map((anclaje) => anclaje.estaLibre())).toEqual([true]);
  });

  it('el último paso del histórico de cada bici anclada es la estación en la que está', async () => {
    const mal = await dataSource.query<unknown[]>(`
      SELECT anclaje.bicicleta_id
      FROM anclajes anclaje
      WHERE anclaje.bicicleta_id IS NOT NULL AND anclaje.estacion_id IS DISTINCT FROM (
        SELECT paso.estacion_id FROM historial_bicicletas paso
        WHERE paso.bicicleta_id = anclaje.bicicleta_id
        ORDER BY paso.llegada_en DESC LIMIT 1
      )`);

    expect(mal).toEqual([]);
  });

  it('dejan en el Outbox el alta de cada bici y el cambio de la que está en tránsito', async () => {
    const mensajes = await dataSource.getRepository(MensajeOutboxEntity).find();
    const altas = mensajes.filter(({ tipo }) => tipo === 'BicicletaDadaDeAlta');
    const cambios = mensajes.filter(
      ({ tipo }) => tipo === 'EstadoBicicletaCambiado',
    );
    const enTransito = (await leerBicicletas()).filter((bici) =>
      bici.estaEnTransito(),
    );

    expect(altas).toHaveLength(16);
    expect(cambios.map(({ payload }) => payload)).toEqual<unknown[]>(
      enTransito.map((bici): unknown =>
        expect.objectContaining<object>({
          tipo: 'EstadoBicicletaCambiado',
          version: 1,
          datos: {
            bicicletaId: bici.id.value,
            gestorId: bici.gestorId,
            estadoAnterior: 'DISPONIBLE',
            estadoNuevo: 'EN_TRANSITO',
          },
        }),
      ),
    );
    mensajes.forEach(({ idEvento, tipo, payload }) => {
      expect(payload).toMatchObject({ idEvento, tipo });
    });
  });
});
