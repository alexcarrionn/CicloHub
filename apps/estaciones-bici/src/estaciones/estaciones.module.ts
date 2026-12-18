import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { secretoToken, VARIABLE_SECRETO_TOKEN } from '@app/contratos';
import { EstacionesController } from './api/estaciones.controller';
import { ServicioEstaciones } from './aplicacion/servicio-estaciones';
import { ServicioEstacionesImpl } from './aplicacion/servicio-estaciones-impl';
import { RepositorioEstaciones } from './dominio/repositorio-estaciones';
import { AnclajeEntity } from './infraestructura/anclaje.entity';
import { EstacionEntity } from './infraestructura/estacion.entity';
import { RepositorioEstacionesTypeorm } from './infraestructura/repositorio-estaciones-typeorm';

/** Contexto de estaciones: por ahora, su alta. */
@Module({
  imports: [
    TypeOrmModule.forFeature([EstacionEntity, AnclajeEntity]),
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
    {
      provide: RepositorioEstaciones,
      useClass: RepositorioEstacionesTypeorm,
    },
  ],
  // Lo usa el JwtGuard del módulo de bicicletas.
  exports: [JwtModule],
})
export class EstacionesModule {}
