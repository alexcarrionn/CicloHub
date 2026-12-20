import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { MensajeOutboxEntity } from '@app/persistencia';
import { MIGRACIONES } from './migraciones';

describe('data-source de estaciones-bici', () => {
  const urlAnterior = process.env.DATABASE_URL;

  beforeAll(() => {
    process.env.DATABASE_URL =
      'postgres://prueba:prueba@localhost:5432/estaciones-bici';
  });

  afterAll(() => {
    if (urlAnterior === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = urlAnterior;
    }
  });

  it('prepara la conexión de la CLI con las migraciones del servicio', () => {
    // Se carga aquí porque crea la conexión al cargarse y necesita la URL.
    const dataSource = jest.requireActual<{ default: DataSource }>(
      './data-source',
    ).default;

    expect(dataSource).toBeInstanceOf(DataSource);
    expect(dataSource.isInitialized).toBe(false);
    expect(dataSource.options.migrations).toEqual(MIGRACIONES);
    expect(dataSource.options.entities).toEqual([
      join(__dirname, '..', '**', '*.entity.ts'),
      MensajeOutboxEntity,
    ]);
  });
});
