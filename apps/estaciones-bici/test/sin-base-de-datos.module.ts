import { Global, Module } from '@nestjs/common';
import { DataSource } from 'typeorm';

/**
 * Sustituye a la conexión con PostgreSQL en las pruebas que usan los
 * repositorios en memoria. El `DataSource` no se conecta: solo está para que
 * Nest pueda montar los módulos que lo piden.
 */
@Global()
@Module({
  providers: [
    { provide: DataSource, useValue: new DataSource({ type: 'postgres' }) },
  ],
  exports: [DataSource],
})
export class SinBaseDeDatosModule {}
