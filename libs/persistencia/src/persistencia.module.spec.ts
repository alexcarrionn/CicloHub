import { PersistenciaModule } from './persistencia.module';

describe('PersistenciaModule', () => {
  // Sin compilar el módulo: compilarlo abriría la conexión a PostgreSQL.
  it('importa la conexión de TypeORM', () => {
    const modulo = PersistenciaModule.forRoot([]);

    expect(modulo.module).toBe(PersistenciaModule);
    expect(modulo.imports).toHaveLength(1);
  });
});
