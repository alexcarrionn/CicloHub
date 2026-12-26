import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
} from '@app/persistencia/pruebas';
import { EventBusPort } from '@app/shared';
import { DataSource } from 'typeorm';
import { EstacionesBiciModule } from '../src/estaciones-bici.module';
import { BusEventosEnMemoria } from './bus-eventos-en-memoria';

interface TablaDeGestor {
  tabla: string;
  /** Si algún índice completo tiene `gestor_id` como primera columna. */
  indexada: boolean;
}

/**
 * Multi-tenant: las consultas de un gestor filtran por `gestor_id`. Lee el
 * catálogo de PostgreSQL, así que también revisa las tablas que se añadan
 * después.
 */
describe('Índices por gestor de estaciones-bici (E3-195, pruebas backend)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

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

  afterAll(async () => {
    await app.close();
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
  });

  it('toda tabla con gestor_id tiene un índice que empieza por esa columna', async () => {
    const tablas = await dataSource.query<TablaDeGestor[]>(`
      SELECT tabla.relname AS tabla, EXISTS (
        SELECT 1 FROM pg_index indice
        WHERE indice.indrelid = tabla.oid
          AND indice.indkey[0] = columna.attnum
          AND indice.indpred IS NULL
          AND indice.indisvalid
      ) AS indexada
      FROM pg_class tabla
      JOIN pg_attribute columna ON columna.attrelid = tabla.oid
      WHERE tabla.relkind IN ('r', 'p')
        AND tabla.relnamespace = 'public'::regnamespace
        AND columna.attname = 'gestor_id'
        AND NOT columna.attisdropped
      ORDER BY tabla.relname`);

    // Que las encuentre: con una lista vacía la siguiente pasaría siempre
    expect(tablas.map(({ tabla }) => tabla)).toEqual(
      expect.arrayContaining([
        'bicicletas',
        'estaciones',
        'historial_bicicletas',
      ]),
    );
    expect(tablas.filter(({ indexada }) => !indexada)).toEqual([]);
  });
});
