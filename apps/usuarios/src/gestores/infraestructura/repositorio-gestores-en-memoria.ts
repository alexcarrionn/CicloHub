import { RepositorioEnMemoria } from '@app/shared';
import { Gestor } from '../dominio/gestor';
import { RepositorioGestores } from '../dominio/repositorio-gestores';

/** Repositorio en memoria, para las pruebas unitarias del servicio. */
export class RepositorioGestoresEnMemoria
  extends RepositorioEnMemoria<Gestor>
  implements RepositorioGestores {}
