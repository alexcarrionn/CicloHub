import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AutenticacionModule } from './autenticacion/autenticacion.module';
import { TransportistasModule } from './transportistas/transportistas.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: `.${process.env.NODE_ENV ?? 'development'}.env`,
      isGlobal: true,
    }),
    AutenticacionModule,
    TransportistasModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
