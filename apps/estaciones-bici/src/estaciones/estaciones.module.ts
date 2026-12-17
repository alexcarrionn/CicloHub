import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { secretoToken, VARIABLE_SECRETO_TOKEN } from '@app/contratos';
import { EstacionesController } from './api/estaciones.controller';
import { ServicioEstaciones } from './aplicacion/servicio-estaciones';
import { ServicioEstacionesImpl } from './aplicacion/servicio-estaciones-impl';
import { RepositorioEstaciones } from './dominio/repositorio-estaciones';
import { RepositorioEstacionesEnMemoria } from './infraestructura/repositorio-estaciones-en-memoria';

/** Contexto de estaciones: por ahora, su alta. */
@Module({
  imports: [
    // Lo usa JwtGuard. Si falta el secreto o es corto, el servicio no arranca.
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: secretoToken({
          [VARIABLE_SECRETO_TOKEN]: config.get<string>(VARIABLE_SECRETO_TOKEN),
        }),
      }),
    }),
  ],
  controllers: [EstacionesController],
  providers: [
    { provide: ServicioEstaciones, useClass: ServicioEstacionesImpl },
    // PROVISIONAL: se cambia por el de TypeORM cuando esté la base de datos.
    {
      provide: RepositorioEstaciones,
      useClass: RepositorioEstacionesEnMemoria,
    },
  ],
  // Los usa el módulo de bicicletas: el alta ancla la bici en una estación.
  exports: [JwtModule, RepositorioEstaciones],
})
export class EstacionesModule {}
