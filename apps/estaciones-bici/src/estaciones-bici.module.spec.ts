import { PersistenciaModule } from '@app/persistencia';
import { DynamicModule } from '@nestjs/common';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { EstacionesBiciModule } from './estaciones-bici.module';

describe('EstacionesBiciModule', () => {
  // Sin compilar el módulo: compilarlo abriría la conexión a PostgreSQL.
  it('importa la conexión con su base de datos', () => {
    const imports = Reflect.getMetadata(
      MODULE_METADATA.IMPORTS,
      EstacionesBiciModule,
    ) as DynamicModule[];

    expect(imports.map((modulo) => modulo.module)).toContain(
      PersistenciaModule,
    );
  });
});
