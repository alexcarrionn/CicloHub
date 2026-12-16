import { Repository } from '@app/shared';
import { Estacion } from './estacion';

export abstract class RepositorioEstaciones extends Repository<Estacion> {
  abstract findByGestor(gestorId: string): Promise<Estacion[]>;
}
