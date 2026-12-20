import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { dataSourceCli, migracionesDeCarpeta } from './migraciones';

describe('migracionesDeCarpeta', () => {
  let carpeta: string;

  beforeEach(async () => {
    carpeta = await mkdtemp(join(tmpdir(), 'migraciones-'));
  });

  afterEach(async () => {
    await rm(carpeta, { recursive: true, force: true });
  });

  it('devuelve una lista vacía si no hay migraciones', async () => {
    await writeFile(join(carpeta, 'index.ts'), '');

    expect(await migracionesDeCarpeta(carpeta)).toEqual([]);
  });

  it('devuelve el nombre de la clase de cada migración, ordenado', async () => {
    await writeFile(join(carpeta, '1700000000002-CrearAlquiler.ts'), '');
    await writeFile(join(carpeta, '1700000000001-CrearGestor.ts'), '');

    expect(await migracionesDeCarpeta(carpeta)).toEqual([
      'CrearAlquiler1700000000002',
      'CrearGestor1700000000001',
    ]);
  });

  it('ignora el índice, las pruebas y los ficheros que no son migraciones', async () => {
    await writeFile(join(carpeta, 'index.ts'), '');
    await writeFile(join(carpeta, 'migraciones.spec.ts'), '');
    await writeFile(join(carpeta, '1700000000001-CrearGestor.spec.ts'), '');
    await writeFile(join(carpeta, 'notas.md'), '');
    await writeFile(join(carpeta, '1700000000001-CrearGestor.ts'), '');

    expect(await migracionesDeCarpeta(carpeta)).toEqual([
      'CrearGestor1700000000001',
    ]);
  });
});

describe('dataSourceCli', () => {
  const entornoOriginal = process.env.DATABASE_URL;

  afterEach(() => {
    process.env.DATABASE_URL = entornoOriginal;
  });

  it('busca las entidades del servicio y usa sus migraciones', () => {
    process.env.DATABASE_URL = 'postgres://x';

    const fuente = dataSourceCli([], join('apps', 'usuarios', 'src'));

    expect(fuente.options).toMatchObject({
      type: 'postgres',
      synchronize: false,
      migrations: [],
      entities: [join('apps', 'usuarios', 'src', '**', '*.entity.ts')],
    });
    expect(fuente.isInitialized).toBe(false);
  });

  it('añade las entidades compartidas que declara el servicio', () => {
    process.env.DATABASE_URL = 'postgres://x';
    class EntidadCompartida {}

    const fuente = dataSourceCli([], join('apps', 'estaciones-bici', 'src'), [
      EntidadCompartida,
    ]);

    expect(fuente.options.entities).toEqual([
      join('apps', 'estaciones-bici', 'src', '**', '*.entity.ts'),
      EntidadCompartida,
    ]);
  });
});
