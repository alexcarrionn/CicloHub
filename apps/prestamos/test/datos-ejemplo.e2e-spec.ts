import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  DatosAveriaReportada,
  EventoIntegracion,
  TOPICS,
} from '@app/contratos';
import { MensajeOutboxEntity } from '@app/persistencia';
import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import { EventBusPort } from '@app/shared';
import { DataSource, IsNull } from 'typeorm';
import { AlquilerEntity } from '../src/alquileres/infraestructura/alquiler.entity';
import { PrestamosModule } from '../src/prestamos.module';

const CARPETA = join(__dirname, '../../../db');
const TABLAS = ['outbox', 'alquileres'];

/** Cada línea es `cabecera|clave|mensaje`, como la lee el productor de Kafka. */
async function leerAverias() {
  const texto = await readFile(
    join(CARPETA, 'incidencias/averias-ejemplo.txt'),
    'utf8',
  );
  return texto
    .trim()
    .split('\n')
    .map(
      (linea) =>
        JSON.parse(
          linea.split('|').slice(2).join('|'),
        ) as EventoIntegracion<DatosAveriaReportada>,
    );
}

/**
 * Los datos de ejemplo se escriben en SQL, sin pasar por el dominio. Estas
 * pruebas avisan si una migración o una regla nueva los deja sin validez.
 */
describe('Datos de ejemplo de prestamos (E3-195, pruebas backend)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  /** Como el psql de Docker Compose: todo en una transacción. */
  async function cargar(): Promise<void> {
    const sql = await readFile(
      join(CARPETA, 'prestamos/datos-ejemplo.sql'),
      'utf8',
    );
    await dataSource.transaction((manager) => manager.query(sql));
  }

  const contar = () =>
    Promise.all(
      [AlquilerEntity, MensajeOutboxEntity].map((entidad) =>
        dataSource.getRepository(entidad).count(),
      ),
    );

  beforeAll(async () => {
    process.env.JWT_SECRET = 'secreto-solo-para-las-pruebas-de-api';
    process.env.DATABASE_URL = urlBaseDePruebas('DATABASE_URL_PRESTAMOS');
    const modulo = await Test.createTestingModule({
      imports: [PrestamosModule],
    })
      .overrideProvider(EventBusPort)
      .useValue({
        publish: () => Promise.resolve(),
        subscribe: () => Promise.resolve(),
      })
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

    expect(antes).toEqual([11, 1]);
    expect(await contar()).toEqual(antes);
  });

  it('ni una bici ni un usuario tienen dos alquileres a la vez', async () => {
    const solapados = await dataSource.query<unknown[]>(`
      SELECT uno.id, otro.id
      FROM alquileres uno
      JOIN alquileres otro ON uno.id < otro.id
        AND (uno.bicicleta_id = otro.bicicleta_id OR uno.usuario_id = otro.usuario_id)
        AND tstzrange(uno.fecha_inicio, uno.fecha_fin) && tstzrange(otro.fecha_inicio, otro.fecha_fin)`);

    expect(solapados).toEqual([]);
  });

  it('cada avería de ejemplo sale de un alquiler terminado con sus mismos datos', async () => {
    const averias = await leerAverias();
    const alquileres = dataSource.getRepository(AlquilerEntity);

    const encontrados = await Promise.all(
      averias.map(({ datos, ocurridoEn }) =>
        alquileres.countBy({
          id: datos.alquilerId,
          bicicletaId: datos.bicicletaId,
          usuarioId: datos.usuarioId,
          gestorId: datos.gestorId,
          fin: new Date(ocurridoEn),
        }),
      ),
    );

    expect(encontrados).toEqual([1, 1, 1, 1]);
  });

  it('solo el alquiler abierto deja su BicicletaAlquilada en el Outbox', async () => {
    const [abierto, ...otros] = await dataSource
      .getRepository(AlquilerEntity)
      .findBy({ fin: IsNull() });
    const [mensaje] = await dataSource
      .getRepository(MensajeOutboxEntity)
      .find();

    expect(otros).toEqual([]);
    expect(mensaje).toMatchObject({
      tipo: 'BicicletaAlquilada',
      topic: TOPICS.PRESTAMOS,
      clave: abierto.bicicletaId,
      secuencia: '1',
      payload: {
        idEvento: mensaje.idEvento,
        tipo: 'BicicletaAlquilada',
        ocurridoEn: abierto.inicio.toISOString(),
        version: 1,
        datos: {
          alquilerId: abierto.id,
          bicicletaId: abierto.bicicletaId,
          usuarioId: abierto.usuarioId,
          gestorId: abierto.gestorId,
        },
      },
    });
  });
});
