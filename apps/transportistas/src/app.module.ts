import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AutenticacionModule } from './autenticacion/autenticacion.module';
import { EstacionesModule } from './estaciones/estaciones.module';
import { GraficasModule } from './graficas/graficas.module';
import { InformesModule } from './informes/informes.module';
import { TrasladosModule } from './traslados/traslados.module';
import { TransportistasModule } from './transportistas/transportistas.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: `.${process.env.NODE_ENV ?? 'development'}.env`,
      isGlobal: true,
    }),
    AutenticacionModule,
    TransportistasModule,
    InformesModule,
    EstacionesModule,
    TrasladosModule,
    GraficasModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
