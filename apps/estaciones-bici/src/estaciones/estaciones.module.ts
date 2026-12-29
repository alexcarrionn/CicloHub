import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SeguridadModule } from '@app/contratos';
import { EstacionesController } from './api/estaciones.controller';
import { ServicioEstaciones } from './aplicacion/servicio-estaciones';
import { ServicioEstacionesImpl } from './aplicacion/servicio-estaciones-impl';
import { ConsultaEstadosBicicletasAnclajes } from './aplicacion/consulta-estados-bicicletas-anclajes';
import { ConsultaEstacionesCercanas } from './aplicacion/consulta-estaciones-cercanas';
import { ServicioEstacionesCercanas } from './aplicacion/servicio-estaciones-cercanas';
import { ServicioEstacionesCercanasImpl } from './aplicacion/servicio-estaciones-cercanas-impl';
import { ServicioResumenEstaciones } from './aplicacion/servicio-resumen-estaciones';
import { ServicioResumenEstacionesImpl } from './aplicacion/servicio-resumen-estaciones-impl';
import { TransaccionEstaciones } from './aplicacion/transaccion-estaciones';
import { RepositorioEstaciones } from './dominio/repositorio-estaciones';
import { AnclajeEntity } from './infraestructura/anclaje.entity';
import { BicicletaEntity } from '../bicicletas/infraestructura/bicicleta.entity';
import { ClienteRedis } from './infraestructura/cliente-redis';
import { ClienteRedisPort } from './infraestructura/cliente-redis.port';
import { ConsultaEstacionesCercanasTypeorm } from './infraestructura/consulta-estaciones-cercanas-typeorm';
import { ConsultaEstadosBicicletasAnclajesTypeorm } from './infraestructura/consulta-estados-bicicletas-anclajes-typeorm';
import { ConsultaEstacionesCercanasRedis } from './infraestructura/consulta-estaciones-cercanas-redis';
import { EstacionEntity } from './infraestructura/estacion.entity';
import { RepositorioEstacionesTypeorm } from './infraestructura/repositorio-estaciones-typeorm';
import { TransaccionEstacionesTypeorm } from './infraestructura/transaccion-estaciones-typeorm';

/** Contexto de estaciones: alta, edición, baja y anclajes. */
@Module({
  imports: [
    TypeOrmModule.forFeature([EstacionEntity, AnclajeEntity, BicicletaEntity]),
    // Los guards comunes. Si falta el secreto o es corto, el servicio no arranca.
    SeguridadModule,
  ],
  controllers: [EstacionesController],
  providers: [
    { provide: ServicioEstaciones, useClass: ServicioEstacionesImpl },
    {
      provide: ServicioResumenEstaciones,
      useClass: ServicioResumenEstacionesImpl,
    },
    {
      provide: ServicioEstacionesCercanas,
      useClass: ServicioEstacionesCercanasImpl,
    },
    {
      provide: ConsultaEstacionesCercanas,
      useClass: ConsultaEstacionesCercanasRedis,
    },
    ConsultaEstacionesCercanasTypeorm,
    {
      provide: ConsultaEstadosBicicletasAnclajes,
      useClass: ConsultaEstadosBicicletasAnclajesTypeorm,
    },
    { provide: ClienteRedisPort, useClass: ClienteRedis },
    {
      provide: RepositorioEstaciones,
      useClass: RepositorioEstacionesTypeorm,
    },
    { provide: TransaccionEstaciones, useClass: TransaccionEstacionesTypeorm },
  ],
  // SeguridadModule lo usan los guards del módulo de bicicletas.
  exports: [SeguridadModule, ConsultaEstacionesCercanas],
})
export class EstacionesModule {}
