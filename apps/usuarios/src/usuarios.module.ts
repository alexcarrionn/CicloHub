import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AutenticacionModule } from './autenticacion/autenticacion.module';
import { CodigosActivacionModule } from './codigos-activacion/codigos-activacion.module';
import { SaludController } from './salud.controller';

/**
 * Microservicio de usuarios. Cada contexto del dominio se añade como un
 * módulo propio en `src/<contexto>/` (ver la skill `nuevo-contexto`).
 */
@Module({
  imports: [
    // Las variables del entorno tienen prioridad sobre las del fichero.
    ConfigModule.forRoot({
      envFilePath: `.${process.env.NODE_ENV ?? 'development'}.env`,
      isGlobal: true,
    }),
    AutenticacionModule,
    CodigosActivacionModule,
  ],
  controllers: [SaludController],
})
export class UsuariosModule {}
