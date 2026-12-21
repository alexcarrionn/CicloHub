import { dataSourceCli, MensajeOutboxEntity } from '@app/persistencia';
import { join } from 'node:path';
import { MIGRACIONES } from './migraciones';

/**
 * Conexión que usa la CLI de TypeORM para generar, aplicar y revertir las
 * migraciones de estaciones-bici (`npm run migration:generate:estaciones-bici`, etc.).
 */
export default dataSourceCli(MIGRACIONES, join(__dirname, '..'), [
  MensajeOutboxEntity,
]);
