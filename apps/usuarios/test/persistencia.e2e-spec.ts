import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
} from '@app/persistencia/pruebas';
import { DataSource } from 'typeorm';
import { configurarApp } from '../src/configurar-app';
import { UsuariosModule } from '../src/usuarios.module';

const SECRETO = 'secreto-solo-para-las-pruebas-de-api';

/**
 * Comprueba que usuarios arranca contra su base de datos de pruebas y deja el
 * esquema al día: las migraciones se aplican solas al arrancar.
 */
describe('Base de datos de usuarios (pruebas backend)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
    process.env.JWT_SECRET = SECRETO;
    process.env.DATABASE_URL = urlBaseDePruebas('DATABASE_URL_USUARIOS');
    const modulo = await Test.createTestingModule({
      imports: [UsuariosModule],
    }).compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
    dataSource = app.get(DataSource);
    await comprobarBaseDePruebas(dataSource);
  });

  afterAll(async () => {
    await app.close();
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
  });

  it('se conecta a la base de pruebas', () => {
    expect(dataSource.isInitialized).toBe(true);
  });

  it('no deja migraciones pendientes al arrancar', async () => {
    const hayPendientes = await dataSource.showMigrations();

    expect(hayPendientes).toBe(false);
  });
});
