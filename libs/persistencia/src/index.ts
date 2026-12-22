/**
 * @app/persistencia: conexión de los microservicios con su base de datos
 * PostgreSQL (TypeORM) y apoyo para sus migraciones.
 */
export * from './migraciones';
export * from './mensaje-outbox.entity';
export * from './outbox/mensajes-outbox';
export * from './outbox/publicador-outbox';
export * from './opciones-postgres';
export * from './persistencia.module';
