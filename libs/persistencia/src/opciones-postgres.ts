import type { TypeOrmModuleOptions } from '@nestjs/typeorm';
import type { DataSourceOptions, MigrationInterface } from 'typeorm';

/** Clases de migración de un servicio, en el orden en que se aplican. */
export type Migraciones = (new () => MigrationInterface)[];

/**
 * Conexión a la base de datos PostgreSQL de un servicio. La comparten la app
 * (`PersistenciaModule`) y la CLI de migraciones (`dataSourceCli`).
 *
 * El esquema solo cambia con migraciones: nunca con `synchronize`.
 */
export function opcionesPostgres(
  migraciones: Migraciones,
  entorno: NodeJS.ProcessEnv = process.env,
): DataSourceOptions {
  const url = entorno.DATABASE_URL;
  if (!url) {
    throw new Error('Falta la variable de entorno DATABASE_URL');
  }
  return {
    type: 'postgres',
    url,
    synchronize: false,
    migrations: migraciones,
  };
}

/**
 * Opciones de la app: las de la conexión más aplicar las migraciones
 * pendientes al arrancar y registrar las entidades que declare cada contexto
 * con `TypeOrmModule.forFeature`.
 */
export function opcionesApp(
  migraciones: Migraciones,
  entorno: NodeJS.ProcessEnv = process.env,
): TypeOrmModuleOptions {
  return {
    ...opcionesPostgres(migraciones, entorno),
    autoLoadEntities: true,
    migrationsRun: true,
  };
}
