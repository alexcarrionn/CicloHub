import { Repository } from '@app/shared';
import { Gestor } from './gestor';

/**
 * Puerto del almacén de gestores. Usa el `findById` de la base sin filtro por
 * gestor porque el agregado es el propio gestor y solo lo crea el admin.
 */
export abstract class RepositorioGestores extends Repository<Gestor> {
  abstract findByIdParaActualizar(id: string): Promise<Gestor | null>;
}
