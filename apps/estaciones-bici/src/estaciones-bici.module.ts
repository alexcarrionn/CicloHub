import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EstacionesModule } from './estaciones/estaciones.module';
import { SaludController } from './salud.controller';

/**
 * Microservicio de estaciones y bicicletas. Cada contexto del dominio se añade como un
 * módulo propio en `src/<contexto>/` (ver la skill `nuevo-contexto`).
 */
@Module({
  imports: [
    // Las variables del entorno tienen prioridad sobre las del fichero.
    ConfigModule.forRoot({
      envFilePath: `.${process.env.NODE_ENV ?? 'development'}.env`,
      isGlobal: true,
    }),
    EstacionesModule,
  ],
  controllers: [SaludController],
})
export class EstacionesBiciModule {}
