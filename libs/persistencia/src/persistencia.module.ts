import { DynamicModule, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Migraciones, opcionesApp } from './opciones-postgres';

/**
 * Conecta un microservicio con su base de datos PostgreSQL. Se importa una
 * vez en su `AppModule`, con la lista de migraciones del servicio:
 *
 * ```ts
 * imports: [PersistenciaModule.forRoot(MIGRACIONES)]
 * ```
 *
 * Al arrancar aplica las migraciones pendientes. Las entidades las registra
 * cada contexto con `TypeOrmModule.forFeature`.
 */
@Module({})
export class PersistenciaModule {
  static forRoot(migraciones: Migraciones): DynamicModule {
    return {
      module: PersistenciaModule,
      imports: [
        TypeOrmModule.forRootAsync({
          useFactory: () => opcionesApp(migraciones),
        }),
      ],
    };
  }
}
