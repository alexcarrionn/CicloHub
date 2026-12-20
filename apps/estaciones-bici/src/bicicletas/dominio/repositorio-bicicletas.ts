import { RepositorioDeGestor } from '@app/shared';
import { Bicicleta } from './bicicleta';

/** Puerto del almacén de bicicletas. */
export abstract class RepositorioBicicletas extends RepositorioDeGestor<Bicicleta> {
  /** Todas las bicicletas del gestor, también las de baja. Vacío si no tiene. */
  abstract findByGestor(gestorId: string): Promise<Bicicleta[]>;
}
