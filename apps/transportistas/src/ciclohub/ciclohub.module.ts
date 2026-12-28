import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ClienteCiclohub } from './cliente-ciclohub';

const URL_POR_DEFECTO = 'http://127.0.0.1:3000/api/v1';
const TIEMPO_MAXIMO_MS = 5000;

/** Acceso a la API de CicloHub. Lo importa cada módulo que la necesite. */
@Module({
  imports: [
    HttpModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configuracion: ConfigService) => ({
        baseURL: configuracion.get<string>('CICLOHUB_API_URL', URL_POR_DEFECTO),
        timeout: TIEMPO_MAXIMO_MS,
      }),
    }),
  ],
  providers: [ClienteCiclohub],
  exports: [ClienteCiclohub],
})
export class CiclohubModule {}
