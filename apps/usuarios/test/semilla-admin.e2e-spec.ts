import { HttpStatus, INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { ContenidoToken } from '@app/contratos';
import { UsuarioEntity } from '../src/autenticacion/infraestructura/usuario.entity';
import { configurarApp } from '../src/configurar-app';
import { UsuariosModule } from '../src/usuarios.module';

const EMAIL_ADMIN = 'admin@ciclohub.local';
const CONTRASENA_ADMIN = 'contrasena-del-admin';

/** Semilla del admin (E3-85): se crea al arrancar, tras las migraciones. */
describe('Semilla del admin (pruebas backend)', () => {
  let app: INestApplication<App>;

  async function arrancar(): Promise<DataSource> {
    const modulo = await Test.createTestingModule({
      imports: [UsuariosModule],
    }).compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
    return app.get(DataSource);
  }

  /** Deja la tabla vacía con un arranque sin semilla, antes de cada caso. */
  async function vaciarSinSemilla(): Promise<void> {
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_CONTRASENA;
    const dataSource = await arrancar();
    // Antes de vaciar nada: si no es la base de pruebas, no se sigue.
    await comprobarBaseDePruebas(dataSource);
    await vaciarTablas(dataSource, ['usuarios']);
    await app.close();
  }

  beforeAll(() => {
    process.env.JWT_SECRET = 'secreto-solo-para-las-pruebas-de-api';
    process.env.DATABASE_URL = urlBaseDePruebas('DATABASE_URL_USUARIOS');
  });

  beforeEach(async () => {
    await vaciarSinSemilla();
    process.env.ADMIN_EMAIL = EMAIL_ADMIN;
    process.env.ADMIN_CONTRASENA = CONTRASENA_ADMIN;
  });

  afterEach(async () => {
    await app.close();
  });

  afterAll(() => {
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_CONTRASENA;
  });

  it('al arrancar crea el admin y puede iniciar sesión con rol ADMIN y sin gestor', async () => {
    await arrancar();

    const respuesta = await request(app.getHttpServer())
      .post('/sesiones')
      .send({ email: EMAIL_ADMIN, contrasena: CONTRASENA_ADMIN })
      .expect(HttpStatus.OK);

    const contenido = app
      .get(JwtService)
      .decode<ContenidoToken>((respuesta.body as { token: string }).token);
    expect(contenido.rol).toBe('ADMIN');
    expect(contenido.gestorId).toBeUndefined();
  });

  it('al volver a arrancar no crea otro admin', async () => {
    await arrancar();
    await app.close();

    const dataSource = await arrancar();

    const admins = await dataSource
      .getRepository(UsuarioEntity)
      .findBy({ rol: 'ADMIN' });
    expect(admins).toHaveLength(1);
  });
});
