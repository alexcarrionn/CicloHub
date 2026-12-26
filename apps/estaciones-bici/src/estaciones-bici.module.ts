import { PersistenciaModule } from '@app/persistencia';
import { KafkaModule } from '@app/kafka';
import { SERVICIOS } from '@app/contratos';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BicicletasModule } from './bicicletas/bicicletas.module';
import { EstacionesModule } from './estaciones/estaciones.module';
import { MIGRACIONES } from './persistencia/migraciones';
import { SaludController } from './salud.controller';

/** Conexión con PostgreSQL. Se exporta para poder sustituirla en las pruebas. */
export const PERSISTENCIA_ESTACIONES_BICI =
  PersistenciaModule.forRoot(MIGRACIONES);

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
    PERSISTENCIA_ESTACIONES_BICI,
    KafkaModule.forRoot(SERVICIOS.ESTACIONES_BICI),
    EstacionesModule,
    BicicletasModule,
  ],
  controllers: [SaludController],
})
export class EstacionesBiciModule {}
