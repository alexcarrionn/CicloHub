import {
  comprobarBaseDePruebas,
  urlBaseDePruebas,
  vaciarTablas,
} from '@app/persistencia/pruebas';
import { opcionesApp } from '@app/persistencia';
import { ConfigModule } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource, QueryFailedError } from 'typeorm';
import { Codigo } from '../src/codigos-activacion/dominio/codigo';
import { CodigoActivacion } from '../src/codigos-activacion/dominio/codigo-activacion';
import { EstadoCodigoActivacion } from '../src/codigos-activacion/dominio/estado-codigo-activacion';
import { CodigoActivacionEntity } from '../src/codigos-activacion/infraestructura/codigo-activacion.entity';
import { RepositorioCodigosActivacionTypeorm } from '../src/codigos-activacion/infraestructura/repositorio-codigos-activacion-typeorm';
import { MIGRACIONES } from '../src/persistencia/migraciones';

const GESTOR_ID = '3b241101-e2bb-4255-8caf-4136c566a962';
const OTRO_GESTOR_ID = '9f1c2d3e-4b5a-4c6d-8e7f-0a1b2c3d4e5f';
const NO_EXISTE = '0b7e3a1c-2d4f-4e6a-8b9c-1d2e3f4a5b6c';
const AHORA = new Date('2026-12-14T10:00:00.000Z');

function codigo(valor: string): Codigo {
  return Codigo.create(valor).value as Codigo;
}

function nuevo(valor = 'K7MX2QPA', gestorId = GESTOR_ID): CodigoActivacion {
  return CodigoActivacion.create({
    codigo: codigo(valor),
    gestorId,
    ahora: AHORA,
  });
}

/**
 * El repositorio de TypeORM contra la base de datos de pruebas
 * (usuarios_test), sin levantar la app entera. Como no se importa el
 * `UsuariosModule`, el `ConfigModule` se añade aquí para que cargue
 * `.test.env` (Jest pone `NODE_ENV=test`) antes de leer la URL.
 */
describe('RepositorioCodigosActivacionTypeorm (E3-22, PostgreSQL)', () => {
  let modulo: TestingModule;
  let dataSource: DataSource;
  let repositorio: RepositorioCodigosActivacionTypeorm;

  beforeAll(async () => {
    modulo = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ envFilePath: `.${process.env.NODE_ENV}.env` }),
        TypeOrmModule.forRootAsync({
          useFactory: () =>
            opcionesApp(MIGRACIONES, {
              DATABASE_URL: urlBaseDePruebas('DATABASE_URL_USUARIOS'),
            }),
        }),
        TypeOrmModule.forFeature([CodigoActivacionEntity]),
      ],
      providers: [RepositorioCodigosActivacionTypeorm],
    }).compile();
    await modulo.init();
    dataSource = modulo.get(DataSource);
    await comprobarBaseDePruebas(dataSource);
    repositorio = modulo.get(RepositorioCodigosActivacionTypeorm);
  });

  beforeEach(async () => {
    await vaciarTablas(dataSource, ['codigos_activacion']);
  });

  afterAll(async () => {
    await modulo?.close();
  });

  it('guarda un código y lo recupera igual, con su id y sus fechas', async () => {
    const guardado = nuevo();
    await repositorio.save(guardado);

    const leido = await repositorio.findById(guardado.id.value);

    expect(leido).not.toBe(guardado);
    expect(leido?.id.equals(guardado.id)).toBe(true);
    expect(leido?.codigo.equals(guardado.codigo)).toBe(true);
    expect(leido?.gestorId).toBe(GESTOR_ID);
    expect(leido?.emitidoEn).toEqual(guardado.emitidoEn);
    expect(leido?.caducaEn).toEqual(guardado.caducaEn);
    expect(leido?.usadoEn).toBeNull();
    expect(leido?.estado(AHORA)).toBe(EstadoCodigoActivacion.EMITIDO);
  });

  it('al volver a guardarlo actualiza la fila: un código usado sigue USADO', async () => {
    const guardado = nuevo();
    await repositorio.save(guardado);
    const usadoEn = new Date('2026-12-15T09:30:00.000Z');
    guardado.usar(usadoEn);

    await repositorio.save(guardado);

    const leido = await repositorio.findById(guardado.id.value);
    expect(leido?.usadoEn).toEqual(usadoEn);
    expect(leido?.estado(usadoEn)).toBe(EstadoCodigoActivacion.USADO);
  });

  it('busca por id solo entre los códigos del gestor', async () => {
    const guardado = nuevo();
    await repositorio.save(guardado);
    const id = guardado.id.value;

    expect((await repositorio.findByIdDeGestor(id, GESTOR_ID))?.id.value).toBe(
      id,
    );
    expect(await repositorio.findByIdDeGestor(id, OTRO_GESTOR_ID)).toBeNull();
  });

  it.each([
    ['un id que no existe', NO_EXISTE, GESTOR_ID],
    ['un id que no es UUID', 'no-es-un-uuid', GESTOR_ID],
    ['un gestor que no es UUID', NO_EXISTE, 'no-es-un-uuid'],
  ])('devuelve null con %s', async (_caso, id, gestorId) => {
    expect(await repositorio.findById(id)).toBeNull();
    expect(await repositorio.findByIdDeGestor(id, gestorId)).toBeNull();
  });

  it('busca por el texto del código, de cualquier gestor', async () => {
    await repositorio.save(nuevo('K7MX2QPA', OTRO_GESTOR_ID));

    expect(await repositorio.existeCodigo(codigo('K7MX2QPA'))).toBe(true);
    expect(await repositorio.existeCodigo(codigo('BBBBBBBB'))).toBe(false);
    expect((await repositorio.findByCodigo(codigo('K7MX2QPA')))?.gestorId).toBe(
      OTRO_GESTOR_ID,
    );
    expect(await repositorio.findByCodigo(codigo('BBBBBBBB'))).toBeNull();
  });

  it('el índice único impide guardar dos veces el mismo código', async () => {
    await repositorio.save(nuevo('K7MX2QPA'));

    await expect(
      repositorio.save(nuevo('K7MX2QPA', OTRO_GESTOR_ID)),
    ).rejects.toBeInstanceOf(QueryFailedError);
  });

  it('borra un código y dice si existía', async () => {
    const guardado = nuevo();
    await repositorio.save(guardado);

    expect(await repositorio.remove(guardado.id.value)).toBe(true);
    expect(await repositorio.findById(guardado.id.value)).toBeNull();
    expect(await repositorio.remove(guardado.id.value)).toBe(false);
    expect(await repositorio.remove('no-es-un-uuid')).toBe(false);
  });
});
