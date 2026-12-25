import { dataSourceCli, MensajeOutboxEntity } from '@app/persistencia';
import { join } from 'node:path';
import { MIGRACIONES } from './migraciones';

/**
 * Conexión que usa la CLI de TypeORM para generar, aplicar y revertir las
 * migraciones de prestamos (`npm run migration:generate:prestamos`, etc.).
 */
export default dataSourceCli(MIGRACIONES, join(__dirname, '..'), [
  MensajeOutboxEntity,
]);
