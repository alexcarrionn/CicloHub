import { MODULE_METADATA } from '@nestjs/common/constants';
import { PERSISTENCIA_USUARIOS, UsuariosModule } from './usuarios.module';

describe('UsuariosModule', () => {
  // Sin compilar el módulo: compilarlo abriría la conexión a PostgreSQL.
  it('importa la conexión con su base de datos', () => {
    const imports = Reflect.getMetadata(
      MODULE_METADATA.IMPORTS,
      UsuariosModule,
    ) as unknown[];

    expect(imports).toContain(PERSISTENCIA_USUARIOS);
  });
});
