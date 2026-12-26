import { PersistenciaModule } from '@app/persistencia';
import { SERVICIOS } from '@app/contratos';
import { KafkaModule } from '@app/kafka';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AlquileresModule } from './alquileres/alquileres.module';
import { MIGRACIONES } from './persistencia/migraciones';
import { SaludController } from './salud.controller';

/** Conexión con PostgreSQL. Se exporta para que las pruebas puedan sustituirla. */
export const PERSISTENCIA_PRESTAMOS = PersistenciaModule.forRoot(MIGRACIONES);

/**
 * Microservicio de préstamos. Cada contexto del dominio se añade como un
 * módulo propio en `src/<contexto>/` (ver la skill `nuevo-contexto`).
 */
@Module({
  imports: [
    // Las variables del entorno tienen prioridad sobre las del fichero.
    ConfigModule.forRoot({
      envFilePath: `.${process.env.NODE_ENV ?? 'development'}.env`,
      isGlobal: true,
    }),
    PERSISTENCIA_PRESTAMOS,
    KafkaModule.forRoot(SERVICIOS.PRESTAMOS),
    AlquileresModule,
  ],
  controllers: [SaludController],
})
export class PrestamosModule {}
