import { SERVICIOS } from '@app/contratos';
import { KafkaModule } from '@app/kafka';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { IncidenciasContextoModule } from './incidencias/incidencias-contexto.module';
import { KurrentDbModule } from './persistencia/kurrentdb.module';
import { MONGO_INCIDENCIAS } from './persistencia/mongo.module';
import { SaludController } from './salud.controller';

/**
 * Microservicio de incidencias. Cada contexto del dominio se añade como un
 * módulo propio en `src/<contexto>/` (ver la skill `nuevo-contexto`).
 */
@Module({
  imports: [
    // Las variables del entorno tienen prioridad sobre las del fichero.
    ConfigModule.forRoot({
      envFilePath: `.${process.env.NODE_ENV ?? 'development'}.env`,
      isGlobal: true,
    }),
    KafkaModule.forRoot(SERVICIOS.INCIDENCIAS),
    KurrentDbModule,
    MONGO_INCIDENCIAS,
    IncidenciasContextoModule,
  ],
  controllers: [SaludController],
})
export class IncidenciasModule {}
