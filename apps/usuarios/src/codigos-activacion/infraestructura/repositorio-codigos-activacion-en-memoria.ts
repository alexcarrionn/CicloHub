import { Codigo } from '../dominio/codigo';
import { CodigoActivacion } from '../dominio/codigo-activacion';
import { RepositorioCodigosActivacion } from '../dominio/repositorio-codigos-activacion';

/**
 * Repositorio en memoria, para las pruebas y hasta que esté PostgreSQL
 * (E3-139). Después se sustituye en el módulo por el de TypeORM.
 */
export class RepositorioCodigosActivacionEnMemoria extends RepositorioCodigosActivacion {
  private readonly almacen = new Map<string, CodigoActivacion>();

  save(codigo: CodigoActivacion): Promise<void> {
    this.almacen.set(codigo.id, codigo);
    return Promise.resolve();
  }

  findById(id: string): Promise<CodigoActivacion | null> {
    return Promise.resolve(this.almacen.get(id) ?? null);
  }

  existeCodigo(codigo: Codigo): Promise<boolean> {
    return Promise.resolve(
      this.todos().some((guardado) => guardado.codigo.equals(codigo)),
    );
  }

  findByCodigo(codigo: Codigo): Promise<CodigoActivacion | null> {
    return Promise.resolve(
      this.todos().find((guardado) => guardado.codigo.equals(codigo)) ?? null,
    );
  }

  /** Todos los códigos guardados. */
  todos(): CodigoActivacion[] {
    return [...this.almacen.values()];
  }
}
