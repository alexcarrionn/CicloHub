import { Module } from '@nestjs/common';
import { SeguridadModule } from '@app/contratos';
import { CodigosActivacionController } from './api/codigos-activacion.controller';
import { ServicioCodigosActivacion } from './aplicacion/servicio-codigos-activacion';
import { ServicioCodigosActivacionImpl } from './aplicacion/servicio-codigos-activacion.impl';
import { GeneradorCodigo } from './dominio/generador-codigo';
import { Reloj } from './dominio/reloj';
import { RepositorioCodigosActivacion } from './dominio/repositorio-codigos-activacion';
import { GeneradorCodigoAleatorio } from './infraestructura/generador-codigo-aleatorio';
import { RelojSistema } from './infraestructura/reloj-sistema';
import { RepositorioCodigosActivacionEnMemoria } from './infraestructura/repositorio-codigos-activacion-en-memoria';

/**
 * Códigos de activación (E3-22). De momento con el repositorio en memoria; el
 * de TypeORM llega cuando esté PostgreSQL (E3-139).
 */
@Module({
  imports: [SeguridadModule],
  controllers: [CodigosActivacionController],
  providers: [
    {
      provide: RepositorioCodigosActivacion,
      useClass: RepositorioCodigosActivacionEnMemoria,
    },
    { provide: GeneradorCodigo, useClass: GeneradorCodigoAleatorio },
    { provide: Reloj, useClass: RelojSistema },
    {
      provide: ServicioCodigosActivacion,
      useClass: ServicioCodigosActivacionImpl,
    },
  ],
  exports: [ServicioCodigosActivacion],
})
export class CodigosActivacionModule {}
