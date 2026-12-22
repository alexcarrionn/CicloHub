import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import { MensajeOutboxEntity } from '@app/persistencia';
import { DataSource } from 'typeorm';
import { Email } from '../src/autenticacion/dominio/email';
import { UsuarioEntity } from '../src/autenticacion/infraestructura/usuario.entity';
import { ServicioRevisionSolicitudes } from '../src/gestores/aplicacion/servicio-revision-solicitudes';
import { Transaccion } from '../src/gestores/aplicacion/transaccion';
import { SolicitudDuplicadaError } from '../src/gestores/dominio/errores/solicitud-duplicada.error';
import { SolicitudYaRevisadaError } from '../src/gestores/dominio/errores/solicitud-ya-revisada.error';
import { EstadoSolicitud } from '../src/gestores/dominio/estado-solicitud';
import { Gestor } from '../src/gestores/dominio/gestor';
import { Plan } from '../src/gestores/dominio/plan';
import { RepositorioSolicitudesAlta } from '../src/gestores/dominio/repositorio-solicitudes-alta';
import { SolicitudAlta } from '../src/gestores/dominio/solicitud-alta';
import { GestorEntity } from '../src/gestores/infraestructura/gestor.entity';
import { SolicitudAltaEntity } from '../src/gestores/infraestructura/solicitud-alta.entity';
import { UsuariosModule } from '../src/usuarios.module';

const SECRETO = 'secreto-solo-para-las-pruebas-de-api';
const EMAIL = 'lucia@ayto-ejemplo.es';
/** Lo que se espera, como mucho, a que una operación se quede bloqueada. */
const MAXIMO_ESPERA_MS = 3000;

/**
 * Integración del servicio de revisión con PostgreSQL (pruebas de datos): lo
 * que guarda, la transacción y la concurrencia. La API se prueba aparte.
 */
