import { PersistenciaModule } from '@app/persistencia';
import { DynamicModule } from '@nestjs/common';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { AlquileresModule } from './alquileres/alquileres.module';
import { PrestamosModule } from './prestamos.module';

describe('PrestamosModule', () => {
  // Sin compilar el módulo: compilarlo abriría la conexión a PostgreSQL.
  it('importa la conexión con su base de datos', () => {
    const imports = Reflect.getMetadata(
      MODULE_METADATA.IMPORTS,
      PrestamosModule,
    ) as DynamicModule[];

    expect(imports.map((modulo) => modulo.module)).toContain(
      PersistenciaModule,
    );
    expect(imports).toContain(AlquileresModule);
  });
});
