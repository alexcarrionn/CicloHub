import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { MensajeOutboxEntity } from '@app/persistencia';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import { DataSource } from 'typeorm';
import { ServicioLimitesUso } from '../src/gestores/aplicacion/servicio-limites-uso';
import { Gestor } from '../src/gestores/dominio/gestor';
import { Plan } from '../src/gestores/dominio/plan';
import { RepositorioGestores } from '../src/gestores/dominio/repositorio-gestores';
import { GestorEntity } from '../src/gestores/infraestructura/gestor.entity';
import { UsuariosModule } from '../src/usuarios.module';

const SECRETO = 'secreto-solo-para-las-pruebas-de-api';

describe('Límites de uso contra PostgreSQL (transacción, concurrencia y CHECK)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let servicio: ServicioLimitesUso;

  async function crearGestor(): Promise<Gestor> {
    const gestor = Gestor.darDeAlta(
      {
        organizacion: 'Ayuntamiento de Murcia',
        plan: Plan.create('BASICO').value as Plan,
      },
      new Date('2026-12-21T10:00:00Z'),
    );
    gestor.pullDomainEvents();
    await app.get(RepositorioGestores).save(gestor);
    return gestor;
  }

  beforeAll(async () => {
    process.env.JWT_SECRET = SECRETO;
    process.env.DATABASE_URL = urlBaseDePruebas('DATABASE_URL_USUARIOS');
    const modulo = await Test.createTestingModule({
      imports: [UsuariosModule],
    }).compile();
    app = modulo.createNestApplication();
    await app.init();
    dataSource = app.get(DataSource);
    await comprobarBaseDePruebas(dataSource);
    servicio = app.get(ServicioLimitesUso);
  });

  beforeEach(async () => {
    await vaciarTablas(dataSource, ['gestores', 'outbox']);
  });

  afterAll(async () => {
    await app.close();
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
  });

  it('si falla el INSERT en outbox, revierte también la actualización en gestores', async () => {
    const gestor = await crearGestor();
    await dataSource.query(
      `CREATE OR REPLACE FUNCTION fallar_outbox_limites() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'fallo simulado en outbox'; END $$ LANGUAGE plpgsql`,
    );
    await dataSource.query(
      `CREATE TRIGGER fallar_outbox_limites BEFORE INSERT ON "outbox" FOR EACH ROW EXECUTE FUNCTION fallar_outbox_limites()`,
    );

    try {
      await expect(
        servicio.cambiar(gestor.id.value, {
          limiteDiarioMinutos: 90,
          limiteSemanalMinutos: 420,
        }),
      ).rejects.toThrow('fallo simulado en outbox');
    } finally {
      await dataSource.query(`DROP TRIGGER fallar_outbox_limites ON "outbox"`);
      await dataSource.query(`DROP FUNCTION fallar_outbox_limites()`);
    }

    const fila = await dataSource
      .getRepository(GestorEntity)
      .findOneByOrFail({ id: gestor.id.value });
    expect(fila.limiteDiarioMinutos).toBeNull();
    expect(fila.limiteSemanalMinutos).toBeNull();
    expect(await dataSource.getRepository(MensajeOutboxEntity).count()).toBe(0);
  });

  it('dos cambios concurrentes (diario y semanal) no pierden actualizaciones y generan secuencias consecutivas', async () => {
    const gestor = await crearGestor();

    const [resDiario, resSemanal] = await Promise.all([
      servicio.cambiar(gestor.id.value, { limiteDiarioMinutos: 90 }),
      servicio.cambiar(gestor.id.value, { limiteSemanalMinutos: 420 }),
    ]);

    expect(resDiario.isRight()).toBe(true);
    expect(resSemanal.isRight()).toBe(true);
    const fila = await dataSource
      .getRepository(GestorEntity)
      .findOneByOrFail({ id: gestor.id.value });
    expect(fila.limiteDiarioMinutos).toBe(90);
    expect(fila.limiteSemanalMinutos).toBe(420);

    const mensajes = await dataSource
      .getRepository(MensajeOutboxEntity)
      .find({ where: { clave: gestor.id.value }, order: { secuencia: 'ASC' } });
    expect(mensajes).toHaveLength(2);
    expect(mensajes.map((m) => m.secuencia)).toEqual(['1', '2']);
    expect(mensajes.map((m) => m.tipo)).toEqual([
      'LimitesGestorCambiados',
      'LimitesGestorCambiados',
    ]);
  });

  it('las restricciones CHECK rechazan límites negativos directos en SQL', async () => {
    const gestor = await crearGestor();

    await expect(
      dataSource.query(
        `UPDATE "gestores" SET "limite_diario_minutos" = -1 WHERE "id" = $1`,
        [gestor.id.value],
      ),
    ).rejects.toThrow(/ck_gestores_limite_diario_no_negativo/);

    await expect(
      dataSource.query(
        `UPDATE "gestores" SET "limite_semanal_minutos" = -1 WHERE "id" = $1`,
        [gestor.id.value],
      ),
    ).rejects.toThrow(/ck_gestores_limite_semanal_no_negativo/);
  });
});