describe('Revisión de solicitudes contra PostgreSQL', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let servicio: ServicioRevisionSolicitudes;

  const filas = <T extends object>(entidad: new () => T) =>
    dataSource.getRepository(entidad).find();

  async function guardarPendiente(): Promise<SolicitudAlta> {
    const solicitud = SolicitudAlta.solicitar({
      nombre: 'Lucía',
      apellidos: 'Martínez Pérez',
      organizacion: 'Ayuntamiento de Murcia',
      telefono: '+34968000000',
      email: Email.create(EMAIL).value as Email,
      hashContrasena: '$2b$10$hash-de-prueba',
      plan: Plan.create('PREMIUM').value as Plan,
    }).value as SolicitudAlta;
    await app.get(RepositorioSolicitudesAlta).guardarNueva(solicitud);
    return solicitud;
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
    servicio = app.get(ServicioRevisionSolicitudes);
  });

  beforeEach(async () => {
    await vaciarTablas(dataSource, [
      'solicitudes_alta',
      'gestores',
      'usuarios',
      'outbox',
    ]);
  });

  afterAll(async () => {
    await app.close();
    delete process.env.JWT_SECRET;
    delete process.env.DATABASE_URL;
  });

  it('al autorizar guarda la solicitud AUTORIZADA, el gestor y su usuario', async () => {
    const solicitud = await guardarPendiente();

    const resultado = await servicio.autorizar(solicitud.id.value);

    expect(resultado.isRight()).toBe(true);
    const [fila] = await filas(SolicitudAltaEntity);
    expect(fila.estado).toBe(EstadoSolicitud.AUTORIZADA);
    const [gestor] = await filas(GestorEntity);
    expect(gestor).toMatchObject({
      organizacion: 'Ayuntamiento de Murcia',
      plan: 'PREMIUM',
    });
    const [usuario] = await filas(UsuarioEntity);
    expect(usuario).toMatchObject({
      email: EMAIL,
      rol: 'GESTOR',
      estado: 'ACTIVO',
      gestorId: gestor.id,
      hashContrasena: '$2b$10$hash-de-prueba',
    });
  });

  it('al rechazar solo cambia la solicitud', async () => {
    const solicitud = await guardarPendiente();

    await servicio.rechazar(solicitud.id.value);

    const [fila] = await filas(SolicitudAltaEntity);
    expect(fila.estado).toBe(EstadoSolicitud.RECHAZADA);
    expect(await filas(GestorEntity)).toHaveLength(0);
    expect(await filas(UsuarioEntity)).toHaveLength(0);
  });

  it('si falla guardar el evento en el Outbox, no queda guardado ni el gestor ni su usuario', async () => {
    const solicitud = await guardarPendiente();
    // Un trigger hace fallar el INSERT en el Outbox, que es lo último que se
    // guarda: para entonces ya se han escrito la solicitud, el gestor y el
    // usuario en la misma transacción.
    await dataSource.query(
      `CREATE OR REPLACE FUNCTION fallar_outbox() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'fallo simulado en el outbox'; END $$ LANGUAGE plpgsql`,
    );
    await dataSource.query(
      `CREATE TRIGGER fallar_outbox BEFORE INSERT ON "outbox" FOR EACH ROW EXECUTE FUNCTION fallar_outbox()`,
    );

    try {
      await expect(servicio.autorizar(solicitud.id.value)).rejects.toThrow(
        'fallo simulado en el outbox',
      );
    } finally {
      await dataSource.query(`DROP TRIGGER fallar_outbox ON "outbox"`);
      await dataSource.query(`DROP FUNCTION fallar_outbox()`);
    }

    const [fila] = await filas(SolicitudAltaEntity);
    expect(fila.estado).toBe(EstadoSolicitud.PENDIENTE);
    expect(await filas(GestorEntity)).toHaveLength(0);
    expect(await filas(UsuarioEntity)).toHaveLength(0);
  });

  it('si algo falla a mitad de la transacción, no queda nada guardado', async () => {
    const gestor = Gestor.darDeAlta(
      {
        organizacion: 'Ayuntamiento de Murcia',
        plan: Plan.create('BASICO').value as Plan,
      },
      new Date(),
    );

    await expect(
      app.get(Transaccion).ejecutar(async ({ gestores }) => {
        await gestores.save(gestor);
        throw new Error('fallo simulado después de guardar');
      }),
    ).rejects.toThrow('fallo simulado');

    expect(await filas(GestorEntity)).toHaveLength(0);
  });

  /** Espera a que alguna conexión de esta base esté parada por un bloqueo. */
  async function esperarBloqueo(
    limite = Date.now() + MAXIMO_ESPERA_MS,
  ): Promise<void> {
    const paradas: unknown[] = await dataSource.query(
      `SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`,
    );
    if (paradas.length > 0) {
      return;
    }
    if (Date.now() > limite) {
      throw new Error('Ninguna operación se ha quedado esperando');
    }
    await new Promise((resolver) => {
      setTimeout(resolver, 20);
    });
    await esperarBloqueo(limite);
  }

  it('si a la vez se crea una cuenta con su email, devuelve SolicitudDuplicadaError y no guarda nada', async () => {
    const solicitud = await guardarPendiente();
    const otra = dataSource.createQueryRunner();
    await otra.connect();
    await otra.startTransaction();
    // Sin confirmar: la autorización todavía no la ve al buscar el email, y al
    // insertar la suya tiene que esperar por el índice único.
    await otra.query(
      `INSERT INTO usuarios (id, email, hash_contrasena, rol, estado, gestor_id) VALUES ('3b241101-e2bb-4255-8caf-4136c566a962', $1, 'hash', 'USUARIO', 'ACTIVO', '9f1c2c1e-5d0b-4a52-9a3e-0c6f3d1b7a10')`,
      [EMAIL],
    );

    const enCurso = servicio.autorizar(solicitud.id.value);
    try {
      await esperarBloqueo();
    } finally {
      await otra.commitTransaction();
      await otra.release();
    }
    const resultado = await enCurso;

    expect(resultado.isLeft()).toBe(true);
    expect(resultado.value).toBeInstanceOf(SolicitudDuplicadaError);
    const [fila] = await filas(SolicitudAltaEntity);
    expect(fila.estado).toBe(EstadoSolicitud.PENDIENTE);
    expect(await filas(GestorEntity)).toHaveLength(0);
    expect(await filas(UsuarioEntity)).toHaveLength(1);
    expect(await filas(MensajeOutboxEntity)).toHaveLength(0);
  });

  it('con dos autorizaciones a la vez, solo una crea el gestor', async () => {
    const solicitud = await guardarPendiente();

    const resultados = await Promise.all([
      servicio.autorizar(solicitud.id.value),
      servicio.autorizar(solicitud.id.value),
    ]);

    expect(resultados.filter((r) => r.isRight())).toHaveLength(1);
    const fallida = resultados.find((r) => r.isLeft());
    expect(fallida?.value).toBeInstanceOf(SolicitudYaRevisadaError);
    expect(await filas(GestorEntity)).toHaveLength(1);
    expect(await filas(UsuarioEntity)).toHaveLength(1);
    expect(await filas(MensajeOutboxEntity)).toHaveLength(1);
  });
});
