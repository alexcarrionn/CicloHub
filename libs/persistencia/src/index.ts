/**
 * @app/persistencia: conexión de los microservicios con su base de datos
 * PostgreSQL (TypeORM) y apoyo para sus migraciones.
 */
export * from './migraciones';
export * from './mensaje-outbox.entity';
export * from './opciones-postgres';
export * from './persistencia.module';
