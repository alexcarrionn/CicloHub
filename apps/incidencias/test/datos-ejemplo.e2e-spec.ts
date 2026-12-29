import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ConfigModule } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import {
  getConnectionToken,
  getModelToken,
  MongooseModule,
} from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';
import { EVENTOS_INTEGRACION } from '@app/contratos';
import { UniqueEntityID } from '@app/shared';
import { Incidencia } from '../src/incidencias/dominio/incidencia';
import { EstadoIncidencia } from '../src/incidencias/dominio/estado-incidencia';
import { TipoIncidencia } from '../src/incidencias/dominio/tipo-incidencia';
import { aAveriaRecibida } from '../src/incidencias/infraestructura/averia-reportada.mapper';
import {
  IncidenciaEntity,
  IncidenciaSchema,
} from '../src/incidencias/infraestructura/incidencia.entity';

const FICHERO = join(__dirname, '../../../db/incidencias/averias-ejemplo.txt');

/** Cada línea es `cabecera|clave|mensaje`, como la lee el productor de Kafka. */
async function leerAverias() {
  const texto = await readFile(FICHERO, 'utf8');
  return texto
    .trim()
    .split('\n')
    .map((linea) => {
      const [cabecera, clave, ...mensaje] = linea.split('|');
      return {
        cabecera,
        clave,
        averia: aAveriaRecibida(JSON.parse(mensaje.join('|'))),
      };
    });
}

describe('Averías de ejemplo (E3-195)', () => {
  it('cada una abre una incidencia válida y tiene su propio idEvento', async () => {
    const averias = await leerAverias();

    averias.forEach(({ cabecera, averia }) => {
      const incidencia = Incidencia.abrirPorAveria(
        UniqueEntityID.create(),
        averia.datos,
        averia.ocurridoEn,
      );
      expect(cabecera).toBe(`tipo:${EVENTOS_INTEGRACION.AVERIA_REPORTADA}`);
      expect(incidencia.isRight()).toBe(true);
    });
    expect(new Set(averias.map(({ averia }) => averia.idEvento)).size).toBe(4);
  });
});

/** Contra el MongoDB de pruebas (perfil `pruebas` del docker-compose.yml). */
describe('Índice de la lista de incidencias (E3-195, pruebas backend)', () => {
  let modulo: TestingModule;
  let modelo: Model<IncidenciaEntity>;
  const gestorId = randomUUID();
  const otroGestorId = randomUUID();

  const incidencia = (gestor: string, dia: number) => ({
    _id: randomUUID(),
    tipo: TipoIncidencia.AVERIA,
    gestorId: gestor,
    bicicletaId: randomUUID(),
    estacionId: randomUUID(),
    usuarioId: randomUUID(),
    descripcion: 'Freno roto',
    estado: EstadoIncidencia.ABIERTA,
    creadaEn: new Date(Date.UTC(2026, 11, dia)),
  });

  beforeAll(async () => {
    modulo = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ envFilePath: `.${process.env.NODE_ENV}.env` }),
        MongooseModule.forRootAsync({
          useFactory: () => ({ uri: process.env.MONGODB_URI_INCIDENCIAS }),
        }),
        MongooseModule.forFeature([
          { name: IncidenciaEntity.name, schema: IncidenciaSchema },
        ]),
      ],
    }).compile();
    await modulo.init();
    const conexion = modulo.get<Connection>(getConnectionToken());
    if (!conexion.name.endsWith('_test')) {
      throw new Error(`${conexion.name} no es una base de datos de pruebas`);
    }
    modelo = modulo.get(getModelToken(IncidenciaEntity.name));
    await modelo.createIndexes();
    await modelo.insertMany([
      ...[3, 1, 2].map((dia) => incidencia(gestorId, dia)),
      ...[1, 2, 3, 4, 5].map((dia) => incidencia(otroGestorId, dia)),
    ]);
  });

  afterAll(async () => {
    await modelo?.deleteMany({ gestorId: { $in: [gestorId, otroGestorId] } });
    await modulo?.close();
  });

  it('la lista de un gestor lee solo sus documentos y sale del índice ya ordenada', async () => {
    const plan = (await modelo
      .find({ gestorId })
      .sort({ creadaEn: -1 })
      .explain('executionStats')) as unknown as {
      queryPlanner: { winningPlan: object };
      executionStats: { totalDocsExamined: number; nReturned: number };
    };

    const etapas = JSON.stringify(plan.queryPlanner.winningPlan);
    expect(etapas).toContain('"indexName":"gestorId_1_creadaEn_-1"');
    expect(etapas).not.toContain('"stage":"SORT"');
    expect(plan.executionStats).toMatchObject({
      totalDocsExamined: 3,
      nReturned: 3,
    });
  });
});
