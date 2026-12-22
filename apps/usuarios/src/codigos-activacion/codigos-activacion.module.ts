import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SeguridadModule } from '@app/contratos';
import { CodigosActivacionController } from './api/codigos-activacion.controller';
import { ServicioCodigosActivacion } from './aplicacion/servicio-codigos-activacion';
import { ServicioCodigosActivacionImpl } from './aplicacion/servicio-codigos-activacion.impl';
import { GeneradorCodigo } from './dominio/generador-codigo';
import { Reloj } from './dominio/reloj';
import { RepositorioCodigosActivacion } from './dominio/repositorio-codigos-activacion';
import { GeneradorCodigoAleatorio } from './infraestructura/generador-codigo-aleatorio';
import { RelojSistema } from './infraestructura/reloj-sistema';
import { CodigoActivacionEntity } from './infraestructura/codigo-activacion.entity';
import { RepositorioCodigosActivacionTypeorm } from './infraestructura/repositorio-codigos-activacion-typeorm';

/**
 * Códigos de activación (E3-22), guardados en PostgreSQL con TypeORM. El
 * repositorio en memoria queda para las pruebas unitarias.
 */
@Module({
  imports: [
    SeguridadModule,
    TypeOrmModule.forFeature([CodigoActivacionEntity]),
  ],
  controllers: [CodigosActivacionController],
  providers: [
    {
      provide: RepositorioCodigosActivacion,
      useClass: RepositorioCodigosActivacionTypeorm,
    },
    { provide: GeneradorCodigo, useClass: GeneradorCodigoAleatorio },
    { provide: Reloj, useClass: RelojSistema },
    {
      provide: ServicioCodigosActivacion,
      useClass: ServicioCodigosActivacionImpl,
    },
  ],
  // El repositorio y el reloj los usa la activación de cuentas (E3-24).
  exports: [ServicioCodigosActivacion, RepositorioCodigosActivacion, Reloj],
})
export class CodigosActivacionModule {}
