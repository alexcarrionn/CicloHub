import { Module } from '@nestjs/common';
import { CiclohubModule } from '../ciclohub/ciclohub.module';
import { CatalogoEstaciones } from './dominio/catalogo-estaciones';
import { CatalogoEstacionesCiclohub } from './infraestructura/catalogo-estaciones-ciclohub';

@Module({
  imports: [CiclohubModule],
  providers: [
    { provide: CatalogoEstaciones, useClass: CatalogoEstacionesCiclohub },
  ],
  exports: [CatalogoEstaciones],
})
export class EstacionesModule {}
