import { Module } from '@nestjs/common';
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
 * de TypeORM y el controlador llegan cuando estén PostgreSQL (E3-139) y el
 * JWT (E3-5).
 */
@Module({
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
