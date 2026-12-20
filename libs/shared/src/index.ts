/*
 * Librería compartida con los patrones tácticos de DDD (UniqueEntityID,
 * Entity, ValueObject, AggregateRoot, DomainEvent, Repository y Either).
 * Se importa como `@app/shared` desde cualquier microservicio.
 *
 * Las clases van en `src/dominio/`, una por fichero y con sus pruebas, y se
 * exportan desde aquí. Es TypeScript puro: no puede importar nada de NestJS
 * ni de librerías de persistencia (ver `.claude/rules/arquitectura-ddd.md`).
 */
export * from './dominio/unique-entity-id';
export * from './dominio/entity';
export * from './dominio/value-object';
export * from './dominio/domain-event';
export * from './dominio/aggregate-root';
export * from './dominio/either';
export * from './dominio/domain-error';
export * from './dominio/unexpected-error';
export * from './dominio/repository';
export * from './dominio/repositorio-de-gestor';
export * from './dominio/repositorio-en-memoria';
export * from './eventos/event-bus.port';
