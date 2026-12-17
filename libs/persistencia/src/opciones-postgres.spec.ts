import type { MigrationInterface } from 'typeorm';
import {
  Migraciones,
  opcionesApp,
  opcionesPostgres,
} from './opciones-postgres';

class MigracionPrueba1700000000000 implements MigrationInterface {
  up = () => Promise.resolve();

  down = () => Promise.resolve();
}

const MIGRACIONES: Migraciones = [MigracionPrueba1700000000000];

describe('opcionesPostgres', () => {
  it('se conecta a PostgreSQL con la URL de DATABASE_URL', () => {
    const opciones = opcionesPostgres(MIGRACIONES, {
      DATABASE_URL: 'postgres://usuarios:clave@localhost:5432/usuarios',
    });

    expect(opciones).toMatchObject({
      type: 'postgres',
      url: 'postgres://usuarios:clave@localhost:5432/usuarios',
    });
  });

  it('no sincroniza el esquema y usa las migraciones del servicio', () => {
    const opciones = opcionesPostgres(MIGRACIONES, {
      DATABASE_URL: 'postgres://x',
    });

    expect(opciones.synchronize).toBe(false);
    expect(opciones.migrations).toBe(MIGRACIONES);
  });

  it('falla si no hay DATABASE_URL', () => {
    expect(() => opcionesPostgres(MIGRACIONES, {})).toThrow(
      'Falta la variable de entorno DATABASE_URL',
    );
  });

  it('falla si DATABASE_URL está vacía', () => {
    expect(() => opcionesPostgres(MIGRACIONES, { DATABASE_URL: '' })).toThrow(
      'Falta la variable de entorno DATABASE_URL',
    );
  });
});

describe('opcionesApp', () => {
  const urlOriginal = process.env.DATABASE_URL;

  afterEach(() => {
    process.env.DATABASE_URL = urlOriginal;
  });

  it('lee DATABASE_URL del entorno del proceso si no se le pasa otro', () => {
    process.env.DATABASE_URL = 'postgres://del-proceso';

    expect(opcionesApp(MIGRACIONES)).toMatchObject({
      url: 'postgres://del-proceso',
    });
  });

  it('aplica las migraciones al arrancar y registra las entidades de cada contexto', () => {
    const opciones = opcionesApp(MIGRACIONES, { DATABASE_URL: 'postgres://x' });

    expect(opciones).toMatchObject({
      type: 'postgres',
      url: 'postgres://x',
      synchronize: false,
      migrations: MIGRACIONES,
      autoLoadEntities: true,
      migrationsRun: true,
    });
  });
});
