import { Module } from '@nestjs/common';
import { CodigosActivacionModule } from './codigos-activacion/codigos-activacion.module';
import { SaludController } from './salud.controller';

/**
 * Microservicio de usuarios. Cada contexto del dominio se añade como un
 * módulo propio en `src/<contexto>/` (ver la skill `nuevo-contexto`).
 */
@Module({
  imports: [CodigosActivacionModule],
  controllers: [SaludController],
})
export class UsuariosModule {}
