import { RepositorioDeGestor } from '@app/shared';
import { Codigo } from './codigo';
import { CodigoActivacion } from './codigo-activacion';

/**
 * Puerto del almacén de códigos de activación. En la base de datos el código
 * tiene un índice único, que es la garantía final contra duplicados.
 *
 * `save`, `findById` y `remove` vienen de `Repository`, y `findByIdDeGestor`
 * de `RepositorioDeGestor`. Como `findById` no filtra por gestor, lo que llegue
 * por HTTP usa `findByIdDeGestor`.
 */
export abstract class RepositorioCodigosActivacion extends RepositorioDeGestor<CodigoActivacion> {
  /** Si ya existe un código con ese texto, de cualquier gestor. */
  abstract existeCodigo(codigo: Codigo): Promise<boolean>;

  /**
   * Busca un código por su texto. No filtra por gestor a propósito: quien
   * activa su cuenta (E3-24) solo conoce el código, y es el código el que dice
   * a qué gestor pertenece.
   */
  abstract findByCodigo(codigo: Codigo): Promise<CodigoActivacion | null>;

  /**
   * Como `findByCodigo`, pero deja el código bloqueado hasta que termine la
   * transacción, para que dos altas no puedan usar el mismo código a la vez.
   * Solo se llama dentro de una `Transaccion`.
   */
  abstract findByCodigoParaModificar(
    codigo: Codigo,
  ): Promise<CodigoActivacion | null>;
}
