import { Repository } from '@app/shared';
import { Codigo } from './codigo';
import { CodigoActivacion } from './codigo-activacion';

/**
 * Puerto del almacén de códigos de activación. En la base de datos el código
 * tiene un índice único, que es la garantía final contra duplicados.
 *
 * `save`, `findById` y `remove` vienen de `Repository`. Como `findById` no
 * filtra por gestor, lo que llegue por HTTP usa `findByIdDeGestor`.
 */
export abstract class RepositorioCodigosActivacion extends Repository<CodigoActivacion> {
  /** Busca un código del gestor; devuelve `null` si no existe o es de otro. */
  abstract findByIdDeGestor(
    id: string,
    gestorId: string,
  ): Promise<CodigoActivacion | null>;

  /** Si ya existe un código con ese texto, de cualquier gestor. */
  abstract existeCodigo(codigo: Codigo): Promise<boolean>;

  /**
   * Busca un código por su texto. No filtra por gestor a propósito: quien
   * activa su cuenta (E3-24) solo conoce el código, y es el código el que dice
   * a qué gestor pertenece.
   */
  abstract findByCodigo(codigo: Codigo): Promise<CodigoActivacion | null>;
}
