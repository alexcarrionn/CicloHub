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

const ENTORNO = {
  TRANSPORTISTA_EMAIL: 'transportistas@ciclohub.local',
  TRANSPORTISTA_CONTRASENA: 'contrasena-de-la-app',
  TRANSPORTISTA_GESTOR_ID: '6f1c2a54-3b0e-4c57-9d0a-2f6f3f1f9a10',
};

/** Cuenta de la app de transportistas (E3-89): se crea al arrancar. */
describe('Semilla del transportista (pruebas backend)', () => {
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

  function quitarEntorno(): void {
    Object.keys(ENTORNO).forEach((variable) => {
      delete process.env[variable];
    });
  }

  beforeAll(() => {
    process.env.JWT_SECRET = 'secreto-solo-para-las-pruebas-de-api';
    process.env.DATABASE_URL = urlBaseDePruebas('DATABASE_URL_USUARIOS');
  });

  // Deja la tabla vacía con un arranque sin semilla.
  beforeEach(async () => {
    quitarEntorno();
    const dataSource = await arrancar();
    // Antes de vaciar nada: si no es la base de pruebas, no se sigue.
    await comprobarBaseDePruebas(dataSource);
    await vaciarTablas(dataSource, ['usuarios']);
    await app.close();
    Object.assign(process.env, ENTORNO);
  });

  afterEach(async () => {
    await app.close();
  });

  afterAll(() => {
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
    quitarEntorno();
  });

  it('puede iniciar sesión con rol TRANSPORTISTA y el gestor configurado', async () => {
    await arrancar();

    const respuesta = await request(app.getHttpServer())
      .post('/sesiones')
      .send({
        email: ENTORNO.TRANSPORTISTA_EMAIL,
        contrasena: ENTORNO.TRANSPORTISTA_CONTRASENA,
      })
      .expect(HttpStatus.OK);

    const contenido = app
      .get(JwtService)
      .decode<ContenidoToken>((respuesta.body as { token: string }).token);
    expect(contenido).toMatchObject({
      rol: 'TRANSPORTISTA',
      gestorId: ENTORNO.TRANSPORTISTA_GESTOR_ID,
    });
  });

  it('al volver a arrancar no crea otra cuenta', async () => {
    await arrancar();
    await app.close();

    const dataSource = await arrancar();

    const cuentas = await dataSource.getRepository(UsuarioEntity).find();
    expect(cuentas).toHaveLength(1);
  });
});
