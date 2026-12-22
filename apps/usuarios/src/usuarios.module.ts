import { PersistenciaModule } from '@app/persistencia';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AutenticacionModule } from './autenticacion/autenticacion.module';
import { CodigosActivacionModule } from './codigos-activacion/codigos-activacion.module';
import { CuentasModule } from './cuentas/cuentas.module';
import { GestoresModule } from './gestores/gestores.module';
import { MIGRACIONES } from './persistencia/migraciones';
import { SaludController } from './salud.controller';

/** Conexión con PostgreSQL. Se exporta para poder sustituirla en las pruebas. */
export const PERSISTENCIA_USUARIOS = PersistenciaModule.forRoot(MIGRACIONES);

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
    PERSISTENCIA_USUARIOS,
    AutenticacionModule,
    CodigosActivacionModule,
    GestoresModule,
    CuentasModule,
  ],
  controllers: [SaludController],
})
export class UsuariosModule {}
