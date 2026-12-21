import { dataSourceCli, MensajeOutboxEntity } from '@app/persistencia';
import { join } from 'node:path';
import { MIGRACIONES } from './migraciones';

/**
 * Conexión que usa la CLI de TypeORM para generar, aplicar y revertir las
 * migraciones de usuarios (`npm run migration:generate:usuarios`, etc.).
 */
// La tabla del Outbox está en la librería común, fuera de apps/usuarios.
export default dataSourceCli(MIGRACIONES, join(__dirname, '..'), [
  MensajeOutboxEntity,
]);
