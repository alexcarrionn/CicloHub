import { PersistenciaModule } from '@app/persistencia';
import { Module } from '@nestjs/common';
import { MIGRACIONES } from './persistencia/migraciones';
import { SaludController } from './salud.controller';

/**
 * Microservicio de estaciones y bicicletas. Cada contexto del dominio se añade como un
 * módulo propio en `src/<contexto>/` (ver la skill `nuevo-contexto`).
 */
@Module({
  imports: [PersistenciaModule.forRoot(MIGRACIONES)],
  controllers: [SaludController],
})
export class EstacionesBiciModule {}
