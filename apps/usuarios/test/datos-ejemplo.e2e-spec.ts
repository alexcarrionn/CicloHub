import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { HttpStatus, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MensajeOutboxEntity } from '@app/persistencia';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { UsuarioEntity } from '../src/autenticacion/infraestructura/usuario.entity';
import { UsuarioPersistenciaMapper } from '../src/autenticacion/infraestructura/usuario-persistencia.mapper';
import { CodigoActivacionEntity } from '../src/codigos-activacion/infraestructura/codigo-activacion.entity';
import { CodigoActivacionPersistenciaMapper } from '../src/codigos-activacion/infraestructura/codigo-activacion-persistencia.mapper';
import { configurarApp } from '../src/configurar-app';
import { GestorEntity } from '../src/gestores/infraestructura/gestor.entity';
import { GestorEntityMapper } from '../src/gestores/infraestructura/gestor-entity.mapper';
import { SolicitudAltaEntity } from '../src/gestores/infraestructura/solicitud-alta.entity';
import { SolicitudAltaEntityMapper } from '../src/gestores/infraestructura/solicitud-alta-entity.mapper';
import { UsuariosModule } from '../src/usuarios.module';

const FICHERO = join(__dirname, '../../../db/usuarios/datos-ejemplo.sql');
const CONTRASENA = 'contrasena-de-ejemplo';
const TABLAS = [
  'outbox',
  'codigos_activacion',
  'usuarios',
  'solicitudes_alta',
  'gestores',
];

/**
 * Los datos de ejemplo se escriben en SQL, sin pasar por el dominio. Estas
 * pruebas avisan si una migración o una regla nueva los deja sin validez.
 */
describe('Datos de ejemplo de usuarios (E3-195, pruebas backend)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  /** Como el psql de Docker Compose: en una transacción y con la contraseña. */
  async function cargar(): Promise<void> {
    const sql = (await readFile(FICHERO, 'utf8')).replaceAll(
      ":'contrasena'",
      `'${CONTRASENA}'`,
    );
    await dataSource.transaction((manager) => manager.query(sql));
  }

  const contar = () =>
    Promise.all(
      [
        GestorEntity,
        SolicitudAltaEntity,
        UsuarioEntity,
        CodigoActivacionEntity,
        MensajeOutboxEntity,
      ].map((entidad) => dataSource.getRepository(entidad).count()),
    );

  beforeAll(async () => {
    process.env.JWT_SECRET = 'secreto-solo-para-las-pruebas-de-api';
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

    expect(antes).toEqual([2, 4, 6, 7, 2]);
    expect(await contar()).toEqual(antes);
  });

  it('cumplen las reglas del dominio', async () => {
    const gestores = await dataSource.getRepository(GestorEntity).find();
    const solicitudes = await dataSource
      .getRepository(SolicitudAltaEntity)
      .find();
    const usuarios = await dataSource.getRepository(UsuarioEntity).find();
    const codigos = await dataSource
      .getRepository(CodigoActivacionEntity)
      .find();

    // Los mappers lanzan un error si el dominio rechaza una fila
    expect(() => {
      gestores.forEach((fila) => GestorEntityMapper.aDominio(fila));
      solicitudes.forEach((fila) => SolicitudAltaEntityMapper.aDominio(fila));
      usuarios.forEach((fila) => UsuarioPersistenciaMapper.aDominio(fila));
      codigos.forEach((fila) =>
        CodigoActivacionPersistenciaMapper.aDominio(fila),
      );
    }).not.toThrow();
  });

  it.each(['gestor.premium@example.com', 'lucia@example.com'])(
    '%s puede iniciar sesión con la contraseña del entorno',
    async (email) => {
      await request(app.getHttpServer())
        .post('/sesiones')
        .send({ email, contrasena: CONTRASENA })
        .expect(HttpStatus.OK);
    },
  );

  it('dejan en el Outbox el GestorAutorizado de cada gestor, con su plan', async () => {
    const mensajes = await dataSource
      .getRepository(MensajeOutboxEntity)
      .find({ order: { clave: 'ASC' } });

    expect(mensajes.map(({ payload }) => payload)).toEqual([
      expect.objectContaining({
        idEvento: mensajes[0].idEvento,
        tipo: 'GestorAutorizado',
        version: 1,
        datos: { gestorId: mensajes[0].clave, plan: 'PREMIUM' },
      }),
      expect.objectContaining({
        idEvento: mensajes[1].idEvento,
        tipo: 'GestorAutorizado',
        version: 1,
        datos: { gestorId: mensajes[1].clave, plan: 'BASICO' },
      }),
    ]);
  });
});
