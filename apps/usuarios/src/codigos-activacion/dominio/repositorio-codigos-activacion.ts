import { Codigo } from './codigo';
import { CodigoActivacion } from './codigo-activacion';

/**
 * Puerto del almacén de códigos de activación. En la base de datos el código
 * tiene un índice único, que es la garantía final contra duplicados.
 *
 * PROVISIONAL: cuando esté en `main` `Repository<T>` de `@app/shared`
 * (E3-137), extenderá de él y `save` y `findById` saldrán de ahí.
 */
export abstract class RepositorioCodigosActivacion {
  abstract save(codigo: CodigoActivacion): Promise<void>;

  /** Devuelve `null` si no existe. */
  abstract findById(id: string): Promise<CodigoActivacion | null>;

  /** Si ya existe un código con ese texto, de cualquier gestor. */
  abstract existeCodigo(codigo: Codigo): Promise<boolean>;

  /**
   * Busca un código por su texto. No filtra por gestor a propósito: quien
   * activa su cuenta (E3-24) solo conoce el código, y es el código el que dice
   * a qué gestor pertenece.
   */
  abstract findByCodigo(codigo: Codigo): Promise<CodigoActivacion | null>;
}
